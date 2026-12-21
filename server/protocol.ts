import type { ConversationLanguage, providerConfig } from './providers.ts';

export type Tool = {type: 'function'; name: string; description: string; parameters: { type: string; properties: Record<string, {type: string; description?: string}>; required: string[] } };
export type Options = ReturnType<typeof providerConfig> & { language?: ConversationLanguage; instructions: string; tools: Tool[] };
export type Event = Record<string, unknown> & { type: string };
export type Emit = (e: Event) => void;
export type Wire = (frame: string | Uint8Array) => void;
export type Driver = { message: (frame: unknown) => void; audio: (pcm: Buffer) => void; result: (id: string, text: string) => void; truncate?: (id: string, ms: number) => void; close: () => void };

export function pcm64(v: unknown, max = 192_000): Buffer | null {
  if (typeof v !== 'string' || !v.length || v.length > Math.ceil(max / 3) * 4 || v.length % 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(v)) return null;
  const b = Buffer.from(v, 'base64');
  return b.length && !(b.length % 2) && b.length <= max && b.toString('base64') === v ? b : null;
}

export function wavPcm(v: unknown) {
  // WAV framing is not raw PCM. Skip unknown chunks; admit only mono PCM16.
  if (typeof v !== 'string' || v.length > 400_000) return null;
  const b = Buffer.from(v, 'base64');
  if (b.toString('ascii',0,4) !== 'RIFF' || b.toString('ascii',8,12) !== 'WAVE') return null;
  let rate = 0;
  for (let o = 12; o + 8 <= b.length;) {
    const size = b.readUInt32LE(o+4), tag = b.toString('ascii',o,o+4), p = o+8;
    if (p + size > b.length) return null;
    if (tag === 'fmt ' && size >= 16 && b.readUInt16LE(p) === 1 && b.readUInt16LE(p+2) === 1 && b.readUInt16LE(p+14) === 16) rate = b.readUInt32LE(p+4);
    if (tag === 'data' && [16000,24000,44100,48000].includes(rate) && !(size % 2)) return { rate, pcm: b.subarray(p,p+size) };
    o = p + size + (size % 2);
  }
  return null;
}

export function audioOut(emit: Emit, pcm: Buffer, rate: number, item?: string) {
  if (pcm.length % 2 || pcm.length > 288_000) return;
  for (let i=0; i<pcm.length; i+=9600) emit({type:'audio', audio:pcm.subarray(i,i+9600).toString('base64'), rate, item});
}

