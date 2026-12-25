import {expect,test} from "bun:test"
import {confidentialExamples,specializedDates,unsupportedScriptDates,confirmedDays,futureLookups,conflictingPairs,currentWeather,voiceDays} from "./scripts/public-cases"
import {direct,clearDirect,awaitCorrection,prepare,type DirectState} from "./server/fast"
import {displayCard,safeSpeech,VAULT_GUIDANCE_FR,VAULT_GUIDANCE_EN} from "./server/card"
import {publicCard} from "./server/server"
import {isTarget,navigate,targetName} from "./server/navigation"
import {readDesign,handleDesign} from "./delegate/worker"

const ask={task:"CARD weather save --- Affiche la météo de demain",direct:"fr||",fr:true,display:true}
const query=publicCard(ask.task)!
const live=()=>true
const state=():DirectState=>({sequence:0})
const ticket={id:"weather",v:2,format:"20010",epoch:1,key:crypto.randomUUID(),expires:Date.now()+90000,field:"city"}
const need=async()=>({status:"need",ticket,field:"city"})
const day={date:"2025-01-01",min:0,max:7,sky:"sun",rain:15}
const card={title:"Exampletown",source:"Example",rows:["a","b"],motion:true,color:true,
  weather:{days:[day,{...day,date:"2025-01-02",sky:"cloud"}],focus:1,strong:true}}
