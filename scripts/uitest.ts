#!/usr/bin/env bun
/**
 * voice-agent UI stress: mounts the React surface in happy-dom with stubbed
 * mic/WebSocket/AudioContext. bun scripts/uitest.ts
 * (run from a directory with happy-dom, react and react-dom available).
 */
import {confidentialExamples} from "./public-cases"
import {direct} from "../server/fast"
import { Window } from "happy-dom";
import { createElement } from "react";
import { VoiceSurface, DashboardCard } from "../server/voice-surface";

const UI = "18992";
const BASE = `http://127.0.0.1:${UI}`;

const rejected:unknown[]=[]
process.on("unhandledRejection",(reason)=>{rejected.push(reason)})
let pass = 0;
let fail = 0;
function ok(cond: boolean, name: string, extra = "") {
  if (cond) {
    pass++;
    console.log(`PASS ${name}`);
  } else {
    fail++;
    console.log(`FAIL ${name} ${extra}`);
  }
}
const tick = () => new Promise((r) => setTimeout(r, 15));

const S: any = { ends: [], sessionCalls: [] };

function boot(lang: string, query = "") {
  const win = new Window({ url: BASE + "/" + query });
  const doc = win.document;

  Object.defineProperty(win.navigator, "language", { get: () => lang, configurable: true });
  (win.navigator as any).mediaDevices = {
    getUserMedia: async () => {
      if (S.micReject) {
        const e: any = new Error("mic");
        e.name = S.micReject;
        throw e;
      }
      S.captures++;
      const track={stop(){S.stops++},onended:null};
      return {active:true,getTracks:()=>[track],getAudioTracks:()=>[track]};
    },
  };

  class FakeAC {
    static started: any[] = [];
    static lastSP: any = null;
    sampleRate = 24000;
    currentTime = 0;
    destination = {};
    audioWorklet = {
      addModule: async () => {
        if (S.workletFail) throw new Error("no worklet");
      },
    };
    constructor(_opts?: any) {
      this.sampleRate = S.ctxRate || 24000;
    }
    createMediaStreamSource() {
      return { connect() {} };
    }
    createScriptProcessor(_n: number, _i: number, _o: number) {
      const sp = { onaudioprocess: null as any, connect() {} };
      FakeAC.lastSP = sp;
      return sp;
    }
    createGain() {
      return { gain: { value: 1 }, connect() {} };
    }
    createBuffer(_c: number, len: number, rate: number) {
      return { copyToChannel() {}, duration: len / rate };
    }
    createBufferSource() {
      const src: any = {
        buffer: null,
        connect() {},
        start() {
          FakeAC.started.push(src);
          if (src.onended) setTimeout(() => src.onended(), 0);
        },
      };
      return src;
    }
    state="running";
    resume=async()=>{};
    close = async () => {};
  }
  class FakeWorklet {
    connect() {}
    static last: any = null;
    port = { onmessage: null as any, postMessage() {} };
    constructor(_ctx: any, _o: any) {
      FakeWorklet.last = this;
    }
  }
  class FakeWS {
    static instances: any[] = [];
    static get providers(){
      return FakeWS.instances.filter((socket:FakeWS)=>new URL(socket.url).pathname.endsWith("/v1/realtime"));
    }
    url: string;
    protocols: string[];
    readyState = 0;
    sent: string[] = [];
    onopen: any = null;
    onmessage: any = null;
    onclose: any = null;
    onerror: any = null;
    constructor(url: string, protocols: string[]) {
      this.url = url;
      this.protocols = protocols;
      FakeWS.instances.push(this);
    }
    send(d: string) {
      this.sent.push(d);
    }
    close() {
      this.readyState = 3;
      if (this.onclose) this.onclose({});
    }
    serverOpen() {
      this.readyState = 1;
      if (this.onopen) this.onopen({});
    }
    serverMsg(m: any) {
      if (this.onmessage) this.onmessage({ data: typeof m === "string" ? m : JSON.stringify(m) });
    }
  }

  win.fetch = ((input: any, init?: any) => {
    const url = String(input);
    const resp = (o: any, status = 200) =>
      Promise.resolve({ ok: status < 400, status, json: async () => o });
    if (url === "api/preferences") return resp({ready:{xai:true},values:{provider:"xai",wake_phrase:"Hey OpenBot",wake_delay:"never"}});
    if (url === "api/status") return resp(S.status);
    if (url === "api/calls") return resp({ calls: S.sessionCalls });
    if (url === "api/session") {
      S.sessionFetches = (S.sessionFetches || 0) + 1;
      S.expected=JSON.parse(init?.body||"{}").expectedProvider;
      if(S.expected&&S.expected!==S.session.provider)return resp({error:"provider_changed"},409);
      return resp(S.session, S.sessionStatus ?? 200);
    }
    if (url === "api/calls/end") {
      S.ends.push(JSON.parse(init.body));
      return resp({ ok: true });
    }
    if(url==="api/diagnostics"){
      if(init?.method==="POST")S.steps.push(JSON.parse(init.body))
      return resp({rows:S.steps.map((row:any)=>({...row,at:Date.now()}))})
    }
    if(url==="api/relay/cancel"){S.cancelled.push(JSON.parse(init.body));return resp({ok:true})}
    if(url==="api/card/reopen"){S.reopens++;return resp({status:"requested"})}
    if (url === "api/delegate" && init && init.method === "POST") {
      S.delegates.push(JSON.parse(init.body));
      if(S.immediate.length)return resp(S.immediate.shift())
      return resp({ id: "del-" + S.delegates.length }, 202);
    }
    if (url.indexOf("api/delegate?id=") === 0) {
      S.delegatePolls = (S.delegatePolls || 0) + 1;
      return resp(S.delegatePolls >= 2 ? { done: true, result: "PONG",card:S.delegateResult,replay:"demo",modal:S.delegates.at(-1)?.display?"requested":undefined } : { done: false });
    }
    return resp({}, 404);
  }) as any;

  (win as any).AudioContext = FakeAC;
  (win as any).AudioWorkletNode = FakeWorklet;
  (win as any).WebSocket = FakeWS;
  (win as any).URL = { createObjectURL: () => "blob:fake", revokeObjectURL: () => {} };

  return { win, doc, FakeAC, FakeWorklet, FakeWS };
}

