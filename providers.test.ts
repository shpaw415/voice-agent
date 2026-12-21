import {expect,test} from 'bun:test';
import type {Provider} from './server/providers.ts';
import type {Event,Options} from './server/protocol.ts';
const installed=process.env.VOICE_AGENT_TEST_INSTALLED==='1';
const mod=(id:string)=>installed?`/usr/local/bin/ob-plugin-voice-agent-${id}.ts`:`./server/${id}.ts`;
const {providers,providerConfig,moshiEndpoint,languageProfile,selectConversationLanguage,conversationLanguageInstruction}:typeof import('./server/providers.ts')=await import(mod('providers'));
const {protocol,pcm64,audioOut}:typeof import('./server/protocol.ts')=await import(mod('protocol'));
const {target,signedSocket,connectSocket}:typeof import('./server/connect.ts')=await import(mod('connect'));
const {novaProtocol,novaCredentials}:typeof import('./server/nova.ts')=await import(mod('nova'));
const {moshi}:typeof import('./server/moshi.ts')=await import(mod('moshi'));
const {voiceRelay}:typeof import('./server/relay.ts')=await import(mod('relay'));
const pcm=Buffer.of(1,2,3,4), data=pcm.toString('base64');
const args={task:'Fixture only'};
const opts=(id:Provider):Options=>({...providerConfig({settings:{hume_config_id:'config_fixture',elevenlabs_agent_id:'agent_fixture'},vault:{['voice-agent-'+id]:{apiKey:'fixture-key'}}},id),instructions:'Synthetic system prompt',tools:[{type:'function',name:'delegate_openbot',description:'Fixture',parameters:{type:'object',properties:{task:{type:'string'}},required:['task']}}]});
const array=(b:Buffer)=>Uint8Array.from(b).buffer;
function fixture(id:Provider,patch:Partial<Options>={}){
  const sent:any[]=[], events:Event[]=[];
  const {open,driver}=protocol({...opts(id),...patch},x=>sent.push(typeof x==='string'?JSON.parse(x):Buffer.from(x)),e=>events.push(e));
  open();
  return {driver,sent,events,recv:(x:object)=>driver.message(JSON.stringify(x))};
}
const event=(f:ReturnType<typeof fixture>,type:string)=>f.events.find(e=>e.type===type);

test('conversation language is opt-in, filtered by model, voice and saved provider settings',()=>{
  expect(selectConversationLanguage(opts('xai'),undefined)).toBe('auto');
  expect(languageProfile(opts('xai'))).toEqual({mode:'prompt',choices:['en','fr','es','de']});
  expect(selectConversationLanguage(opts('xai'),'fr')).toBe('fr');
  expect(selectConversationLanguage(opts('xai'),['fr'])).toBeNull();
  expect(selectConversationLanguage({...opts('xai'),model:'unknown'},'fr')).toBeNull();
  for(const id of ['hume','moshi'] as const)expect(selectConversationLanguage(opts(id),'fr')).toBeNull();
  expect(selectConversationLanguage(opts('nova'),'fr')).toBe('fr');
  expect(selectConversationLanguage({...opts('nova'),model:'amazon.nova-sonic-v1:0'},'fr')).toBeNull();
  expect(selectConversationLanguage({...opts('nova'),model:'amazon.nova-sonic-v1:0',voice:'ambre'},'fr')).toBe('fr');
  expect(selectConversationLanguage(opts('deepgram'),'fr')).toBeNull();
  expect(selectConversationLanguage({...opts('deepgram'),voice:'flux-camille-fr'},'fr')).toBe('fr');
  expect(selectConversationLanguage(opts('elevenlabs'),'fr')).toBeNull();
  expect(languageProfile(providerConfig({settings:{elevenlabs_languages:'fr, wrong, en, fr'}},'elevenlabs')).choices).toEqual(['en','fr']);
  expect(conversationLanguageInstruction('auto')).toBe('');
  expect(conversationLanguageInstruction('fr')).toContain('Speak all replies and greetings in French');
});