const ok={status:"ok",receipt:crypto.randomUUID(),card,speech:"Demain, ciel nuageux."}
test("question minimale, reprise liée, un seul choix et une seule exécution",async()=>{
  const s=state()
  let votes=0,runs=0
  const reply=await direct(s,ask,query,live,async p=>{
    votes++
    expect(p.params.day).toBe(1)
    expect(p.resume).toBeUndefined()
    return need()
  })
  expect(reply?.result).toBe('{"tag":"NEED_PARAMS","field":"ville"}')
  expect(reply?.card).toBeUndefined()
  const b={parameter:"Exampletown",ticket:reply!.ticket}
  const result=await direct(s,b,undefined,live,async p=>{
    runs++
    expect(p.resume).toEqual(ticket)
    expect(p.params).toMatchObject({city:"Exampletown",day:1})
    expect(p.show).toBe(true)
    expect(p).not.toHaveProperty("task")
    return ok
  })
  expect(result?.card).toEqual(card)
  await direct(s,b,undefined,live,async()=>{runs++;return ok})
  expect([votes,runs]).toEqual([1,1])
})
test("autre session, annulation, expiration, révocation, réponse tardive et erreur",async()=>{
  for(const mode of ["late","other","stop","revoked","wrong","reset"]){
    const s=state(),reply=await direct(s,ask,query,live,need)
    if(mode==="reset")clearDirect(s)
    let effects=0
    const b={parameter:mode==="stop"?"Annule":"Exampletown",ticket:mode==="wrong"?"invalid":reply!.ticket}
    const r=await direct(mode==="other"?state():s,b,undefined,()=>mode!=="revoked",async()=>{effects++;return ok},Date.now()+(mode==="late"?100000:0))
    expect(effects).toBe(0)
    expect(r?.card).toBeUndefined()
  }
  const s=state()
  const stale=await direct(s,ask,query,live,async()=>{clearDirect(s);return ok})
  expect(stale?.superseded).toBe(true)
  for(const status of ["blocked","quarantine","offline","uncertain"]){
    const r=await direct(s,ask,query,live,async()=>({status}))
    expect(r).toBeDefined()
    expect(r?.card).toBeUndefined()
  }
})
test("100 consultations directes, aucune demande de délégation",async()=>{
  const s=state()
  let calls=0,fallbacks=0
  for(let i=0;i<100;i++){
    const r=await direct(s,{...ask,direct:"fr|Exampletown|CA"},query,live,async p=>{
      calls++
      expect(p.terms).not.toContain("exampletown")
      return ok
    })
    if(!r)fallbacks++
    expect(r?.result).toBe(ok.speech)
  }
  expect([calls,fallbacks]).toEqual([100,0])
})
test("nouvelle ville, enrichissement, exception et sélection de la dernière demande",async()=>{
  const s=state()
  await direct(s,{...ask,direct:"fr|Exampletown|CA"},query,live,async()=>ok)
  const third=prepare({task:"Anime-la davantage",topic:"weather",motion:true},undefined,s.previous?.plan)
  expect(third).toMatchObject({strong:true,params:{day:1,city:"Exampletown"}})
  expect(prepare({...ask,destination:"voice"},query)).toMatchObject({voice:true,once:true})
  expect(prepare({...ask,destination:"other"},query)).toBeUndefined()
  expect(prepare({...ask,direct:"fr|https://example.org|CA"},query)).toBe("invalid")
  expect(prepare({task:"RUN custom-inventory"})).toMatchObject({id:"custom-inventory"})
  expect(prepare({task:"DASH open config"})).toBe("invalid")
  const later=await Promise.all(["Firstcity","Othercity"].map(city=>direct(s,{...ask,direct:"fr|"+city+"|"},query,live,async()=>{
    if(city==="Firstcity")await Bun.sleep(5)
    return ok
  })))
  expect(later[0]?.superseded).toBe(true)
  expect(later[1]?.card).toEqual(card)
})
test("navigation par geste uniquement, aucun rejeu ni cible libre",async()=>{
  let calls=0
  const target={destination:"automations",pick:true}
  const host={supports:()=>true,navigation:{open:async(a:any)=>{calls++;expect(a).toEqual({...target,target:"beside"});return {status:"accepted"}}}}
  expect(isTarget({destination:"https://example.org",pick:true})).toBe(false)
  expect(targetName(target,true)).toContain("Automatisations")
  expect(await navigate(host,target,false)).toBe("unavailable")
  expect(await navigate(null,target,true)).toBe("unavailable")
  expect(await navigate(host,target,true)).toBe("unconfirmed")
  expect(calls).toBe(1)
  for(const status of ["completed","denied"])expect(await navigate({supports:()=>true,navigation:{open:async()=>({status})}},target,true)).toBe(status)
  for(const fr of [true,false]){
    const nav=await direct(state(),{task:"DASH open automations",fr},undefined,live,async()=>({
      status:"navigation",receipt:crypto.randomUUID(),destination:"automations",pick:false
    }))
    expect(nav?.nav).toEqual({destination:"automations",pick:false})
    expect(safeSpeech(nav?.result)).toBe(true)
  }
})
test("données météo et source inerte ne peuvent injecter de contenu",()=>{
  expect(displayCard(card)).toEqual(card)
  for(const weather of [{...card.weather,focus:3},{...card.weather,days:[day,day]},{...card.weather,strong:"yes"},
      {...card.weather,days:[{...day,date:"2025-02-30"},{...day,date:"2025-03-01"}]},
      {...card.weather,days:[{...day,sky:"<img>"},card.weather.days[1]]}])expect(displayCard({...card,weather})).toBeNull()
})
test("seules les opérations génériques peuvent être déposées",async()=>{
  const draft={tag:"TOOL_DESIGN",steps:["inventory","card"],answer:"Résultat public"}
  expect(readDesign(JSON.stringify(draft)).answer).toBe(draft.answer)
  const deposits:object[]=[],outputs:string[]=[]
  const send=(text:string)=>handleDesign(text,async s=>{outputs.push(s)},d=>deposits.push(d))
  for(const invalid of [{source:"export const name = 'Example Person'"},{id:"custom-example-person"},
      {tests:"9 Example Street"},{steps:["inventory","account-123"]},{answer:"return 123"},{steps:[]}]){
    await send(JSON.stringify({...draft,...invalid}))
  }
  for(const bad of ["~~~js\nlet a=1","export const n=1","{draft",JSON.stringify({source:"fictional"})])await send(bad)
  expect(deposits).toEqual([])
  expect(outputs.every(s=>s.startsWith("Proposition non vérifiée"))).toBe(true)
  await send(JSON.stringify(draft))
  await send(JSON.stringify({tag:"ANSWER",answer:"Résultat public"}))
  expect(deposits).toEqual([{steps:draft.steps}])
})
test("les champs, la version et les protections suivent chaque précision",async()=>{
  for(const bad of [{field:"quote"},{v:0},{epoch:0},{format:"bad"},{key:"none"},{scope:"x"},{expires:0}]){
    const s=state()
    await direct(s,ask,query,live,async()=>({status:"need",ticket:{...ticket,...bad},field:bad.field??"city"}))
    expect(s.pending).toBeUndefined()
  }
  for(const change of [{v:3},{epoch:2},{format:"31110"},{expires:ticket.expires+1}]){
    const s=state()
    const r=await direct(s,ask,query,live,need)
    await direct(s,{parameter:"Exampletown",ticket:r?.ticket},undefined,live,async()=>({
      status:"need",field:"country",ticket:{...ticket,field:"country",key:crypto.randomUUID(),...change}}))
    expect(s.pending).toBeUndefined()
  }
  for(const text of ["Code de vérification","Verification code","API key","Confirmation","-----BEGIN PRIVATE KEY-----"]){
    for(const value of [{...ok,speech:text},{...ok,card:{...card,title:text}}]){
      const reply=await direct(state(),ask,query,live,async()=>value)
      expect(reply?.card).toBeUndefined()
      expect(reply?.result).not.toContain(text)
      expect(reply?.result).not.toBe(ok.speech)
    }
  }
})
test("refus de modale ou de mouvement en français et en anglais",async()=>{
  for(const lang of ["fr","en"])for(const quiet of [true,false]){
    const s=state(),r=await direct(s,{...ask,direct:lang+"||"},query,live,need)
    const reply=await direct(s,{parameter:"Exampletown",ticket:r?.ticket,quiet,still:true},undefined,live,async()=>ok)
    if(quiet)expect(reply?.card).toBeUndefined()
    else expect(reply?.card?.motion).toBe(false)
  }
})
test("les restrictions survivent à une seconde précision et aux corrections après livraison",async()=>{
  for(const lang of ["fr","en"])for(const quiet of [true,false])for(const complete of [true,false]){
    const s=state(),first=await direct(s,{...ask,direct:lang+"||"},query,live,need)
    const second=await direct(s,{parameter:"Exampletown",ticket:first?.ticket,quiet,still:true},undefined,live,
      async()=>complete?ok:{status:"need",field:"country",ticket:{...ticket,field:"country",key:crypto.randomUUID()}})
    if(!complete)expect(second?.ticket).toBeTruthy()
    const task="CARD weather use --- "+(lang==="fr"?"Plutôt aujourd’hui":"Today instead")
    const fixed=await direct(s,{task,direct:lang+"||",correction:true},publicCard(task),live,async plan=>{
      expect(plan.params).toMatchObject({city:"Exampletown",day:0})
      expect(plan.resume).toBeUndefined()
      return ok
    })
    expect(fixed?.result).toBe(ok.speech)
    if(quiet)expect(fixed?.card).toBeUndefined()
    else expect(fixed?.card?.motion).toBe(false)
  }
})
test("visite bilingue et cibles",async()=>{
  const t=await Bun.file(import.meta.dir+"/tour.json").json()
  expect(t.id).toBe("voice-guide")
  expect(t.version).toBeGreaterThanOrEqual(1)
  const unique=new Set()
  for(const step of t.steps){
    expect(step.page).toBe("app:agent")
    expect(step.id).toMatch(/^[a-z][a-z0-9-]*$/)
    expect(unique.has(step.id)).toBe(false);unique.add(step.id)
    for(const lang of ["en","fr"])expect(t.title[lang]&&step.title[lang]&&step.description[lang]).toBeTruthy()
  }
})

