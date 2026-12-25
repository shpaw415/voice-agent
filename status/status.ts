#!/usr/bin/env bun
/**
 * ob-plugin-voice-agent-status — report the Voice Agent configuration state.
 * Prints JSON only; never prints a key value.
 */
const PLUGIN_ID = process.env.OPEN_BOT_PLUGIN_ID || "voice-agent";

type Cfg = { settings?: Record<string, string>; vault?: Record<string, string> };
let cfg: Cfg = {};
try {
  cfg = JSON.parse(await Bun.file(`/home/agent/.config/open-bot/plugin-${PLUGIN_ID}.json`).text());
} catch {}

try {
  const dir = process.env.DATA_DIR || "/home/agent/.open-bot/pages-data/voice-agent";
  const {provider,voice,openai_voice,openai_model} = await Bun.file(dir+"/preferences.json").json();
  cfg.settings = {...cfg.settings,provider,voice,openai_voice,openai_model};
} catch {}

  function cleanKey(v: unknown): string {
    return String(typeof v === "object" && v ? ((v as any).apiKey || (v as any).secret || "") : v ?? "").replace(/\s+/g, "");
  }

function pick<T extends string>(value: unknown, choices: readonly T[]): T {
  return choices.find(item => item === value) ?? choices[0]!;
}

function resolveVoice({settings: s = {}, vault: v = {}}: Cfg) {
  const provider = pick(s.provider, ["xai", "openai"]);
  const open = provider === "openai";
  const voice = open ? pick(s.openai_voice, ["marin", "cedar", "alloy", "ash", "ballad", "coral", "echo", "sage", "shimmer", "verse"]) : pick(s.voice, ["eve", "altair", "ara", "atlas", "aurora", "carina", "castor", "celeste", "cosmo", "helios", "helix", "iris", "kepler", "leo", "liora", "lumen", "luna", "lux", "naksh", "orion", "perseus", "rex", "rigel", "sal", "sirius", "ursa", "zagan", "zenith"]);
  const model = open ? pick(s.openai_model, ["gpt-realtime", "gpt-realtime-mini"]) : "grok-voice-latest";
  const vaultSlug = provider + "-api-key";
  const legacy = open ? "" : cleanKey(s.xai_api_key);
  const local = cleanKey(v[vaultSlug]);
  const shared = cleanKey(v[provider]);
  const key = local || legacy || shared;
  const keySource = local ? "vault" : legacy ? "settings" : shared ? "shared:" + provider : "";
  return { provider, model, voice, key, keySource, vaultSlug, hasKey: Boolean(key) };
}

const {provider, model, voice, hasKey, keySource, vaultSlug} = resolveVoice(cfg);
console.log(JSON.stringify({plugin: PLUGIN_ID, provider, model, voice, hasKey, keySource,
  vaultSlug, sharedSlug: provider, hint: hasKey ? "Apps → Voice Agent" : "Settings → Extensions → Voice Agent → " + vaultSlug}));