test('wire languages use provider-native fields or hints, with no override in Automatic',async()=>{
  const openai=fixture('openai',{language:'fr'}); openai.recv({type:'session.created'});
  expect(openai.sent[0].session.audio.input.transcription.language).toBe('fr');
  const automatic=fixture('openai',{language:'auto'}); automatic.recv({type:'session.created'});
  expect(automatic.sent[0].session.audio.input.transcription).not.toHaveProperty('language');
  const gemini=fixture('gemini',{language:'de'});
  expect(gemini.sent[0].setup.inputAudioTranscription).toEqual({languageCodes:['de']});
  expect(gemini.sent[0].setup.generationConfig.speechConfig).not.toHaveProperty('languageCode');
  expect(fixture('elevenlabs',{language:'es'}).sent[0].conversation_config_override.agent.language).toBe('es');
  expect(fixture('elevenlabs',{language:'auto'}).sent[0].conversation_config_override.agent).not.toHaveProperty('language');
  const flux=fixture('deepgram',{listen:'flux-general-multi',voice:'flux-camille-fr',language:'fr'}); flux.recv({type:'Welcome'});
  expect(flux.sent[0].agent.listen.provider).toMatchObject({version:'v2',language_hints:['fr']});
  expect(flux.sent[0].agent.listen.provider).not.toHaveProperty('language');
  expect(flux.sent[0].agent.speak.provider).toMatchObject({model:'flux-camille-fr',version:'v2'});
  const nova=fixture('deepgram',{language:'es',voice:'aura-2-celeste-es'}); nova.recv({type:'Welcome'});
  expect(nova.sent[0].agent.listen.provider).toMatchObject({version:'v1',language:'es'});
  expect(nova.sent[0].agent.speak.provider).toMatchObject({version:'v1',model:'aura-2-celeste-es'});
  for(const language of ['en','auto'] as const) await target({...opts('ultravox'),language},new AbortController().signal,(async(_u:URL,o:RequestInit)=>{
    expect(JSON.parse(String(o.body)).languageHint).toBe(language==='auto'?undefined:language);
    return Response.json({joinUrl:'wss://socket.ultravox.ai/fixture'});
  }) as typeof fetch);
});

test('OpenAI GA readiness, microphone, transcripts, truncation and completed functions',()=>{
  const f=fixture('openai'); f.driver.audio(pcm);expect(f.sent).toHaveLength(0);
  f.recv({type:'session.created'});
  expect(f.sent[0].session.audio.input.format).toEqual({type:'audio/pcm',rate:24000});
  expect(f.sent[0].session.audio.input.transcription.model).toBe('gpt-4o-mini-transcribe');
  f.recv({type:'session.updated'}); f.driver.audio(pcm);
  expect(f.sent.at(-1)).toEqual({type:'input_audio_buffer.append',audio:data});
  f.recv({type:'response.output_audio.delta',item_id:'item',content_index:0,delta:Buffer.alloc(4800).toString('base64')});
  f.recv({type:'input_audio_buffer.speech_started'}); f.driver.truncate?.('item',32);
  expect(f.sent.at(-1)).toEqual({type:'conversation.item.truncate',item_id:'item',content_index:0,audio_end_ms:32});
  expect(event(f,'interrupt')).toBeDefined();
  f.recv({type:'conversation.item.input_audio_transcription.completed',transcript:'Bonjour',item_id:'speech'});
  f.recv({type:'response.output_audio_transcript.done',transcript:'Allô',item_id:'item'});
  expect(f.events.filter(e=>e.type==='text').map(e=>e.text)).toEqual(['Bonjour','Allô']);
  f.recv({type:'response.done',response:{status:'completed',output:[{type:'function_call',call_id:'tool1',name:'delegate_openbot',arguments:JSON.stringify(args)}]}});
  expect(event(f,'tool')?.call_id).toBe('tool1'); f.driver.result('tool1','done');
  expect(f.sent.slice(-2)).toEqual([{type:'conversation.item.create',item:{type:'function_call_output',call_id:'tool1',output:'done'}},{type:'response.create'}]);
});