let previousRoot:import("react-dom/client").Root|undefined;
async function runPage(doc: Document, win: Window, modal=false) {
  previousRoot?.unmount();
  for(const key of ["window","document","navigator","fetch","AudioContext","AudioWorkletNode","WebSocket","AbortController"]){
    Object.defineProperty(globalThis,key,{configurable:true,writable:true,value:key==="window"?win:(win as any)[key]});
  }
  const {createRoot}=await import("react-dom/client");
  const {flushSync}=await import("react-dom");
  const node=doc.createElement("div");
  doc.body.appendChild(node);
  const root=createRoot(node);
  previousRoot=root;
  flushSync(()=>root.render(createElement(modal?DashboardCard:VoiceSurface,{language:win.navigator.language})));
  await tick();
}

const FR = { ready: "Prêt", setup: "Configuration requise", live: "En ligne", idle: "Appuie pour parler", speak: "L'agent parle", auto: "Auto — mains libres", mic: "Micro refusé", micNone: "Aucun micro détecté" };
const EN = { ready: "Ready", setup: "Setup needed", live: "Live", idle: "Press to start", auto: "Auto — hands-free" };

function resetState() {
  S.captures=S.stops=0;
  S.ends = [];
  S.sessionFetches = 0; S.expected=undefined;
  S.micReject = null;
  S.workletFail = null;
  S.ctxRate = null;
  S.delegates = []; S.reopens=0; S.steps=[]; S.delegatePolls=0;
  S.immediate=[]; S.cancelled=[]; S.delegateResult = null;
  S.sessionCalls = [
    { id: "c1", ts: new Date().toISOString(), durationSec: 61, userTurns: 2, agentTurns: 2, ended: true },
    { id: "c2", ts: new Date().toISOString(), durationSec: 12, userTurns: 1, agentTurns: 1, ended: true },
  ];
  S.status = { plugin: "voice-agent", hasKey: true, provider: "xai", model: "grok-voice-latest", voice: "eve" };
  S.session = {
    sessionId: "sid-1", provider:"xai",
    token: "tok",
    wsUrl: "ws://mock/v1/realtime?model=grok-voice-latest",
    voice: "eve",
    instructions: "test prompt",
    tools: [{ type: "function", name: "delegate_openbot", description: "Delegate a task", parameters: { type: "object", properties: { task: { type: "string" } }, required: ["task"] } }],
  };
  S.sessionStatus = 200;
}

resetState();
{
  const {win, doc} = boot("en-US", "?lang=fr-CA");
  await runPage(doc, win);
  ok(doc.documentElement.lang === "fr" && doc.getElementById("t-sub")!.textContent!.includes("Agent vocal"), "dashboard language takes precedence");
}

/* ---------- case: FR labels + no key ---------- */
resetState();
S.status = { ...S.status, hasKey: false };
{
  const { win, doc } = boot("fr-CA");
  await runPage(doc, win);
  const sub = doc.getElementById("t-sub")!.textContent!;
  ok(sub.includes("Agent vocal temps réel"), "fr labels applied from navigator.language", sub);
  const banner = doc.getElementById("banner")!;
  ok(banner.className.includes("setup") && banner.textContent!.includes(FR.setup), "setup banner when key missing", banner.textContent!);
  ok((doc.getElementById("mic") as HTMLButtonElement).disabled === true, "mic disabled without key");
}

/* ---------- case: EN fallback ---------- */
resetState();
{
  const { win, doc } = boot("en-US");
  await runPage(doc, win);
  ok(doc.getElementById("banner")!.textContent!.includes(EN.ready), "en labels + ready banner with key", doc.getElementById("banner")!.textContent!);
  ok((doc.getElementById("mic") as HTMLButtonElement).disabled === false, "mic enabled with key");
  ok(doc.querySelectorAll("#calls tr").length === 2, "call log rows rendered", String(doc.querySelectorAll("#calls tr").length));
}

resetState();
{
  const {win,doc,FakeWS}=boot("fr")
  await runPage(doc,win)
  const mic=doc.getElementById("mic") as HTMLButtonElement
  mic.click();await tick()
  ok(!mic.disabled&&FakeWS.providers.length===1,"cancel available before provider opens")
  mic.click();await tick()
  ok(S.stops>=1,"manual cancel releases capture while connecting")
}

