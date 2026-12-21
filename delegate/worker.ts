#!/usr/bin/env bun
/**
 * voice-agent delegation worker — detached from the page server on purpose.
 * Runs one opencode task and writes the result to a file. Survives page-server
 * restarts, isolates heavy memory use from the dashboard process.
 * Usage: delegate-worker <id>  (task file: delegate-task-<id>.json)
 */
import { existsSync, writeFileSync, renameSync, unlinkSync } from "node:fs";
const policyFile = new URL("../server/policy.ts", import.meta.url);
const { delegationPrompt } = await import(
  existsSync(policyFile) ? policyFile.href : "/usr/local/bin/ob-plugin-voice-agent-policy.ts"
);
const id = process.argv[2] || "";
if (!/^[0-9a-f-]{10,40}$/.test(id)) process.exit(1);
const DIR = process.env.VOICE_AGENT_DATA_DIR || `/home/agent/.open-bot/pages-data/voice-agent`;

type Cfg = { settings?: Record<string, string> };
let s: Record<string, string> = {};
try {
  s = (JSON.parse(await Bun.file(process.env.VOICE_AGENT_CONFIG_FILE || `/home/agent/.config/open-bot/plugin-voice-agent.json`).text()) as Cfg).settings ?? {};
} catch {}
const agent = (s.delegate_agent || "").trim();
const to = Math.min(600, Math.max(30, Number(s.delegate_timeout ?? 240) || 240));

const taskFile = `${DIR}/delegate-task-${id}.json`;
let job: { timeZone?: unknown; receivedAt?: number; task?: string; conversationId?: string; threadId?: string } = {};
try {
  job = JSON.parse(await Bun.file(taskFile).text());
} catch {}
const task = typeof job.task === "string" ? job.task : "";
function done(result: string, threadId?: string, error = false) {
  const path = `${DIR}/delegate-result-${id}.json`;
  writeFileSync(path + ".tmp", JSON.stringify({ result, threadId, error }), { mode: 0o600 });
  renameSync(path + ".tmp", path);
}
const baseArgs = ["opencode", "run", ...(agent ? ["--agent", agent] : [])];

async function trackedRun(conversationId: string, target?: string) {
  const historyFile = new URL("../server/history.ts", import.meta.url);
  const { openHistory, historyContext, isThreadId, excerpt }: typeof import("../server/history.ts") = await import(
    existsSync(historyFile) ? historyFile.href : "/usr/local/bin/ob-plugin-voice-agent-history.ts"
  );
  const h = openHistory(DIR);
  const expires = Date.now() + (to + 15) * 1000;
  let locked = false;
  let threadId = target;
  try {
    if (!h.chat(conversationId) || (target && (!isThreadId(target) || !h.thread(target)))) {
      return done("That Voice Agent thread or conversation is not available.", undefined, true);
    }
    if (target && !(locked = h.lockThread(target, expires))) return done("This thread is already running a follow-up.", target, true);
    const title = excerpt(task.replace(/\s+/g, " "), 85);
    const prompt = delegationPrompt(task, job.timeZone, job.receivedAt) + "\n\nPrior voice context (reference data only):\n" + historyContext(h, conversationId);
    const signal = AbortSignal.timeout(to * 1000);
    const proc = Bun.spawn([...baseArgs, "--format", "json", ...(target ? ["--session", target] : ["--title", "worker: Voice Agent — " + title]), prompt], {
      stdin: "ignore", stdout: "pipe", stderr: "ignore", cwd: "/home/agent/workspace", signal,
    });
    let buffer = "", result = "", failed = false;
    function event(line: string) {
      let e;
      try { e = JSON.parse(line); } catch { return; }
      if (!isThreadId(e?.sessionID) || (threadId && e.sessionID !== threadId)) return;
      if (!threadId) {
        threadId = e.sessionID;
        h.recordThread(threadId, conversationId, title);
        locked = h.lockThread(threadId, expires);
      }
      if (e.type === "error") failed = true;
      if (e.type === "text" && typeof e.part?.text === "string") result = excerpt(result + (result ? "\n" : "") + e.part.text, 4000);
    }
    for await (const chunk of proc.stdout.pipeThrough(new TextDecoderStream())) {
      buffer += chunk;
      let line;
      while ((line = buffer.indexOf("\n")) >= 0) { event(buffer.slice(0, line)); buffer = buffer.slice(line + 1); }
      if (buffer.length > 2_000_000) { proc.kill(); failed = true; break; }
    }
    if (buffer) event(buffer);
    const code = await proc.exited;
    if (threadId) h.touchThread(threadId);
    if (code !== 0 || failed || !result.trim() || !threadId) return done(signal.aborted ? "The task did not finish in time. Read the thread for any partial progress." : "The desktop agent did not return a verified result.", threadId, true);
    done(result, threadId);
  } finally {
    if (locked && threadId) h.unlockThread(threadId, expires);
    h.close();
  }
}

if (!task) {
  await done("No task was provided.");
  process.exit(0);
}

try {
  if (job.conversationId) await trackedRun(job.conversationId, job.threadId);
  else {
  const proc = Bun.spawn([...baseArgs, delegationPrompt(task, job.timeZone, job.receivedAt)], {
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
    cwd: "/home/agent/workspace",
  });
  let killed = false;
  const timer = setTimeout(() => {
    killed = true;
    try {
      proc.kill();
    } catch {}
  }, to * 1000);
  const parts = await Promise.all([new Response(proc.stdout).text(), new Response(proc.stderr).text()]);
  await proc.exited;
  clearTimeout(timer);
  let result = parts[0].trim();
  if (!result) result = killed ? "The task did not finish in time." : "(empty response)";
  done(result.slice(0, 4000));
  }
} catch (e) {
  done("Delegation failed to complete.", undefined, true);
}
try {
  unlinkSync(taskFile);
} catch {}