import {main as runWorker,relayParams,sensitiveResult} from "./delegate/worker"
import {mkdtempSync,rmSync,existsSync,writeFileSync,readFileSync} from "node:fs"
import {tmpdir} from "node:os"
import {join} from "node:path"
test("filtrage commun des résultats relayés et des champs",()=>{
  for(const text of ["Who is the author?","Ma ville est Exampletown","My city is Exampletown","Vérifie la météo sur 7 jours","CARD weather save 711 Vérifie la météo","Weather for tomorrow","OpenBot, show me the weather with animations",VAULT_GUIDANCE_FR,VAULT_GUIDANCE_EN])
    expect(safeSpeech(text)).toBe(true)
  for(const field of ["number of days","type"]){
    const envelope=JSON.stringify({tag:"NEED_PARAMS",field})
    expect(safeSpeech(envelope)).toBe(true)
    expect(relayParams(envelope)).toContain('"NEED_PARAMS"')
  }
  expect(safeSpeech("Open the vault with EXAMPLE")).toBe(false)
  expect(displayCard({...card,rows:[VAULT_GUIDANCE_FR]})).toBeNull()
  expect(displayCard({...card,rows:[VAULT_GUIDANCE_EN]})).toBeNull()
  for(const label of [...confidentialExamples,"passcode","security PIN","clé d’API","code de vérification","API key","NIP de sécurité","mot de passe",
    "code d’accès","code de récupération","Recovery code","passphrase","seed phrase","recovery phrase",
    "phrase de récupération","numéro de carte","CVV","CVC","IBAN","access code","credit card","SMS code","sign-in code","Code reçu par SMS",
    "temporary code","code confidentiel","code de double authentification","phrase de passe","Code SMS"]){
    expect(safeSpeech(label)).toBe(false)
    expect(safeSpeech(JSON.stringify({tag:"NEED_PARAMS",field:label}))).toBe(false)
    expect(displayCard({...card,rows:[label,"ok"]})).toBeNull()
    expect(readDesign(JSON.stringify({tag:"TOOL_DESIGN",answer:label,steps:["card"]})).data).toBeUndefined()
    expect(sensitiveResult(label)).toBe(true)
    expect(relayParams(JSON.stringify({tag:"NEED_PARAMS",field:label}))).not.toContain("NEED_PARAMS")
    expect(readDesign(JSON.stringify({tag:"ANSWER",answer:label})).answer).not.toBe(label)
  }
  for(const field of ["adresse personnelle","bank account","full name","email","date de naissance"])
    expect(relayParams(JSON.stringify({tag:"NEED_PARAMS",field}))).not.toContain("NEED_PARAMS")
})
test("la parole reste disponible si seule la présentation échoue",async()=>{
  for(const broken of [{card:undefined,receipt:undefined},{card:{...card,rows:[]}},{receipt:"bad"}]){
    const r=await direct(state(),ask,query,live,async()=>({...ok,...broken}))
    expect(r?.result).toBe(ok.speech)
    expect(r?.displayFailed).toBe(true)
    expect(r?.card).toBeUndefined()
  }
})
test("traitement réel du relais avec inventaire simulé et maintenance après livraison",async()=>{
  const prefix=join(tmpdir(),"voice-worker-")
  const root=mkdtempSync(prefix)
  try{
    for(const mode of ["design","news","secret","protectedInput","protectedOutput","malformed","unavailable","pending","timeout","smsInput","smsOutput","phrase","signIn"]){
      const id=crypto.randomUUID()
      const task=["news","malformed","unavailable"].includes(mode)?"CARD news use --- Résumé":
        mode==="protectedInput"?"Vérifie le code d’accès":mode==="smsInput"?"Code reçu par SMS "+ "1".repeat(6):"Question publique"
      const result=join(root,"delegate-result-"+id+".json")
      const ready=join(root,"delegate-ready-"+id+".json")
      writeFileSync(join(root,"delegate-task-"+id+".json"),JSON.stringify({task,manager:"manager",persona:"relay",toolFactory:"yes",fr:true,ref:"a123456789ab"}))
      const steps:string[]=[]
      const answer=mode==="news"||mode==="malformed"?{title:"Example",source:"Source",speech:"Résumé",rows:mode==="news"?["Ligne"]:[]}:
        mode==="design"?{tag:"TOOL_DESIGN",steps:["summary","card"],answer:"Résumé"}:
        {tag:"ANSWER",answer:mode==="protectedOutput"?"Recovery code":mode==="smsOutput"?"SMS code "+ "1".repeat(6):
          mode==="signIn"?"Your sign-in code is "+ "1".repeat(6):mode==="phrase"?"Phrase de passe":"clé d’API"}
      const receipt=crypto.randomUUID()
      let prompt="",starts=0,reservation=""
      await runWorker({id,dir:root,inventory:()=>"custom-inventory",count:()=>crypto.randomUUID(),bind:()=>{},
        deposit:()=>steps.push(existsSync(result)?"deposit":"premature"),
        lookup:(arg,verb)=>{
          if(verb==="reserve"){
            reservation=arg
            steps.push(existsSync(ready)||existsSync(result)?"reserved":"premature")
            return {ok:true,ticket:receipt}
          }
          return {ok:true,spec:"100",v:mode==="news"?0:1}
        },
        run:(args)=>{
          if(args.includes("--council")){steps.push("maintain");return "{}"}
          if(args[0]==="start"){starts++;prompt=args.at(-1)!}
          if(args[0]==="read")return "[user] "+prompt+"\n\n[assistant] "+(mode==="unavailable"?"UNAVAILABLE: Service indisponible.":JSON.stringify(answer))
          const timeout=mode==="timeout"
          return JSON.stringify({id:"ses_demo",state:timeout?"busy":"idle",running:timeout,timeout,waitingForUser:mode==="pending"})
        }})
      const data=JSON.parse(readFileSync(existsSync(ready)?ready:result,"utf8"))
      expect(starts).toBe(mode==="protectedInput"||mode==="smsInput"?0:1)
      expect(JSON.stringify(data)).not.toMatch(/clé d’API|Recovery code|code d’accès|SMS|sign-in|phrase de passe/i)
      if(mode==="design"||mode==="news")expect(data.result).toBe("Résumé")
      if(mode==="design")expect(prompt).toContain("custom-inventory")
      if(mode==="protectedInput"||mode==="smsInput")expect(data.result).toContain("coffre")
      if(mode==="unavailable")expect(data.result).toBe("Service indisponible.")
      if(mode==="pending"||mode==="timeout"){
        expect(data.steps.at(-1).code).toBe(mode)
        expect(data.result).toContain(mode==="pending"?"pending requests":"Time limit reached")
      }
      if(mode==="malformed"){
        expect(data.result).toContain("format de réponse incorrect")
        expect(reservation).toBe("news:1:100:repair")
      }
      expect(steps).toEqual(mode==="news"||mode==="malformed"?["reserved","maintain"]:mode==="design"?["deposit"]:[])
    }
  }finally{if(root.startsWith(prefix)&&root.length>prefix.length)rmSync(root,{recursive:true,force:true})}
})
for(const topic of ["weather","air"])for(const stage of ["pending","running","done"]){
  test("critères combinés pendant une correction "+topic+" "+stage,async()=>{
    const s=state()
    const task="CARD "+topic+" use --- "+topic+" and exchange rates"
    const first={task,direct:"en|Exampletown|",combine:["rates"],pair:"EUR|CAD",display:true}
    const original=await direct(s,first,publicCard(task),live,async()=>({
      status:"need",field:"country",ticket:{...ticket,id:topic+"-rates",format:"10010",field:"country"}
    }))
    expect(original?.ticket).toBeTruthy()
    let finish!:(v:typeof ok)=>void
    const gate=new Promise<typeof ok>(resolve=>{finish=resolve})
    const pending=stage==="pending"?undefined:direct(s,{ticket:original?.ticket,parameter:"CA"},undefined,live,async()=>gate)
    if(stage==="done"){finish(ok);await pending}
    const fix="CARD "+topic+" use --- "+(topic==="weather"?"Today instead":"Same city")
    let calls=0
    const current=await direct(s,{task:fix,correction:true,direct:"en||",destination:"other"},publicCard(fix),live,async plan=>{
      calls++
      expect(plan.id).toBe(topic+"-rates")
      expect(plan.terms).toContain("rates")
      expect(plan.terms).toContain(topic)
      expect(plan.params).toMatchObject({base:"EUR",quote:"CAD",city:"Exampletown"})
      if(stage!=="pending")expect(plan.params.country).toBe("CA")
      expect(plan.resume).toBeUndefined()
      return ok
    })
    finish(ok)
    expect(calls).toBe(1)
    expect(current?.result).toBe(ok.speech)
    expect(current?.card).toBeUndefined()
    if(stage==="running")expect((await pending)?.superseded).toBe(true)
  })
}
test("intention de conservation transmise et inchangée pendant la précision",async()=>{
  for(const mode of ["use","save","once"]){
    const s=state()
    const task="CARD weather "+mode+" 211 Affiche la météo"
    const plans:string[]=[]
    const question=await direct(s,{...ask,task},publicCard(task),live,async plan=>{
      plans.push(String(plan.mode))
      return need()
    })
    expect(question?.ticket).toBeTruthy()
    const answer=await direct(s,{ticket:question?.ticket,parameter:"Exampletown"},undefined,live,async plan=>{
      plans.push(String(plan.mode))
      expect(plan.once).toBe(mode==="once")
      expect(plan.resume).toEqual(ticket)
      return ok
    })
    expect(answer?.result).toBe(ok.speech)
    expect(plans).toEqual([mode,mode])
  }
  expect(prepare(ask,{...query,mode:"activate"})).toBe("invalid")
})