/* ---------- case: full call ---------- */
resetState();
{
  const { win, doc, FakeAC, FakeWorklet, FakeWS } = boot("fr-CA");
  await runPage(doc, win);
  const mic = doc.getElementById("mic") as HTMLButtonElement;
  const pill = () => doc.getElementById("pill")!.textContent!;

  mic.click();
  await tick();
  ok(FakeWS.providers.length === 1, "connect opens one WebSocket");
  const ws = FakeWS.providers[0];
  ok(ws.url === S.session.wsUrl && ws.protocols[0] === "xai-client-secret.tok", "ws url + ephemeral-token subprotocol", ws.url + " | " + ws.protocols.join(","));

  ws.serverOpen();
  await tick();
  const upd = ws.sent.map((m) => JSON.parse(m)).find((m) => m.type === "session.update");
  ok(upd && upd.session.voice === "eve" && upd.session.instructions === "test prompt" && upd.session.turn_detection.type === "server_vad", "session.update carries voice+instructions+server_vad", JSON.stringify(upd));
  ok(Array.isArray(upd.session.tools) && upd.session.tools[0].name === "delegate_openbot", "session.update carries the delegation tool", JSON.stringify(upd.session.tools));
  ok(pill().includes(FR.live), "live pill after open", pill());

  ws.serverMsg({ type: "response.output_audio_transcript.delta", delta: "" });
  ws.serverMsg({ type: "response.output_audio_transcript.delta", delta: "Bonjour " });
  ws.serverMsg({ type: "response.output_audio.transcript.delta", delta: "le monde" });
  await tick();
  let agents = doc.querySelectorAll(".msg.agent");
  ok(agents.length === 1 && agents[0].textContent!.includes("Bonjour le monde"), "transcript deltas join one agent bubble", agents[0]?.textContent ?? "none");

  ws.serverMsg({ type: "response.output_audio.delta", delta: "AQIDBA==" });
  await tick();
  ok(FakeAC.started.length >= 1, "audio delta scheduled for playback");

  ws.serverMsg({ type: "input_audio_buffer.speech_started" });
  await tick();
  ok(ws.sent.map((m) => JSON.parse(m)).some((m) => m.type === "response.cancel"), "interruption sends response.cancel");

  ws.serverMsg({ type: "response.done" });
  ws.serverMsg({ type: "response.output_audio_transcript.delta", delta: "Deuxième tour" });
  await tick();
  agents = doc.querySelectorAll(".msg.agent");
  ok(agents.length === 2 && agents[1].textContent!.includes("Deuxième tour"), "post-done delta starts a new bubble", String(agents.length));

  ws.serverMsg({ type: "conversation.item.input_audio_transcription.completed", transcript: "Salut, ça va?" });
  await tick();
  ws.serverMsg({ type: "conversation.item.input_audio_transcription.completed", transcript: "Salut, ça va?" });
  await tick();
  const users = doc.querySelectorAll(".msg.user");
  ok(users.length === 1 && users[0].textContent!.includes("Salut, ça va?"), "user transcript bubble", users[0]?.textContent ?? "none");

  ws.serverMsg({ type: "error", error: { message: "boom" } });
  await tick();
  ok(doc.getElementById("banner")!.className.includes("err"), "provider error shown in banner");

  FakeWorklet.last.port.onmessage({ data: new Float32Array(2048).fill(0.25) });
  await tick();
  const appends = ws.sent.map((m) => JSON.parse(m)).filter((m) => m.type === "input_audio_buffer.append");
  ok(appends.length === 1 && appends[0].audio.length > 4000, "mic chunks sent as base64 pcm16", String(appends[0]?.audio?.length));
  ok(doc.getElementById("inputLabel")!.textContent!.includes("-12 dB"), "call displays real input level");

  mic.click();
  await tick();
  ok(S.ends.length === 1 && S.ends[0].id === "sid-1" && typeof S.ends[0].durationSec === "number" && S.ends[0].userTurns === 1 && S.ends[0].agentTurns === 2, "count bubbles once across transcript fragments and repeated completions", JSON.stringify(S.ends));
  ok(pill().includes(FR.idle), "idle pill after hangup", pill());
  ok(doc.querySelectorAll("#calls tr").length === 2, "call log refreshed after hangup");

  ok(FakeWS.instances.some((socket:FakeWS)=>socket.url.includes("/api/call-presence")),"presence does not count as a voice connection");
  // repeat run
  S.session = { ...S.session, sessionId: "sid-2" };
  mic.click();
  await tick();
  const ws2 = FakeWS.providers[1];
  ws2.serverOpen();
  await tick();
  mic.click();
  await tick();
  ok(FakeWS.providers.length === 2 && S.ends.length === 2 && S.ends[1].id === "sid-2", "second call works, log consistent", JSON.stringify(S.ends.map((e) => e.id)));
}

/* ---------- case: session failure path ---------- */
resetState();
S.sessionStatus = 400;
S.session = { error: "missing_key" };
{
  const { win, doc, FakeWS } = boot("fr-CA");
  await runPage(doc, win);
  const mic = doc.getElementById("mic") as HTMLButtonElement;
  mic.click();
  await tick();
  ok(FakeWS.providers.length === 0, "failed session opens no WebSocket");
  ok(doc.getElementById("banner")!.textContent!.includes(FR.setup), "missing-key error maps to setup banner", doc.getElementById("banner")!.textContent!);
  ok(mic.disabled === false, "mic re-enabled after failure");
}

