import { test, expect } from "bun:test";
import { verifyPluginServer } from "@open-bot/plugin-server";
import { app } from "./server/server";
import { checkVoiceRoutes } from "./scripts/e2etest";

test("framework compatibility and owner access", async () => {
  const report = await verifyPluginServer(app, {pluginId:"voice-agent"});
  expect(report.checks.filter(c => !c.ok)).toEqual([]);
  expect(report.ok).toBe(true);
});
test("private routes, settings, call limits and one-time results", checkVoiceRoutes);

import { Listener, Matcher, inputDb, tapSource, requestMic } from "./server/wake";
test("wake requires two consistent samples and rejects unrelated audio",()=>{
  const m=new Matcher();
  const a=Array.from({length:30},()=>[1,0]);
  const b=Array.from({length:30},()=>[0,1]);
  expect(m.accept([])).toBe("skip");
  expect(m.accept(a)).toBe("again");
  expect(m.accept(b)).toBe("retry");
  expect(m.accept(a)).toBe("ready");
  expect(m.accept(b)).toBe("skip");
  expect(m.accept(a.slice(2))).toBe("match");
});
test("local detector segments separated tones and ignores silence",()=>{
  const l=new Listener();
  const quiet=new Float32Array(512);
  const phrase=()=>{
    for(let n=0;n<27;n++){
      const frame=quiet.map((_,i)=>.1*Math.sin(i*2*Math.PI*(400+n*31)/24000));
      expect(l.feed(frame,24000)).toBe("skip");
    }
    let result="";
    for(let n=0;n<25;n++){
      const action=l.feed(quiet,24000);
      if(action!=="skip")result=action;
    }
    return result;
  };
  expect(phrase()).toBe("again");
  expect(phrase()).toBe("ready");
  expect(phrase()).toBe("match");
});

import {voiceLevel, relief} from "./server/orb";
test("the orb stays quiet in silence and responds to playback amplitude",()=>{
  expect(voiceLevel(new Float32Array(512))).toBe(0);
  expect(voiceLevel(new Float32Array([1,-1]))).toBe(1);
  expect(voiceLevel(new Float32Array([.08,-.08]))).toBeGreaterThan(voiceLevel(new Float32Array([.02,-.02])));
  expect(relief(0,1,0,0,1)).not.toBe(relief(0,1,0,0,0));
});

import {showOrb} from "./server/orb";
test("floating visibility follows the mode and active conversation",()=>{
  for(const active of [false,true]){
    expect(showOrb("always",active)).toBe(true);
    expect(showOrb("disabled",active)).toBe(false);
    expect(showOrb("conversation",active)).toBe(active);
  }
});

import {orbController} from "./server/server";
test("native orb updates serialize rapid changes and recover after failure",async()=>{
  const log:string[]=[];
  let fail=true;
  const update=orbController({
    async show(id){log.push("show "+id);return {ok:true as const};},
    async hide(id){
      log.push("hide "+id);
      if(fail){fail=false;throw new Error("unavailable");}
      return {ok:true as const};
    }
  });
  await update(false);
  await update(false);
  await update(false);
  const pending=update(true);
  await Promise.resolve();
  await update(false);
  await pending;
  expect(log).toEqual(["hide voice-orb","hide voice-orb","show voice-orb","hide voice-orb"]);
});

import {routeVoice} from "./delegate/worker";
test("optional voice conversions and fallback",()=>{
  const seen:string[]=[];
  const run=(s:string)=>{seen.push(s);return {ok:true,route:"local",value:1250,unit:"m"}};
  expect(routeVoice("1,25 km en m",false,run).prompt).toContain("Do not use Tool Factory");
  expect(routeVoice("1 km en m et envoyer",true,run).answer).toBe("");
  expect(seen).toEqual([]);
  expect(routeVoice("1,25 km en m",true,run).answer).toBe("1250 m");
  expect(seen).toEqual(["1.25 km en m"]);
  for(const fallback of [()=>null,()=>{throw Error()},run]){
    expect(routeVoice("1 kg en g",true,fallback).prompt).toContain("without retrying");
  }
});

import {parseRoster,choosePersona} from "./server/server";
import {delegate} from "./delegate/worker";
test("discover plugin manager by origin and capability, not name or fixed ID",()=>{
  const roster=parseRoster("- New name [sample_7] private instructions\n    plugin: Tool Factory\n    skills: research, tool-factory-manager\n- Other [example-2] hidden");
  expect([...roster.names.values()]).toEqual(["Assistant","New name","Other"]);
  expect(choosePersona(roster,undefined,true)).toBe("assistant");
  expect(choosePersona(roster,"sample_7",false)).toBe("assistant");
  expect(choosePersona(roster,"example-2",true)).toBe("example-2");
  expect(choosePersona(roster,"deleted",true)).toBe("assistant");
  expect(choosePersona(parseRoster(""),undefined,true)).toBe("assistant");
});
test("delegation passes selected persona, takes assistant text only",async()=>{
  const calls:string[][]=[];
  const run=(args:string[])=>{
    calls.push(args);
    return args[0]==="read"?"[user] "+calls[0]!.at(-1)+"\n\n[assistant] Bonjour\n\n(showing the last 1 visible of 2 text messages)":JSON.stringify({id:"ses_demo",state:"idle",running:false,timeout:false});
  };
  expect(await delegate("sample_7","request",60,run)).toBe("Bonjour");
  expect(calls[0]!.slice(-4,-1)).toEqual(["--persona","sample_7","--message"]);
  expect(calls[0]!.at(-1)).toMatch(/^Voice request [a-f0-9-]{36}\. .* request$/);
  expect(calls.length).toBe(3);
});

