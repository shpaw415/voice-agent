import {createRequire} from 'node:module';
import {existsSync} from 'node:fs';
import type {Driver, Emit, Options} from './protocol.ts';

export const sdkPath='/home/agent/.local/share/voice-agent-aws/node_modules/@aws-sdk/client-bedrock-runtime';
export const hasNovaSdk=()=>existsSync(`${sdkPath}/package.json`);
export function novaCredentials(raw: string) {
  try {
    const {accessKeyId,secretAccessKey,sessionToken}=JSON.parse(raw);
    if (![accessKeyId,secretAccessKey,sessionToken].every(v=>typeof v==='string' && v.length>10 && v.length<8192 && !/\s/.test(v))) return null;
    return {accessKeyId,secretAccessKey,sessionToken};
  } catch{return null;}
}

export function novaProtocol(o: Options, emit: Emit, outputAudio: (e:Emit,b:Buffer,rate:number)=>void) {
  const promptName=crypto.randomUUID(), mic=crypto.randomUUID();
  const queue: {chunk:{bytes:Uint8Array}}[]=[];
  let wake: (()=>void)|undefined, closed=false;
  const ready=()=>{wake?.();wake=undefined;};
  const push=(event:object)=>{
    if(queue.length>=64) throw Error('nova_queue');
    queue.push({chunk:{bytes:Buffer.from(JSON.stringify({event}))}});ready();
  };
  const audioFormat=(rate:number)=>({mediaType:'audio/lpcm',sampleRateHertz:rate,sampleSizeBits:16,channelCount:1,audioType:'SPEECH',encoding:'base64'});
  const textFormat={mediaType:'text/plain'};
  const printable=o.instructions.slice(0,22000);
  const system={promptName,contentName:crypto.randomUUID()};
  const input={promptName,contentName:mic};
  const allowed=new Set(o.tools.map(t=>t.name)), pending=new Set<string>(), seen=new Set<string>();
  const blocks=new Map<string,{role:string;final:boolean;text:string;tool?:any}>();
  push({sessionStart:{inferenceConfiguration:{maxTokens:1024,topP:0.9,temperature:0.7}}});
  push({promptStart:{promptName,textOutputConfiguration:textFormat,audioOutputConfiguration:{...audioFormat(24000),voiceId:o.voice},
    toolUseOutputConfiguration:{mediaType:'application/json'},toolConfiguration:{tools:o.tools.map(t=>({toolSpec:{name:t.name,description:t.description,inputSchema:{json:JSON.stringify(t.parameters)}}}))}}});
  push({contentStart:{...system,type:'TEXT',role:'SYSTEM',interactive:false,textInputConfiguration:textFormat}});
  push({textInput:{...system,content:printable}}); push({contentEnd:system});
  push({contentStart:{...input,type:'AUDIO',role:'USER',interactive:true,audioInputConfiguration:audioFormat(16000)}});
  async function* stream(){
    while(!closed || queue.length){
      if(queue.length) yield queue.shift()!;
      else await new Promise<void>(resolve=>{wake=resolve;});
    }
  }
  function result(id:string,text:string){
    if(!pending.delete(id) || closed)return;
    const block={promptName,contentName:crypto.randomUUID()};
    push({contentStart:{...block,type:'TOOL',role:'TOOL',interactive:false,toolResultInputConfiguration:{toolUseId:id,type:'TEXT',textInputConfiguration:textFormat}}});
    push({toolResult:{...block,content:JSON.stringify({output:text})}}); push({contentEnd:block});
  }
  const driver: Driver={
    message(bytes){
      if(!(bytes instanceof Uint8Array) || bytes.length>512000)throw Error('nova_frame');
      const ev=JSON.parse(Buffer.from(bytes).toString('utf8'))?.event;
      if(!ev || typeof ev!=='object')throw Error('nova_frame');
      if(ev.contentStart){
        const {contentId,role,additionalModelFields}=ev.contentStart;
        if(typeof contentId!=='string' || contentId.length>128 || blocks.size>=32)throw Error('nova_block');
        let final=false;
        try {final=JSON.parse(additionalModelFields)?.generationStage==='FINAL';}catch{}
        blocks.set(contentId,{role,final,text:''});
      }
      if(ev.textOutput){
        const {contentId,content}=ev.textOutput;
        if(typeof content==='string'){
          if(/^\s*\{\s*"interrupted"\s*:\s*true\s*\}\s*$/.test(content))emit({type:'interrupt'});
          else {const b=blocks.get(contentId); if(b)b.text=(b.text+content).slice(0,4000);}
        }
      }
      if(ev.audioOutput && typeof ev.audioOutput.content==='string' && ev.audioOutput.content.length<256000)outputAudio(emit,Buffer.from(ev.audioOutput.content,'base64'),24000);
      if(ev.toolUse){const b=blocks.get(ev.toolUse.contentId); if(b)b.tool=ev.toolUse;}
      if(ev.contentEnd){
        const {contentId,stopReason}=ev.contentEnd;
        if(stopReason==='INTERRUPTED')emit({type:'interrupt'});
        const b=blocks.get(contentId);blocks.delete(contentId);
        if(b?.final && b.text.trim() && ['USER','ASSISTANT'].includes(b.role))emit({type:'text',role:b.role==='USER'?'user':'assistant',text:b.text,key:contentId});
        if(b?.tool && stopReason==='TOOL_USE'){
          const {toolUseId:call,toolName:name,content}=b.tool;
          if(typeof call==='string' && call.length<=160 && !seen.has(call)){
            if(seen.size>=1024 || pending.size>=12)throw Error('nova_tools');
            seen.add(call);pending.add(call);
            if(allowed.has(name) && typeof content==='string' && content.length<=5000)emit({type:'tool',call_id:call,name,arguments:content});
            else result(call,'Tool unavailable or invalid arguments.');
          }
        }
      }
    },
    audio(pcm){if(!closed)push({audioInput:{...input,content:pcm.toString('base64')}});}, result,
    close(){if(closed)return;queue.length=0;push({contentEnd:input});push({promptEnd:{promptName}});push({sessionEnd:{}});closed=true;ready();},
  };
  return {stream,driver};
}