/* ---------- case: hands-free button (start, reconnect, stop) ---------- */
resetState();
{
  const { win, doc, FakeWS } = boot("fr-CA");
  await runPage(doc, win);
  const mic = doc.getElementById("mic") as HTMLButtonElement;
  const btnAuto = doc.getElementById("btn-auto") as HTMLButtonElement;
  ok(btnAuto.textContent === "Mains libres", "hands-free button labeled", btnAuto.textContent!);
  ok(mic.style.display !== "none", "mic visible when hands-free off");

  btnAuto.click();
  await tick();
  ok((S.sessionFetches || 0) === 1 && FakeWS.providers.length === 1, "hands-free click connects", String(S.sessionFetches) + "/" + String(FakeWS.providers.length));
  ok(btnAuto.textContent!.includes("Arrêter"), "button becomes stop", btnAuto.textContent!);
  const ws = FakeWS.providers[0];
  ws.serverOpen();
  await tick();
  ok(doc.getElementById("pill")!.textContent!.includes(FR.live), "live pill in hands-free");

  // provider-side drop -> silent reconnect
  S.session = { ...S.session, sessionId: "sid-hf2" };
  ws.close();
  await new Promise((r) => setTimeout(r, 1900));
  ok((S.sessionFetches || 0) === 2 && FakeWS.providers.length === 2, "hands-free reconnects after drop", String(S.sessionFetches) + "/" + String(FakeWS.providers.length));
  const ws2 = FakeWS.providers[1];
  ws2.serverOpen();
  await tick();

  // stop by button -> no reconnect, mic back
  btnAuto.click();
  await tick();
  ws2.close();
  await new Promise((r) => setTimeout(r, 1900));
  ok((S.sessionFetches || 0) === 2 && FakeWS.providers.length === 2, "stop button suppresses reconnect", String(S.sessionFetches) + "/" + String(FakeWS.providers.length));
  ok(S.captures===1&&S.stops===1,"explicit stop releases the original hands-free capture")
  ok(S.ends.map((e: any) => e.id).join(",") === "sid-1,sid-hf2", "both sessions closed in the log", JSON.stringify(S.ends.map((e: any) => e.id)));
  ok(btnAuto.textContent === "Mains libres" && mic.style.display !== "none", "UI back to idle state", btnAuto.textContent!);
}

// A preference change in another tab cannot transfer the authorized microphone.
resetState()
{
  const {win,doc,FakeWS}=boot("fr-CA")
  await runPage(doc,win)
  const button=doc.getElementById("btn-auto") as HTMLButtonElement
  button.click()
  await tick()
  const ws=FakeWS.providers[0]!
  ws.serverOpen()
  await tick()
  S.session={...S.session,provider:"openai"}
  ws.close()
  await new Promise(resolve=>setTimeout(resolve,1900))
  ok(S.sessionFetches===2&&S.expected==="xai"&&FakeWS.providers.length===1,
    "reconnection pins the original provider and opens no replacement socket on mismatch")
  ok(S.captures===1&&S.stops===1&&button.textContent==="Mains libres",
    "provider change releases the original microphone and requires a new gesture")
}

/* ---------- case: no auto-connect on load ---------- */
resetState();
{
  const { win, doc, FakeWS } = boot("fr-CA");
  await runPage(doc, win);
  await new Promise((r) => setTimeout(r, 1100));
  ok((S.sessionFetches || 0) === 0 && FakeWS.providers.length === 0, "no auto-connect on load", String(S.sessionFetches) + "/" + String(FakeWS.providers.length));
  ok(doc.getElementById("banner")!.textContent!.includes(FR.ready), "ready banner on load", doc.getElementById("banner")!.textContent!);
}

/* ---------- case: mic errors are told apart ---------- */
resetState();
S.micReject = "NotFoundError";
{
  const { win, doc, FakeWS } = boot("fr-CA");
  await runPage(doc, win);
  (doc.getElementById("mic") as HTMLButtonElement).click();
  await tick();
  ok(FakeWS.providers.length === 0 && doc.getElementById("banner")!.textContent!.includes(FR.micNone), "no mic device -> dedicated message", doc.getElementById("banner")!.textContent!);
  ok((doc.getElementById("mic") as HTMLButtonElement).disabled === false, "mic re-enabled after device error");
}
resetState();
S.micReject = "NotAllowedError";
{
  const { win, doc, FakeWS } = boot("fr-CA");
  await runPage(doc, win);
  (doc.getElementById("mic") as HTMLButtonElement).click();
  await tick();
  ok(FakeWS.providers.length === 0 && doc.getElementById("banner")!.textContent!.includes(FR.mic), "denied mic -> permission message", doc.getElementById("banner")!.textContent!);
  const retry = doc.getElementById("mic") as HTMLButtonElement;
  ok(!retry.disabled, "manual retry available after permission denial");
  S.micReject = null;
  retry.click();
  await tick();
  ok(S.sessionFetches === 2 && FakeWS.providers.length === 1, "retry after permission grant connects once without reload");
}

/* ---------- case: mobile path — worklet fails, ScriptProcessor fallback ---------- */
resetState();
S.workletFail = true;
{
  const { win, doc, FakeAC, FakeWS } = boot("fr-CA");
  await runPage(doc, win);
  (doc.getElementById("mic") as HTMLButtonElement).click();
  await tick();
  ok(FakeWS.providers.length === 1, "worklet failure falls back to ScriptProcessor and still connects", String(FakeWS.providers.length));
  ok(!doc.getElementById("banner")!.className.includes("err"), "no mic-blame banner on audio-pipeline failure", doc.getElementById("banner")!.textContent!);
  const ws = FakeWS.providers[0];
  ws.serverOpen();
  await tick();
  ok(doc.getElementById("pill")!.textContent!.includes(FR.live), "live pill on fallback path");
  FakeAC.lastSP.onaudioprocess({ inputBuffer: { getChannelData: () => new Float32Array(4096) } });
  await tick();
  const appends = ws.sent.map((m) => JSON.parse(m)).filter((m) => m.type === "input_audio_buffer.append");
  ok(appends.length === 1 && appends[0].audio.length > 4000, "ScriptProcessor mic frames reach the WebSocket", String(appends[0]?.audio?.length));
}