import {followUp,signature} from "./delegate/worker";
test("dynamic relay requires manager and opt-in, respects overrides",()=>{
  const r=parseRoster("- A [route_a] other\n    plugin: Voice Agent\n    skills: voice-relay, research\n- B [design_b] other\n    plugin: Tool Factory\n    skills: tool-factory-manager");
  expect(choosePersona(r,undefined,true)).toBe("route_a");
  expect(choosePersona(r,"route_a",false)).toBe("assistant");
  expect(choosePersona(r,"design_b",true)).toBe("design_b");
  expect(choosePersona(r,"assistant",true)).toBe("assistant");
});
test("only first verified observation creates a child without operands",()=>{
  const calls:string[][]=[];
  let n=0;
  const observe=(key:string,verb:string="route")=>{
    expect([key,verb]).toEqual(["create:fois","claim"]);
    return {ok:++n===1};
  };
  for(const a of ["error","1","7530","7530"])followUp("753 × 10",a,"ses_parent","builder","create",observe,args=>{calls.push(args);return "{}"});
  expect(n).toBe(2);
  expect(calls.length).toBe(1);
  expect(calls[0]!.slice(3,7)).toEqual(["--from","ses_parent","--persona","builder"]);
  expect(calls[0]!.join(" ")).not.toContain("753");
  expect(signature("2+3 puis payer","5")).toBeUndefined();
  expect(signature("2/0","0")).toBeUndefined();
  expect(signature("2 h en min","120 min")).toBe("temps");
  expect(signature("2 l en ml","2000 min")).toBeUndefined();
  expect(routeVoice("2 h en min",true,()=>({ok:true,route:"local",value:120,unit:"min"})).answer).toBe("120 min");
});

test("wake tolerates quiet speech, changes in gain and a pause inside the phrase",()=>{
  const listener=new Listener();
  const tone=(hz:number,gain:number)=>Float32Array.from({length:512},(_,i)=>gain*Math.sin(2*Math.PI*i*hz/24000));
  const room=tone(120,.0006);
  for(let i=0;i<21;i++)listener.calibrate(room);
  const feed=(frame:Float32Array)=>listener.feed(frame,24000);
  const pause=(count:number)=>{
    const events:string[]=[];
    for(let i=0;i<count;i++){
      const event=feed(room);
      if(event!=='skip')events.push(event);
    }
    return events;
  };
  const speak=(gain:number,frames=32)=>{
    for(let i=0;i<frames;i++){
      if(i===12)expect(pause(18)).toEqual([]);
      expect(feed(tone(310+i*39,gain))).toBe('skip');
    }
    return pause(25);
  };
  expect(pause(60)).toEqual([]);
  expect(speak(.004,7)).toEqual(['short']);
  expect(speak(.005)).toEqual(['again']);
  expect(speak(.08)).toEqual(['ready']);
  expect(speak(.004)).toEqual(['match']);
  expect(speak(.004,120)).toEqual(['long']);
  expect(speak(.025)).toEqual(['match']);
});

test("continuous noise recovers and duration mismatch is explained",()=>{
  const listener=new Listener();
  const frame=new Float32Array(512).fill(.01);
  for(let i=0;i<149;i++)expect(listener.feed(frame,24000)).toBe("skip");
  expect(listener.feed(frame,24000)).toBe("noise");
  expect(listener.active).toBe(false);
  expect(listener.gate).toBeGreaterThan(listener.level);
  for(let i=0;i<100;i++)listener.feed(new Float32Array(512),24000);
  expect(listener.gate).toBeLessThan(.01);
  const matcher=new Matcher();
  const word=Array.from({length:20},()=>[1,0]);
  expect(matcher.accept(word)).toBe("again");
  expect(matcher.accept(word.slice(0,10))).toBe("retry");
  expect(matcher.comparison).toBe("duration");
  expect(matcher.accept(word)).toBe("ready");
  expect(matcher.accept(word)).toBe("match");
});

test("microphone processor parses and input level distinguishes silence and audio",()=>{
  expect(new Bun.Transpiler({loader:"js"}).transformSync(tapSource)).toContain("registerProcessor");
  expect(inputDb(new Float32Array(2048))).toBe(-90);
  expect(inputDb(new Float32Array(2048).fill(.25))).toBe(-12);
  expect(inputDb(new Float32Array([1,-1]))).toBe(0);
});

test("minimal microphone constraints, no retry on denial or missing API", async()=>{
  const calls: Array<MediaStreamConstraints | undefined> = [];
  const denied = new DOMException("Denied","NotAllowedError");
  const devices = {getUserMedia: async (options?:MediaStreamConstraints):Promise<MediaStream>=>{
    calls.push(options);
    throw denied;
  }};
  await expect(requestMic(devices)).rejects.toBe(denied);
  expect(calls).toEqual([{audio:true}]);
  await expect(requestMic(undefined)).rejects.toHaveProperty("name","NotSupportedError");
});

import {blockSize,ProbeLevels} from "./server/wake";
test("native capture keeps similar analysis durations",()=>{
  for(const rate of [16000,24000,44100,48000,96000]){
    const size=blockSize(rate);
    expect(size & (size-1)).toBe(0);
    expect(size/rate).toBeGreaterThan(.015);
    expect(size/rate).toBeLessThan(.031);
  }
});
test("local probe separates silent blocks from upstream audio and unavailable analysis",()=>{
  let value=.1;
  const probe=new ProbeLevels({fftSize:512,getFloatTimeDomainData:(f:Float32Array)=>f.fill(value)} as unknown as AnalyserNode);
  const samples=new Float32Array(512);
  probe.update(samples);
  expect(probe.source).toBe(-20);
  expect(probe.detector).toBe(-90);
  value=0;
  probe.update(samples.fill(.01));
  expect(probe.source).toBe(-20);
  expect(probe.detector).toBe(-40);
  const fallback=new ProbeLevels(null);
  fallback.update(samples);
  expect(fallback.source).toBeNull();
  expect(fallback.detector).toBe(-40);
});

import {startPlayout} from "./server/wake";
test("relay playback is silent before play and detaches on stop or denial", async()=>{
  const stream={} as MediaStream;
  for(const deny of [false,true]){
    let silent=false,paused=0;
    const el={muted:false,volume:1,srcObject:null as MediaStream|null,
      async play(){silent=this.muted&&this.volume===0&&this.srcObject===stream;if(deny)throw Error("blocked");},
      pause(){paused++;}};
    const handle=startPlayout(stream,()=>el as unknown as HTMLAudioElement);
    await Promise.resolve();
    expect(silent).toBe(true);
    expect(handle.status).toBe(deny?"blocked":"playing");
    expect(el.srcObject).toBe(deny?null:stream);
    handle.stop();handle.stop();
    expect(el.srcObject).toBeNull();
    expect(paused).toBe(1);
  }
  expect(startPlayout(stream,()=>{throw Error("unsupported");}).status).toBe("blocked");
});

import {dispatchVoiceTool} from "./server/wake";
test("end_call terminates locally and never delegates",()=>{
  const actions:string[]=[];
  const call={name:"end_call",call_id:"test",arguments:"{}"};
  for(const item of [{...call,status:"cancelled"},{...call,arguments:"{"},{...call,arguments:'{"task":"x"}'},{...call,name:"unknown"},{...call,call_id:""},call,{...call,name:"delegate_openbot"}]){
    dispatchVoiceTool(item,()=>actions.push("stop"),()=>actions.push("delegate"));
  }
  expect(actions).toEqual(["stop","delegate"]);
});

