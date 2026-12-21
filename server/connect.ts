import type { Driver, Emit, Options, Wire } from './protocol.ts';
type Protocol = typeof import('./protocol.ts').protocol;
type Moshi = typeof import('./moshi.ts').moshi;

export async function providerJson(request: typeof fetch, url: URL, options: RequestInit, signal: AbortSignal) {
  const res=await request(url,{...options,signal:AbortSignal.any([signal,AbortSignal.timeout(8000)]),redirect:'error'});
  if (!res.ok || !res.body) { await res.body?.cancel(); throw Error('upstream_http'); }
  const reader=res.body.getReader(), parts=[];
  let total=0;
  try {
    for (;;) {
      const {done,value}=await reader.read(); if(done) break;
      total+=value.length; if(total>32768) throw Error('upstream_size'); parts.push(value);
    }
    return JSON.parse(Buffer.concat(parts).toString('utf8'));
  } finally { await reader.cancel().catch(()=>{}); }
}

export function signedSocket(value: unknown, provider: 'elevenlabs'|'ultravox') {
  if (typeof value!=='string' || value.length>4096 || /[\s\\#]/.test(value)) throw Error('upstream_url');
  const u=new URL(value);
  if(u.protocol!=='wss:' || u.port || u.username || u.password) throw Error('upstream_url');
  if(provider==='elevenlabs') {
    if(u.hostname!=='api.elevenlabs.io' || u.pathname!=='/v1/convai/conversation') throw Error('upstream_url');
  } else if(u.hostname!=='ultravox.ai' && !u.hostname.endsWith('.ultravox.ai')) throw Error('upstream_url');
  return u;
}

export async function target(o: Options, signal: AbortSignal, request: typeof fetch = fetch) {
  const headers: Record<string,string>={};
  let url: URL;
  switch (o.id) {
    case 'openai':
      url=new URL('wss://api.openai.com/v1/realtime'); url.searchParams.set('model',o.model);
      headers.Authorization=`Bearer ${o.key}`; break;
    case 'gemini': {
      const j=await providerJson(request,new URL('https://generativelanguage.googleapis.com/v1beta/auth_tokens'),{
        method:'POST',headers:{'content-type':'application/json','x-goog-api-key':o.key},body:'{"uses":1}',
      },signal);
      if(typeof j.name!=='string' || !j.name || j.name.length>4096 || /\s/.test(j.name)) throw Error('upstream_token');
      url=new URL('wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained');
      headers.Authorization=`Token ${j.name}`; break;
    }
    case 'hume':
      url=new URL('wss://api.hume.ai/v0/evi/chat'); url.searchParams.set('config_id',o.configId);
      headers['X-Hume-Api-Key']=o.key; break;
    case 'elevenlabs': {
      const endpoint=new URL('https://api.elevenlabs.io/v1/convai/conversation/get-signed-url');
      endpoint.searchParams.set('agent_id',o.configId); endpoint.searchParams.set('include_conversation_id','true');
      const j=await providerJson(request,endpoint,{headers:{'xi-api-key':o.key}},signal);
      url=signedSocket(j.signed_url,o.id); break;
    }
    case 'deepgram':
      url=new URL('wss://agent.deepgram.com/v1/agent/converse'); headers.Authorization=`Token ${o.key}`; break;
    case 'ultravox': {
      const selectedTools=o.tools.map(t=>({temporaryTool:{modelToolName:t.name,description:t.description,
        dynamicParameters:Object.entries(t.parameters.properties).map(([name,p])=>({name,location:'PARAMETER_LOCATION_BODY',
          schema:{type:p.type,description:p.description},required:t.parameters.required.includes(name)})),client:{},timeout:'30s'}}));
      const j=await providerJson(request,new URL('https://api.ultravox.ai/api/calls'),{
        method:'POST',headers:{'content-type':'application/json','X-API-Key':o.key},body:JSON.stringify({
          model:o.model,voice:o.voice,systemPrompt:o.instructions,...(o.language && o.language!=='auto' ? {languageHint:o.language} : {}), medium:{serverWebSocket:{inputSampleRate:48000,outputSampleRate:48000}},selectedTools,
          joinTimeout:'20s',maxDuration:'600s',
        }),
      },signal);
      url=signedSocket(j.joinUrl,o.id); break;
    }
    case 'moshi': if(o.moshiUrl) { url=o.moshiUrl; break; } else throw Error('missing_endpoint');
    default: throw Error('unknown_provider');
  }
  return {url,headers};
}

export async function connectSocket(o: Options, emit: Emit, signal: AbortSignal, protocol: Protocol, moshi: Moshi): Promise<Driver> {
  const {url,headers}=await target(o,signal);
  signal.throwIfAborted();
  const ws=new WebSocket(url,{headers});
  ws.binaryType='arraybuffer';
  const send: Wire=(data)=>{
    if(ws.readyState!==WebSocket.OPEN || ws.bufferedAmount>262144) throw Error('upstream_backpressure');
    ws.send(data);
  };
  const {open,driver}=o.id==='moshi' ? moshi(send,emit) : protocol(o,send,emit);
  let closed=false;
  const close=()=>{ if(closed)return; closed=true; driver.close(); ws.close(); signal.removeEventListener('abort',close); };
  signal.addEventListener('abort',close,{once:true});
  ws.onopen=()=>{if(!closed)try{open();}catch{emit({type:'provider_error'});}};
  ws.onmessage=(e)=>{if(!closed)try{driver.message(e.data);}catch{emit({type:'provider_error'});}};
  ws.onerror=()=>{if(!closed)emit({type:'provider_error'});};
  ws.onclose=()=>{if(!closed)emit({type:'disconnected'});close();};
  return {...driver,close};
}
