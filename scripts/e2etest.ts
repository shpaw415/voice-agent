// Zero-port integration checks. Never modify the installed plugin or contact xAI.
import {confidentialExamples,specializedDates,unsupportedScriptDates,confirmedDays,futureLookups,conflictingPairs,currentWeather,voiceDays} from "./public-cases"
import { createPluginTestHarness } from "@open-bot/plugin-server";
import { strict as assert } from "node:assert";
import { readFileSync, readdirSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {main as runWorker} from "../delegate/worker"
import {displayCard,safeSpeech} from "../server/card"
import {correctionInput} from "../server/app"
import { createVoiceApp,parseRoster } from "../server/server";

export async function checkVoiceRoutes() {
  let workers=0,relayOn=false
  let fixture:((id:string,dir:string)=>Promise<void>)|undefined
  let completion:Promise<void>|undefined
  const events:{verb:string,plan:any}[]=[]
  let next:any
  let signalLookup:(()=>void)|undefined
  const app=createVoiceApp({
    roster:()=>parseRoster(relayOn?"- A [route_a] notes\n    plugin: Voice Agent\n    skills: all\n- B [design_b] notes\n    plugin: Tool Factory\n    skills: all":""),
    worker:async(id,dir)=>{
      workers++
      if(!fixture)throw Error("worker forbidden")
      completion=fixture(id,dir)
      await completion
      return 0
    },
    engine:async(verb,plan)=>{
      events.push({verb,plan})
      if(verb==="run")signalLookup?.()
      return verb==="cancel"||verb==="receipt"?{ok:true}:next
    }
  })
  const t = await createPluginTestHarness(app, { pluginId: "voice-agent", config: { settings: {}, vault: {} } });
  try {
    for (const path of ["relay/cancel","relay/receipt","diagnostics","preferences","status", "calls", "calls/end", "session", "delegate", "delegate?id=bad"]) {
      const method = ["status", "calls", "delegate?id=bad"].includes(path) ? "GET" : "POST";
      for (const auth of ["none", "page"] as const) {
        const r = await t.fetch("/api/" + path, { auth, method });
        assert.ok([401, 403].includes(r.status), path);
      }
    }
    for (const auth of ["none","page"] as const) {
      assert.ok([401,403].includes((await t.fetch("/api/preferences",{auth})).status));
    }
    const post = (path: string, body: object) => t.fetch("/api/" + path, { method: "POST", auth: "owner", body });
    const get = (path: string) => t.fetch("/api/" + path, { auth: "owner" });
    for(const auth of ["none","page"] as const){
      assert.ok([401,403].includes((await t.fetch("/api/diagnostics",{auth})).status))
    }
    const ref="abcdef123456"
    assert.equal((await post("diagnostics",{ref,code:"requested"})).status,400)
    assert.equal((await post("diagnostics",{ref,code:"untrusted text"})).status,400)
    assert.equal((await post("diagnostics",{ref:"bad",code:"visual"})).status,400)
    assert.equal((await post("diagnostics",{ref,code:"visual",task:"must never be stored"})).status,200)
    assert.equal((await post("diagnostics",{ref,code:"duplicate"})).status,200)
    const history=await (await get("diagnostics")).json() as {rows:object[]}
    assert.ok(history.rows.some(row=>("code" in row)&&row.code==="duplicate"))
    assert.deepEqual(Object.keys(history.rows[0]!).sort(),["at","code","ref"])
    assert.ok(!JSON.stringify(history).includes("must never"))
    assert.equal((await post("session", {})).status, 400);
    assert.equal((await post("delegate", {task: " "})).status, 400);
    assert.equal((await post("card/reopen",{key:"unknown",data:{title:"Ignored"}})).status,404);
    assert.equal((await post("calls/end", {})).status, 400);
    mkdirSync(t.dataDir, {recursive: true});
    const id = crypto.randomUUID();
    const file = join(t.dataDir, "delegate-result-" + id + ".json");
    writeFileSync(file, JSON.stringify({result: "sample",ref,steps:[{code:"post_failed",at:Date.now()}]}));
    const path = "delegate?id=" + id;
    assert.deepEqual(await (await get(path)).json(), {done:true, result:"sample"});
    assert.equal(existsSync(file), false);
    assert.ok((await (await get("diagnostics")).text()).includes("post_failed"))
    assert.deepEqual(await (await get(path)).json(), {done:false});
    const journal=join(t.dataDir,"diagnostics.json")
    writeFileSync(journal,"[")
    assert.equal((await post("diagnostics",{ref,code:"speech"})).status,200)
    assert.equal(JSON.parse(await (await get("diagnostics")).text()).rows.length,1)
    writeFileSync(journal,JSON.stringify(Array.from({length:302},(_,i)=>({ref,code:"speech",at:Date.now()-1000+i}))))
    assert.equal(JSON.parse(await (await get("diagnostics")).text()).rows.length,300)
    writeFileSync(journal,JSON.stringify([{ref,code:"visual",at:Date.now()-86401000}]))
    assert.equal(JSON.parse(await (await get("diagnostics")).text()).rows.length,0)
    writeFileSync(join(t.dataDir,"calls.json"),JSON.stringify([{id}]));
    assert.equal((await post("calls/end",{id,durationSec:-3,userTurns:12000})).status,200);
    const {calls} = await (await get("calls")).json() as {calls: {durationSec:number;userTurns:number}[]};
    assert.equal(calls[0].durationSec,0);
    assert.equal(calls[0].userTurns,10000);
    t.seedConfig({settings:{provider:"openai",openai_voice:"eve",openai_model:"bad"},vault:{xai:{apiKey:"example"}}});
    const info = JSON.parse(await (await get("status")).text());
    assert.equal(info.hasKey,false);
    assert.equal(info.voice,"marin");
    assert.equal(info.model,"gpt-realtime");
    assert.equal((await post("session", {})).status,400);
    t.seedConfig({settings:{provider:"openai",openai_voice:"cedar",openai_model:"gpt-realtime-mini",gateway_base:"https://example.invalid"},vault:{"openai-api-key":{apiKey:"fictional-example"}}});
    let sid=""
    relayOn=true
    const original = globalThis.fetch;
    try {
      let minted = false;
      globalThis.fetch = Object.assign(async (url: unknown, init?: RequestInit) => {
        assert.equal(String(url),"https://api.openai.com/v1/realtime/client_secrets");
        assert.deepEqual(JSON.parse(String(init?.body)).session,{type:"realtime",model:"gpt-realtime-mini"});
        minted = true;
        return Response.json({value:"temporary"});
      }, original) as typeof fetch;
      assert.equal((await post("session",{expectedProvider:"xai"})).status,409);
      assert.equal(minted,false);
      const result = await (await post("session",{})).text();
      assert.ok(minted);
      sid=JSON.parse(result).sessionId;
      assert.ok(!result.includes("fictional-example"));
      assert.deepEqual(JSON.parse(result).tools.map((t:{name:string})=>t.name).sort(),["close_voice_card","delegate_openbot","end_call","reopen_voice_card"]);
      assert.match(JSON.parse(result).instructions,/For a correction keep CARD and direct even for destination=other/)
      assert.match(JSON.parse(result).instructions,/save by default for new functionality/)
      assert.equal(JSON.parse(result).voice,"cedar");
      assert.equal(JSON.parse(result).wsUrl,"wss://api.openai.com/v1/realtime?model=gpt-realtime-mini");
    } finally { globalThis.fetch = original; relayOn=false }
    // Simulate a worker handoff. Neither the speech provider nor a real modal is used.
    const card={title:"Example",source:"Public source",rows:["First","Second"],color:true,motion:false}
    const opens:Record<string,unknown>[]=[]
    let receipt:unknown={requestId:"req-test"}
    t.mockInteractions(async body=>{
      opens.push(body)
      await new Promise(resolve=>setTimeout(resolve,10))
      if(receipt===null)throw Error("unavailable")
      return receipt
    })
    function stage(snapshot:object,extra:object={}){
      const job=crypto.randomUUID()
      const ready=join(t.dataDir,"delegate-ready-"+job+".json")
      writeFileSync(ready,JSON.stringify({at:Date.now(),sid,ref,result:"Summary",modal:"unconfirmed",snapshot,...extra}),{mode:0o600})
      return "delegate?id="+job
    }
    const visual=stage({...card,speech:"omit",extra:"omit"})
    for(const auth of ["page","none"] as const){
      assert.ok([401,403].includes((await t.fetch("/api/"+visual,{auth})).status))
    }
    assert.equal(opens.length,0)
    const pair=await Promise.all([get(visual),get(visual)])
    const results=await Promise.all(pair.map(async res=>JSON.parse(await res.text())))
    const delivered=results.find(res=>res.done)
    assert.equal(results.filter(res=>res.done).length,1)
    assert.equal(opens.length,1)
    assert.deepEqual(opens[0],{pluginId:"voice-agent",op:"open",id:"voice-card",data:{...card,ref},timeout:120000})
    assert.equal(delivered.result,"Summary")
    assert.equal(delivered.modal,"requested")
    assert.equal(typeof delivered.replay,"string")
    assert.equal(delivered.snapshot,undefined)
    assert.deepEqual(await (await get(visual)).json(),{done:false})
    const replay={sid,key:delivered.replay,ref:"123456abcdef",data:{title:"Ignore"}}
    assert.equal((await post("card/reopen",{...replay,sid:"absent"})).status,404)
    assert.equal((await post("card/reopen",replay)).status,200)
    assert.equal(opens.length,2)
    assert.deepEqual(opens[1]!.data,{...card,ref:replay.ref})
    for(const invalid of [{rows:[]},{title:"Verification code"},{rows:["<script>"]},{motion:"yes"}]){
      const filtered=await get(stage({...card,...invalid}))
      assert.deepEqual(await filtered.json(),invalid.title||invalid.rows?.length?
        {done:true,result:"Protected information. Check OpenBot."}:{done:true,modal:"unconfirmed",result:"Summary"})
    }
    const protectedLabels=["code d’accès","code de récupération","passphrase","recovery code","seed phrase","IBAN","numéro de carte","CVC","CVV",
      "SMS code", "Your sign-in code is", "Code reçu par SMS", "Phrase de passe", "temporary code",
      "code confidentiel","code de double authentification","Code SMS","Sign in code"].map(label=>label+" "+ "1".repeat(6))
    const digits="1".repeat(6)
    protectedLabels.push(...confidentialExamples,"Use "+digits+" to sign in","Utilisez "+digits+" pour vous connecter",
      "Vos mots de passe : exemple","Mes mots de passe : exemple","Verify your account with "+digits)
    for(const label of protectedLabels){
      for(const path of [stage(card,{result:label}),stage({...card,rows:[label]}),
        stage(card,{result:JSON.stringify({tag:"NEED_PARAMS",field:label})})]){
        assert.deepEqual(await (await get(path)).json(),{done:true,result:"Protected information. Check OpenBot."})
      }
    }
    for(const skip of [{at:Date.now()-601000},{blocked:true},{superseded:true}]){
      await get(stage(card,skip))
    }
    assert.equal(opens.length,2)
    for(const bad of [{requestId:""},null]){
      receipt=bad
      const before=opens.length
      const uncertain=stage(card)
      assert.deepEqual(await (await get(uncertain)).json(),{done:true,modal:"unconfirmed",result:"Summary"})
      assert.deepEqual(await (await get(uncertain)).json(),{done:false})
      assert.equal(opens.length,before+1)
    }
    relayOn=true
    receipt={requestId:"req-direct"}
    let turn=0
    const request=async(body:object)=>{
      const res=await post("delegate",{sid,turn:++turn,ref:crypto.randomUUID().slice(-12),fr:true,...body})
      assert.equal(res.status,200)
      return JSON.parse(await res.text())
    }
    const initialFiles=readdirSync(t.dataDir).sort()
    for(const label of protectedLabels){
      const blocked=await request({task:label})
      assert.ok(blocked.done&&blocked.result.includes("coffre"))
      const masked=await request({task:"CARD weather use --- Weather",correction:true,spoken:label})
      assert.ok(masked.done&&masked.result.includes("coffre"))
    }
    assert.equal(workers,0)
    assert.equal(events.length,0)
    assert.deepEqual(readdirSync(t.dataDir).sort(),initialFiles)
    const weather={task:"CARD weather save --- Affiche la météo de demain",direct:"fr||",display:true}
    const challenge=()=>({status:"need",field:"city",ticket:{id:"weather",field:"city",format:"20010",epoch:1,v:2,expires:Date.now()+90000,key:crypto.randomUUID()}})
    next=challenge()
    const expectedKey=next.ticket.key
    const beforeDirect=opens.length
    const prompt=await request(weather)
    assert.equal(prompt.result,JSON.stringify({tag:"NEED_PARAMS",field:"ville"}))
    assert.equal(opens.length,beforeDirect)
    next={status:"ok",card,receipt:crypto.randomUUID(),speech:"Public summary"}
    const done=await request({parameter:"Exampletown",ticket:prompt.ticket})
    assert.equal(done.modal,"requested")
    assert.equal(done.done,true)
    assert.equal(opens.length,beforeDirect+1)
    assert.deepEqual(events.map(x=>x.verb),["run","run","receipt"])
    assert.equal(events[1]!.plan.resume.key,expectedKey)
    assert.equal(events[1]!.plan.scope,events[0]!.plan.scope)
    assert.equal(events[1]!.plan.params.city,"Exampletown")
    assert.equal(events[1]!.plan.task,undefined)
    const stale=(ticket:string)=>post("delegate",{sid,turn:++turn,parameter:"Exampletown",ticket})
    assert.equal((await stale(prompt.ticket)).status,409)
    next=challenge()
    const pending=await request({...weather,fresh:true})
    assert.equal((await post("relay/cancel",{sid,key:pending.ticket})).status,200)
    assert.equal((await stale(pending.ticket)).status,409)
    assert.equal(events.at(-1)?.verb,"cancel")
    next=challenge()
    next.ticket.expires=Date.now()-1
    assert.equal((await request(weather)).ticket,undefined)
    for(const [lang,destination] of [["fr","other"],["en","other"],["fr","voice"],["en","voice"]]){
      next=challenge()
      const r=await request({...weather,fresh:true,direct:lang+"||"})
      next={status:"ok",card,receipt:crypto.randomUUID(),speech:"Public summary"}
      const a=await request({ticket:r.ticket,parameter:"Exampletown",destination})
      assert.equal(a.result,next.speech)
      assert.equal(a.modal,undefined)
      assert.equal(opens.length,beforeDirect+1)
    }
    next=challenge()
    const partial=await request({...weather,fresh:true})
    next={status:"ok",speech:"Summary"}
    const fix=await request({...weather,task:"CARD weather save --- Météo de demain à Exampletown au Canada",correction:true,direct:"fr|Exampletown|CA"})
    assert.equal(fix.modal,"unavailable")
    assert.equal(fix.result,"Summary")
    assert.equal((await stale(partial.ticket)).status,409)
    const revised=await request({task:"CARD weather use --- Plutôt aujourd’hui",correction:true,direct:"fr||"})
    assert.equal(revised.result,"Summary")
    assert.equal(events.at(-1)!.plan.params.city,"Exampletown")
    assert.equal(events.at(-1)!.plan.params.day,0)
    for(const {lang,query,day} of confirmedDays){
      const count=events.length, initialWorkers=workers
      await request({task:"CARD weather use --- Weather",day:1-day,direct:lang+"|Exampletown|CA",fresh:true})
      const response=await request({task:"CARD weather use --- "+query,correction:true,direct:lang+"||"})
      assert.equal(response.result,"Summary")
      const plans=events.slice(count).filter(e=>e.verb==="run")
      assert.equal(plans.length,2)
      assert.equal(plans[1]!.plan.params.city,"Exampletown")
      assert.equal(plans[1]!.plan.params.country,"CA")
      assert.equal(plans[1]!.plan.params.day,day)
      assert.equal(workers,initialWorkers)
    }
    for(const row of ["12.5 – 23.5 °C","Demain · Clair · -1,2 à 3,4 °C · 10 %"]){
      next={status:"ok",card:{...card,rows:[row]},receipt:crypto.randomUUID(),speech:row}
      const result=await request({...weather,direct:"fr|Exampletown|CA",fresh:true})
      assert.equal(result.result,row)
      assert.equal(result.modal,"requested")
      assert.deepEqual((opens.at(-1)!.data as {rows:string[]}).rows,[row])
    }
    for(const [lang,query] of voiceDays){
      const count=opens.length, initialWorkers=workers, start=events.length
      next={status:"ok",card,receipt:crypto.randomUUID(),speech:"Spoken forecast"}
      const task="CARD weather use --- "+query
      for(const correction of [false,true]){
        const value=await request({task,correction,direct:lang+"|Exampletown|CA",destination:"voice",display:false})
        assert.equal(value.result,next.speech)
        assert.equal(value.modal,undefined)
      }
      const plans=events.slice(start).filter(e=>e.verb==="run")
      assert.equal(plans.length,2)
      assert.ok(plans.every(e=>e.plan.params.day===1&&e.plan.voice&&!e.plan.show))
      assert.equal(opens.length,count)
      assert.equal(workers,initialWorkers)
    }
    // Supersede a resumed lookup after it has consumed its key, before it resolves.
    next=challenge()
    const during=await request({...weather,fresh:true})
    let release!:(result:object)=>void
    next=new Promise(resolve=>{release=resolve})
    const started=new Promise<void>(resolve=>{signalLookup=resolve})
    const late=request({ticket:during.ticket,parameter:"Exampletown",quiet:true})
    const beforeCorrection=opens.length
    try{
      await Promise.race([started,late.then(()=>{throw Error("lookup skipped")})])
      signalLookup=undefined
      next={status:"ok",card,receipt:crypto.randomUUID(),speech:"Current summary"}
      const current=await request({task:"CARD weather use --- Today instead",correction:true,direct:"en||"})
      assert.equal(current.result,next.speech)
      assert.equal(current.modal,undefined)
      const plan=events.filter(e=>e.verb==="run").at(-1)!.plan
      assert.equal(plan.params.city,"Exampletown")
      assert.equal(plan.params.day,0)
      assert.equal(plan.resume,undefined)
    }finally{
      release({status:"ok",card,receipt:crypto.randomUUID(),speech:"Old summary"})
    }
    assert.equal((await late).superseded,true)
    assert.equal(opens.length,beforeCorrection)
    // Intentional race: the old lookup completes after an ambiguous city edit
    // but before the caller clarifies it. A later correct answer must still work.
    for(const lang of ["fr","en"])for(const stage of ["pending","running","done"]){
      const count=opens.length, before=events.length, starts=workers
      const first=lang==="fr"?"Météo de demain":"Weather tomorrow"
      const edit=lang==="fr"?"Je voulais dire Newtown":"I meant Newtown"
      const pending=stage==="pending", running=stage==="running"
      const obsolete={status:"ok",card,cache:{old:true},receipt:crypto.randomUUID(),speech:"Obsolete forecast"}
      let finish!:(result:object)=>void
      next=pending?{status:"need",field:"region",ticket:{...challenge().ticket,field:"region"}}:
        running?new Promise(resolve=>{finish=resolve}):obsolete
      const arrived=new Promise<void>(resolve=>{signalLookup=resolve})
      const slow=request({...weather,task:"CARD weather save 211 "+first,direct:lang+"|Exampletown|CA",fresh:true})
      const task="CARD weather use --- "+edit
      const date=lang==="fr"?"Aujourd’hui plutôt":"Today instead"
      const body={sid,task,...correctionInput(edit,task,false),direct:lang+"||CA"}
      let ticket:string|undefined
      try{
        if(running)await Promise.race([arrived,slow.then(()=>{throw Error("lookup skipped")})])
        else{
          const initial=await slow
          if(pending){ticket=initial.ticket;assert.ok(ticket)}
          else assert.equal(initial.result,obsolete.speech)
        }
        signalLookup=undefined
        next={status:"uncertain"}
        for(const bad of [
          {...correctionInput(date,task,true),direct:lang+"|Newtown|CA"},
          {spoken:lang==="fr"?"Change la ville pour Newtown":"Change the city to Newtown",direct:lang+"|Exampletown|CA",region:"Newtown"},
          {spoken:lang==="fr"?"Change la ville pour New York":"Change the city to New York",direct:lang+"|New|CA",region:"York"},
          {spoken:date,direct:lang+"|Exampletown|US"},{spoken:date,region:"Other Region"},
          {direct:lang+"|Othertown|CA"},{direct:lang+"|Newtown|US"},
          {direct:lang+"|Newtown|CA",region:"Other Region"},{}
        ]){
          const failed=await post("delegate",{...body,...bad,turn:++turn})
          assert.equal(failed.status,409)
          assert.deepEqual(await failed.json(),{error:"invalid_correction"})
        }
        assert.equal((await post("delegate",{...body,turn,direct:lang+"|Newtown|CA"})).status,409)
      }finally{
        signalLookup=undefined
        if(running)finish(obsolete)
      }
      if(running)assert.deepEqual(await slow,{done:true,superseded:true})
      if(ticket)assert.equal((await stale(ticket)).status,409)
      assert.equal(opens.length,count+Number(stage==="done"))
      assert.equal(events.slice(before).filter(e=>e.verb==="run").length,1)
      next={status:"ok",card:{...card,title:"Newtown"},receipt:crypto.randomUUID(),speech:"New forecast"}
      const result=await request({...body,day:0,direct:lang+"|Newtown|CA"})
      assert.equal(result.result,"New forecast")
      assert.equal(result.modal,"requested")
      assert.equal(opens.length,count+1+Number(stage==="done"))
      assert.equal((opens.at(-1)!.data as {title:string}).title,"Newtown")
      const actual=events.slice(before).filter(e=>e.verb==="run")
      assert.equal(actual.length,2)
      const plan=actual[1]!.plan
      assert.equal(plan.params.city,"Newtown")
      assert.equal(plan.params.day,1)
      assert.equal(plan.flags,"211")
      assert.equal(plan.resume,undefined)
      assert.equal(plan.cache,undefined)
      assert.equal(workers,starts)
    }
    for(const [lang,query] of [["fr","Plutôt aujourd’hui, dans le navigateur"],["en","Today instead, in the browser"]]){
      next={status:"ok",card,receipt:crypto.randomUUID(),speech:"Current summary"}
      await request({...weather,direct:lang+"|Exampletown|CA",fresh:true})
      const count=opens.length
      const alt=await request({task:"CARD weather use --- "+query,correction:true,direct:lang+"||",destination:"other"})
      assert.equal(alt.result,next.speech)
      assert.equal(alt.modal,undefined)
      assert.equal(opens.length,count)
      const plan=events.filter(e=>e.verb==="run").at(-1)!.plan
      assert.equal(plan.params.city,"Exampletown")
      assert.equal(plan.params.day,0)
      assert.equal(plan.voice,true)
      const phrase=lang==="fr"?"Je voulais dire Newtown, dans le navigateur":"I meant Newtown, in the browser"
      const correction={correction:true,destination:"other",display:false,topic:"weather"}
      for(const [criteria,value] of (lang==="fr"?
        [["Au Canada plutôt",{direct:"fr||CA"}],["Dans la région Example Region",{region:"Example Region"}]]:
        [["Canada instead",{direct:"en||CA"}],["In Example Region instead",{region:"Example Region"}]]) as [string,object][]){
        const changed=await request({task:"CARD weather use --- "+criteria,...correction,...value})
        assert.equal(changed.result,next.speech)
        const location=events.filter(e=>e.verb==="run").at(-1)!.plan.params
        assert.equal(location.city,"Exampletown")
        assert.equal(location.country,"CA")
        if("region" in value)assert.equal(location.region,value.region)
      }
      const unanswered=events.length, workerCount=workers
      for(const task of [phrase,"CARD weather use --- "+phrase]){
        for(const partial of [{},{direct:lang+"||CA"},{direct:lang+"|Exampletown|CA"},{direct:lang+"||",region:"Example Region"},
          {direct:lang+"||CA",pair:"EUR|CAD"},{direct:lang+"||CA",region:"Example Region",pair:"EUR|CAD"}]){
          const response=await post("delegate",{sid,turn:++turn,task,...correction,...partial})
          assert.equal(response.status,409)
          assert.deepEqual(await response.json(),{error:"invalid_correction"})
        }
      }
      assert.equal(workers,workerCount)
      assert.equal(events.length,unanswered)
      assert.equal(opens.length,count)
      const city=await request({task:"CARD weather use --- "+phrase,...correction,direct:lang+"|Newtown|CA"})
      assert.equal(city.modal,undefined)
      assert.equal(opens.length,count)
      assert.equal(events.filter(e=>e.verb==="run").at(-1)!.plan.params.city,"Newtown")
    }
    // An ambiguous rate edit must neither replay the original pair nor let
    // the previous in-flight answer publish during clarification.
    for(const topic of ["rates","weather","air"])for(const lang of ["fr","en"])for(const stage of ["pending","running","done"]){
      const combined=topic!=="rates"
      const prefix="CARD "+topic+" use --- "
      const count=opens.length, before=events.length, starts=workers
      const pending=stage==="pending", running=stage==="running"
      const first=lang==="fr"?"Taux de change":"Exchange rates"
      const edit=lang==="fr"?"Je voulais dire USD plutôt":"I meant USD instead"
      const initial=combined?{task:prefix+topic+" and "+first,direct:lang+"|Exampletown|CA",combine:["rates"],
        pair:"EUR|CAD",fresh:true,display:true}:{task:prefix+first,direct:lang+"|EUR|"+(pending?"":"CAD"),fresh:true,display:true}
      const obsolete={status:"ok",receipt:crypto.randomUUID(),card,speech:"Previous rate"}
      let finish!:(value:object)=>void
      const arrived=new Promise<void>(resolve=>{signalLookup=resolve})
      const field=combined?"region":"quote"
      next=pending?{status:"need",field,ticket:{id:combined?topic+"-rates":"rates",field,format:"10010",
        epoch:1,v:1,expires:Date.now()+90000,key:crypto.randomUUID()}}:running?new Promise(resolve=>{finish=resolve}):obsolete
      const previous=request(initial)
      let ticket:string|undefined
      try{
        if(running)await Promise.race([arrived,previous.then(()=>{throw Error("lookup skipped")})])
        else{
          const firstResult=await previous
          ticket=firstResult.ticket
          if(pending)assert.ok(ticket)
          else assert.equal(firstResult.result,obsolete.speech)
        }
        // A wrongly dispatched correction must fail the check immediately,
        // without waiting on the intentionally held original lookup.
        next={status:"uncertain"}
        const edits:[string,string][]=(pending?["|"]:["|","EUR|CAD","USD|","|USD","EUR|USD"]).map(slots=>[edit,slots])
        const city=lang==="fr"?"Je voulais dire Newtown":"I meant Newtown"
        const date=lang==="fr"?"Aujourd’hui plutôt":"Today instead"
        const bad:object[]=combined?[
          {task:prefix+date,direct:lang+"|Newtown|CA"},
          {task:prefix+date,direct:lang+"||US"},
          {task:prefix+date,direct:lang+"||CA",region:"Other Region"},
          {task:prefix+city,direct:lang+"|Othertown|CA"},
          {task:prefix+city,direct:lang+"|Newtown|CA",pair:"EUR|USD"},
          {task:prefix+city,direct:lang+"||CA",pair:"EUR|CAD"},
          {task:prefix+edit,direct:lang+"||",pair:"EUR|USD"},
          {task:prefix+(lang==="fr"?"Remplace CAD par USD":"Change CAD to USD"),direct:lang+"||",pair:"CAD|USD"}
        ]:[...conflictingPairs(lang),...edits].map(([query,slots])=>({task:prefix+query,direct:lang+"|"+slots}))
        const rewrite=prefix+(lang==="fr"?"CAD vers USD":"CAD to USD")
        const spoken=lang==="fr"?"Remplace CAD par USD":"Change CAD to USD"
        const input=correctionInput(spoken,rewrite,false)
        assert.equal(input.correction,true)
        bad.unshift({task:rewrite,...correctionInput(lang==="fr"?"Ne remplace pas CAD par USD":"Don't change CAD to USD",rewrite,true),
          ...(combined?{pair:"EUR|USD",direct:lang+"||"}:{direct:lang+"|EUR|USD"})})
        bad.unshift({task:rewrite,...correctionInput(lang==="fr"?"Je refuse de remplacer CAD par USD":"I refuse to change CAD to USD",rewrite,false),
          ...(combined?{pair:"EUR|USD",direct:lang+"||"}:{direct:lang+"|EUR|USD"})})
        bad.unshift({task:rewrite,...input,...(combined?{pair:"CAD|USD",direct:lang+"||"}:{direct:lang+"|CAD|USD"})})
        for(const body of bad){
          const res=await post("delegate",{sid,turn:++turn,...body,correction:true})
          assert.equal(res.status,409)
          assert.deepEqual(await res.json(),{error:"invalid_correction"})
        }
      }finally{
        signalLookup=undefined
        if(running)finish(obsolete)
      }
      if(running)assert.deepEqual(await previous,{done:true,superseded:true})
      if(ticket){
        assert.equal((await stale(ticket)).status,409)
        assert.equal(events.slice(before).filter(e=>e.verb==="cancel").length,1)
      }
      assert.equal(opens.length,count+Number(stage==="done"))
      assert.equal(events.slice(before).filter(e=>e.verb==="run").length,1)
      assert.equal(workers,starts)
      next={status:"ok",receipt:crypto.randomUUID(),card,speech:"New rate"}
      const rewrite=prefix+(lang==="fr"?"CAD vers USD":"CAD to USD")
      const spoken=lang==="fr"?"Remplace CAD par USD":"Change CAD to USD"
      const fixed=await request(combined?{
        task:prefix+(lang==="fr"?"Change la devise de départ pour USD":"Change the base to USD"),
        pair:"USD|CAD",direct:lang+"||",correction:true
      }:{task:pending?prefix+"EUR to USD":rewrite,...correctionInput(pending?"EUR to USD":spoken,rewrite,true),
        direct:lang+"|EUR|USD"})
      assert.equal(fixed.result,"New rate")
      const runs=events.slice(before).filter(e=>e.verb==="run")
      assert.equal(runs.length,2)
      assert.equal(runs[1]!.plan.spoken,undefined)
      assert.ok(!JSON.stringify(runs[1]!.plan).includes(spoken))
      if(combined){
        const {base,quote,city,country}=runs[1]!.plan.params
        assert.deepEqual({base,quote,city,country},{base:"USD",quote:"CAD",city:"Exampletown",country:"CA"})
        assert.equal(runs[1]!.plan.id,topic+"-rates")
      }else assert.deepEqual(runs[1]!.plan.params,{base:"EUR",quote:"USD"})
      assert.equal(runs[1]!.plan.resume,undefined)
      assert.equal(opens.length,count+1+Number(stage==="done"))
    }
    next={status:"navigation",destination:"automations",pick:true,receipt:"bad"}
    assert.equal((await request({task:"DASH pick automations"})).nav,undefined)
    next.receipt=crypto.randomUUID()
    const nav=await request({task:"DASH pick automations"})
    assert.equal(safeSpeech(nav.result),true)
    const confirm={sid,key:nav.navKey,status:"completed"}
    assert.equal((await post("relay/receipt",{...confirm,key:"expired"})).status,409)
    assert.equal((await post("relay/receipt",confirm)).status,200)
    assert.equal((await post("relay/receipt",confirm)).status,409)
    next={status:"navigation",destination:"automations",pick:false,receipt:crypto.randomUUID()}
    const navEn=await request({task:"DASH open automations",fr:false})
    assert.equal(safeSpeech(navEn.result),true)
    assert.equal((await post("relay/receipt",{sid,key:navEn.navKey,status:"completed"})).status,200)
    for(const [task,arg,value,unit] of [["2 km en m","distance:2",2000,"m"],["8 / 2","sur:8:2",4,""],["1.2 + 3.4","plus:1.2:3.4",4.6,""],
      ["CALC plus-moins-fois 0.1:0.2:0.3:999999","plus-moins-fois:0.1:0.2:0.3:999999",0,""],["CALC plus-fois 2:3:4","plus-fois:2:3:4",20,""],["CALC plus-fois-moins 2:3:4:7","plus-fois-moins:2:3:4:7",13,""]] as const){
      next={ok:true,route:"local",unit,value}
      assert.equal((await request({task})).result,(value+" "+unit).trim())
      assert.deepEqual(events.at(-1),{verb:"calculate",plan:{arg}})
      next.value=99
      assert.equal((await request({task})).result,"Calcul indisponible.")
      next={blocked:true}
      assert.equal((await request({task})).result,"Calcul indisponible.")
    }
    for(const [task,value] of [["1 / 3",1/3],["CALC fois-fois 999999:999999:999999",999999**3]] as const){
      next={ok:true,route:"local",unit:"",value}
      const result=await request({task,display:true})
      assert.equal(result.result,String(Number(value.toPrecision(15))))
      assert.equal(result.modal,"requested")
      const snapshot=opens.at(-1)!.data
      assert.deepEqual(displayCard(snapshot,true)?.rows,[result.result])
      assert.equal(displayCard(snapshot),null)
      assert.equal((await post("card/reopen",{sid,key:result.replay,ref})).status,200)
    }
    const tiny={task:"CALC sur-sur-sur 1:999999:999999:999999"}
    next={ok:true,route:"local",unit:"",value:0}
    assert.equal((await request(tiny)).result,"Calcul indisponible.")
    next.value=1/999999**3
    assert.equal((await request(tiny)).result,String(Number(next.value.toPrecision(15))))
    next={status:"ok",speech:"Public summary"}
    const ready={task:"CARD weather use --- Météo",direct:"fr|Exampletown|CA"}
    await request(ready)
    const start=performance.now(),n=events.length
    for(let i=0;i<100;i++)assert.equal((await request(ready)).result,next.speech)
    assert.ok(performance.now()-start<10000)
    assert.equal(events.length-n,100)
    relayOn=false
    assert.equal((await post("delegate",{...weather,sid,turn:++turn})).status,503)
    assert.equal(events.length-n,100)
    assert.equal(workers,0)
    assert.equal(readdirSync(t.dataDir).some(name=>name.startsWith("delegate-task-")),false)
    // An ordinary non-CARD clarification keeps its thread and display choice.
    relayOn=true
    const scope=crypto.randomUUID()
    const relayActions:string[]=[]
    fixture=async(id,dir)=>{
      let prompt=""
      await runWorker({id,dir,lookup:()=>null,inventory:()=>"",bind:()=>{},deposit:()=>{},count:()=>undefined,
        run:args=>{
          if(args[0]==="start"||args[0]==="post"){relayActions.push(args[0]);prompt=args.at(-1)!}
          if(args[0]==="read"){
            const answer=relayActions.length===1?{tag:"NEED_PARAMS",field:"ville"}:
              {tag:"SHOW_CARD",title:"Example",source:"Public source",rows:["Exampletown"],color:true,motion:false,speech:"Summary"}
            return "[user] "+prompt+"\n\n[assistant] "+JSON.stringify(answer)
          }
          return JSON.stringify({id:"ses_travel",posted:true,state:"idle",running:false,timeout:false})
        }})
    }
    const chat=async(task:string,topic:string,display:boolean)=>{
      const queued=await post("delegate",{sid,turn:++turn,task,scope,topic,display,fr:true})
      assert.equal(queued.status,202)
      const job=JSON.parse(await queued.text())
      await completion
      return JSON.parse(await (await get("delegate?id="+job.id)).text())
    }
    const topicBefore=opens.length
    const question=await chat("Montre les destinations","travel",true)
    assert.equal(question.chatQuestion,true)
    assert.deepEqual(JSON.parse(question.result),{tag:"NEED_PARAMS",topic:"travel",field:"ville"})
    assert.equal(opens.length,topicBefore)
    const travel=await chat("Destinations à Exampletown",JSON.parse(question.result).topic,false)
    assert.deepEqual(relayActions,["start","post"])
    assert.equal(travel.modal,"requested")
    assert.equal(opens.length,topicBefore+1)
    assert.equal(workers,2)
    // Hold an hourly request while the owner corrects only the city.
    const previousEvents=events.length,previousOpens=opens.length
    let resume!:()=>void,arrived!:()=>void
    const hold=new Promise<void>(resolve=>resume=resolve)
    const second=new Promise<void>(resolve=>arrived=resolve)
    const actions:string[]=[]
    fixture=async(id,dir)=>{
      const file=join(dir,"delegate-task-"+id+".json")
      const task=JSON.parse(readFileSync(file,"utf8"))
      if(!task.correction){
        await hold
        assert.equal(existsSync(file),false)
        writeFileSync(join(dir,"delegate-result-"+id+".json"),JSON.stringify({ref:task.ref,at:Date.now(),thread:"ses_hourly",superseded:true}))
        return
      }
      arrived()
      assert.equal(task.previous,"ses_hourly")
      assert.match(task.original,/hourly/)
      assert.match(task.task,/Newtown/)
      let prompt=""
      await runWorker({id,dir,lookup:()=>({ok:true,spec:"100",v:1}),inventory:()=>"",bind:()=>{},deposit:()=>{},count:()=>undefined,
        run:args=>{
          if(args[0]==="start"||args[0]==="post"){actions.push(args[0]);prompt=args.at(-1)!}
          if(args[0]==="read")return "[user] "+prompt+"\n\n[assistant] "+JSON.stringify({
            title:"Newtown",source:"Public source",speech:"Hourly result",rows:["Newtown"]})
          return JSON.stringify({id:"ses_hourly",posted:true,state:"idle",running:false,timeout:false})
        }})
    }
    const hourly=async(task:string,correction:boolean)=>{
      const res=await post("delegate",{task,topic:"weather",display:true,scope,sid,turn:++turn,correction})
      assert.equal(res.status,202)
      return JSON.parse(await res.text()).id
    }
    const oldId=await hourly("CARD weather use --- hourly weather in Exampletown",false)
    const originalTask=completion
    const newId=await hourly("CARD weather use --- Newtown instead",true)
    resume()
    await originalTask
    await second
    await completion
    assert.equal(JSON.parse(await (await get("delegate?id="+oldId)).text()).superseded,true)
    const updated=JSON.parse(await (await get("delegate?id="+newId)).text())
    assert.equal(updated.result,"Hourly result")
    assert.equal(updated.modal,"requested")
    assert.deepEqual(actions,["post"])
    assert.equal(events.length,previousEvents)
    assert.equal(opens.length,previousOpens+1)
    // A misleading day hint must never make a different forecast eligible.
    const beforeDates=workers
    for(const spoken of ["Qualité de l’air à la Toussaint","Qualité de l’air pour la Saint-Valentin",
      "Air quality over the upcoming holidays","Air quality during the school break",
      "Air quality tomorrow","Qualité de l’air dans un an","Air quality in a decade","Qualité de l’air dans une décennie",
      "Calidad del aire en una quincena","Luftqualität in zwei Quartalen",
      "Calidad del aire en dos semanas","Calidad del aire la próxima semana","Luftqualität nächste Woche","Luftqualität in zwei Wochen"]){
      for(const combine of [undefined,["rates"]]){
        const task="CARD air use --- Air quality today"
        const result=await request({task,...correctionInput(spoken,task,false),direct:"en|Exampletown|CA",day:0,combine,pair:combine?"EUR|CAD":undefined,fresh:true})
        assert.equal(result.result,"Demande interrompue.")
        assert.equal(events.length,previousEvents)
        assert.equal(workers,beforeDates)
      }
    }
    for(const heard of ["Weather for Passover","Weather during the school break","Weather in Paris for Yom Kippur","Météo à la rentrée scolaire","Weather for the annual reunion",...unsupportedScriptDates,"in Paris","???"]){
      const task="CARD weather use --- Weather in Paris today"
      const result=await request({task,...correctionInput(heard,task,false),direct:"en|Paris|FR",day:0,fresh:true})
      assert.equal(result.result,"Demande interrompue.")
      assert.equal(events.length,previousEvents)
      assert.equal(workers,beforeDates)
    }
    let unchangedScripts=0
    for(const query of unsupportedScriptDates){
      const beforeDispatch=events.length
      const task="CARD weather use --- "+query
      let prompt=""
      fixture=async(id,dir)=>{
        const job=JSON.parse(readFileSync(join(dir,"delegate-task-"+id+".json"),"utf8"))
        assert.equal(job.task,task)
        assert.equal(job.direct,"")
        await runWorker({id,dir,lookup:()=>({ok:true,spec:"100",v:1}),inventory:()=>"",bind:()=>{},deposit:()=>{},count:()=>undefined,
          run:args=>{
            if(args[0]==="start")prompt=args.at(-1)!
            if(args[0]==="read")return "[user] "+prompt+"\n\n[assistant] UNAVAILABLE: Specialized forecast."
            return JSON.stringify({id:"ses_script_dates",posted:true,state:"idle",running:false,timeout:false})
          }})
      }
      const queued=await post("delegate",{sid,turn:++turn,scope:crypto.randomUUID(),task,spoken:query,day:0,direct:"en|Paris|FR",topic:"weather",destination:"voice"})
      assert.equal(queued.status,202)
      const id=JSON.parse(await queued.text()).id
      await completion
      assert.ok(prompt.includes(query))
      const answer=JSON.parse(await (await get("delegate?id="+id)).text())
      assert.equal(answer.result,"Specialized forecast.")
      assert.equal(events.length,beforeDispatch)
      unchangedScripts++
    }
    const dateCases=[...specializedDates,...currentWeather].map(query=>({topic:"weather",query,combine:undefined}))
    const unsupported=[...dateCases,...futureLookups]
    for(const {topic,query,combine} of unsupported){
      const current=currentWeather.includes(query)
      if(current){
        next={status:"ok",speech:"Tomorrow"}
        await request({...weather,direct:"fr|Exampletown|CA",destination:"voice",fresh:true})
        assert.equal(events.at(-1)!.plan.params.day,1)
      }
      const beforeDispatch=events.length
      const task="CARD "+topic+" use --- "+query+(topic==="rates"?" EUR to CAD":" in Exampletown")
      let prompt=""
      fixture=async(id,dir)=>{
        const job=JSON.parse(readFileSync(join(dir,"delegate-task-"+id+".json"),"utf8"))
        assert.equal(job.task,task)
        assert.equal(job.direct,"")
        await runWorker({id,dir,lookup:()=>({ok:true,spec:"100",v:1}),inventory:()=>"",bind:()=>{},deposit:()=>{},count:()=>undefined,
          run:args=>{
            if(args[0]==="start")prompt=args.at(-1)!
            if(args[0]==="read")return "[user] "+prompt+"\n\n[assistant] UNAVAILABLE: Specialized forecast."
            return JSON.stringify({id:"ses_dates",posted:true,state:"idle",running:false,timeout:false})
          }})
      }
      const queued=await post("delegate",{sid,turn:++turn,scope:crypto.randomUUID(),task,day:current||!/(tomorrow|demain|today|aujourd)/.test(query)?undefined:/^(weather today|météo aujourd)/.test(query)?0:1,
        direct:topic==="rates"?"en|EUR|CAD":"en|Exampletown|CA",topic,combine,pair:combine?.includes("rates")?"EUR|CAD":undefined,destination:"voice"})
      assert.equal(queued.status,202)
      const id=JSON.parse(await queued.text()).id
      await completion
      assert.ok(prompt.includes(query))
      const answer=JSON.parse(await (await get("delegate?id="+id)).text())
      assert.equal(answer.result,"Specialized forecast.")
      assert.equal(events.length,beforeDispatch)
      assert.equal(opens.length,previousOpens+1)
    }
    assert.equal(workers,beforeDates+unchangedScripts+unsupported.length)
    fixture=undefined
    relayOn=false
    await post("calls/end",{id:sid})
    assert.equal((await post("card/reopen",replay)).status,404)
    receipt={requestId:"req-after-end"}
    assert.deepEqual(await (await get(stage(card))).json(),{done:true,modal:"requested",result:"Summary"})
    const journalText=await (await get("diagnostics")).text()
    assert.ok(journalText.includes("requested")&&!journalText.includes("loaded")&&!journalText.includes("Public source"))
    for (const source of ["shared:xai","vault","settings"]) {
      const sample = {apiKey:"fictional-example"};
      t.seedConfig({
        settings: source === "shared:xai" ? {} : {xai_api_key:sample.apiKey},
        vault: source === "vault" ? {xai:sample,"xai-api-key":sample} : {xai:sample},
      });
      const status = await (await get("status")).text();
      assert.equal(JSON.parse(status).keySource,source);
      assert.ok(!status.includes(sample.apiKey));
    }
    const snapshot = await (await get("preferences")).text();
    assert.ok(!snapshot.includes("fictional-example") && !snapshot.includes("xai_api_key"));
    const values = JSON.parse(snapshot).values;
    const save = (body:object) => t.fetch("/api/preferences",{auth:"owner", method:"POST", headers:{"content-type":"application/json"}, body});
    const roster = ["eve", "altair", "ara", "atlas", "aurora", "carina", "castor", "celeste", "cosmo", "helios", "helix", "iris", "kepler", "leo", "liora", "lumen", "luna", "lux", "naksh", "orion", "perseus", "rex", "rigel", "sal", "sirius", "ursa", "zagan", "zenith"];
    assert.deepEqual(JSON.parse(snapshot).options.voice,roster);
    assert.equal(values.persona,"assistant");
    assert.equal((await save({...values,persona:"missing"})).status,400);
    relayOn=true
    assert.equal((await save({...values,persona:"route_a"})).status,200)
    relayOn=false
    const absent=JSON.parse(await (await get("preferences")).text())
    assert.equal(absent.values.persona,"route_a")
    assert.ok(absent.options.persona.includes("route_a"))
    assert.equal(absent.effectivePersona,"assistant")
    assert.equal((await save({...absent.values,voice:"rex"})).status,200)
    relayOn=true
    const restored=JSON.parse(await (await get("preferences")).text())
    assert.equal(restored.values.persona,"route_a")
    assert.equal(restored.values.voice,"rex")
    assert.equal(restored.effectivePersona,"route_a")
    relayOn=false
    assert.equal((await save(values)).status,200)
    assert.equal(JSON.parse(await (await get("preferences")).text()).values.persona,"assistant")
    assert.equal(values.voice,"eve");
    for(const voice of roster){
      assert.equal((await save({...values,provider:"xai",voice})).status,200);
      assert.equal(JSON.parse(await (await get("preferences")).text()).values.voice,voice);
      assert.equal(JSON.parse(await (await get("status")).text()).voice,voice);
    }
    assert.equal((await save({...values,voice:"marin"})).status,400);
    assert.equal((await save({...values,openai_voice:"luna"})).status,400);
    assert.equal((await save({...values,provider:"other"})).status,400);
    assert.equal((await save({...values,xai_api_key:"forbidden"})).status,400);
    assert.equal((await save({})).status,400);
    assert.equal(values.tool_factory,"yes");
    assert.equal((await save({...values,tool_factory:false})).status,400);
    assert.equal((await save({...values,tool_factory:"no"})).status,200);
    assert.equal(JSON.parse(await (await get("preferences")).text()).values.tool_factory,"no");
    assert.equal(values.floating_mode,"always");
    for(const mode of ["off",true,null,"",0]){
      assert.equal((await save({...values,floating_mode:mode})).status,400);
    }
    for(const mode of ["disabled","conversation","always"]){
      const updated={...values,floating_mode:mode};
      assert.equal((await save(updated)).status,200);
      assert.deepEqual(JSON.parse(await (await get("preferences")).text()).values,updated);
    }
    assert.equal(values.wake_phrase,"Hey OpenBot");
    assert.equal(values.wake_delay,"30");
    assert.equal((await save({...values,wake_phrase:"bad"})).status,400);
    assert.equal((await save({...values,wake_delay:"0"})).status,400);
    assert.equal((await save({...values,wake_delay:"never"})).status,200);
    assert.equal(JSON.parse(await (await get("preferences")).text()).values.wake_delay,"never");
    const savedSettings = {...values,wake_phrase:"Jarvis",wake_delay:"60",provider:"openai",openai_voice:"cedar",voice:"rex",delegate_timeout:"120",style:"Bref"};
    assert.equal((await save(savedSettings)).status,200);
    assert.equal((await save({...savedSettings,delegate_timeout:120})).status,400);
    assert.deepEqual(JSON.parse(await (await get("preferences")).text()).values,savedSettings);
    assert.equal(JSON.parse(await (await get("status")).text()).voice,"cedar");
    assert.equal((await save({...savedSettings,provider:"xai"})).status,200);
    assert.equal(JSON.parse(await (await get("status")).text()).voice,"rex");
  } finally {
    await t.close();
  }
}
if (import.meta.main) await checkVoiceRoutes();
