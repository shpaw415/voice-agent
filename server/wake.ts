// Short utterance templates. No raw recordings. Optional browser-local acoustic profile.
type Frame = number[];
type Phrase = Frame[];

export function spectrum(samples:Float32Array, rate:number):Frame {
  // Hann-windowed Goertzel filters, pooling nearby frequencies before normalization.
  const scale=.05/Math.max(.0001,Math.sqrt(samples.reduce((s,x)=>s+x*x,0)/samples.length));
  const windowed = samples.map((x,i)=>x*scale*(.5-.5*Math.cos(2*Math.PI*i/(samples.length-1))));
  const bands:Frame=[];
  for(let b=0;b<16;b++){
    let energy=0;
    for(let k=0;k<4;k++){
      const hz=170*Math.pow(26,(b+k/4)/16);
      const c=2*Math.cos(2*Math.PI*hz/rate);
      let p=0,q=0;
      for(let i=0;i<windowed.length;i++){
        const y=windowed[i]!+c*p-q;
        q=p;p=y;
      }
      energy+=p*p+q*q-c*p*q;
    }
    bands.push(Math.log(.00001+Math.max(0,energy)));
  }
  const mean=bands.reduce((a,x)=>a+x,0)/bands.length;
  const centered=bands.map(x=>x-mean);
  const norm=Math.max(.001,Math.hypot(...centered));
  return centered.map(x=>x/norm);
}

export function distance(a:Phrase,b:Phrase):number {
  if(!a.length||!b.length||Math.min(a.length,b.length)<.65*Math.max(a.length,b.length))return Infinity;
  let prev=new Float64Array(b.length+1).fill(Infinity);
  prev[0]=0;
  for(let i=0;i<a.length;i++){
    const row=new Float64Array(b.length+1).fill(Infinity);
    for(let j=0;j<b.length;j++){
      if(Math.abs(i/a.length-j/b.length)>.24)continue;
      const cost=1-a[i]!.reduce((sum,x,k)=>sum+x*b[j]![k]!,0);
      row[j+1]=cost+Math.min(prev[j]!,prev[j+1]!+.05,row[j]!+.05);
    }
    prev=row;
  }
  return prev[b.length]!/Math.max(a.length,b.length);
}

export class Matcher {
  private refs:Phrase[]=[];
  private threshold=.18;
  comparison='';
  get ready(){return this.refs.length===2;}
  profile(phrase:string,rate:number){
    if(!this.ready)return null;
    const samples=this.refs.map(word=>btoa(String.fromCharCode(...word.flat().map(n=>128+Math.round(n*127)))));
    return {version:1,phrase,rate,samples};
  }
  restore(input:unknown,phrase:string,rate:number){
    if(this.refs.length||!input||typeof input!=="object")return false;
    const p=input as Record<string,unknown>;
    if(p.version!==1||p.phrase!==phrase||p.rate!==rate||!Array.isArray(p.samples)||p.samples.length!==2)return false;
    const trial=new Matcher();
    for(const data of p.samples){
      if(typeof data!=="string"||data.length>2350)return false;
      let bytes:string;
      try{bytes=atob(data);}catch{return false;}
      if(bytes.length%16||bytes.length<160||bytes.length>1760)return false;
      const word:Phrase=[];
      for(let i=0;i<bytes.length;i+=16){
        const frame=Array.from(bytes.slice(i,i+16),c=>(c.charCodeAt(0)-128)/127);
        if(Math.abs(Math.hypot(...frame)-1)>.025)return false;
        word.push(frame);
      }
      trial.accept(word);
    }
    if(!trial.ready)return false;
    this.refs=trial.refs;
    this.threshold=trial.threshold;
    return true;
  }
  accept(word:Phrase){
    this.comparison='';
    if(word.length<10||word.length>110)return 'skip';
    if(!this.refs.length){this.refs.push(word);return 'again';}
    const d=distance(word,this.refs[0]!);
    if(this.refs.length===1){
      this.comparison=Number.isFinite(d)?d.toFixed(2)+' / 0.32':'duration';
      if(d>.32)return 'retry';
      this.threshold=Math.min(.30,Math.max(.14,d*1.2+.025));
      this.refs.push(word);
      return 'ready';
    }
    const score=(d+distance(word,this.refs[1]!))/2;
    this.comparison=Number.isFinite(score)?score.toFixed(3)+' / '+this.threshold.toFixed(3):'duration';
    return score<this.threshold?'match':'skip';
  }
}

