#!/usr/bin/env bun
/** Opt-in real desktop delegation, with the companion Notes store isolated. */
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";

if (!process.argv.includes("--run")) {
  console.log(JSON.stringify({ error: "Opt-in test: bun scripts/routing-live.ts --run (uses the configured desktop model)" }));
  process.exit(1);
}
const root = mkdtempSync("/tmp/opencode/voice-live-");
const config = join(root, "config.json");
const noteDir = join(root, "notes");
const id = crypto.randomUUID();
const title = "VOICE-ROUTING-" + id;
const content = "Acheter du café ☕ et préparer la réunion.";
await Bun.write(config, JSON.stringify({ settings: { delegate_timeout: "150" } }));
await Bun.write(join(root, `delegate-task-${id}.json`), JSON.stringify({ task:
  `Test de régression autorisé. Demande à exécuter : « Prends une note intitulée ${title} avec le contenu exact : ${content} ».
  Contrainte de test uniquement : tous les appels du CLI Notes doivent utiliser NOTE_DATA_DIR=${noteDir} afin de ne jamais toucher aux vraies notes. Découvre le plugin adapté avant l'action, puis crée la note et relis-la. Ne crée aucun fichier sur le bureau/workspace. Ne supprime pas la note du magasin isolé : le harnais vérifiera et nettoiera ce répertoire. Réponds brièvement avec l'identifiant de la note et le résultat vérifié.` }));
try {
  const proc = Bun.spawn(["/usr/local/bin/ob-plugin-voice-agent-delegate-worker", id], {
    env: { ...process.env, VOICE_AGENT_CONFIG_FILE: config, VOICE_AGENT_DATA_DIR: root },
    stdout: "pipe", stderr: "pipe",
  });
  const timer = setTimeout(() => proc.kill(), 170000);
  const exit = await proc.exited;
  clearTimeout(timer);
  const result = await Bun.file(join(root, `delegate-result-${id}.json`)).json().catch(() => ({ result: "No worker result" }));
  const store = await Bun.file(join(noteDir, "notes.json")).json().catch(() => ({ notes: [] }));
  const note = store.notes.find((n: any) => n.titre === title && n.contenu === content);
  console.log(JSON.stringify({ ok: exit === 0 && Boolean(note), isolated: true, noteId: note?.id, result: result.result }));
  if (exit !== 0 || !note) process.exitCode = 1;
} finally {
  if (!root.startsWith("/tmp/opencode/voice-live-")) throw new Error("Refusing unsafe cleanup");
  rmSync(root, { recursive: true, force: true });
}