test('Gemini duplex audio, transcription consolidation, interruption, tool result and cancellation',()=>{
  const f=fixture('gemini');expect(f.sent[0].setup.generationConfig.responseModalities).toEqual(['AUDIO']);
  expect(f.sent[0].setup.inputAudioTranscription).toEqual({});
  f.recv({setupComplete:{}}); f.driver.audio(pcm);expect(event(f,'ready')?.rate).toBe(16000);
  expect(f.sent.at(-1).realtimeInput.audio).toEqual({mimeType:'audio/pcm;rate=16000',data});
  f.recv({serverContent:{inputTranscription:{text:'salut'},outputTranscription:{text:'bon'}}});
  f.recv({serverContent:{turnComplete:true,outputTranscription:{text:'jour'},modelTurn:{parts:[{inlineData:{mimeType:'audio/pcm;rate=24000',data}}]}}});
  expect(f.events.filter(e=>e.type==='text').map(e=>e.text)).toEqual(['salut','bonjour']);expect(event(f,'audio')?.rate).toBe(24000);
  f.recv({serverContent:{interrupted:true}});expect(event(f,'interrupt')).toBeDefined();
  f.recv({toolCall:{functionCalls:[{id:'c1',name:'delegate_openbot',args},{id:'c2',name:'delegate_openbot',args}]}});
  f.recv({toolCallCancellation:{ids:['c1']}});f.driver.result('c1','ignored');f.driver.result('c2','ok');
  expect(event(f,'tool_cancel')?.call_id).toBe('c1');expect(f.sent.at(-1).toolResponse.functionResponses).toEqual([{id:'c2',name:'delegate_openbot',response:{output:'ok'}}]);
});

test('Hume PCM input, WAV output, messages and configured tools',()=>{
  const f=fixture('hume');expect(f.sent[0]).toHaveProperty('audio.sample_rate',16000);
  const w=Buffer.alloc(44+pcm.length);w.write('RIFF');w.writeUInt32LE(w.length-8,4);w.write('WAVEfmt ',8);w.writeUInt32LE(16,16);w.writeUInt16LE(1,20);w.writeUInt16LE(1,22);w.writeUInt32LE(48000,24);w.writeUInt16LE(16,34);w.write('data',36);w.writeUInt32LE(pcm.length,40);pcm.copy(w,44);
  f.recv({type:'chat_metadata'}); f.driver.audio(pcm);
  expect(f.sent.at(-1)).toEqual({type:'audio_input',data});
  f.recv({type:'audio_output',data:w.toString('base64')});expect(event(f,'audio')).toEqual({type:'audio',audio:data,rate:48000,item:undefined});
  f.recv({type:'user_message',message:{content:'Salut'}});expect(event(f,'text')?.text).toBe('Salut');
  f.recv({type:'user_interruption'});expect(event(f,'interrupt')).toBeDefined();
  f.recv({type:'tool_call',name:'delegate_openbot',tool_call_id:'id1',parameters:JSON.stringify(args)});f.driver.result('id1','ok');
  expect(event(f,'tool')).toBeDefined();expect(f.sent.at(-1)).toEqual({type:'tool_response',tool_call_id:'id1',content:'ok'});
});

