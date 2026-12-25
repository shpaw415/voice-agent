// A warped latitude grid. Depth controls the size and luminance of each pearl.
export function voiceLevel(samples:Float32Array):number {
  let power=0;
  for(const sample of samples) power+=sample*sample;
  return Math.min(1,Math.max(0,Math.sqrt(power/(samples.length||1))-.003)*7);
}
export function relief(x:number,y:number,z:number,t:number,level:number){
  const folds=Math.sin(4*x+2*z+t)*Math.cos(4*y-t*.76)
             +.55*Math.sin(5*z-3*y+t*.7)+.35*Math.sin(7*x+4*y-t);
  return 1+.065*folds+level*(.065+.09*folds);
}

export function animateOrb(canvas:HTMLCanvasElement){
  const g=canvas.getContext('2d');
  if(!g)return;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const tau=2*Math.PI;
  const dots:number[][]=[];
  for(let row=0;row<=34;row++){
    const lat=Math.PI*(row/34-.5);
    const count=Math.max(1,Math.round(66*Math.cos(lat)));
    for(let col=0;col<count;col++){
      const a=tau*(col+.5*(row%2))/count+.025*row;
      dots.push([Math.cos(lat)*Math.cos(a),Math.sin(lat),Math.cos(lat)*Math.sin(a)]);
    }
  }
  canvas.width=canvas.height=384;
  g.setTransform(2,0,0,2,192,192);
  const shades=['#254075','#3e63a3','#577dc0','#79a9e7','#9bcafa','#c5e5ff','#e3f7ff','#ffffff'];
  const samples=new Float32Array(512);
  let analyser:AnalyserNode|undefined;
  let energy=0,frame=0,last=-1000,visible=true;
  function paint(ms:number){
    if(!g)return;
    let volume=0;
    if(analyser?.context.state==='running'){
      analyser.getFloatTimeDomainData(samples);
      volume=voiceLevel(samples);
    }
    energy+=(volume-energy)*(volume>energy ? .64 : .19);
    if(energy<.002)energy=0;
    const t=reduced.matches?0:ms*.001;
    const surge=reduced.matches?0:energy;
    const a=t*.25,cs=Math.cos(a),sn=Math.sin(a);
    g.clearRect(-96,-96,192,192);
    const light=g.createRadialGradient(0,0,0,0,0,96);
    light.addColorStop(0,'#142849');
    light.addColorStop(.44,'#10213ae8');
    light.addColorStop(.61,'rgba(66,135,216,'+(.34+.38*energy)+')');
    light.addColorStop(.82,'rgba(79,174,255,'+(.07+.17*energy)+')');
    light.addColorStop(1,'#559fff00');
    g.fillStyle=light;g.fillRect(-96,-96,192,192);
    g.save();g.rotate(-.39+.08*Math.sin(t*.6));
    g.strokeStyle='rgba(135,195,255,.42)';g.lineWidth=.65;
    g.beginPath();g.ellipse(0,0,87,26,0,0,tau);g.stroke();
    for(let k=0;k<3;k++){
      const phase=t*.55+k*tau/3;
      g.fillStyle='#bde5ff';g.beginPath();g.arc(87*Math.cos(phase),26*Math.sin(phase),1.4,0,tau);g.fill();
    }
    g.restore();
    for(const point of dots){
      const x=point[0]!*cs-point[2]!*sn,z=point[0]!*sn+point[2]!*cs;
      const y=point[1]!;
      const r=57*relief(x,y,z,t,surge);
      const ripple=Math.sin(6*x+3*y-1.7*t+2*z);
      const brightness=.33+.19*z+.18*y+.16*ripple+.27*(1-Math.abs(z))+energy*.45;
      g.fillStyle=shades[Math.max(0,Math.min(7,Math.floor(brightness*8)))]!;
      g.globalAlpha=z<0 ? .28 : .94;
      g.beginPath();
      g.arc(x*r,y*r,1.55+.45*z+.21*ripple+.29*energy,0,tau);g.fill();
    }
    g.globalAlpha=1;
  }
  function schedule(){
    if(!frame&&visible&&!document.hidden)frame=requestAnimationFrame(draw);
  }
  function draw(ms:number){
    frame=0;
    if(!visible||document.hidden)return;
    if(ms-last>=(reduced.matches?125:analyser?30:60)){paint(ms);last=ms;}
    if(!reduced.matches||analyser||energy)schedule();
  }
  document.addEventListener('visibilitychange',schedule);
  const motion=()=>{last=-1000;schedule();};
  reduced.addEventListener?.('change',motion);
  paint(0);
  canvas.parentElement?.classList.add('rendered');
  schedule();
  return {
    dispose(){
      visible=false;
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange',schedule);
      reduced.removeEventListener?.('change',motion);
    },
    visible(show:boolean){visible=show;schedule();},
    attach(source:AudioBufferSourceNode){
      const ctx=source.context;
      if(!analyser||analyser.context!==ctx){
        analyser=ctx.createAnalyser();
        analyser.fftSize=samples.length;
      }
      // Independent measurement branch. Only the original playback path reaches the speakers.
      source.connect(analyser);
      schedule();
    },
    reset(){analyser=undefined;last=-1000;schedule();}
  };
}