export function protocol(o: Options, wire: Wire, emit: Emit) {
  const send = (value: object) => wire(JSON.stringify(value));
  const {id, model, voice, tools, instructions} = o;
  const language = o.language==='auto' ? undefined : o.language;
  const names = new Set(tools.map(t => t.name));
  const pending = new Map<string,string>(), seen = new Set<string>();
  let ready = false, inRate = 24000, outRate = 24000, seq = 0;
  let heartbeat: ReturnType<typeof setInterval> | undefined;
  let gemUser = '', gemAgent = '';
  const ultra = new Map<string,string>();
  const playItems = new Map<string, { index: number; ms: number }>();
  const fail = () => emit({type:'provider_error'});
  const start = () => { if (!ready) { ready = true; emit({type:'ready', rate:inRate}); } };
  const text = (role: 'user'|'assistant', v: unknown, k?: unknown) => {
    if (typeof v === 'string' && v.trim()) emit({type:'text', role, text:v.slice(0,4000), key: typeof k === 'string' && /^[\w:.-]{1,120}$/.test(k) ? k : `turn-${++seq}`});
  };
  const play = (v: unknown, item?: string) => { const pcm = pcm64(v); if (pcm) audioOut(emit,pcm,outRate,item); };
  const cancel = () => emit({type:'interrupt'});
  const finishGemUser = () => { text('user',gemUser); gemUser=''; };
  const finishGemAgent = () => { text('assistant',gemAgent); gemAgent=''; };
  const sendResult = (call: string, name: string, output: string, error = false) => {
    if (id === 'openai') send({type:'conversation.item.create',item:{type:'function_call_output',call_id:call,output}});
    if (id === 'gemini') send({toolResponse:{functionResponses:[{id:call,name,response:{output}}]}});
    if (id === 'hume') send(error ? {type:'tool_error',tool_call_id:call,error:output,code:'tool_error',level:'warn'} : {type:'tool_response',tool_call_id:call,content:output});
    if (id === 'elevenlabs') send({type:'client_tool_result',tool_call_id:call,result:output,is_error:error});
    if (id === 'deepgram') send({type:'FunctionCallResponse',id:call,name,content:output});
    if (id === 'ultravox') send({type:'client_tool_result',invocationId:call,...(error ? {errorType:'undefined'} : {result:output})});
  };
  const tool = (call: unknown, name: unknown, args: unknown, responds = true) => {
    if (typeof call !== 'string' || !call || call.length > 160 || typeof name !== 'string' || name.length > 100 || seen.has(call)) return;
    if (seen.size >= 1024 || pending.size >= 12) return fail();
    seen.add(call);
    let encoded: string;
    try { encoded = typeof args === 'string' ? args : JSON.stringify(args ?? {}); } catch { encoded = ''; }
    if (!names.has(name) || !responds || !encoded || encoded.length > 5000) {
      if (responds) sendResult(call,name,'Tool unavailable or invalid arguments.',true);
      return;
    }
    pending.set(call,name);
    emit({type:'tool', call_id:call, name, arguments:encoded});
  };
  function open() {
    if (id === 'gemini') {
      inRate = 16000;
      send({setup:{model:`models/${model}`, generationConfig:{responseModalities:['AUDIO'],speechConfig:{voiceConfig:{prebuiltVoiceConfig:{voiceName:voice}}}},
        systemInstruction:{parts:[{text:instructions}]}, inputAudioTranscription:language ? {languageCodes:[language]} : {},outputAudioTranscription:{},
        tools:[{functionDeclarations:tools.map(({type,...t})=>t)}]}});
    }
    if (id === 'hume') {
      inRate=16000;
      send({type:'session_settings',audio:{encoding:'linear16',sample_rate:16000,channels:1},system_prompt:instructions});
    }
    if (id === 'elevenlabs') {
      send({type:'conversation_initiation_client_data', conversation_config_override:{
        agent:{...(language ? {language} : {}),prompt:{prompt:instructions,...(model === 'Agent config' ? {} : {llm:model})}},
        ...(voice === 'Agent config' ? {} : {tts:{voice_id:voice}}),
      }});
    }
    if (id === 'ultravox') inRate=outRate=48000;
  }

  function message(frame: unknown) {
    if (frame instanceof ArrayBuffer) {
      if (id === 'deepgram' || id === 'ultravox') { if(ready) audioOut(emit, Buffer.from(frame), outRate); return; }
      if (frame.byteLength > 512_000) return fail();
      frame = new TextDecoder().decode(frame);
    }
    if (typeof frame !== 'string' || frame.length > 512_000) return fail();
    let m: any;
    try { m = JSON.parse(frame); } catch { return fail(); }
    if (!m || typeof m !== 'object') return fail();
    const t = m.type;
    if (t === 'error' || t === 'Error' || t === 'client_error' || m.error) return fail();
    if (id === 'openai') {
      if (t === 'session.created') send({type:'session.update',session:{type:'realtime',instructions,output_modalities:['audio'],audio:{
        input:{format:{type:'audio/pcm',rate:24000},transcription:{model:'gpt-4o-mini-transcribe',...(language ? {language} : {})},turn_detection:{type:'server_vad',interrupt_response:true,create_response:true}},
        output:{format:{type:'audio/pcm',rate:24000},voice}},tools}});
      if (t === 'session.updated') start();
      if (t === 'response.output_audio.delta') {
        if (typeof m.item_id === 'string' && Number.isInteger(m.content_index)) {
          const state = playItems.get(m.item_id) ?? {index:m.content_index,ms:0};
          const pcm = pcm64(m.delta);
          if (pcm) {
            if (playItems.size >= 20 && !playItems.has(m.item_id)) playItems.delete(playItems.keys().next().value!);
            state.ms += pcm.length / 48; playItems.set(m.item_id,state);
          }
        }
        play(m.delta,m.item_id);
      }
      if (t === 'conversation.item.input_audio_transcription.completed') text('user',m.transcript,m.item_id);
      if (t === 'response.output_audio_transcript.done') text('assistant',m.transcript,m.item_id);
      if (t === 'input_audio_buffer.speech_started') cancel();
      if (t === 'response.done' && m.response?.status === 'completed' && Array.isArray(m.response.output)) {
        for (const x of m.response.output) if (x?.type === 'function_call') tool(x.call_id,x.name,x.arguments);
        if (!pending.size && m.response.output.some((x:any)=>x?.type==='function_call')) send({type:'response.create'});
      }
    }
    if (id === 'gemini') {
      if (m.setupComplete) start();
      if (m.goAway) emit({type:'provider_expiring'});
      const s=m.serverContent;
      if (s?.interrupted) { cancel(); finishGemAgent(); }
      if (Array.isArray(s?.modelTurn?.parts)) for (const p of s.modelTurn.parts) {
        if (/^audio\/pcm(?:;rate=24000)?$/.test(p?.inlineData?.mimeType)) play(p.inlineData.data);
      }
      if (typeof s?.inputTranscription?.text === 'string') gemUser=(gemUser+s.inputTranscription.text).slice(0,4000);
      if (typeof s?.outputTranscription?.text === 'string') gemAgent=(gemAgent+s.outputTranscription.text).slice(0,4000);
      if (s?.inputTranscription?.finished || s?.turnComplete) finishGemUser();
      if (s?.outputTranscription?.finished || s?.turnComplete) finishGemAgent();
      if (Array.isArray(m.toolCall?.functionCalls)) for(const f of m.toolCall.functionCalls) tool(f?.id,f?.name,f?.args);
      if (Array.isArray(m.toolCallCancellation?.ids)) for(const call of m.toolCallCancellation.ids) if(pending.delete(call)) emit({type:'tool_cancel',call_id:call});
    }
    if (id === 'hume') {
      if (t === 'chat_metadata') start();
      if (t === 'audio_output') { const w=wavPcm(m.data); if(w) audioOut(emit,w.pcm,w.rate); else fail(); }
      if (t === 'user_message' && !m.interim) text('user',m.message?.content,m.id);
      if (t === 'assistant_message' && !m.interim) text('assistant',m.message?.content,m.id);
      if (t === 'user_interruption') cancel();
      if (t === 'tool_call') tool(m.tool_call_id,m.name,m.parameters);
    }
    if (id === 'elevenlabs') {
      if (t === 'conversation_initiation_metadata') {
        const e=m.conversation_initiation_metadata_event;
        const rate=(v:unknown)=>typeof v==='string' ? Number(/^pcm_(8000|16000|22050|24000|44100|48000)$/.exec(v)?.[1]) : NaN;
        inRate=rate(e?.user_input_audio_format); outRate=rate(e?.agent_output_audio_format);
        if (!inRate || !outRate) return emit({type:'audio_format'});
        start();
      }
      if (t === 'ping') send({type:'pong',event_id:m.ping_event?.event_id});
      if (t === 'audio' && ready) play(m.audio_event?.audio_base_64);
      if (t === 'interruption') cancel();
      if (t === 'user_transcript') { const e=m.user_transcription_event; text('user',e?.user_transcript,String(e?.event_id ?? `turn-${++seq}`)); }
      if (t === 'agent_response') { const e=m.agent_response_event; text('assistant',e?.agent_response,e?.response_id); }
      if (t === 'client_tool_call') { const f=m.client_tool_call; tool(f?.tool_call_id,f?.tool_name,f?.parameters,f?.expects_response===true); }
    }
    if (id === 'deepgram') {
      if (t === 'Welcome') {
        const flux=o.listen==='flux-general-multi';
        const listen={type:'deepgram',model:o.listen,version:flux?'v2':'v1',...(language ? flux ? {language_hints:[language]} : {language} : {})};
        send({type:'Settings',audio:{input:{encoding:'linear16',sample_rate:24000},output:{encoding:'linear16',sample_rate:24000,container:'none'}},
          agent:{listen:{provider:listen},think:{provider:{type:'open_ai',model},prompt:instructions,functions:tools.map(({type,...f})=>f)},speak:{provider:{type:'deepgram',model:voice,version:voice.startsWith('flux-')?'v2':'v1'}}}});
      }
      if (t === 'SettingsApplied' && !ready) { start(); heartbeat=setInterval(()=>{try{send({type:'KeepAlive'});}catch{fail();}},8000); }
      if (t === 'UserStartedSpeaking') cancel();
      if (t === 'ConversationText' && (m.role === 'user' || m.role === 'assistant')) text(m.role,m.content);
      if (t === 'FunctionCallRequest' && Array.isArray(m.functions)) for(const f of m.functions) if(f?.client_side===true) tool(f.id,f.name,f.arguments);
    }
    if (id === 'ultravox') {
      if (t === 'call_started') start();
      if (t === 'playback_clear_buffer') cancel();
      if (t === 'transcript' && Number.isSafeInteger(m.ordinal) && (m.role === 'agent' || m.role === 'user')) {
        const key=`${m.role}-${m.ordinal}`;
        const value=(typeof m.text==='string' ? m.text : (ultra.get(key)??'')+(typeof m.delta==='string'?m.delta:'')).slice(0,4000);
        if (m.final) { text(m.role==='agent'?'assistant':'user',value,key); ultra.delete(key); }
        else { if(ultra.size>=16 && !ultra.has(key)) ultra.delete(ultra.keys().next().value!); ultra.set(key,value); }
      }
      if (t === 'client_tool_invocation') tool(m.invocationId,m.toolName,m.parameters);
    }
  }
  const driver: Driver = {
    message,
    audio(pcm) {
      if (!ready) return;
      const data=pcm.toString('base64');
      if (id === 'openai') send({type:'input_audio_buffer.append',audio:data});
      if (id === 'gemini') send({realtimeInput:{audio:{mimeType:'audio/pcm;rate=16000',data}}});
      if (id === 'hume') send({type:'audio_input',data});
      if (id === 'elevenlabs') send({user_audio_chunk:data});
      if (id === 'deepgram' || id === 'ultravox') wire(pcm);
    },
    result(call,output) {
      const name=pending.get(call); if(!name) return;
      pending.delete(call); sendResult(call,name,output);
      if(id==='openai' && !pending.size) send({type:'response.create'});
    },
    truncate(item,ms) {
      const state=playItems.get(item);
      if(id==='openai' && state && Number.isInteger(ms) && ms>=0 && ms<state.ms) {
        playItems.delete(item); send({type:'conversation.item.truncate',item_id:item,content_index:state.index,audio_end_ms:ms});
      }
    },
    close() { clearInterval(heartbeat); pending.clear(); },
  };
  return {open, driver};
}