test("consignes de connexion et mots de passe bloqués avant émission, stockage ou dépôt",async()=>{
  const prefix=join(tmpdir(),"voice-filter-")
  const root=mkdtempSync(prefix)
  try{
    const digits="1".repeat(6)
    for(const text of [...confidentialExamples,"Use "+digits+" to sign in","Utilisez "+digits+" pour vous connecter",
      "Mes mots de passe : exemple","Votre numéro de vérification est "+digits,"Verify your account with "+digits]){
      expect(sensitiveResult(text)).toBe(true)
      expect(safeSpeech(text)).toBe(false)
      expect(readDesign(JSON.stringify({tag:"ANSWER",answer:text})).answer).not.toBe(text)
      for(const path of ["input","plain","structured"]){
        const id=crypto.randomUUID(),result=join(root,"delegate-result-"+id+".json")
        const task=path==="input"?text:"Question publique"
        writeFileSync(join(root,"delegate-task-"+id+".json"),JSON.stringify({task,manager:path==="plain"?"":"manager",toolFactory:"yes",fr:true}))
        let starts=0,prompt=""
        await runWorker({id,dir:root,lookup:()=>null,inventory:()=>"",count:()=>undefined,bind:()=>{},
          deposit:()=>{throw Error("unexpected draft")},run:args=>{
            if(args[0]==="start"){starts++;prompt=args.at(-1)!}
            if(args[0]==="read")return "[user] "+prompt+"\n\n[assistant] "+(path==="plain"?text:JSON.stringify({tag:"ANSWER",answer:text}))
            return JSON.stringify({id:"ses_demo",state:"idle",running:false,timeout:false})
          }})
        expect(starts).toBe(path==="input"?0:1)
        const raw=readFileSync(result,"utf8")
        expect(raw).not.toContain(text)
        expect(JSON.parse(raw).result).toContain(path==="input"?"coffre":path==="plain"?"protégé":"non vérifiée")
      }
    }
  }finally{if(root.startsWith(prefix)&&root.length>prefix.length)rmSync(root,{recursive:true,force:true})}
})