/* ---------- case: 48 kHz context is resampled to 24 kHz ---------- */
resetState();
S.ctxRate = 48000;
{
  const { win, doc, FakeWorklet, FakeWS } = boot("fr-CA");
  await runPage(doc, win);
  (doc.getElementById("mic") as HTMLButtonElement).click();
  await tick();
  const ws = FakeWS.providers[0];
  ws.serverOpen();
  await tick();
  FakeWorklet.last.port.onmessage({ data: new Float32Array(2048) });
  await tick();
  const appends = ws.sent.map((m) => JSON.parse(m)).filter((m) => m.type === "input_audio_buffer.append");
  ok(appends.length === 1 && appends[0].audio.length > 1000 && appends[0].audio.length < 4000, "48 kHz frames resampled down to 24 kHz before send", String(appends[0]?.audio?.length));
}

/* ---------- case: delegation loop (function call -> open-bot -> spoken result) ---------- */
resetState();
{
  const { win, doc, FakeWS } = boot("fr-CA");
  await runPage(doc, win);
  (doc.getElementById("mic") as HTMLButtonElement).click();
  await tick();
  const ws = FakeWS.providers[0];
  ws.serverOpen();
  await tick();

  ws.serverMsg({type:"input_audio_buffer.speech_started"})
  ws.serverMsg({type:"conversation.item.input_audio_transcription.completed",transcript:"Question"})
  ws.serverMsg({ type: "response.output_item.done", item: { type: "function_call", call_id: "call_1", name: "delegate_openbot", arguments: JSON.stringify({ task: "Quel temps demain à Montréal?" }) } });
  await new Promise((r) => setTimeout(r, 3400));
  ok(S.delegates.length === 1 && S.delegates[0].task === "Quel temps demain à Montréal?", "function call posts api/delegate with the task", JSON.stringify(S.delegates));
  const sys = doc.querySelectorAll(".msg.sys");
  ok(sys.length === 1 && sys[0].textContent!.includes("Demande · "), "delegation noted in transcript", sys[0]?.textContent ?? "none");
  const sent = ws.sent.map((m) => JSON.parse(m));
  const out = sent.find((m) => m.type === "conversation.item.create");
  ok(out && out.item.type === "function_call_output" && out.item.call_id === "call_1" && out.item.output === "PONG", "tool output sent back with the result", JSON.stringify(out));
  ok(sent.some((m) => m.type === "response.create"), "response.create triggered so the agent speaks the result");

  ws.serverMsg({type:"input_audio_buffer.speech_started"})
  ws.serverMsg({type:"conversation.item.input_audio_transcription.completed",transcript:"Question suivante"})
  ws.serverMsg({ type: "response.output_item.done", item: { type: "function_call", call_id: "call_2", name: "delegate_openbot", arguments: "{}" } });
  await tick();
  const outs = ws.sent.map((m) => JSON.parse(m)).filter((m) => m.type === "conversation.item.create");  const out2 = outs[outs.length - 1];
  ok(out2 && out2.item.call_id === "call_2" && /No task/i.test(out2.item.output), "empty task answered with an explicit tool output", JSON.stringify(out2));
}