export class Listener {
  private matcher=new Matcher();
  get ready(){return this.matcher.ready;}
  profile(phrase:string,rate:number){return this.matcher.profile(phrase,rate);}
  restore(input:unknown,phrase:string,rate:number){return this.matcher.restore(input,phrase,rate);}
  private frames:Phrase=[];
  private quiet=0;
  private noise=.0007;
  private levels:number[]=[];
  calibrate(samples:Float32Array){
    if(this.levels.length>=32)return;
    this.levels.push(Math.sqrt(samples.reduce((s,x)=>s+x*x,0)/samples.length));
    const sorted=this.levels.slice().sort((a,b)=>a-b);
    this.noise=sorted[Math.floor(sorted.length*.5)]!;
  }
  level=0;
  get gate(){return Math.max(this.frames.length ? .0014 : .002, (this.frames.length?1.8:2.8)*this.noise);}
  get active(){return this.frames.length>0;}
  get comparison(){return this.matcher.comparison;}
  private overflow=false;
  private tail:number[]=[];
  feed(samples:Float32Array,rate:number){
    const rms=Math.sqrt(samples.reduce((s,x)=>s+x*x,0)/samples.length);
    this.level=rms;
    const speaking=this.active;
    if(rms>this.gate){
      this.quiet=0;
      if(this.frames.length>=110){
        this.overflow=true;
        this.tail.push(rms);
        // A changed noise floor can otherwise prevent every future end-of-word.
        if(this.tail.length>=40){
          this.noise=this.tail.sort((a,b)=>a-b)[10]!;
          this.tail=[];
          this.frames=[];
          this.overflow=false;
          return 'noise';
        }
      }
      else this.frames.push(spectrum(samples,rate));
    }else{
      if(!speaking)this.noise=.97*this.noise+.03*rms;
      this.quiet+=samples.length/rate;
      if(this.quiet>.48 && this.frames.length){
        const word=this.frames;
        this.frames=[];
        this.tail=[];
        const discard=this.overflow;
        this.overflow=false;
        if(discard)return 'long';
        if(word.length<5)return 'skip';
        if(word.length<10)return 'short';
        const decision=this.matcher.accept(word);
        return decision==='skip'?'miss':decision;
      }
    }
    return 'skip';
  }
}

export const tapSource=`
class Tap extends AudioWorkletProcessor {
  constructor(){super();this.n=0;this.b=new Float32Array(2048);}
  process(inputs){
    const channel=inputs[0]?.[0];
    if(channel) for(const sample of channel){
      this.b[this.n++]=sample;
      if(this.n===this.b.length){
        this.port.postMessage(this.b.slice());
        this.n=0;
      }
    }
    return true;
  }
}
registerProcessor('tap',Tap);`;

export function inputDb(samples:Float32Array){
  let sum=0;
  for(const value of samples)sum+=value*value;
  return Math.max(-90,Math.min(0,Math.round(10*Math.log10(sum/(samples.length||1)))));
}

export async function requestMic(devices: Pick<MediaDevices,"getUserMedia"> | undefined): Promise<MediaStream> {
  if (typeof devices?.getUserMedia !== "function") {
    throw new DOMException("Microphone API unavailable", "NotSupportedError");
  }
  return devices.getUserMedia({audio:true});
}

// Keep analysis windows close to 21 ms at native Web Audio rates.
export function blockSize(rate:number):number {
  return Math.max(256,Math.min(4096,2**Math.round(Math.log2(rate*512/24000))));
}

export class ProbeLevels {
  source:number|null=null;
  detector=-90;
  private buffer:Float32Array<ArrayBuffer>;
  constructor(private analyser:AnalyserNode|null){
    this.buffer=new Float32Array(analyser?.fftSize??0);
  }
  update(samples:Float32Array){
    this.detector=Math.max(this.detector,inputDb(samples));
    if(!this.analyser)return;
    try{
      this.analyser.getFloatTimeDomainData(this.buffer);
      this.source=Math.max(this.source??-90,inputDb(this.buffer));
    }catch{
      this.analyser=null;
      this.source=null;
    }
  }
}

// Keep a silent playback consumer for remote streams alongside Web Audio.
export function startPlayout(stream:MediaStream, create=()=>new Audio()){
  let player:HTMLAudioElement|null=null;
  let state:'pending'|'playing'|'blocked'|'closed'='pending';
  function release(){
    const el=player;
    player=null;
    if(!el)return;
    try{el.pause();}catch{}
    try{el.srcObject=null;}catch{}
  }
  function failed(){
    if(!player&&state==='closed')return;
    state='blocked';
    release();
  }
  try{
    player=create();
    player.muted=true;
    player.volume=0;
    player.srcObject=stream;
    void player.play().then(()=>{if(player)state='playing';},failed);
  }catch{failed();}
  return {get status():string{return state;},stop(){state='closed';release();}};
}

/** Dispatch only completed calls on the current provider connection. */
export function dispatchVoiceTool(item: {name?:string;call_id?:string;arguments?:string;status?:string},
  end:()=>void, delegate:(call:typeof item)=>void,closeCard?:(id:string)=>void){
  if(item.status && item.status!=="completed")return;
  if(item.name==="delegate_openbot"){delegate(item);return;}
  if((item.name!=="end_call" && item.name!=="close_voice_card") || typeof item.call_id!=="string" || !item.call_id.trim())return;
  let args:unknown;
  try {args=JSON.parse(item.arguments??"{}");} catch {return;}
  if(args && typeof args==="object" && !Array.isArray(args) && !Object.keys(args).length){
    if(item.name==="close_voice_card")closeCard?.(item.call_id)
    else end()
  }
}