test('ElevenLabs signed session uses announced PCM rates, keepalive and configured tools',()=>{
  const f=fixture('elevenlabs');expect(f.sent[0].conversation_config_override.agent.prompt.prompt).toBe('Synthetic system prompt');
  f.recv({type:'conversation_initiation_metadata',conversation_initiation_metadata_event:{user_input_audio_format:'pcm_16000',agent_output_audio_format:'pcm_22050'}});
  expect(event(f,'ready')?.rate).toBe(16000); f.driver.audio(pcm);expect(f.sent.at(-1)).toEqual({user_audio_chunk:data});
  f.recv({type:'audio',audio_event:{audio_base_64:data}});expect(event(f,'audio')?.rate).toBe(22050);
  f.recv({type:'ping',ping_event:{event_id:12}});expect(f.sent.at(-1)).toEqual({type:'pong',event_id:12});
  f.recv({type:'user_transcript',user_transcription_event:{user_transcript:'Fictif',event_id:1}});
  f.recv({type:'agent_response',agent_response_event:{agent_response:'D’accord',response_id:'response'}});
  expect(f.events.filter(e=>e.type==='text').map(e=>e.role)).toEqual(['user','assistant']);
  f.recv({type:'interruption'});expect(event(f,'interrupt')).toBeDefined();
  f.recv({type:'client_tool_call',client_tool_call:{tool_name:'delegate_openbot',tool_call_id:'id1',expects_response:true,parameters:args}});
  f.driver.result('id1','ok');expect(f.sent.at(-1)).toEqual({type:'client_tool_result',tool_call_id:'id1',result:'ok',is_error:false});
  const invalid=fixture('elevenlabs');invalid.recv({type:'conversation_initiation_metadata',conversation_initiation_metadata_event:{user_input_audio_format:'ulaw_8000',agent_output_audio_format:'pcm_16000'}});
  expect(event(invalid,'audio_format')).toBeDefined();expect(event(invalid,'ready')).toBeUndefined();
});

test('Deepgram binary PCM and client-only functions',()=>{
  const f=fixture('deepgram');try{
    f.recv({type:'Welcome'});expect(f.sent[0].agent.think.provider.type).toBe('open_ai');
    expect(f.sent[0].audio.output.container).toBe('none');f.driver.audio(pcm);expect(f.sent).toHaveLength(1);
    f.recv({type:'SettingsApplied'});f.driver.audio(pcm);expect(f.sent.at(-1)).toEqual(pcm);
    f.driver.message(array(pcm));expect(event(f,'audio')?.audio).toBe(data);
    f.recv({type:'ConversationText',role:'assistant',content:'Test'});expect(event(f,'text')?.text).toBe('Test');
    f.recv({type:'UserStartedSpeaking'});expect(event(f,'interrupt')).toBeDefined();
    f.recv({type:'FunctionCallRequest',functions:[{id:'ignored',name:'delegate_openbot',arguments:'{}',client_side:false},{id:'id1',name:'delegate_openbot',arguments:'{}',client_side:true}]});
    expect(f.events.filter(e=>e.type==='tool')).toHaveLength(1);f.driver.result('id1','ok');
    expect(f.sent.at(-1)).toEqual({type:'FunctionCallResponse',id:'id1',name:'delegate_openbot',content:'ok'});
  }finally{f.driver.close();}
});

test('Ultravox binary media, final/delta text and client tool round trip',()=>{
  const f=fixture('ultravox');f.recv({type:'call_started'});expect(event(f,'ready')?.rate).toBe(48000);
  f.driver.audio(pcm);expect(f.sent.at(-1)).toEqual(pcm);f.driver.message(array(pcm));expect(event(f,'audio')?.rate).toBe(48000);
  f.recv({type:'transcript',role:'agent',ordinal:0,delta:'sal',final:false});f.recv({type:'transcript',role:'agent',ordinal:0,delta:'ut',final:true});
  expect(event(f,'text')?.text).toBe('salut');f.recv({type:'playback_clear_buffer'});expect(event(f,'interrupt')).toBeDefined();
  f.recv({type:'client_tool_invocation',invocationId:'id1',toolName:'delegate_openbot',parameters:args});
  expect(event(f,'tool')?.arguments).toBe(JSON.stringify(args));f.driver.result('id1','ok');expect(f.sent.at(-1)).toEqual({type:'client_tool_result',invocationId:'id1',result:'ok'});
});

