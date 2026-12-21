export const providers = {
  xai: { title: 'xAI Grok Voice', kind: 'native', models: ['grok-voice-latest'], voices: ['eve','ara','rex','sal','leo'], hint: 'xai-api-key / xai', resume: true },
  openai: { title: 'OpenAI Realtime', kind: 'native', models: ['gpt-realtime-2.1','gpt-realtime-2','gpt-realtime-mini'], voices: ['marin','cedar','alloy','ash','ballad','coral','echo','sage','shimmer','verse'], hint: 'voice-agent-openai / openai', resume: true },
  gemini: { title: 'Google Gemini Live', kind: 'native', models: ['gemini-3.8-live','gemini-3.8-live-extended-thinking'], voices: ['Kore','Puck','Aoede','Charon','Fenrir','Zephyr'], hint: 'voice-agent-gemini / google', resume: true },
  nova: { title: 'Amazon Nova Sonic (Bedrock)', kind: 'native', models: ['amazon.nova-2-sonic-v1:0','amazon.nova-sonic-v1:0'], voices: ['tiffany','matthew','amy','ambre','florian','lupe','carlos','lennart'], hint: 'AWS SDK, IAM + AWS region', resume: true },
  hume: { title: 'Hume EVI 3 (experimental)', kind: 'native', models: ['EVI 3 (config)'], voices: ['Config'], hint: 'voice-agent-hume + EVI 3 config ID; availability unverified', resume: true },
  moshi: { title: 'Kyutai Moshi (self-hosted)', kind: 'native', models: ['Server checkpoint'], voices: ['Server checkpoint'], hint: 'Dedicated Moshi /api/chat + FFmpeg (libopus)', resume: false },
  elevenlabs: { title: 'ElevenLabs Agents', kind: 'platform', models: ['Agent config','gpt-4.1-mini','gemini-2.5-flash'], voices: ['Agent config'], hint: 'voice-agent-elevenlabs + private Agent ID; enable prompt override', resume: true },
  deepgram: { title: 'Deepgram Voice Agent', kind: 'pipeline', models: ['gpt-4.1-mini','gpt-4.1'], voices: ['aura-2-thalia-en','aura-2-asteria-en','aura-2-celeste-es','flux-camille-fr','flux-janine-de'], hint: 'voice-agent-deepgram; listen model configurable', resume: true },
  ultravox: { title: 'Ultravox', kind: 'platform', models: ['ultravox-v0.7','ultravox-v0.6'], voices: ['Mark','Terrence'], hint: 'voice-agent-ultravox', resume: true },
} as const;

export type Provider = keyof typeof providers;
export type Config = { settings?: Record<string, string | boolean>; vault?: Record<string, unknown> };
export const isProvider = (id: unknown): id is Provider => typeof id === 'string' && Object.hasOwn(providers, id);
const clean = (value: unknown) => typeof value === 'string' ? value.trim() : '';
const key = (value: unknown) => clean(typeof value === 'object' && value ? (value as {apiKey?: unknown}).apiKey : value).replace(/\s+/g, '');
export const optionId = (s: unknown): s is string => typeof s === 'string' && /^[\w.: -]{1,100}$/.test(s) && !!s.trim();
export const opaqueId = (s: unknown): s is string => typeof s === 'string' && /^[\w-]{1,128}$/.test(s);

const languageNames = {en:'English',fr:'French',es:'Spanish',de:'German'} as const;
const languages = ['en','fr','es','de'] as const;
export type ConversationLanguage = 'auto' | typeof languages[number];
type LanguageProfile = { mode:'none'|'prompt'|'transcript'|'native'|'voice'|'hint'; choices:readonly ConversationLanguage[] };
const voiceLanguages: Readonly<Record<string, ConversationLanguage>> = {
  tiffany:'en', matthew:'en', amy:'en', ambre:'fr', florian:'fr', lupe:'es', carlos:'es', lennart:'de',
  'aura-2-thalia-en':'en', 'aura-2-asteria-en':'en', 'aura-2-celeste-es':'es', 'flux-camille-fr':'fr', 'flux-janine-de':'de',
  Mark:'en', Terrence:'en',
};