export async function connectNova(o:Options,emit:Emit,signal:AbortSignal,outputAudio:(e:Emit,b:Buffer,rate:number)=>void) {
  const credentials=novaCredentials(o.key);
  if(!credentials || !hasNovaSdk())throw Error('nova_configuration');
  const {BedrockRuntimeClient,InvokeModelWithBidirectionalStreamCommand}=createRequire(import.meta.url)(sdkPath);
  const client=new BedrockRuntimeClient({region:o.region,credentials,maxAttempts:1,ignoreConfiguredEndpointUrls:true});
  const {driver,stream}=novaProtocol(o,emit,outputAudio);
  const abort=new AbortController();
  let ending=false;
  const close=()=>{
    if(ending)return;ending=true;driver.close();
    setTimeout(()=>{abort.abort();client.destroy();},750).unref();
  };
  signal.addEventListener('abort',close,{once:true});
  void (async()=>{
    try {
      const j=await client.send(new InvokeModelWithBidirectionalStreamCommand({modelId:o.model,body:stream()}),{abortSignal:abort.signal});
      if(!j.body)throw Error('nova_stream');
      if(!ending)emit({type:'ready',rate:16000});
      for await(const e of j.body){if(ending)break; if(!e.chunk?.bytes)throw Error('nova_event'); driver.message(e.chunk.bytes);}
      if(!ending)emit({type:'disconnected'});
    } catch {if(!ending)emit({type:'provider_error'});}
    finally {close();signal.removeEventListener('abort',close);}
  })();
  return {...driver,close};
}