resetState()
{
  const {win,doc,FakeWS}=boot("fr-CA")
  await runPage(doc,win)
  ;(doc.getElementById("mic") as HTMLButtonElement).click()
  await tick()
  const ws=FakeWS.providers[0]
  ws.serverOpen()
  await tick()
  let n=0
  async function turn(transcript:string,args?:object){
    ws.serverMsg({type:"input_audio_buffer.speech_started"})
    ws.serverMsg({type:"conversation.item.input_audio_transcription.completed",transcript})
    if(args)ws.serverMsg({type:"response.output_item.done",item:{type:"function_call",name:"delegate_openbot",call_id:"fast_"+(++n),arguments:JSON.stringify(args)}})
    else ws.serverMsg({type:"response.done",response:{status:"completed",output:[]}})
    await tick()
  }
  const navFr=await direct({sequence:0},{task:"DASH open automations",fr:true},undefined,()=>true,async()=>({status:"navigation",receipt:crypto.randomUUID(),destination:"automations",pick:false}))
  const navEn=await direct({sequence:0},{task:"DASH open automations",fr:false},undefined,()=>true,async()=>({status:"navigation",receipt:crypto.randomUUID(),destination:"automations",pick:false}))
  const need={done:true,ticket:"ticket",result:JSON.stringify({tag:"NEED_PARAMS",field:"ville"})}
  S.immediate.push(need,{done:true,result:"Temps clair",modal:"requested",replay:"demo"},
    {done:true,result:navFr!.result,navKey:"key",nav:navFr!.nav},
    {done:true,result:navEn!.result,navKey:"key2",nav:navEn!.nav},need,need)
  await turn("Météo demain",{task:"CARD weather use --- Météo demain"})
  await turn("Exampletown, sans animation",{parameter:"Exampletown",motion:false})
  ok(S.delegates[1]?.ticket==="ticket"&&S.delegates[1].parameter==="Exampletown"&&!S.delegates[1].task&&!S.delegates[1].spoken&&S.delegates[1].still,"immediate parameter-only continuation")
  await turn("Ouvre les automatisations",{task:"DASH open automations"})
  const jump=doc.getElementById("jump") as HTMLButtonElement
  const navOutFr=ws.sent.map((m:string)=>JSON.parse(m)).filter((m:any)=>m.item?.type==="function_call_output").at(-1)
  ok(!jump.hidden&&jump.textContent!.includes("Automatisations")&&!S.delegatePolls&&navOutFr?.item.output===navFr!.result,"native destination offered with production French response and no worker polling")
  jump.click()
  ok(!jump.disabled,"synthetic click cannot authorize navigation")
  await turn("Open automations",{task:"DASH open automations"})
  const navOutEn=ws.sent.map((m:string)=>JSON.parse(m)).filter((m:any)=>m.item?.type==="function_call_output").at(-1)
  ok(!jump.hidden&&navOutEn?.item.output===navEn!.result,"native destination offered with production English response")
  for(const phrase of ["Annule","Quel âge a la Terre"]){
    await turn("Météo",{task:"CARD weather use --- Météo"})
    await turn(phrase)
    const count=S.delegates.length
    await turn("Exampletown",{parameter:"Exampletown"})
    ok(S.delegates.length===count,"no use after cancellation or topic replacement",phrase)
  }
  for(const phrase of ["Exampletown, dans le navigateur","Exampletown, in the browser"]){
    S.immediate.push(need,{done:true,result:"Summary"})
    await turn("Météo",{task:"CARD weather use --- Météo"})
    await turn(phrase,{parameter:"Exampletown"})
    ok(S.delegates.at(-1)?.quiet===true&&!S.delegates.at(-1)?.task,"other destination suppresses native display",phrase)
  }
  ok(S.cancelled.length===2,"both pending operations cancelled on server")
  for(const [lang,phrase] of [["fr","Je voulais dire Newtown, dans le navigateur"],["en","I meant Newtown, in the browser"]]){
    S.immediate.push({done:true,result:"Newtown"})
    const task="CARD weather use --- "+phrase
    const direct=lang+"|Newtown|CA"
    await turn(phrase!,{task,direct,correction:true,destination:"other",display:false})
    const sent=S.delegates.at(-1)
    ok(sent?.task===task&&sent.direct===direct&&sent.correction&&sent.destination==="other"&&!sent.display,
      "alternate destination keeps corrected lookup slots")
  }
  for(const [lang,phrase,rewritten] of [["en","Change CAD to USD","CAD to USD"],["fr","Remplace CAD par USD","CAD vers USD"]] as const){
    S.immediate.push({done:true,result:"Please clarify"})
    await turn(phrase,{task:"CARD rates use --- "+rewritten,direct:lang+"|CAD|USD",spoken:rewritten})
    const sent=S.delegates.at(-1)
    ok(sent?.correction===true&&sent.spoken===phrase,"use the caller's edit despite rewritten tool arguments",lang)
  }
  const before=S.delegates.length
  await turn("Vérifie mon code d’accès",{task:"Vérifie ce code"})
  ok(S.delegates.length===before&&!doc.body.textContent?.includes("code d’accès"),"credential label withheld before delegation and transcript")
  S.immediate.push({done:true,result:"Recovery code"})
  await turn("Question publique",{task:"Question publique"})
  ok(!ws.sent.some((x:string)=>x.includes("Recovery code")),"protected output withheld from provider")
  for(const [task,value] of [["1 / 3",1/3],["CALC fois-fois 999999:999999:999999",999999**3]] as const){
    const result=String(Number(value.toPrecision(15)))
    S.immediate.push({done:true,result,modal:"requested"})
    await turn("Montre le calcul",{task})
    const last=ws.sent.map((m:string)=>JSON.parse(m)).filter((m:any)=>m.item?.type==="function_call_output").at(-1)
    ok(last?.item.output.includes(result),"verified calculation reaches speech at full precision")
  }
  for(const phrase of [...confidentialExamples,"Use "+"1".repeat(6)+" to sign in","Utilisez "+"1".repeat(6)+" pour vous connecter","Mes mots de passe : exemple"]){
    const count=S.delegates.length
    await turn(phrase,{task:phrase})
    ok(S.delegates.length===count,"no authentication task sent to a worker")
    S.immediate.push({done:true,result:phrase})
    await turn("Question publique",{task:"Question publique"})
    ok(!ws.sent.some((x:string)=>x.includes(phrase)),"no sign-in instructions forwarded to speech")
  }
  for(const task of ["1 / 3","Question publique"]){
    const value="8".repeat(16)
    S.immediate.push({done:true,result:value})
    await turn("Question",{task})
    ok(!ws.sent.some((x:string)=>x.includes(value)),"unverified long numbers cannot reach speech")
  }
  ws.close()
}
resetState()
{
  const {win,doc,FakeWS}=boot("fr-CA")
  await runPage(doc,win)
  const button=doc.getElementById("btn-auto") as HTMLButtonElement
  button.click()
  await tick()
  const timer=globalThis.setTimeout
  try{
    globalThis.setTimeout=((fn:any,delay:number,...args:any[])=>timer(fn,delay>=1500&&delay<=7500&&delay%1500===0?1:delay,...args)) as typeof setTimeout
    for(let i=0;i<6;i++){
      const socket=FakeWS.providers[i]
      if(!socket)break
      socket.serverOpen()
      await tick()
      socket.close()
      await tick()
    }
    ok(S.captures===1&&S.stops===1,"hands-free redials reuse one authorized capture and release it once",JSON.stringify([S.captures,S.stops]))
    ok(S.sessionFetches===6&&button.textContent==="Mains libres","short handshakes exhaust the five retry budget",String(S.sessionFetches))
  }finally{globalThis.setTimeout=timer}
}