export function languageProfile(c: ReturnType<typeof providerConfig>): LanguageProfile {
  const p=providers[c.id];
  const knownModel=(p.models as readonly string[]).includes(c.model), knownVoice=(p.voices as readonly string[]).includes(c.voice);
  const none:LanguageProfile={mode:'none',choices:[]};
  if(!knownModel || !knownVoice)return none;
  switch(c.id){
    case 'xai': return {mode:'prompt',choices:languages};
    case 'openai': case 'gemini': return {mode:'transcript',choices:languages};
    case 'nova': return {mode:'voice',choices:c.model==='amazon.nova-2-sonic-v1:0' && ['tiffany','matthew'].includes(c.voice) ? languages : [voiceLanguages[c.voice]!]};
    case 'deepgram': return ['nova-3','flux-general-multi'].includes(c.listen) ? {mode:'native',choices:[voiceLanguages[c.voice]!]} : none;
    case 'elevenlabs': return c.elevenLanguages.length ? {mode:'native',choices:c.elevenLanguages} : none;
    case 'ultravox': return {mode:'hint',choices:[voiceLanguages[c.voice]!]};
    default: return none;
  }
}

export function selectConversationLanguage(c: ReturnType<typeof providerConfig>, choice: unknown): ConversationLanguage | null {
  if(choice===undefined || choice==='auto')return 'auto';
  return languageProfile(c).choices.includes(choice as ConversationLanguage) ? choice as ConversationLanguage : null;
}

export function conversationLanguageInstruction(language: ConversationLanguage) {
  return language==='auto' ? '' : `Conversation language explicitly selected by the caller: ${languageNames[language]}. Speak all replies and greetings in ${languageNames[language]}, overriding any default to match the caller's current speech or the saved conversation. Keep quoted text, proper names and delegated tasks faithful to their original wording.\n\n`;
}

export function providerConfig(cfg: Config, id: Provider, model?: string, voice?: string) {
  const s = cfg.settings ?? {}, v = cfg.vault ?? {}, p = providers[id];
  const privateSlug = id === 'xai' ? 'xai-api-key' : 'voice-agent-' + id;
  const shared = ({ xai:'xai', openai:'openai', gemini:'google' } as Partial<Record<Provider,string>>)[id];
  const legacy = id === 'xai' ? key(s.xai_api_key) : '';
  const own = key(v[privateSlug]), common = shared ? key(v[shared]) : '';
  const credentials = id==='moshi' ? '' : legacy || own || common;
  const keySource = legacy ? 'settings' : own ? 'vault' : common ? `shared:${shared}` : '';
  let issue = credentials ? '' : 'missing_key';
  const region = clean(s.aws_region) || 'us-east-1';
  if (id === 'nova') issue = !/^[a-z]{2}-(?:gov-)?[a-z]+-\d$/.test(region) ? 'aws_region' : '';
  if (id === 'moshi') issue = moshiEndpoint(s.moshi_url) ? Bun.which('ffmpeg') ? '' : 'moshi_codec_missing' : 'moshi_url_required';
  const configId = clean(id === 'hume' ? s.hume_config_id : id === 'elevenlabs' ? s.elevenlabs_agent_id : '');
  if (!issue && (id === 'hume' || id === 'elevenlabs') && !opaqueId(configId)) issue = 'missing_agent_config';
  return { id, key: credentials, keySource, issue, region, configId,
    model: model || (id === 'xai' ? clean(s.model) : '') || p.models[0],
    voice: voice || (id === 'xai' ? clean(s.voice) : '') || p.voices[0],
    moshiUrl: id === 'moshi' ? moshiEndpoint(s.moshi_url) : null,
    listen: clean(s.deepgram_listen) || 'nova-3',
    elevenLanguages: id==='elevenlabs' ? languages.filter(l=>clean(s.elevenlabs_languages).slice(0,64).split(',').map(v=>v.trim()).includes(l)) : [],
    preconfiguredTools: id === 'hume' ? s.hume_tools === 'true' || s.hume_tools === true : id === 'elevenlabs' && (s.elevenlabs_tools === 'true' || s.elevenlabs_tools === true),
  };
}

export function moshiEndpoint(raw: unknown): URL | null {
  if (typeof raw !== 'string' || !raw || raw.length > 250 || /[\s\\#?@%]/.test(raw)) return null;
  try {
    const u = new URL(raw);
    const loopback = u.hostname === '127.0.0.1' || u.hostname === '[::1]';
    if (u.pathname !== '/api/chat' || u.username || u.password || !u.hostname) return null;
    if (u.protocol !== 'wss:' && !(u.protocol === 'ws:' && loopback && u.port)) return null;
    return u;
  } catch { return null; }
}