test('AWS ordered bidirectional lifecycle, final transcript, tool blocks and interruption',async()=>{
  const events:Event[]=[];const {stream,driver}=novaProtocol(opts('nova'),e=>events.push(e),audioOut);
  const s=stream();const next=async()=>JSON.parse(Buffer.from((await s.next()).value!.chunk.bytes).toString()).event;
  const start=[];for(let i=0;i<6;i++)start.push(await next());
  expect(start.map(x=>Object.keys(x)[0])).toEqual(['sessionStart','promptStart','contentStart','textInput','contentEnd','contentStart']);
  expect(start[1].promptStart.audioOutputConfiguration.sampleRateHertz).toBe(24000);
  driver.audio(pcm);expect((await next()).audioInput).toMatchObject({contentName:start[5].contentStart.contentName,content:data});
  const recv=(event:object)=>driver.message(Buffer.from(JSON.stringify({event})));
  recv({contentStart:{contentId:'c',role:'USER',additionalModelFields:'{"generationStage":"FINAL"}'}});
  recv({textOutput:{contentId:'c',content:'fixture'}});recv({contentEnd:{contentId:'c'}});
  recv({audioOutput:{content:data}});recv({textOutput:{content:'{"interrupted":true}'}});
  recv({contentStart:{contentId:'t',role:'TOOL'}});recv({toolUse:{contentId:'t',toolUseId:'id',toolName:'delegate_openbot',content:'{}'}});recv({contentEnd:{contentId:'t',stopReason:'TOOL_USE'}});
  expect(events.map(x=>x.type)).toEqual(['text','audio','interrupt','tool']);driver.result('id','ok');
  expect((await next()).contentStart.toolResultInputConfiguration.toolUseId).toBe('id');expect((await next()).toolResult.content).toBe('{"output":"ok"}');await next();
  driver.close();expect((await next()).contentEnd).toBeDefined();expect((await next()).promptEnd).toBeDefined();expect((await next()).sessionEnd).toEqual({});expect((await s.next()).done).toBe(true);
  expect(novaCredentials('{"accessKeyId":"temporary-key","secretAccessKey":"fixture-secret"}')).toBeNull();
});

test('Moshi real FFmpeg Ogg Opus roundtrip with local WebSocket fixture, without a checkpoint',async()=>{
  let pages=0;
  const upstream=Bun.serve({hostname:'127.0.0.1',port:0,fetch(r,s){return s.upgrade(r)?undefined:new Response(null,{status:400});},websocket:{
    open(ws){ws.send(Buffer.of(0));ws.send(Buffer.concat([Buffer.of(2),Buffer.from(' salut')]));},
    message(ws,b){if(typeof b!=='string' && b[0]===1){expect(b.subarray(1,5).toString()).toBe('OggS');pages++;ws.send(b);}},
  }});
  const signal=new AbortController(), events:Event[]=[];
  try {
    const driver=await connectSocket({...opts('moshi'),moshiUrl:new URL(`ws://127.0.0.1:${upstream.port}/api/chat`)},e=>events.push(e),signal.signal,protocol,moshi);
    for(let i=0;i<100 && !events.length;i++)await Bun.sleep(10);
    expect(events[0]).toEqual({type:'ready',rate:24000});
    const samples=Buffer.alloc(1920);
    for(let i=0;i<960;i++)samples.writeInt16LE(Math.round(6000*Math.sin(i*2*Math.PI/60)),i*2);
    for(let i=0;i<55;i++){driver.audio(samples);await Bun.sleep(20);}
    for(let i=0;i<50 && !events.some(e=>e.type==='audio');i++)await Bun.sleep(20);
    expect(pages).toBeGreaterThan(3);
    expect(events.some(e=>e.type==='audio' && pcm64(e.audio)?.some(b=>b!==0))).toBe(true);
    expect(events.find(e=>e.type==='text')?.text).toContain('salut');
    expect(events.some(e=>e.type==='provider_error')).toBe(false);
  }finally{signal.abort();upstream.stop(true);}
},6000);

