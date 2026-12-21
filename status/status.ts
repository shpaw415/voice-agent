#!/usr/bin/env bun
/**
 * ob-plugin-voice-agent-status — report the Voice Agent configuration state.
 * Prints JSON only; never prints a key value.
 */
const PLUGIN_ID = process.env.OPEN_BOT_PLUGIN_ID || "voice-agent";
import {existsSync} from 'node:fs';
const local=(name:string)=>new URL(`../server/${name}.ts`,import.meta.url);
const modulePath=(name:string)=>existsSync(local(name))?local(name).href:`/usr/local/bin/ob-plugin-${PLUGIN_ID}-${name}.ts`;
const {providers,providerConfig,isProvider}:typeof import('../server/providers.ts')=await import(modulePath('providers'));
const {hasNovaSdk,novaCredentials}:typeof import('../server/nova.ts')=await import(modulePath('nova'));
let cfg: import('../server/providers.ts').Config = {};
try {
  cfg = JSON.parse(await Bun.file(process.env.VOICE_AGENT_CONFIG_FILE || `/home/agent/.config/open-bot/plugin-${PLUGIN_ID}.json`).text());
} catch {}
const id=cfg.settings?.provider||'xai';
const states=Object.entries(providers).map(([name,p])=>{
  const c=providerConfig(cfg,name as import('../server/providers.ts').Provider);
  const issue=c.issue||(name==='nova'?(!hasNovaSdk()?'nova_sdk_missing':!novaCredentials(c.key)?'nova_credentials':''):'');
  return {provider:name,model:c.model,voice:c.voice,hasKey:!!c.key,keySource:c.keySource,issue,hint:p.hint};
});
const selected=isProvider(id)?states.find(p=>p.provider===id):{provider:null,issue:'unknown_provider'};
console.log(JSON.stringify({plugin:PLUGIN_ID,...selected,dashboard:'Dashboards → Voice Agent',liveVerified:false,providers:states},null,2));