export type DisplayMode='always'|'conversation'|'disabled';
export function showOrb(mode:DisplayMode,active:boolean){
  return mode==='always'||(mode==='conversation'&&active);
}

// A lost display-state connection is not a command to end the audio session.
export function presenceGrace(disable:()=>void,
  schedule=(fn:()=>void)=>window.setTimeout(fn,8000),
  cancel=(id:number)=>window.clearTimeout(id)){
  let timer:number|undefined;
  function clear(){
    if(timer!==undefined)cancel(timer);
    timer=undefined;
  }
  function lost(code:number,inCall:boolean){
    if(!inCall||[1008,4001,4003,4401,4403].includes(code)){
      clear();
      disable();
    }else if(timer===undefined){
      timer=schedule(()=>{timer=undefined;disable();});
    }
  }
  return {clear,lost};
}

// A call announces presence by keeping one authenticated connection open.
// No microphone, transcripts, provider credentials or task data enter this channel.
export function presenceLink(observer?: (mode:DisplayMode,active:boolean)=>void, inCall=()=>false){
  const grace=presenceGrace(()=>observer?.("disabled",false));
  let current:WebSocket|undefined;
  let retry:number|undefined;
  let failures=0, wanted=false;
  function release(){
    grace.clear();
    window.clearTimeout(retry);
    retry=undefined;
    const old=current;
    current=undefined;
    old?.close();
  }
  function later(){
    if(!wanted||failures>=6)return;
    retry=window.setTimeout(()=>{
      retry=undefined;
      connect();
    },Math.min(30000,1200*2**failures++)+Math.random()*400);
  }
  function connect(){
    if(!wanted||current||retry!==undefined)return;
    try{
      const url=new URL(observer?'api/orb-state':'api/call-presence',document.baseURI);
      url.protocol=url.protocol==='https:'?'wss:':'ws:';
      const ws=new WebSocket(url.href);
      current=ws;
      const since=Date.now();
      ws.onmessage=event=>{
        if(current!==ws||!observer||typeof event.data!=='string')return;
        try{
          const {mode,active}=JSON.parse(event.data);
          if(['always','conversation','disabled'].includes(mode)&&typeof active==='boolean'){grace.clear();observer(mode,active);}
        }catch{/* Ignore malformed events. */}
      };
      ws.onclose=event=>{
        if(current!==ws)return;
        current=undefined;
        if(observer)grace.lost(event.code,inCall());
        if(Date.now()-since>30000)failures=0;
        if(event.code!==1008)later();
      };
    }catch{later();}
  }
  return (enabled:boolean)=>{
    if(enabled!==wanted)failures=0;
    wanted=enabled;
    if(!wanted)release();
    else connect();
  };
}