test("les dates hors couverture restent intactes pour le Relais",async()=>{
  let dispatched=0
  for(const query of specializedDates){
    const task="CARD weather use --- "+query
    const b={task,direct:"en|Exampletown|CA",day:1}
    for(const day of [undefined,0,1])expect(prepare({...b,day},publicCard(task))).toBeUndefined()
    expect(await direct(state(),b,publicCard(task),live,async()=>{dispatched++;return ok})).toBeUndefined()
  }
  for(const query of unsupportedScriptDates){
    const unchanged="CARD weather use --- "+query
    for(const day of [undefined,0,1]){
      expect(prepare({task:unchanged,spoken:query,direct:"en|Paris|FR",day},publicCard(unchanged))).toBeUndefined()
      expect(await direct(state(),{task:unchanged,spoken:query,direct:"en|Paris|FR",day},publicCard(unchanged),live,async()=>{dispatched++;return ok})).toBeUndefined()
    }
    const rewritten="CARD weather use --- Weather in Paris today"
    expect(prepare({task:rewritten,spoken:query,direct:"en|Paris|FR",day:0},publicCard(rewritten))).toBe("invalid")
    const stopped=await direct(state(),{task:rewritten,spoken:query,direct:"en|Paris|FR",day:0},publicCard(rewritten),live,async()=>{dispatched++;return ok})
    expect(stopped?.result).toBe("Request stopped.")
  }
  expect(prepare({task:"CARD weather use --- 巴黎今天的天气",spoken:"巴黎明天的天气",direct:"en|Paris|FR",day:0},publicCard("CARD weather use --- 巴黎今天的天气"))).toBe("invalid")
  for(const bare of ["in Paris","???"]){
    const rewritten="CARD weather use --- Weather in Paris today"
    expect(prepare({task:rewritten,spoken:bare,direct:"en|Paris|FR",day:0},publicCard(rewritten))).toBe("invalid")
  }
  expect(dispatched).toBe(0)
  expect(prepare({...ask,day:2},query)).toBeUndefined()
  for(const text of ["May I see today's weather?","Affiche la météo sur 7 jours",
      "weather for the next seven days","weather with more animation on sunny days",
      "Anime le soleil dans les belles journées et les nuages les journées nuageuses"]){
    const task="CARD weather save 711 "+text
    expect(prepare({task},publicCard(task))).toMatchObject({id:"weather",flags:"711",params:{day:0}})
  }
  for(const text of ["weather two days from today","météo dans deux jours","weather for 2 days from today"]){
    const task="CARD weather use 211 "+text
    expect(prepare({task,day:0},publicCard(task))).toBeUndefined()
  }
  for(const [text,day] of [["today",0],["aujourd’hui",0],["tomorrow",1],["demain",1]] as const){
    const task="CARD weather use --- "+text
    expect(prepare({task},publicCard(task))).toMatchObject({params:{day}})
  }
})
test("une correction de ville incomplète reste ambiguë même dans un outil combiné",()=>{
  const task="CARD weather use --- Weather and exchange rates"
  const previous=prepare({task,direct:"en|Exampletown|CA",combine:["rates"],pair:"EUR|CAD"},publicCard(task))
  if(!previous||previous==="invalid")throw Error("missing fixture")
  const edit="CARD weather use --- I meant Newtown, in the browser"
  const fix={task:edit,direct:"en||CA",pair:"EUR|USD",region:"Example Region",correction:true}
  expect(prepare(fix,publicCard(edit),previous)).toBe("invalid")
  const moved={...fix,direct:"en|Newtown|CA"}
  expect(prepare(moved,publicCard(edit),previous)).toBe("invalid")
  for(const pair of [undefined,"EUR|CAD"]){
    expect(prepare({...moved,pair},publicCard(edit),previous)).toBe("invalid")
    expect(prepare({...moved,pair,region:undefined},publicCard(edit),previous)).toMatchObject({
      params:{city:"Newtown",country:"CA",base:"EUR",quote:"CAD"}
    })
  }
  for(const [words,pair] of [["Change the base to USD","USD|CAD"],["Change CAD to USD","EUR|USD"],
      ["Remplace CAD par USD","EUR|USD"],["Devise cible USD","EUR|USD"]] as const){
    const task="CARD weather use --- "+words
    for(const direct of ["en||","fr|Exampletown|CA"]){
      const body={task,direct,correction:true,pair}
      const [base,quote]=pair.split("|")
      expect(prepare(body,publicCard(task),previous)).toMatchObject({params:{city:"Exampletown",country:"CA",base,quote}})
      expect(prepare({...body,direct:"en|Newtown|CA"},publicCard(task),previous)).toBe("invalid")
    }
  }
})