test('disk config, safe URL policies, split provisioning auth and no fallback',async()=>{
  expect(Object.keys(providers)).toHaveLength(9);
  expect(providerConfig({vault:{google:{apiKey:'fixture',baseUrl:'https://ignored.invalid'}}},'gemini').keySource).toBe('shared:google');
  expect(providerConfig({vault:{xai:{apiKey:'fixture'}}},'openai').issue).toBe('missing_key');
  for(const s of ['ws://example.invalid/api/chat','wss://a@b.example/api/chat','wss://example.invalid/api/chat?token=x','wss://example.invalid/../other','file:///api/chat'])expect(moshiEndpoint(s)).toBeNull();
  for(const u of ['wss://api.elevenlabs.io.example.invalid/v1/convai/conversation','wss://api.elevenlabs.io:444/v1/convai/conversation','wss://fixture@api.elevenlabs.io/v1/convai/conversation'])expect(()=>signedSocket(u,'elevenlabs')).toThrow();
  expect(()=>signedSocket('wss://127.0.0.1/api/chat','ultravox')).toThrow();
  const signal=new AbortController().signal;
  for(const [id,reply,origin,keyHeader] of [
    ['gemini',{name:'fixture-token'},'generativelanguage.googleapis.com','x-goog-api-key'],
    ['elevenlabs',{signed_url:'wss://api.elevenlabs.io/v1/convai/conversation?sig=fixture'},'api.elevenlabs.io','xi-api-key'],
    ['ultravox',{joinUrl:'wss://socket.ultravox.ai/fixture'},'api.ultravox.ai','X-API-Key'],
  ] as const){
    const x=await target(opts(id),signal,(async(u:URL,o:RequestInit)=>{
      expect(u.hostname).toBe(origin);expect(o.redirect).toBe('error');expect(new Headers(o.headers).get(keyHeader)).toBe('fixture-key');
      if(id==='ultravox')expect(JSON.parse(String(o.body)).selectedTools[0].temporaryTool.client).toEqual({});
      return Response.json(reply);
    }) as typeof fetch);
    expect(x.url.href).not.toContain('fixture-key');expect(JSON.stringify(x.headers)).not.toContain('fixture-key');
  }
  for(const id of ['openai','deepgram','hume'] as const){const x=await target(opts(id),signal);expect(Object.values(x.headers)[0]).toContain('fixture-key');expect(x.url.href).not.toContain('fixture-key');}
  await expect(target(opts('gemini'),signal,(async()=>new Response('fixture-secret',{status:401})) as typeof fetch)).rejects.toThrow('upstream_http');
});

test('relay bounds, causal order, restart, audio queue drop on interrupt and explicit cleanup',async()=>{
  let emit!:(e:Event)=>void, connected=0, closed=0;const ended:string[]=[];
  const relay=voiceRelay(async(_o,e)=>{emit=e;connected++;return {message(){},audio(b){e({type:'audio',audio:b.toString('base64')});},result(){},close(){closed++;}};},pcm64,id=>ended.push(id));
  expect(relay.reserve('a',opts('openai'))).toBe(true);expect(relay.reserve('b',opts('gemini'))).toBe(true);expect(relay.reserve('c',opts('deepgram'))).toBe(false);expect(connected).toBe(0);
  expect(relay.exchange('a',{seq:1}).status).toBe(409);expect(relay.exchange('a',{seq:0,audio:data}).status).toBe(409);
  expect(relay.exchange('a',{seq:0}).status).toBe(200);expect(relay.exchange('a',{seq:1}).status).toBe(429);expect(connected).toBe(1);
  emit({type:'ready',rate:24000});emit({type:'audio',audio:data});emit({type:'interrupt'});await Bun.sleep(30);
  expect(relay.exchange('a',{seq:1,audio:'noncanonical'}).status).toBe(400);
  expect(relay.exchange('a',{seq:1,audio:data}).events?.map(e=>e.type)).toEqual(['ready','interrupt','audio']);
  emit({type:'provider_error'});await Bun.sleep(30);expect(relay.exchange('a',{seq:2}).events).toEqual([{type:'provider_error'}]);
  expect(closed).toBe(1);expect(relay.exchange('a',{seq:3}).status).toBe(404);relay.end('b');expect(ended).toEqual(['a','b']);
});
