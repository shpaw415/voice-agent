import type {Driver, Emit, Event, Options} from './protocol.ts';
type Connect = (o:Options,emit:Emit,signal:AbortSignal)=>Promise<Driver>;
type Decode = typeof import('./protocol.ts').pcm64;
type Session={options:Options;controller:AbortController;queue:Event[];size:number;expires:number;last:number;state:'new'|'starting'|'live'|'closed';driver?:Driver;rate:number;next:number;notBefore:number;sentMs:number; openedAt:number};

export function voiceRelay(connect:Connect, decode:Decode, onEnd:(id:string)=>void) {
  const sessions=new Map<string,Session>();
  const stop=(s:Session,reason?:string)=>{
    if(s.state==='closed')return;
    s.state='closed';s.controller.abort();s.driver?.close();
    s.options={...s.options,key:'',instructions:'',tools:[]};
    s.queue=reason ? [{type:reason}] : [];s.size=0;
  };
  function end(id:string){const s=sessions.get(id);if(s){stop(s);sessions.delete(id);onEnd(id);}}
  const prune=()=>{const now=Date.now(); for(const [id,s] of sessions)if(now>=s.expires||now-s.last>20000)end(id);};
  const timer=setInterval(prune,2000);timer.unref();
  function reserve(id:string,o:Options){
    prune();if(sessions.size>=2)return false;
    const now=Date.now();
    sessions.set(id,{options:o,controller:new AbortController(),queue:[],size:0,expires:now+600000,last:now,state:'new',rate:0,next:0,notBefore:0,sentMs:0,openedAt:0});
    return true;
  }
  function exchange(id:string,b:any){
    const s=sessions.get(id);
    if(!s)return {error:'session_expired',status:404};
    const now=Date.now();
    if(now>=s.expires || now-s.last>20000){end(id);return {error:'session_expired',status:404};}
    if(b.seq!==s.next)return {error:'sequence',status:409};
    if(now+5<s.notBefore)return {error:'frequency',status:429};
    if(b.audio!==undefined && s.state!=='live')return {error:'not_ready',status:409};
    const pcm=b.audio===undefined ? null : decode(b.audio,Math.min(19000,Math.ceil(s.rate*.2)*2));
    if(b.audio!==undefined && (!pcm || s.sentMs+pcm.length*500/s.rate > now-s.openedAt+500))return {error:'audio_chunk',status:400};
    const controls=b.controls===undefined?[]:b.controls;
    if(!Array.isArray(controls)||controls.length>5||controls.some(c=>!c || typeof c.id!=='string' || !c.id || c.id.length>160 ||
      !(c.type==='result' && typeof c.text==='string' && c.text.length<=4000 || c.type==='truncate' && Number.isInteger(c.ms) && c.ms>=0 && c.ms<=600000)))return {error:'controls',status:400};
    s.last=now;s.next++;s.notBefore=now+25;
    if(s.state==='new'){
      s.state='starting';
      const deadline=setTimeout(()=>{if(s.state==='starting')stop(s,'provider_timeout');},12000);deadline.unref();
      void connect(s.options,e=>{
        if(s.state==='closed')return;
        if(['provider_error','audio_format','disconnected'].includes(e.type))return stop(s,e.type);
        if(e.type==='ready' && s.state==='starting'){
          if(typeof e.rate!=='number'||e.rate<8000||e.rate>48000)return stop(s,'audio_format');
          clearTimeout(deadline);s.state='live';s.rate=e.rate;s.openedAt=Date.now();
        }
        if(e.type==='interrupt'){
          s.queue=s.queue.filter(x=>x.type!=='audio');s.size=s.queue.reduce((sum,x)=>sum+JSON.stringify(x).length,0);
        }
        const size=JSON.stringify(e).length;
        if(s.queue.length>=256 || s.size+size>768000)return stop(s,'buffer_limit');
        s.queue.push(e);s.size+=size;
      },s.controller.signal).then(d=>{if(s.state==='closed')d.close();else s.driver=d;}).catch(()=>stop(s,'provider_error'));
    } else if(s.state==='live') {
      try{
        for(const c of controls){if(c.type==='result')s.driver?.result(c.id,c.text);else s.driver?.truncate?.(c.id,c.ms);}
        if(pcm){s.sentMs+=pcm.length*500/s.rate;s.driver?.audio(pcm);}
      }catch{stop(s,'provider_error');}
    }
    const events=s.queue.splice(0,16);
    s.size-=events.reduce((sum,e)=>sum+JSON.stringify(e).length,0);
    if(s.state==='closed')end(id);
    return {events,status:200};
  }
  return {reserve,exchange,end};
}