// An ordinary relay result opens a native modal without waiting for dismissal.
resetState();
{
  const {win,doc,FakeWS}=boot("fr");
  const opened:any[]=[];
  (win as any).openbot={modal:{open:(spec:unknown)=>{opened.push(spec);return new Promise(()=>{})}}};
  await runPage(doc,win);
  (doc.getElementById("mic") as HTMLButtonElement).click();
  await tick();
  const ws=FakeWS.providers[0];
  ws.serverOpen();
  await tick();
  ws.serverMsg({type:"input_audio_buffer.speech_started"})
  ws.serverMsg({type:"conversation.item.input_audio_transcription.completed",transcript:"Affiche un exemple"})
  ws.serverMsg({type:"response.output_item.done",item:{type:"function_call",call_id:"show_1",name:"delegate_openbot",arguments:JSON.stringify({task:"Example",display:true})}});
  ws.serverMsg({type:"response.output_item.done",item:{type:"function_call",call_id:"show_1",name:"delegate_openbot",arguments:'{"task":"Example"}'}})
  ws.serverMsg({type:"response.output_item.done",item:{type:"function_call",call_id:"second",name:"delegate_openbot",arguments:'{"task":"Example"}'}})
  await new Promise(r=>setTimeout(r,650));
  ok(S.delegates[0]?.display===true && opened.length===0,"native request forwarded without a duplicate in the frame");
  ok(ws.sent.some((m:string)=>JSON.parse(m).item?.call_id==="show_1"),"speech continues while modal is open");
  ok(ws.sent.filter((m:string)=>JSON.parse(m).type==="response.create").length===1,"blocked duplicates do not trigger extra spoken responses")
  for(const transcript of ["Rouvre la modale","Show it again"]){
    ws.serverMsg({type:"input_audio_buffer.speech_started"})
    ws.serverMsg({type:"conversation.item.input_audio_transcription.completed",transcript})
    if(transcript.startsWith("Show"))ws.serverMsg({type:"response.output_item.done",item:{type:"function_call",call_id:"again",name:"delegate_openbot",arguments:'{"task":"Example"}'}})
    await tick()
  }
  ok(S.steps.filter((e:any)=>e.code==="reopen").length===2&&S.steps.every((e:any)=>Object.keys(e).sort().join(",")==="code,ref"),"repeat diagnostics do not contain voice content")
  ok(S.reopens===2&&S.delegates.length===1,"repeat with and without tool call opens once per turn, no new task")
  ws.serverMsg({type:"input_audio_buffer.speech_started"})
  ws.serverMsg({type:"conversation.item.input_audio_transcription.completed",transcript:"Montre-moi les prévisions de demain"})
  ws.serverMsg({type:"response.done"})
  const skipped=S.steps.at(-1)
  ok(skipped?.code==="no_tool"&&S.steps.some((e:any)=>e.code==="visual"&&e.ref===skipped.ref),"visual request without a tool call is identifiable")
  ws.serverMsg({type:"input_audio_buffer.speech_started"})
  ws.serverMsg({type:"response.created",response:{id:"prior"}})
  ws.serverMsg({type:"input_audio_buffer.speech_started",item_id:"new"})
  ws.serverMsg({type:"response.done",response:{id:"prior"}})
  ok(S.steps.at(-1)?.code==="speech","old response cannot mark new speech as missing tool")
  ws.serverMsg({type:"response.output_item.done",item:{type:"function_call",call_id:"early",name:"delegate_openbot",arguments:'{"task":"Example"}'}})
  ws.serverMsg({type:"conversation.item.input_audio_transcription.completed",item_id:"new",transcript:"Rouvre la modale"})
  await new Promise(resolve=>setTimeout(resolve,120))
  ok(S.reopens===3&&S.delegates.length===1,"late transcript reopens without running task")
  ws.serverMsg({type:"input_audio_buffer.speech_started"})
  S.delegateResult={title:"Example",source:"Test",rows:["A"],color:true,motion:false};
  for(const [destination,phrase] of [["voice","À voix haute seulement"],["other","Show me in the browser"]] as const){
    ws.serverMsg({type:"input_audio_buffer.speech_started"})
    ws.serverMsg({type:"conversation.item.input_audio_transcription.completed",transcript:phrase});
    ws.serverMsg({type:"response.output_item.done",item:{type:"function_call",call_id:destination,name:"delegate_openbot",arguments:JSON.stringify({task:"CARD weather use --- Example",display:true})}});
    await new Promise(r=>setTimeout(r,350));
    const sent=S.delegates.at(-1);
    ok(sent.destination===destination && sent.display===false && opened.length===0,"no modal for legacy card with destination "+destination);
    ok(ws.sent.some((m:string)=>{const item=JSON.parse(m).item;return item?.call_id===destination&&item.output==="PONG"}),"preserve spoken result for "+destination);
  }
}