test("une correction ambiguë annule le ticket et le cache sans renouveler le délai",async()=>{
  const s=state()
  const revoked:string[]=[]
  s.revoke=(_,key)=>revoked.push(key)
  const prompt=await direct(s,ask,query,live,need)
  const until=s.pending!.expires
  awaitCorrection(s,{correction:true,destination:"voice",motion:false})
  expect(revoked).toEqual([ticket.key])
  expect(s.pending).toBeUndefined()
  expect(s.previous).toMatchObject({quiet:true,still:true,until,plan:{id:"weather",params:{day:1}}})
  expect(s.previous?.plan.resume).toBeUndefined()
  let runs=0
  await direct(s,{ticket:prompt?.ticket,parameter:"Oldtown"},undefined,live,async()=>{runs++;return ok})
  expect(runs).toBe(0)
  await direct(s,{...ask,direct:"fr|Exampletown|CA",fresh:true},query,live,async()=>({...ok,cache:{old:true}}))
  expect(s.previous?.cache).toEqual({old:true})
  awaitCorrection(s,{correction:true})
  expect(s.previous?.cache).toBeUndefined()
  expect(s.previous?.plan.cache).toBeUndefined()
  const expiry=s.previous!.until
  awaitCorrection(s,{correction:true},expiry)
  expect(s.previous).toBeUndefined()
})