test("React entry resolves its component under the installed filename", async () => {
  const {files} = await Bun.file(import.meta.dir + "/open-bot.plugin.json").json() as {
    files: Array<{name:string, source:string}>
  };
  const entry = await Bun.file(import.meta.dir + "/server/main.tsx").text();
  const imports = [...entry.matchAll(/import\s*\{([^{}]+)\}\s*from\s*["']\.\/([^"']+)["']/g)];
  const component = imports.find(([,bindings])=>{
    const names=bindings!.split(",").map(name=>name.trim());
    return names.includes("VoiceSurface") && names.includes("DashboardCard");
  })?.[2];
  expect(component).toBeDefined();
  const name = component + ".tsx";
  expect(files).toContainEqual(expect.objectContaining({name, source:"server/" + name}));
  expect(await Bun.file(import.meta.dir + "/server/" + name).exists()).toBe(true);
});

test("React v1 uses the unchanged OpenBot HTML mount", async () => {
  const html = await Bun.file(import.meta.dir + "/server/index.html").text();
  expect(html.trim()).toBe('<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="root"></div><script type="module" src="./main.tsx"></script></body></html>');
});

test("voice lookup, miss, quarantine and maintenance without replay",()=>{
  expect(routeVoice("3 × 5",true,(a,v)=>{
    expect([a,v]).toEqual(["fois:3:5","voice"]);
    return {ok:true,route:"local",value:15,unit:""};
  },true).answer).toBe("15");
  for(const job of ["create","repair"] as const){
    const result=routeVoice("421 kg en g",true,()=>({ok:true,route:"openbot",id:"masse",job}),true);
    expect(result.job).toBe(job);
    expect(result.answer).toBe("");
    const calls:string[]=[];
    followUp("421 kg en g","indisponible","ses_fake","builder",job,()=>({ok:true}),args=>{calls.push(args.join(" "));return "{}"});
    expect(calls.length).toBe(job==="repair"?1:0);
    if(job==="repair"){
      expect(calls[0]).toContain("deposit repair:masse");
      expect(calls[0]).not.toContain("421 kg");
    }
  }
  expect(routeVoice("2+3",true,()=>({ok:true,route:"local",value:9,unit:""}),true).answer).toBe("");
  expect(routeVoice("2+3",true,()=>({ok:true,route:"openbot",job:"create",id:"fois"}),true).job).toBeUndefined();
});

test("requires Tool Factory with voice maintenance support", async () => {
  const manifest = await Bun.file(import.meta.dir + "/open-bot.plugin.json").json();
  expect(manifest.dependencies?.["tool-factory"]).toBe("^2.1.0");
  expect(manifest.optionalDependencies?.["tool-factory"]).toBeUndefined();
});

test("global scopes retain plugin routing and exclude unrelated personas",async()=>{
  const manifest=await Bun.file(import.meta.dir+"/open-bot.plugin.json").json();
  const relay=manifest.personas.find((p:{name:string})=>p.name==="Relais Tool Factory");
  expect(relay).toBeDefined();
  expect(relay.skills).toBeUndefined();
  expect(relay.mcp).toBeUndefined();
  const roster=parseRoster("- A [voice_a] notes\n    plugin: Voice Agent\n    skills: all\n    mcp: all\n- B [factory_b] notes\n    plugin: Tool Factory\n    skills: all\n    mcp: all\n- C [other_c] notes\n    plugin: Other\n    skills: all");
  expect(roster.manager).toBe("factory_b");
  expect(choosePersona(roster,undefined,true)).toBe("voice_a");
});

import {planCard,readCard,maintainCard} from "./delegate/worker"
test("card changes preserve horizon, isolate query and skip one-off writes",()=>{
  const lookup=()=>({ok:true,v:1,spec:"700"})
  const plan=planCard("CARD weather save -11 ExampleCity",lookup)!
  expect(plan.format).toBe("711")
  const sample={title:"Forecast",source:"Example, today",speech:"Clear",rows:Array(7).fill("Clear")}
  expect(readCard(plan,JSON.stringify(sample))).toMatchObject({motion:true,color:true})
  expect(readCard(plan,JSON.stringify({...sample,rows:["Clear"]}))).toBeUndefined()
  expect(readCard(plan,"Unavailable")).toBeUndefined()
  const requests:string[]=[]
  const reserve=(arg:string)=>{requests.push(arg);return {ok:true,ticket:"a".repeat(36)}}
  const run=(args:string[])=>{expect(args.join(" ")).not.toContain("ExampleCity");return ""}
  maintainCard({...plan,scope:"once"},true,"ses_sample","manager",reserve,run)
  maintainCard(plan,true,"ses_sample","manager",reserve,run)
  maintainCard({...plan,format:"700"},false,"ses_sample","manager",reserve,run)
  expect(requests).toEqual(["weather:1:711:improve","weather:1:700:repair"])
  expect(planCard("CARD news save 711 Example",lookup)).toBeUndefined()
})