// A premature replay tool must leave the slot available for the actual request.
resetState()
{
  const {win,doc,FakeWS}=boot("fr")
  await runPage(doc,win)
  ;(doc.getElementById("mic") as HTMLButtonElement).click()
  await tick()
  const ws=FakeWS.providers[0]!
  ws.serverOpen()
  await tick()
  ws.serverMsg({type:"input_audio_buffer.speech_started"})
  ws.serverMsg({type:"conversation.item.input_audio_transcription.completed",transcript:"Montre-moi une nouvelle liste"})
  ws.serverMsg({type:"response.output_item.done",item:{type:"function_call",call_id:"old",name:"reopen_voice_card",arguments:"{}"}})
  ws.serverMsg({type:"response.created",response:{id:"visual"}})
  const item={type:"function_call",call_id:"fresh",status:"completed",name:"delegate_openbot",arguments:JSON.stringify({task:"New list"})}
  const response={id:"visual",status:"completed",output:[item]}
  ws.serverMsg({type:"response.done",response})
  ws.serverMsg({type:"response.completed",response})
  ws.serverMsg({type:"response.output_item.done",item,response_id:"visual"})
  await new Promise(r=>setTimeout(r,350))
  ok(S.reopens===0&&S.delegates.length===1&&S.delegates[0]?.destination==="modal","a completed response recovers one missing tool event after a mistaken replay")
  ok(ws.sent.filter((m:string)=>JSON.parse(m).item?.call_id==="fresh").length===1,"mirrored tool has one result")
  ws.serverMsg({type:"input_audio_buffer.speech_started"})
  ws.serverMsg({type:"conversation.item.input_audio_transcription.completed",transcript:"Autre liste"})
  ws.serverMsg({type:"response.done",response:{status:"cancelled",output:[{...item,call_id:"cancelled"}]}})
  await tick()
  ok(S.delegates.length===1,"a cancelled completion never delegates")
}

// Only the result frame receives dismiss events. No microphone or call required.
resetState();
{
  const {win,doc,FakeWS}=boot("fr");
  let closed=0;
  (win as any).openbot={modal:{
    getData:async()=>({ref:"abcdef123456",title:"Example",source:"Test",rows:["A"],motion:false,color:false}),
    close:async()=>{closed++}
  }};
  await runPage(doc,win,true);
  const channel=FakeWS.instances.find((w:{url:string})=>w.url.endsWith("/api/card/events"));
  channel.serverOpen();
  channel.serverMsg({type:"unrelated"});
  ok(!closed,"ignore unrelated modal messages");
  ok(doc.getElementById("cardTitle")?.textContent==="Example"&&doc.querySelector(".resultRows li")?.textContent==="A"&&doc.querySelector("footer bdi")?.textContent==="Test","React modal renders title, list and source");
  channel.serverMsg({type:"dismiss-result"});
  channel.serverMsg({type:"dismiss-result"});
  await tick();
  ok(S.steps.some((e:any)=>e.ref==="abcdef123456"&&e.code==="loaded"),"mounted card reports a separate event for the request")
  ok(closed===1 && S.captures===0,"only the native result closes once without capturing audio");
}

// Voice hang-up returns to local standby without grabbing the microphone again.
resetState();
{
  const {win,doc,FakeAC,FakeWS}=boot("fr");
  let profile:unknown=null;
  let writes=0;
  (win as any).openbot={storage:{
    get:async()=>profile,
    set:async(_key:string,value:unknown)=>{profile=value;writes++},
    remove:async()=>{profile=null}
  }};
  await runPage(doc,win);
  const wake=doc.getElementById("wake") as HTMLButtonElement;
  wake.click();
  await tick();
  const feed=(count:number,tone=false)=>{
    const frame=Float32Array.from({length:512},(_,i)=>tone ? .14*Math.sin(.17*i) : 0);
    while(count--)FakeAC.lastSP.onaudioprocess({inputBuffer:{getChannelData:()=>frame}});
  };
  const phrase=()=>{feed(30,true);feed(30)};
  feed(24);phrase();
  ok(writes===0,"one sample never saves");
  phrase();
  await tick();
  ok(writes===1&&!!profile&&!doc.getElementById("saveWake"),"matching pair saves automatically");
  for(let turn=0;turn<4;turn++){
    phrase();
    await tick();
    const ws=FakeWS.providers[turn]!;
    ws.serverOpen();
    ws.serverMsg({type:"conversation.item.input_audio_transcription.completed",transcript:"Termine l’appel"});
    if(turn===1)ws.serverMsg({type:"error",error:{message:"provider failed"}});
    else if(turn===2)ws.close();
    else ws.serverMsg({type:"response.output_item.done",item:{type:"function_call",name:"end_call",call_id:"end"+turn,arguments:"{}"}});
    ok(ws.readyState===3&&S.ends[turn]?.userTurns===1,"voice hang-up closes provider and preserves turn count");
    const manual=turn===3;
    if(manual)wake.click();
    await new Promise(r=>setTimeout(r,900));
    ok(S.captures===1&&S.stops===Number(manual)&&doc.body.dataset.wake===(manual?"off":"listen")&&S.sessionFetches===turn+1,
      manual?"manual stop overrides pending standby":"local wake resumes with no provider reconnect");
  }
  wake.click();
  await tick();
  feed(24);
  ok(writes===1&&doc.body.dataset.wake==="listen","restored profile skips training without rewriting");
  wake.click();
  (doc.getElementById("forgetWake") as HTMLButtonElement).click();
  await tick();
  ok(!profile,"explicit erase removes saved profile");
  (doc.getElementById("tryWake") as HTMLButtonElement).click();
  await tick();
  feed(24);phrase();phrase();
  await tick();
  ok(!profile&&writes===1,"diagnostic never persists a profile");
  wake.click();
}

previousRoot?.unmount();
await tick()
ok(rejected.length===0,"no unhandled asynchronous failures across view changes",String(rejected.length))
console.log(`\nuitest: ${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