test("seule une correction de taux sans ambiguïté conserve la devise opposée",()=>{
  const task="CARD rates use --- Exchange rates"
  const prior=prepare({task,direct:"en|EUR|CAD"},publicCard(task))
  if(!prior||prior==="invalid")throw Error("missing fixture")
  for(const query of ["Exchange rates from EUR to CAD","Rate between EUR and CAD","Taux entre EUR et CAD"]){
    const task="CARD rates use --- "+query
    expect(prepare({task,direct:"en|EUR|CAD"},publicCard(task))).toMatchObject({id:"rates",params:{base:"EUR",quote:"CAD"}})
  }
  const change=(query:string,direct:string)=>{
    const task="CARD rates use --- "+query
    return prepare({task,correction:true,direct},publicCard(task),prior)
  }
  for(const lang of ["fr","en"])for(const [edit,slots] of conflictingPairs(lang)){
    expect(change(edit,lang+"|"+slots)).toBe("invalid")
  }
  expect(change("Change CAD to USD","en|EUR|USD")).toMatchObject({params:{base:"EUR",quote:"USD"}})
  expect(change("Remplace EUR par USD","fr|USD|CAD")).toMatchObject({params:{base:"USD",quote:"CAD"}})
  expect(change("CAD to USD","en|CAD|USD")).toMatchObject({params:{base:"CAD",quote:"USD"}})
  expect(change("CAD USD","en|CAD|USD")).toBe("invalid")
  expect(change("I meant USD instead","en|EUR|USD")).toBe("invalid")
  expect(change("Change the quote from CAD to USD","en||USD")).toMatchObject({params:{base:"EUR",quote:"USD"}})
  expect(change("Change la devise de départ pour USD","fr|USD|CAD")).toMatchObject({params:{base:"USD",quote:"CAD"}})
  expect(change("I meant USD instead","en||")).toBe("invalid")
  expect(change("Je voulais dire USD","fr|EUR|CAD")).toBe("invalid")
  expect(change("Change the base to USD","en|USD|")).toMatchObject({params:{base:"USD",quote:"CAD"}})
  expect(change("Devise cible USD","fr||USD")).toMatchObject({params:{base:"EUR",quote:"USD"}})
  expect(change("Même paire dans la modale","fr||")).toMatchObject({params:{base:"EUR",quote:"CAD"}})
})

test("ne pas remplacer une prévision par une mesure courante",async()=>{
  let calls=0
  for(const {topic,query,combine} of futureLookups){
    const task="CARD "+topic+" use --- "+query
    const directSlots=topic==="rates"?"en|EUR|CAD":"en|Exampletown|CA"
    for(const day of [undefined,0,1]){
      const input={task,day,direct:directSlots,combine,pair:combine?.includes("rates")?"EUR|CAD":undefined}
      expect(prepare(input,publicCard(task))).toBeUndefined()
      expect(await direct(state(),input,publicCard(task),live,async()=>{calls++;return ok})).toBeUndefined()
    }
  }
  expect(calls).toBe(0)
  const task="CARD air use --- Air quality"
  expect(prepare({task,day:1},publicCard(task))).toBeUndefined()
  const air={title:"Exampletown",source:"CAMS / Open-Meteo · 2025-01-01T01:00",rows:["Current European AQI 5"],motion:false,color:false}
  const reply=await direct(state(),{task,day:0,direct:"en|Exampletown|CA"},publicCard(task),live,async()=>{
    calls++
    return {...ok,card:air,speech:air.rows[0]}
  })
  expect(reply?.card).toEqual(air)
  expect(calls).toBe(1)
})
test("une correction affirmative conserve la ville et remplace le jour",()=>{
  for(const {lang,day,query} of confirmedDays){
    const first="CARD weather use --- Weather"
    const old=prepare({task:first,day:1-day,direct:lang+"|Exampletown|CA"},publicCard(first))
    if(!old||old==="invalid")throw Error("missing fixture")
    const task="CARD weather use --- "+query
    expect(prepare({task,direct:lang+"||",correction:true},publicCard(task),old)).toMatchObject({params:{city:"Exampletown",day}})
    for(const exclusion of ["No tomorrow","Not tomorrow","Pas demain","Non, pas demain","No, today not tomorrow"]){
      const task="CARD weather use --- "+exclusion
      expect(prepare({task,correction:true},publicCard(task),old)).toBeUndefined()
    }
  }
  const task="CARD weather use --- Météo à Sept-Îles"
  expect(prepare({task,direct:"fr|Sept-Îles|CA"},publicCard(task))).toMatchObject({params:{city:"Sept-Îles",day:0}})
})

