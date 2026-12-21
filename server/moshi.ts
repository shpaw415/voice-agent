import type { Driver, Emit, Wire } from './protocol.ts';

export function moshi(wire: Wire, emit: Emit) {
  let encoder: ReturnType<typeof spawn> | undefined, decoder: ReturnType<typeof spawn> | undefined;
  let closed=false, ready=false, tail=Buffer.alloc(0), odd=Buffer.alloc(0), text='', sequence=0, flush: ReturnType<typeof setTimeout>;
  const spawn=(args:string[])=>Bun.spawn(['ffmpeg','-nostdin','-hide_banner','-loglevel','error','-protocol_whitelist','pipe',...args],{
    env:{PATH:'/usr/bin:/bin:/usr/local/bin',LANG:'C'},stdin:'pipe',stdout:'pipe',stderr:'ignore',
  });
  const fail=()=>{ if(!closed) emit({type:'provider_error'}); };
  const finish=()=>{ if(text.trim()) emit({type:'text',role:'assistant',text,key:`moshi-${++sequence}`});text=''; };
  async function read(proc: ReturnType<typeof spawn>, handle:(b:Buffer)=>void) {
    try { for await (const bytes of proc.stdout) { if(closed) return; handle(Buffer.from(bytes)); } } catch { /* fixed error below */ }
    fail();
  }
  const init=()=>{
    if(ready)return;
    encoder=spawn(['-f','s16le','-ar','24000','-ac','1','-probesize','32','-analyzeduration','1','-i','pipe:0',
      '-c:a','libopus','-application','voip','-frame_duration','20','-f','ogg','-page_duration','20000','-flush_packets','1','pipe:1']);
    decoder=spawn(['-f','ogg','-probesize','32','-analyzeduration','1','-i','pipe:0','-ac','1','-ar','24000','-f','s16le','-flush_packets','1','pipe:1']);
    void read(encoder,b=>{
      tail=Buffer.concat([tail,b]);
      if(tail.length>131072) throw Error('ogg_size');
      // Preserve Ogg pages across arbitrary stdout boundaries.
      while(tail.length>=27){
        if(tail.toString('ascii',0,4)!=='OggS') throw Error('ogg');
        const header=27+tail[26]; if(tail.length<header)break;
        let end=header; for(let i=27;i<header;i++)end+=tail[i]; if(tail.length<end)break;
        wire(Buffer.concat([Buffer.of(1),tail.subarray(0,end)])); tail=tail.subarray(end);
      }
    });
    void read(decoder,b=>{
      const pcm=Buffer.concat([odd,b]); const n=pcm.length&~1;
      odd=pcm.subarray(n);
      for(let i=0;i<n;i+=9600)emit({type:'audio',rate:24000,audio:pcm.subarray(i,Math.min(n,i+9600)).toString('base64')});
    });
    ready=true;emit({type:'ready',rate:24000});
  };
  const write=(proc: ReturnType<typeof spawn> | undefined,b:Buffer)=>{
    if(!proc || closed)return;
    // Never drop an Ogg page or write partial PCM to a blocked process.
    const n=proc.stdin.write(b), flushed=proc.stdin.flush();
    if(n!==b.length || typeof flushed!=='number') { if(typeof flushed!=='number')void flushed.catch(()=>{});fail(); }
  };
  const driver: Driver={
    message(v){
      if(!(v instanceof ArrayBuffer) || v.byteLength<1 || v.byteLength>65536)return fail();
      const b=Buffer.from(v);
      if(b[0]===0 && (b.length===1 || b.length===9))return init();
      if(!ready)return;
      if(b[0]===1)write(decoder,b.subarray(1));
      if(b[0]===2){text=(text+b.subarray(1).toString('utf8')).slice(0,4000);clearTimeout(flush);flush=setTimeout(finish,900);}
    },
    audio(pcm){write(encoder,pcm);}, result(){}, close(){closed=true;clearTimeout(flush);encoder?.kill();decoder?.kill();},
  };
  return {open(){},driver};
}