import {silenceSeconds,standbyDue,displayCard} from "./server/app";
test("hands-free silence timeout can be disabled without losing defaults",()=>{
  expect(standbyDue(silenceSeconds("never"),86400000)).toBe(false);
  expect(silenceSeconds(undefined)).toBe(30);
  for(const delay of [15,30,60,120]){
    const seconds=silenceSeconds(String(delay));
    expect(standbyDue(seconds,delay*1000-1)).toBe(false);
    expect(standbyDue(seconds,delay*1000)).toBe(true);
  }
});
test("both voice surfaces send only display fields to dashboard and never trap a dialog",async()=>{
  const data={title:"A",source:"B",rows:["C"],color:true,motion:false};
  const input={...data,speech:"omit"};
  expect(displayCard(input)).toEqual(data);
  expect(displayCard({...data,rows:[1]})).toBeNull();
  const client=await Bun.file(import.meta.dir+"/server/app.ts").text();
  expect(client).not.toContain("j.card");
  expect(client).not.toContain("modal.open(");
  const surface=await Bun.file(import.meta.dir+"/server/voice-surface.tsx").text();
  expect(surface).not.toMatch(/<dialog|showModal\(/);
  const manifest=await Bun.file(import.meta.dir+"/open-bot.plugin.json").json();
  expect(manifest.permissions.modals).toBe(true);
  expect(manifest.dashboard.modals[0].path).toBe("/voice-card");
  expect(manifest.dashboard.modals[0].id).toBe("voice-card");
});

import {presenceGrace} from "./server/orb";
test("a transient presence outage does not reset an active floating call",()=>{
  const pending=new Map<number,()=>void>();
  let starts=0,stops=0;
  const guard=presenceGrace(()=>stops++,fn=>{pending.set(++starts,fn);return starts},id=>pending.delete(id));
  guard.lost(1006,true);
  guard.lost(1006,true);
  expect(starts).toBe(1);
  expect(stops).toBe(0);
  guard.clear();
  expect(pending.size).toBe(0);
  guard.lost(1006,true);
  pending.get(2)!();
  expect(stops).toBe(1);
  guard.lost(1006,true);
  guard.lost(1008,true);
  expect(pending.has(3)).toBe(false);
  expect(stops).toBe(2);
  guard.lost(1006,false);
  expect(stops).toBe(3);
});

import {directLookup} from "./delegate/worker"
test("active weather asks for city, resumes with slots and keeps the profile",async()=>{
  const plan=planCard("CARD weather use --- Example question",()=>({ok:true,v:2,spec:"111"}))!
  const calls:string[]=[]
  const place={name:"Exampletown",country_code:"CA",latitude:45,longitude:-70}
  const lookup=async(url:string)=>{
    calls.push(url)
    return url.includes("geocoding")?{results:[place]}:
      {daily:{time:["2026-01-01"],temperature_2m_min:[0],temperature_2m_max:[7],precipitation_probability_max:[20]}}
  }
  const ask=await directLookup(plan,"fr||",lookup)
  expect(JSON.parse(ask!.result)).toEqual({tag:"NEED_PARAMS",topic:"weather",field:"city"})
  for(const p of [{...plan,v:0},{...plan,v:-1},{...plan,scope:"save",format:"100"}])
    expect(await directLookup(p,"fr|Exampletown|",lookup)).toBeUndefined()
  expect(await directLookup(plan,"fr|https://example.org|",lookup)).toBeUndefined()
  expect(calls).toHaveLength(0)
  const hit=await directLookup(plan,"fr|Exampletown|CA",lookup)
  expect(hit?.card).toMatchObject({color:true,motion:true})
  expect(hit?.result).toContain("0 à 7 °C")
  expect(calls).toHaveLength(2)
  expect(calls.join(" ")).not.toContain("question")
  expect((await directLookup(plan,"fr|Exampletown|",async()=>({results:[place,place]})))?.result).toContain("country")
  expect(await directLookup(plan,"fr|Exampletown|",async()=>{throw Error()})).toBeUndefined()
  expect(await directLookup({...plan,format:"711"},"fr|Exampletown|",lookup)).toBeUndefined()
})
test("direct quote and air quality use public slots only",async()=>{
  const plan=planCard("CARD rates use --- Example",()=>({ok:true,v:1,spec:"100"}))!
  let calls=0
  const rate=async()=>{calls++;return {base:"EUR",quote:"CAD",date:"2026-01-01",rate:1.5}}
  expect((await directLookup(plan,"en|EUR|",rate))?.result).toContain("quote")
  expect(calls).toBe(0)
  expect((await directLookup(plan,"en|EUR|CAD",rate))?.result).toContain("1.5 CAD")
  expect(await directLookup({...plan,topic:"news"},"en|EUR|CAD",rate)).toBeUndefined()
  expect(calls).toBe(1)
  const air=await directLookup({...plan,topic:"air"},"en|Exampletown|",async()=>({
    results:[{name:"Exampletown",country_code:"US",latitude:43,longitude:-71}],
    current:{time:"2026-01-01T10:00",european_aqi:22}
  }))
  expect(air?.result).toContain("AQI 22")
})

test("wake profile resumes only for matching phrase and rate, without raw audio",()=>{
  const first=new Matcher();
  const word=Array.from({length:32},()=>[.6,-.8,...Array(14).fill(0)]);
  first.accept(word);
  expect(first.profile("A",48000)).toBeNull();
  first.accept(word);
  const profile=JSON.parse(JSON.stringify(first.profile("A",48000)));
  expect(Object.keys(profile).sort()).toEqual(["phrase","rate","samples","version"]);
  const next=new Matcher();
  expect(next.restore(profile,"B",48000)).toBe(false);
  expect(next.restore(profile,"A",44100)).toBe(false);
  expect(next.restore(profile,"A",48000)).toBe(true);
  expect(next.accept(word)).toBe("match");
  expect(next.accept(word.map(frame=>frame.map(x=>-x)))).toBe("skip");
});
test("invalid wake profiles cannot partially train a fresh detector",()=>{
  const word=Array.from({length:12},()=>[1,...Array(15).fill(0)]);
  const m=new Matcher();
  m.accept(word);m.accept(word);
  const p=m.profile("A",48000)!;
  for(const invalid of [null,{}, {...p,version:2}, {...p,samples:[p.samples[0]]},
    ...["?", "A".repeat(3000),btoa(String.fromCharCode(128).repeat(192)),btoa(String.fromCharCode(1).repeat(192))].map(b=>({...p,samples:[p.samples[0],b]}))]){
    const fresh=new Matcher();
    expect(fresh.restore(invalid,"A",48000)).toBe(false);
    expect(fresh.accept(word)).toBe("again");
  }
});

import {relayParams} from "./delegate/worker"

test("ordinary relay parameters return to voice even for missing card profiles",()=>{
  const plan=planCard("CARD news use --- Example",()=>null)!
  for(const prompt of [routeVoice("Example",true,()=>null,true).prompt,plan.prompt]){
    expect(prompt).toContain("NEED_PARAMS")
    expect(prompt).toContain("Do not ask the user")
    expect(prompt).toContain("secure dashboard")
  }
  const reply=JSON.stringify({tag:"NEED_PARAMS",field:"région"})
  expect(JSON.parse(relayParams(reply,plan.topic)!)).toEqual({tag:"NEED_PARAMS",topic:"news",field:"région"})
  expect(JSON.parse(relayParams(reply)!).topic).toBe("relay")
  expect(relayParams("42")).toBeUndefined()
  expect(relayParams('{"title":"Example"}')).toBeUndefined()
  for(const field of ["","mot de passe","confirmation","x".repeat(49),"ville?",null]){
    expect(relayParams(JSON.stringify({tag:"NEED_PARAMS",field}))).not.toContain("NEED_PARAMS")
  }
})

import {deliverAnswer} from "./delegate/worker"
test("a clarification is neither a display card nor a failed card requiring repair",async()=>{
  const plan=planCard("CARD weather use --- Example",()=>({ok:true,v:1,spec:"100"}))!
  const results:unknown[]=[]
  let repairs=0
  await deliverAnswer('{"tag":"NEED_PARAMS","field":"ville"}',plan,"Example","parent","manager",undefined,
    async (result,card)=>results.push([JSON.parse(result),card]),()=>{repairs++})
  expect(results).toEqual([[{tag:"NEED_PARAMS",topic:"weather",field:"ville"},undefined]])
  expect(repairs).toBe(0)
})

import {wantsDisplay} from "./server/app"
import {informationCard,prepareDisplay} from "./delegate/worker"
test("explicit visual requests also work outside structured topics",()=>{
  expect(wantsDisplay("Example","Affiche-moi le résultat")).toBe(true)
  expect(wantsDisplay("Show me a table","")).toBe(true)
  expect(wantsDisplay("Example","Une carte météo animée")).toBe(true)
  expect(wantsDisplay("Example","",true)).toBe(true)
  expect(wantsDisplay("Example","sans modale",true)).toBe(false)
  expect(wantsDisplay("Example","")).toBe(false)
  expect(informationCard("42",true,true)?.rows).toEqual(["42"])
  expect(informationCard("42",false,true)).toBeNull()
  expect(informationCard("Example ".repeat(300),true,false)?.rows[0]).toBe('Example '.repeat(300).trim())
  for(const result of ['{"tag":"NEED_PARAMS"}',"Delegation unconfirmed. Check OpenBot before retrying.","Confirmation","mot de passe","ob-ask",""]){
    expect(informationCard(result,true,true)).toBeNull()
  }
})

test("detached relay prepares only public display fields for the server",()=>{
  expect(prepareDisplay("42",undefined,true,true)?.rows).toEqual(["42"])
  const sample={title:"Example",rows:["A"],speech:"omit",source:"[Sample](https://example.com)",motion:true,color:true}
  expect(prepareDisplay("summary",sample,true,true)).toEqual({title:"Example",rows:["A"],source:"Sample",motion:true,color:true})
  for(const row of ["Verification code","<script>sample</script>","ob-ask","NEED_PARAMS"]){
    expect(prepareDisplay("summary",{...sample,rows:[row]},true,true)).toBeUndefined()
    expect(displayCard({...sample,rows:[row]})).toBeNull()
  }
  expect(prepareDisplay('{"tag":"NEED_PARAMS"}',undefined,true,true)).toBeUndefined()
  expect(prepareDisplay("42",undefined,false,true)).toBeUndefined()
  expect(prepareDisplay("Example",undefined,true,true,true)).toBeUndefined()
})

import {relayTopics} from "./server/server"
test("topic continuity, busy protection, switching, isolated surfaces and expiry",()=>{
  const index=relayTopics(),scope=crypto.randomUUID()
  const take=(topic:string,job:string,t=10,fresh=false)=>index.reserve(scope,"relay","example",topic,fresh,job,t)
  expect(index.reserve(scope,"relay","CARD weather use --- Example","",false,"first",0).thread).toBeUndefined()
  expect(take("weather","busy").busy).toBe(true)
  index.finish("first","ses_weather",5)
  expect(take("news","news").thread).toBeUndefined()
  index.finish("news","ses_news",11)
  expect(take("","more",12).thread).toBe("ses_news")
  expect(take("weather","back",13).thread).toBe("ses_weather")
  expect(index.reserve(scope,"other","example","weather",false,"different",14).thread).toBeUndefined()
  expect(index.reserve(crypto.randomUUID(),"relay","example","weather",false,"page",14).thread).toBeUndefined()
  index.finish("back",undefined,15)
  expect(take("weather","reset",16,true).thread).toBeUndefined()
  index.finish("reset","ses_temp",17)
  expect(take("weather","expired",1800020).thread).toBeUndefined()
})
test("one creation followed by a post, refusing stale replies and uncertain retries",async()=>{
  const commands:string[]=[]
  let posted="",initial=""
  const run=(args:string[])=>{
    if(args[0]==="start")initial=args.at(-1)!
    commands.push(args[0]!)
    if(args[0]==="post"){posted=args[2]!;return JSON.stringify({id:"ses_example",posted:true})}
    if(args[0]==="read")return posted?"[user] "+posted+"\n\n[assistant] Second":"[user] "+initial+"\n\n[assistant] First"
    return JSON.stringify({id:"ses_example",state:"idle",running:false,timeout:false})
  }
  let prior=""
  expect(await delegate("relay","Example",60,run,id=>{prior=id})).toBe("First")
  expect(await delegate("relay","Follow-up",60,run,undefined,prior)).toBe("Second")
  expect(commands.filter(c=>c==="start")).toHaveLength(1)
  expect(commands.filter(c=>c==="post")).toHaveLength(1)
  await expect(delegate("relay","Next",0.15,args=>args[0]==="read"?"[assistant] Stale":run(args),undefined,prior)).rejects.toThrow()
  expect(commands.filter(c=>c==="start")).toHaveLength(1)
})

test("voice closes only the result, never hands off or hangs up",()=>{
  const events:string[]=[]
  const close={name:"close_voice_card",call_id:"card-test",status:"completed",arguments:"{}"}
  for(const item of [close,{...close,status:"cancelled"},{...close,call_id:""},{...close,arguments:'{"id":"other"}'},{...close,arguments:"null"},{...close,arguments:"{"}]){
    dispatchVoiceTool(item,()=>events.push("hangup"),()=>events.push("delegate"),id=>events.push(id))
  }
  expect(events).toEqual(["card-test"])
})

import {displayDestination} from "./server/app"
test("spoken presentation overrides the rewritten task in both languages",()=>{
  for(const phrase of ["Montre moi la liste","Montre-moi ça","Montre‑moi le résultat","Peux-tu me montrer le résultat ?","Show me the result","SHOW   ME","Let me see the list"]){
    expect(displayDestination("Example",phrase,false)).toBe("modal")
  }
  for(const phrase of ["ma montre est lente","une montre mécanique","what time is it?"]){
    expect(displayDestination("Example",phrase)).toBe("auto")
  }
  for(const phrase of ["montre-moi ça dans le navigateur","show me in a new tab","show me in the chat","montre-moi ça en PDF"]){
    expect(displayDestination("Display it",phrase,true)).toBe("other")
  }
  for(const phrase of ["sans modale","ne me montre pas ça","à voix haute seulement","show me, but no modal","don't show me","Météo demain, ne montre rien","Weather tomorrow, do not show me a card"]){
    expect(displayDestination("Show me",phrase,true)).toBe("voice")
  }
  expect(displayDestination("Example","show me",true,"other")).toBe("modal")
  const card={title:"A",source:"B",speech:"C",rows:["D"],color:true,motion:true}
  expect(prepareDisplay("C",card,true,true,true)).toBeUndefined()
})

import {animationPreference} from "./server/app"
import {relayVisualCard,relayVisualPrompt} from "./delegate/worker"
test("animated relay cards use native data only, once, with explicit overrides",()=>{
  expect(animationPreference("Montre-moi une carte animée")).toBe(true)
  expect(animationPreference("sans animation")).toBe(false)
  expect(animationPreference("animated card")).toBe(true)
  expect(animationPreference("no animations")).toBe(false)
  expect(animationPreference("example")).toBeUndefined()
  expect(relayVisualPrompt(true)).toContain("SHOW_CARD")
  const sample={tag:"SHOW_CARD",title:"Example",source:"Source",rows:["One"],speech:"Summary",motion:true,color:true,code:"omit"}
  const card=relayVisualCard(JSON.stringify(sample))
  expect(card?.motion).toBe(true)
  expect(relayVisualCard(JSON.stringify({...sample,rows:[]}))).toBeUndefined()
  expect(relayVisualCard(JSON.stringify({...sample,tag:"NEED_PARAMS"}))).toBeUndefined()
  expect(prepareDisplay("Summary",card,true,true)).toEqual({title:"Example",source:"Source",rows:["One"],motion:true,color:true})
  expect(prepareDisplay("Summary",card,true,true,true,true)).toBeUndefined()
  expect(prepareDisplay("Summary",undefined,true,true,false,true)?.motion).toBe(true)
  expect(planCard("CARD weather once --- Example",()=>null,true)?.format).toBe("101")
  expect(planCard("CARD weather once -11 Example",()=>null,false)?.format).toBe("110")
})

import {repeatDisplay} from "./server/app"
test("only explicit redisplay commands reuse a relay snapshot",()=>{
  for(const t of ["Rouvre la modale !","Réaffiche-moi ça","Peux-tu rouvrir la modale ?","Show it again","Reopen the card"])expect(repeatDisplay(t)).toBe(true)
  for(const t of ["Ne rouvre pas la modale","show it again in the browser","montre-moi la météo de demain","affiche ça sans modale","open the settings","refresh the result"])expect(repeatDisplay(t)).toBe(false)
  expect(prepareDisplay("Example",undefined,true,true,false,true)).toEqual({title:"Résultat",source:"Voice Agent",rows:["Example"],color:false,motion:true})
})

import {sensitiveResult} from "./delegate/worker"
test("verification codes are withheld from relay results and display",()=>{
  for(const value of ["Code de vérification : 000000","Votre code à usage unique","One-time passcode","Verification code","OTP"]){
    expect(sensitiveResult(value)).toBe(true)
    expect(informationCard(value,true,true)).toBeNull()
  }
  expect(sensitiveResult("Prévisions sur sept jours")).toBe(false)
})

import {followupReply} from "./delegate/worker"
test("a clarification followed by progress and a delayed final weather card opens once",async()=>{
  const id="ses_example"
  const plan=planCard("CARD weather use --- Example",()=>({ok:true,v:1,spec:"111"}))!
  const ask=JSON.stringify({tag:"NEED_PARAMS",field:"ville"})
  const final=JSON.stringify({title:"Forecast",source:"Example",speech:"Clear",rows:["Sunny"]})
  let posts=0,reads=0,opens=0,starts=0,posted="",prior="",initial=""
  const run=(args:string[])=>{
    if(args[0]==="start"){starts++;initial=args.at(-1)!}
    if(args[0]==="post"){posts++;posted=args[2]!;return JSON.stringify({id,posted:true})}
    if(args[0]==="read"){
      if(!posted)return "[user] "+initial+"\n\n[assistant] "+ask
      const old="[user] Previous\n\n[assistant] "+ask
      if(++reads===1)return old
      if(reads===2)return old+"\n\n[user] "+posted+"\n\n[assistant] Checking"
      return old+"\n\n[user] "+posted+"\n\n[assistant] Checking\n\n[assistant] "+final+
        "\n\n(showing the last 16 visible of 20 text message(s); older text: omitted)"
    }
    return JSON.stringify({id,state:"idle",running:false,timeout:false})
  }
  const first=await delegate("relay",plan.prompt,60,run,key=>{prior=key})
  expect(relayParams(first,"weather")).toBeDefined()
  const result=await delegate("relay",plan.prompt+" ExampleCity",60,run,undefined,prior)
  expect(result).toBe(final)
  await deliverAnswer(result,plan,"sample",id,"relay",undefined,async(speech,card)=>{
    expect(card?.rows).toEqual(["Sunny"])
    if(prepareDisplay(speech,card,true,true))opens++
  },()=>{})
  expect([starts,posts,reads,opens]).toEqual([1,1,3,1])
})
test("ignore stale, intervening or missing relay replies",()=>{
  expect(()=>followupReply("[user] old\n\n[assistant] prior","current")).toThrow("anchor_missing")
  expect(()=>followupReply("[user] current\n\n[user] new\n\n[assistant] other","current")).toThrow("turn_changed")
  expect(()=>followupReply("[assistant] current\n\n[assistant] other","current")).toThrow("anchor_missing")
  expect(()=>followupReply("[user] current","current")).toThrow("reply_missing")
  expect(followupReply("[user] current\r\n\r\n[assistant] Good\r\n\r\n(all 2 text message(s) shown; 1 hidden)","current")).toBe("Good")
})
test("an uncertain post never resends the request or opens a replacement thread",async()=>{
  const ops:string[]=[]
  await expect(delegate("relay","Follow-up",60,args=>{
    ops.push(args[0]!)
    return JSON.stringify({id:"ses_example",state:"idle",running:false,timeout:false,posted:false})
  },undefined,"ses_example")).rejects.toThrow("post_receipt_failed")
  expect(ops).toEqual(["wait","post"])
})

test("same-call correction suppresses the obsolete lookup and only starts the latest in the original thread",()=>{
  const index=relayTopics(),scope=crypto.randomUUID(),events:string[]=[]
  const task="CARD weather use 711 Forecast"
  const format={flags:"711",mode:"use"}
  let turn=1
  index.reserve(scope,"relay",task,"weather",false,"first",Date.now(),"call",turn,format)
  const change=(job:string,call="call",query=task)=>index.correct(scope,"relay",query,call,{
    job,start:id=>events.push(job+" "+id),discard:()=>events.push("discard "+job)
  },id=>{events.push("cancel "+id);return true},++turn,format)
  expect(change("wrong","other")).toBe(false)
  expect(change("wrong","call","CARD air use --- Air")).toBe(false)
  expect(change("wrong","call","Send mail")).toBe(false)
  expect(change("second")).toBe(true)
  expect(change("third")).toBe(true)
  expect(index.prior(scope,"relay",task,"call",turn-1)).toBeUndefined()
  expect(index.prior(scope,"relay",task,"call",turn)).toBeUndefined()
  index.finish("first","ses_weather")
  index.finish("first","ses_stale",3)
  expect(events).toEqual(["cancel first","discard second","third ses_weather"])
  expect(change("fourth")).toBe(true)
  index.finish("third",undefined,4,true)
  expect(events.at(-1)).toBe("discard fourth")
})
test("waiting, capped and malformed thread receipts prevent posting",async()=>{
  for(const extra of [{waitingForUser:{title:"approval"}},{stepCapReached:true},{timeout:undefined},{id:"ses_other"}]){
    const ops:string[]=[]
    const result=await delegate("relay","Correction",60,args=>{
      ops.push(args[0]!)
      return JSON.stringify({id:"ses_test",timeout:false,running:false,state:"idle",...extra})
    },undefined,"ses_test").catch(e=>String(e))
    expect(result).toMatch(/pending|precheck_failed/)
    expect(ops).toEqual(["wait"])
  }
})
test("superseded card cannot trigger maintenance",async()=>{
  const plan=planCard("CARD weather use --- Example",()=>({ok:true,v:1,spec:"100"}))!
  let count=0
  await deliverAnswer(JSON.stringify({title:"Old",speech:"Old",source:"Example",rows:["Old"]}),plan,"sample","ses_test","relay",undefined,async()=>false,()=>{count++})
  expect(count).toBe(0)
})

import {publicCard,correctedTask} from "./server/server"
test("corrections respect the original format, same surface, call, relay and safe grammar",()=>{
  const index=relayTopics(),scope=crypto.randomUUID()
  const task="CARD weather use --- Forecast for Newtown"
  const format={mode:"once",flags:"711",motion:true,destination:"modal"}
  index.reserve(scope,"relay",task,"weather",false,"a",Date.now(),"call",4,format)
  index.finish("a","ses_public")
  expect(index.prior(scope,"relay",task,"call",5)).toEqual(format)
  expect(index.prior(scope,"other",task,"call",5)).toBeUndefined()
  expect(index.prior(scope,"relay",task,"different",5)).toBeUndefined()
  expect(index.prior(crypto.randomUUID(),"relay",task,"call",5)).toBeUndefined()
  expect(correctedTask(task,format)).toBe("CARD weather once 711 Forecast for Newtown")
  for(const bad of ["CARD air use 711 Old","CARD news use 711 Old","CARD weather save 800 Bad","Send message"]){
    expect(publicCard(bad)).toBeUndefined()
    expect(planCard(bad,()=>null)).toBeUndefined()
  }
})
test("a pending first turn keeps its id without reading or posting",async()=>{
  let thread=""
  const ops:string[]=[]
  await delegate("relay","sample",60,args=>{
    ops.push(args[0]!)
    return JSON.stringify({id:"ses_demo",state:"idle",running:false,timeout:false,waitingForUser:{title:"approval"}})
  },undefined,"",id=>{thread=id})
  expect(thread).toBe("ses_demo")
  expect(ops).toEqual(["start","wait"])
})
test("corrected lookup waits for confirmed idle and skips obsolete content",async()=>{
  const ops:string[]=[]
  let ready=""
  const answer=await delegate("relay","sample",60,args=>{
    ops.push(args[0]!)
    return JSON.stringify({id:"ses_demo",state:"idle",running:false,timeout:false})
  },id=>{ready=id},"",undefined,()=>true)
  expect(answer).toBe("")
  expect(ready).toBe("ses_demo")
  expect(ops).toEqual(["start","wait"])
})

import {responseOrigin,correctionCue} from "./server/app"
import {completeCard} from "./delegate/worker"
test("an ambiguous pair of reply starts cannot inherit the latest correction",()=>{
  const pending=["old"]
  expect(responseOrigin(pending,"new")).toBe("")
  expect(responseOrigin(pending,"new")).toBe("")
  expect(responseOrigin(pending,"later")).toBe("later")
  expect(correctionCue("Non, je voulais dire une autre ville")).toBe(true)
  expect(correctionCue("I meant another city")).toBe(true)
  expect(correctionCue("Show me today's forecast")).toBe(false)
  expect(completeCard('{"status":"checking"}')).toBe(false)
  expect(completeCard('{"title":"Forecast","speech":"Fine","source":"Sample","rows":["Sunny"]}')).toBe(true)
})
test("pending confirmation outranks an expired wait",async()=>{
  const commands:string[]=[]
  const reply=await delegate("relay","Example",60,args=>{
    commands.push(args[0]!)
    return JSON.stringify({id:"ses_sample",running:true,timeout:true,waitingForUser:{title:"approval"}})
  })
  expect(reply).toContain("pending")
  expect(commands).toEqual(["start","wait"])
})
test("resolved display settings survive a correction, ending the call drops its queue",()=>{
  const scope=crypto.randomUUID(),index=relayTopics(),task="CARD weather use --- Forecast"
  const format={flags:"---",mode:"use",destination:"voice",original:"Forecast tomorrow"}
  index.reserve(scope,"relay",task,"weather",false,"a",Date.now(),"call",1,format)
  index.finish("a","ses_original",Date.now(),false,"711")
  expect(index.prior(scope,"relay",task,"call",2)?.flags).toBe("711")
  index.reserve(scope,"relay",task,"weather",false,"b",Date.now(),"call",2,format)
  const events:string[]=[]
  expect(index.correct(scope,"relay",task,"call",{job:"c",start:()=>events.push("start"),discard:()=>events.push("discard")},()=>true,3,format)).toBe(true)
  index.end("call")
  index.finish("b","ses_original")
  expect(events).toEqual(["discard"])
  expect(index.prior(scope,"relay",task,"call",4)).toBeUndefined()
})

test("weather display recovers after a failed read without resubmitting",async()=>{
  const prompt="Read-only public weather card"
  const card=JSON.stringify({title:"Forecast",source:"Sample",speech:"Fine",rows:["Sunny"]})
  const ops:string[]=[],events:string[]=[]
  let sent=""
  const answer=await delegate("relay",prompt,60,args=>{
    if(args[0]==="start")sent=args.at(-1)!
    ops.push(args[0]!)
    if(args[0]==="read"){
      if(!ops.slice(0,-1).includes("read"))throw Error("unavailable")
      return "[user] "+sent+"\n\n[assistant] Checking\n\n[assistant] "+card
    }
    return JSON.stringify({id:"ses_demo",state:"idle",running:false,timeout:false})
  },undefined,"",undefined,undefined,code=>events.push(code))
  expect(answer).toBe(card)
  expect(ops).toEqual(["start","wait","read","wait","read"])
  expect(events).toEqual(["read_retry","read_recovered"])
})
test("read recovery stops at a confirmation, another turn or repeated errors",async()=>{
  for(const mode of ["pending","changed","failure"]){
    let reads=0,starts=0,sent=""
    const result=delegate("relay","Forecast",60,args=>{
      if(args[0]==="start"){starts++;sent=args.at(-1)!}
      if(args[0]==="read"){
        if(++reads===1||mode==="failure")throw Error("unavailable")
        return "[user] "+sent+"\n\n[assistant] First\n\n[user] Other\n\n[assistant] Wrong"
      }
      return JSON.stringify({id:"ses_demo",state:"idle",running:false,timeout:false,waitingForUser:mode==="pending"&&reads>0})
    })
    if(mode==="pending")expect(await result).toContain("pending")
    else await expect(result).rejects.toThrow(mode==="failure"?"read_failed":"turn_changed")
    expect(starts).toBe(1)
    expect(reads).toBe(mode==="pending"?1:mode==="failure"?4:2)
  }
})
test("first turn cannot be replaced by a later identical request",async()=>{
  let sent=""
  await expect(delegate("relay","Forecast",0.15,args=>{
    if(args[0]==="start")sent=args.at(-1)!
    if(args[0]==="read")return "[user] Forecast\n\n[assistant] Wrong"
    return JSON.stringify({id:"ses_demo",state:"idle",running:false,timeout:false})
  })).rejects.toThrow("anchor_missing")
  expect(sent).toMatch(/^Voice request /)
  expect(()=>followupReply("[user] other "+sent+"\n\n[assistant] Wrong",sent)).toThrow()
})
test("read recovery will not stop a different active turn",async()=>{
  const ops:string[]=[]
  const result=await delegate("relay","Forecast",60,args=>{
    ops.push(args[0]!)
    if(args[0]==="read")throw Error()
    const busy=ops.includes("read")
    return JSON.stringify({id:"ses_demo",state:busy?"busy":"idle",running:busy,timeout:busy})
  })
  expect(result).toContain("Time limit")
  expect(ops).toEqual(["start","wait","read","wait"])
})
test("short deadline caps waits and preserves a final unavailability explanation",async()=>{
  let sent="",reads=0
  const result=await delegate("relay","Read-only public weather card",0.15,(args,ms)=>{
    if(args[0]==="start")sent=args.at(-1)!
    else expect(ms).toBeLessThanOrEqual(150)
    if(args[0]==="read"){
      reads++
      return "[user] "+sent+"\n\n[assistant] UNAVAILABLE: Service unavailable."
    }
    return JSON.stringify({id:"ses_demo",state:"idle",running:false,timeout:false})
  })
  expect(reads).toBe(1)
  expect(result).toBe("Service unavailable.")
})

test("follow-up finds the same normalized turn outside the first window and removes only JSON fences",async()=>{
  const sizes:string[]=[],events:string[]=[]
  let posted="",posts=0
  const sample=JSON.stringify({title:"Preview",source:"Example",speech:"Fine",rows:["Fine"]})
  const result=await delegate("relay","Read-only public weather card.\n  Un été.",60,args=>{
    if(args[0]==="post"){posts++;posted=args[2]!}
    if(args[0]==="read"){
      sizes.push(args[2]!)
      if(args[2]==="16")return "[assistant] Older"
      const wrapped=posted.normalize("NFD").replace(/\s+/g,"  ")
      return "[user] Initial\r\n\r\n[assistant] Older\r\n\r\n[user] [teammate] "+wrapped+
        "\r\n\r\n[assistant] Progress\r\n\r\n[assistant] \x60\x60\x60json\n"+sample+"\n\x60\x60\x60"
    }
    return JSON.stringify({id:"ses_sample",state:"idle",timeout:false,running:false,posted:true})
  },undefined,"ses_sample",undefined,undefined,event=>events.push(event))
  expect(result).toBe(sample)
  expect(sizes).toEqual(["16","64"])
  expect(posts).toBe(1)
  expect(events).toEqual(["read_retry","read_recovered"])
  for(const body of [posted+" altered","prefix "+posted,posted.slice(0,60)]){
    expect(()=>followupReply("[user] "+body+"\n\n[assistant] Wrong",posted)).toThrow("anchor_missing")
  }
  for(const role of ["user","system","tool"]){
    expect(()=>followupReply("[user] "+posted+"\n[assistant] Progress\n["+role+"] Other\n[assistant] Wrong",posted)).toThrow("turn_changed")
  }
  expect(()=>followupReply("[user] "+posted+"\n\n[user] "+posted+"\n\n[assistant] Wrong",posted)).toThrow("turn_changed")
})

test("modal preferences carry only to a clarification of this call and topic",()=>{
  for(const variant of ["same","fresh","blocked","answered","ended","other call","other topic"]){
    const index=relayTopics(),scope=crypto.randomUUID()
    const delivery={call:"A",display:true,destination:"modal",motion:true}
    index.reserve(scope,"relay","Example","preview",false,"a",10,"A",1,undefined,delivery)
    index.finish("a","ses_example",11,variant==="blocked",undefined,variant!=="answered")
    if(variant==="ended")index.end("A")
    const next=index.reserve(scope,"relay","Updated",variant==="other topic"?"new":"preview",
      variant==="fresh","b",12,variant==="other call"?"B":"A",2)
    expect(next.clarification).toEqual(variant==="same"?delivery:undefined)
  }
})