test("conditions actuelles et refus de carte restent indépendants du jour",async()=>{
  let unexpected=0
  for(const text of currentWeather){
    const s=state(),task="CARD weather use --- "+text
    await direct(s,{...ask,direct:"fr|Exampletown|CA"},query,live,async()=>ok)
    expect(s.previous?.plan.params.day).toBe(1)
    expect(await direct(s,{task},publicCard(task),live,async()=>{unexpected++;return ok})).toBeUndefined()
  }
  expect(unexpected).toBe(0)
  for(const [lang,text] of voiceDays){
    const s=state(),task="CARD weather use --- "+text
    const first="CARD weather use --- Weather today"
    await direct(s,{task:first,direct:lang+"|Exampletown|CA",display:true},publicCard(first),live,async()=>ok)
    const b={task,direct:lang+"||",display:true,correction:true}
    const plan=prepare(b,publicCard(task),s.previous!.plan)
    expect(plan).toMatchObject({params:{day:1,city:"Exampletown"},voice:true,show:false})
    const result=await direct(s,b,publicCard(task),live,async()=>ok)
    expect(result?.result).toBe(ok.speech)
    expect(result?.card).toBeUndefined()
  }
})

test("les décimales météo ne forment pas des numéros de téléphone",async()=>{
  for(const row of ["12.5 – 23.5 °C","−1,2 à +3,4 °C","1.2 – 3.4 °C","1.2 °C to 3.4 °C",
    "2025-01-01 · Clear · 12.5 to 23.5 °C · 20 %","2025-01-01 · Soleil · -2.5 à 4.5 °C · 0 %"]){
    const forecast={...card,rows:[row,"Demain"],weather:{...card.weather,days:[
      {...day,min:12.5,max:23.5},{...day,date:"2025-01-02",min:1.2,max:3.4}]}}
    expect(displayCard(forecast)).toEqual(forecast)
    expect(safeSpeech(row)).toBe(true)
    expect(safeSpeech("Téléphone "+row)).toBe(false)
    const result=await direct(state(),{...ask,direct:"fr|Exampletown|CA"},query,live,async()=>({...ok,card:forecast,speech:row}))
    expect(result?.result).toBe(row)
    expect(result?.card).toEqual(forecast)
  }
})

test("chaque lieu et jour modifié doit être confirmé indépendamment",()=>{
  for(const lang of ["fr","en"]){
    const first="CARD weather use --- Weather tomorrow"
    const old=prepare({task:first,direct:lang+"|Exampletown|CA",region:"Example Region"},publicCard(first))
    if(!old||old==="invalid")throw Error("missing fixture")
    const city=lang==="fr"?"Je voulais dire Newtown":"I meant Newtown"
    const date=lang==="fr"?"Aujourd’hui plutôt":"Today instead"
    const change=(spoken:string,slots:string,region?:string,day?:number)=>{
      const task="CARD weather use --- Weather today in Othertown"
      return prepare({task,correction:true,spoken,day,direct:lang+"|"+slots,region},publicCard(task),old)
    }
    for(const slots of ["Newtown|CA","Exampletown|US","|FR","Today|CA","|IN"]){
      expect(change(date,slots)).toBe("invalid")
    }
    expect(change(date,"|","New Region")).toBe("invalid")
    for(const [label,wrong] of [["city","region"],["ville","region"],["province","city"],["country","city"]] as const){
      expect(change("Change "+label+" to Newtown",wrong==="city"?"Newtown|CA":"Exampletown|CA",wrong==="region"?"Newtown":undefined)).toBe("invalid")
    }
    expect(change("Change the city to Newtown","Newtown|CA")).toMatchObject({params:{city:"Newtown"}})
    expect(change("Change the city to New York","New|CA","York")).toBe("invalid")
    expect(change("Change the city to New York and the region to East Coast","New York|CA","East Coast")).toMatchObject({params:{city:"New York",region:"East Coast"}})
    for(const text of ["In Sample Region instead","Dans la région Sample Region"]){
      expect(change(text,"|","Sample Region")).toMatchObject({params:{region:"Sample Region"}})
    }
    expect(change("Change the city to Sample City","Sample City|CA")).toMatchObject({params:{city:"Sample City"}})
    expect(change(city,"Othertown|CA")).toBe("invalid")
    expect(change(city,"Newtown|US")).toBe("invalid")
    expect(change(city,"Newtown|CA","Other Region")).toBe("invalid")
    expect(change(city,"Newtown|",undefined,0)).toMatchObject({params:{city:"Newtown",country:"CA",region:"Example Region",day:1}})
    expect(change(date,"|")).toMatchObject({params:{city:"Exampletown",country:"CA",region:"Example Region",day:0}})
    expect(change(lang==="fr"?"En France plutôt":"France instead","|FR")).toMatchObject({params:{city:"Exampletown",country:"FR",region:undefined,day:1}})
    expect(change(lang==="fr"?"À Newtown en France aujourd’hui":"Newtown in France today","Newtown|FR")).toMatchObject({params:{city:"Newtown",country:"FR",day:0}})
  }
})
