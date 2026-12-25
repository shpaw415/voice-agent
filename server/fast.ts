import {presentationScope,lookupDay,resolveRates,correctionWords,norm} from "./criteria"
import {math,verifyMath} from "./math"
import {displayCard,protectedContent,publicText,type Card} from "./card"
import {isTarget,type Target} from "./navigation"
export type FastBody={task?:string,spoken?:string,topic?:string,direct?:string,fr?:boolean,day?:number,region?:string,display?:boolean,
  destination?:string,motion?:boolean,strong?:boolean,fresh?:boolean,correction?:boolean,parameter?:string,ticket?:string,combine?:string[],pair?:string,quiet?:boolean,still?:boolean}
type Slots={city?:string,country?:string,region?:string,base?:string,quote?:string,day?:number}
type Field=Exclude<keyof Slots,"day">
type Ticket={id:string,v:number,format:string,epoch:number,field:Field,key:string,expires:number,fallback?:number}
const uuid=(x:unknown):x is string=>typeof x==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(x)
export type Plan={mode?:"save"|"use"|"once",scope?:string,calc?:NonNullable<ReturnType<typeof math>>,id:string,fr:boolean,terms:string[],params:Slots,flags:string,show:boolean,strong:boolean,voice:boolean,once:boolean,
  resume?:Ticket,cache?:unknown}
type Pending={quiet?:boolean,still?:boolean,key:string,plan:Plan,field:Field,expires:number,count:number}
export type DirectState={scope?:string,revoke?:(scope:string,key:string)=>void,pending?:Pending,previous?:{plan:Plan,until:number,quiet?:boolean,still?:boolean,cache?:unknown},sequence:number}
export type Ready={displayFailed?:boolean,result:string,card?:Card,ticket?:string,nav?:Target,receipt?:string,superseded?:boolean}
const fields={city:["ville","city"],country:["pays","country"],region:["région","region"],base:["devise de départ","base currency"],quote:["devise cible","quote currency"]}
const vocab=new Set("temps taux devise currency currencies aqi iqa inventaire outils tools inventory capabilities capacites weather meteo temperature forecast previsions air qualite quality rates change exchange devises tomorrow demain animation animations application modal carte ouvrir open detail afficher show dashboard tableau bord automatisations automations apps projets projects home help media chat voice language today soleil nuages sunny cloudy".split(" "))
const location=/^\p{L}[\p{L}\p{M} ’'.-]{1,63}$/u
const allowed=(s:string)=>location.test(s)&&!protectedContent(s)&&!/(password|mot de passe|secret|credential|token|cle api|api key|bearer|consent)/.test(norm(s))
function slot(field:Field,s:string){
  const raw=s.trim()
  if(field==="city"||field==="region")return allowed(raw)?raw:undefined
  return (field==="country"?/^[a-z]{2}$/i:/^[a-z]{3}$/i).test(raw)?raw.toUpperCase():undefined
}
const filler=/^(plutot|aujourdhui|demain|today|tomorrow|instead|same|city|meme|ville|pour|for|weather|meteo|air|forecast|previsions|dans|le|la|un|une|navigateur|in|the|browser|sur|chat|voix|voice|only|avec|affiche|modale?|display|show|me|animations?|statique|static|carte|card|en|a|l|ecran|i|meant|je|voulais|dire|au|aux|du|de|province|region|etat|state|pays|country|to|vers|and|et|of|please|merci|use|change|replace|remplace|by|par|with)$/
type Place=Pick<Slots,"city"|"region"|"country">
function resolveLocation(text:string,prior:Place,proposal:Place,rateEdit:boolean):Place|undefined{
  const country=proposal.country||prior.country
  const next={city:proposal.city||prior.city,country,
    region:proposal.region||(country===prior.country?prior.region:undefined)}
  let rest=" "+correctionWords(text)
    .replace(/\b(?:no|without|sans|pas d|pas de) (?:animations?|motion|mouvement)\b/g,"static")
    .replace(/^(?:no|non) (?=i meant |je voulais dire |plutot |today |tomorrow |demain |aujourdhui )/,"")+" "
  if(/\b(?:no|non|not|pas|except|sauf|rather than|instead of|plutot que|au lieu|or|ou)\b/.test(rest))return
  // Split on explicit field boundaries before matching any place. Never
  // let another slot borrow the end of a multi-word labeled place.
  const bound=new Set<keyof Place>()
  const labels=/\b(city|ville|region|province|state|etat|country|pays) (?:to |a |pour |par |with |vers |de |of |is |est )?/g
  const original=rest
  let consumedUntil=0
  for(const match of original.matchAll(labels)){
    if(match.index!<consumedUntil)continue
    // A field noun at the end of a proper name is not a new instruction.
    const before=original.slice(0,match.index).trim()
    if(/\b(?:same|meme)$/.test(before))continue
    if(before&&!/\b(?:the|la|le|l|ma|my|change|replace|remplace|in|dans|and|et|of|de|for|pour|please|use|meant|dire)$/.test(before)
      &&!/^\w+ (?:to|a|pour|par|with|vers|is|est) /.test(match[0]))continue
    const key=/^(city|ville)$/.test(match[1]!)?"city":/^(country|pays)$/.test(match[1]!)?"country":"region"
    const value=next[key]
    if(!value||bound.has(key))return
    const names=[correctionWords(value)]
    if(key==="country")for(const locale of ["fr","en"]){
      try{names.push(correctionWords(new Intl.DisplayNames([locale],{type:"region"}).of(value)??""))}catch{return}
    }
    const tail=original.slice(match.index!+match[0].length).trim()
    const phrase=tail.split(/ (?:and|et) (?:the |la |le |l )?(?=city |ville |region |province |state |etat |country |pays )/)[0]!
    if(!phrase||!names.includes(phrase)||filler.test(phrase))return
    consumedUntil=match.index!+match[0].length+phrase.length
    bound.add(key)
    rest=rest.replace(match[0]+phrase+" "," ")
  }
  // Consume whole place names once. A date, a preposition or a single
  // mention shared by two proposed changes is insufficient evidence.
  let explicit=rateEdit||bound.size>0
  for(const key of ["city","region","country"] as const){
    if(bound.has(key))continue
    const value=next[key]
    if(!value)continue
    const normalized=correctionWords(value)
    const changed=normalized!==correctionWords(prior[key]??"")
    const names=[normalized]
    if(key==="country"){
      if(filler.test(normalized)||/^(?:us|it|is|at|as|on|be|do|my|so|an|am)$/.test(normalized))names.pop()
      for(const lang of ["en","fr"]){
        try{
          const name=new Intl.DisplayNames([lang],{type:"region",fallback:"none"}).of(value)
          if(name)names.push(correctionWords(name))
        }catch{return}
      }
    }else if(changed&&(!normalized||normalized.split(" ").every(w=>filler.test(w))))return
    const phrase=names.sort((a,b)=>b.length-a.length).find(name=>name&&rest.includes(" "+name+" "))
    if(!phrase){
      if(changed)return
      continue
    }
    rest=rest.replace(" "+phrase+" "," ")
    explicit=true
  }
  const knownChange=/\b(?:aujourdhui|demain|today|tomorrow|same city|meme ville|animations?|modale?|statique|static|voix|voice)\b/.test(rest)
  if((explicit||knownChange)&&rest.trim().split(/ +/).every(w=>!w||filler.test(w)))return next
}
type CardQuery={topic:string,mode:string,flags:string,query:string}
export function prepare(b:FastBody,card?:CardQuery,previous?:Plan):Plan|"invalid"|undefined{
  const task=b.task??""
  const jump=/^DASH (open|pick) ([a-z]+)$/.exec(task)
  const evidence=b.correction&&b.spoken!==undefined?b.spoken:card?.query??task
  if(typeof evidence!=="string"||b.spoken!==undefined&&(!evidence.trim()||protectedContent(evidence)))return "invalid"
  const presentation=presentationScope(evidence)
  const text=presentation.text
  const terms=Array.from(new Set(text.split(/[^a-z]+/).filter(t=>vocab.has(t)&&
    (t!=="temps"||/quel temps|temps (?:fait|fera)/.test(text)))))
  if(terms.length>16)return "invalid"
  const defaults={fr:b.fr===true,terms,flags:"---",params:{},strong:false,show:false,voice:false,once:false}
  const calc=math(task)
  if(calc)return {...defaults,id:"calc",calc,show:b.display===true&&b.destination!=="voice"}
  if(/^CALC\b/.test(task))return "invalid"
  const routine=/^RUN (custom-[a-z][a-z0-9-]{1,35})$/.exec(task)
  if(routine)return {...defaults,id:routine[1]!,terms:routine[1]==="custom-inventory"?["inventory"]:terms,show:b.display===true,voice:b.destination==="voice",once:b.destination==="voice"}
  if(/^RUN\b/.test(task))return "invalid"
  if(jump){
    const id=jump[1]+"-"+jump[2]
    return isTarget({destination:jump[2],pick:jump[1]==="pick"})?{...defaults,id,terms:[jump[1]==="open"?"open":"detail",jump[2]!]}:"invalid"
  }
  if(/^DASH\b/.test(task))return "invalid"
  if(b.destination==="other"&&!b.correction)return
  let id=card?.topic??b.topic
  if(!id&&/\b(meteo|weather)\b/.test(text))id="weather"
  if(!id&&previous&&/\b(demain|tomorrow|animation|animations|anime|animate|actualise|refresh|application|affiche|modale?|display)\b/.test(text))id=previous.id
  const continuing=b.correction&&!b.fresh&&previous
  if(continuing&&(!id||id===continuing.id.split("-")[0])&&b.combine===undefined)id=continuing.id
  if(!id||!["weather","air","rates","weather-air","weather-rates","air-rates","weather-air-rates"].includes(id))return
  if(id.includes("rates")&&id!=="rates"&&!continuing)return
  if(/\b(?:envoyer|envoie|supprime|achete|paye|pay|buy|delete|send|mail|sms|password|secret|token|transaction)\b/.test(text))return "invalid"
  if(/\b(?:hourly|heure par heure|fahrenheit|historique|historical|radar|wind|rafales|humidity|humidite|vent|sunrise|sunset)\b/.test(text))return
  if(id==="weather"&&/\b(?:qualite de l.air|air quality)\b/.test(text))id="weather-air"
  if(b.combine!==undefined){
    const order=["weather","air","rates"]
    if(!Array.isArray(b.combine)||b.combine.length>3||b.combine.some(c=>!order.includes(c)))return "invalid"
    const requested=[...id.split("-"),...b.combine]
    id=order.filter(c=>requested.includes(c)).join("-")

  }
  const old=!b.fresh&&previous?.id===id?previous:undefined
  // Check the whole assembly, including implicit and inherited operations.
  const places=id==="rates"?[]:[String(b.direct??"").split("|")[1]??"",b.region??""]
  const day=lookupDay(text,id,b.day,card?.flags[0],!!b.correction,old?.params.day,places)
  if(!b.correction&&b.spoken!==undefined){
    const heardDay=lookupDay(presentationScope(b.spoken).text,id,b.day,card?.flags[0],false,old?.params.day,places)
    const unicodeQuery=(s:string)=>norm(s).replace(/[^\p{L}\p{N}]+/gu," ").trim()
    if(heardDay!==day||heardDay===undefined&&unicodeQuery(b.spoken)!==unicodeQuery(card?.query??task))return "invalid"
  }
  if(day===undefined)return
  // Unsupported calendars must reach the specialized relay intact. Only
  // validate the direct engine's vocabulary once the date is eligible.
  if(b.combine!==undefined&&id.includes("-")&&!terms.length&&!(continuing&&continuing.id===id))return "invalid"
  if(b.correction&&old&&id.includes("-")){
    // The prior validated assembly supplies intent when only a slot changed.
    for(const part of id.split("-"))if(!terms.includes(part))terms.unshift(part)
  }
  if((old||card?.topic===id&&/^(weather|air|rates)$/.test(id))&&!id.includes("-")&&!terms.some(x=>["weather","temps","meteo","forecast","temperature","previsions","air","iqa","aqi","rates","exchange","taux","currency","currencies","devise","devises"].includes(x)))terms.unshift(id)
  const direct=typeof b.direct==="string"?b.direct:""
  const slots=direct?direct.split("|"):["","",""]
  if(slots.length!==3||direct&&!["fr","en"].includes(slots[0]!))return "invalid"
  const [,a="",z=""]=slots
  const params:Slots={}
  if(id==="rates"){
    const base=a?slot("base",a):undefined,quote=z?slot("quote",z):undefined
    if(a&&!base||z&&!quote)return "invalid"
    const pair=b.correction&&old?resolveRates(text,old.params,base,quote)?.pair:{base,quote}
    if(!pair)return "invalid"
    if(pair.base)params.base=pair.base
    if(pair.quote)params.quote=pair.quote
  }else{
    if(z&&!slot("country",z)||b.region&&!allowed(b.region))return "invalid"
    if(a&&!allowed(a))return "invalid"
    const priorCity=old?.params.city
    let locationText=text,rateEdit=false
    if(id.includes("rates")){
      if(b.pair!==undefined&&(typeof b.pair!=="string"||!/^([A-Z]{3})\|([A-Z]{3})$/.test(b.pair)))return "invalid"
      const [base,quote]=b.pair?.split("|")??[]
      if(b.correction&&old){
        const edit=resolveRates(text,old.params,base,quote,true)
        if(!edit)return "invalid"
        locationText=edit.remaining
        rateEdit=edit.changed
        if(edit.pair.base)params.base=edit.pair.base
        if(edit.pair.quote)params.quote=edit.pair.quote
      }else{
        if(base)params.base=base
        if(quote)params.quote=quote
      }
    }
    const place={city:a||undefined,country:z?slot("country",z):undefined,region:b.region}
    if(b.correction&&old){
      const resolved=resolveLocation(locationText,old.params,place,rateEdit)
      if(!resolved)return "invalid"
      Object.assign(params,resolved)
    }else{
      const sameCity=!!priorCity&&(!a||correctionWords(a)===correctionWords(priorCity))
      if(a||priorCity)params.city=sameCity?priorCity:a
      params.country=place.country??(sameCity?old?.params.country:undefined)
      params.region=b.region||(sameCity&&params.country===old?.params.country?old?.params.region:undefined)
    }
    if(id.startsWith("weather"))params.day=day
  }
  const strong=id.startsWith("weather")&&b.motion!==false&&(b.strong===true||/plus (?:d.animations|prononce|intense)|davantage|stronger|more animation|[a]nimations? (?:plus|fortes)/.test(text))
  const show=b.display===true||b.destination==="modal"||strong||b.motion===true||/\b(application|modale?|affiche|montre|display|show)\b/.test(text)
  let flags=card?.flags??"---"
  if(b.motion!==undefined||strong)flags=flags.slice(0,2)+(strong||b.motion?"1":"0")
  if(b.correction&&old)flags=Array.from(flags,(c,i)=>c==="-"?old.flags[i]:c).join("")
  const voice=presentation.voice||b.destination==="voice"||b.destination==="other"||!!(b.correction&&old?.voice&&!show)
  if(card&&!["use","save","once"].includes(card.mode))return "invalid"
  const once=card?.mode==="once"||voice||!!(b.correction&&old?.mode==="once"&&card?.mode!=="save")||/cette fois|this time|juste pour|just for/.test(text)
  const mode=once?"once":card?.mode==="use"?"use":"save"
  return {id,mode,fr:direct?slots[0]==="fr":b.fr===true,terms:terms.slice(0,16),params,flags,strong,show:!voice&&(show||!!(b.correction&&old?.show)),voice,once}
}
export type Engine=(verb:"run"|"cancel"|"receipt"|"calculate",plan:object)=>Promise<any>
export const engine:Engine=async(verb,plan)=>{
  const bin=Bun.which("ob-plugin-tool-factory-relay.ts")
  if(!bin)throw Error("missing")
  const child=Bun.spawn([bin,verb],{stdin:new Blob([JSON.stringify(plan)]),stdout:"pipe",stderr:"ignore"})
  const timer=setTimeout(()=>child.kill(),14500)
  try{
    const result=await new Response(child.stdout).text()
    if(await child.exited!==0||result.length>16384)throw Error("result")
    return JSON.parse(result)
  }finally{clearTimeout(timer)}
}
export function cancelPending(state:DirectState){
  const p=state.pending
  delete state.pending
  if(p?.plan.resume&&state.scope)state.revoke?.(state.scope,p.plan.resume.key)
}
function validNeed(out:any,plan:Plan,now:number):boolean{
  const t=out?.ticket,first=plan.resume
  const parts=plan.id.split("-")
  const supported=parts.some(x=>x==="weather"||x==="air")?["city","country","region"]:[]
  if(parts.includes("rates"))supported.push("base","quote")
  return supported.includes(out.field)&&t?.id===plan.id&&t.field===out.field&&uuid(t.key)&&
    Number.isSafeInteger(t.expires)&&t.expires>now&&t.expires<=now+110000&&
    Number.isSafeInteger(t.v)&&t.v>0&&Number.isSafeInteger(t.epoch)&&t.epoch>0&&
    (t.fallback===undefined||Number.isSafeInteger(t.fallback)&&t.fallback>t.v)&&
    typeof t.format==="string"&&/^[1-7][01]{4}$/.test(t.format)&&
    (parts.includes("weather")||t.format[0]==="1"&&t.format[4]==="0")&&
    (t.format[4]==="0"||t.format[2]==="1")&&
    Object.keys(t).every(k=>["id","v","epoch","format","field","key","expires","fallback"].includes(k))&&
    (!first||first.v===t.v&&first.epoch===t.epoch&&first.format===t.format&&first.key!==t.key&&
      first.expires===t.expires&&first.fallback===t.fallback)
}
export function clearDirect(state:DirectState){
  state.sequence++
  delete state.previous
  cancelPending(state)
}
function rememberPlan(state:DirectState,saved:NonNullable<DirectState["previous"]>){
  state.previous=saved
  setTimeout(()=>{if(state.previous===saved)delete state.previous},Math.max(1,saved.until-Date.now())).unref()
}
// A clarification supersedes the outstanding lookup even when no replacement
// can run yet. Keep validated criteria and display restrictions until the same
// deadline, dropping response data and any previously issued continuation.
export function awaitCorrection(state:DirectState,b:FastBody,now=Date.now()){
  const p=state.pending
  const old=p?{plan:p.plan,until:p.expires,quiet:p.quiet,still:p.still}:state.previous
  clearDirect(state)
  if(!old||old.until<=now)return
  const {cache,resume,scope,...criteria}=old.plan
  rememberPlan(state,{plan:criteria,until:old.until,
    quiet:!!old.quiet||b.destination==="voice"||b.destination==="other"||b.quiet===true,
    still:!!old.still||b.motion===false||b.still===true})
}
export async function direct(state:DirectState,b:FastBody,card:CardQuery|undefined,live:()=>boolean,
  run:(plan:Plan)=>Promise<any>=p=>engine("run",p),now=Date.now()):Promise<Ready|undefined>{
  const seq=++state.sequence
  const pending=state.pending
  const resuming=b.parameter!==undefined||b.ticket!==undefined
  if(!resuming||b.fresh)cancelPending(state)
  if(b.fresh||state.previous&&state.previous.until<=now)delete state.previous
  const old=b.correction&&!b.fresh&&pending&&pending.expires>now?
    {plan:pending.plan,until:pending.expires,cache:undefined,quiet:pending.quiet,still:pending.still}:state.previous
  const stopped={result:b.fr?"Demande interrompue.":"Request stopped."}
  let plan:Plan|"invalid"|undefined,count=0,expires=now+90000
  let quiet=false,still=false
  if(resuming){
    if(pending&&pending.expires<=now){cancelPending(state);return stopped}
    if(!pending||b.fresh||pending.key!==b.ticket||b.task||typeof b.parameter!=="string")return stopped
    const answer=slot(pending.field,b.parameter)
    if(!answer||/^(annule|cancel|stop|oublie|never mind)$/i.test(answer)){cancelPending(state);return stopped}
    delete state.pending
    quiet=!!pending.quiet||b.quiet===true||b.destination==="voice"||b.destination==="other"
    still=!!pending.still||b.still===true||b.motion===false
    plan={...pending.plan,params:{...pending.plan.params,[pending.field]:answer}}
    count=pending.count
    expires=pending.expires
  }else{
    plan=prepare(b,card,old?.plan)
    if(!plan){delete state.previous;return}
    if(plan==="invalid")return stopped
    if(b.correction){
      if(!old||old.plan.id!==plan.id)return stopped
      quiet=b.quiet===true||b.destination==="voice"||b.destination==="other"||
        (b.destination!=="modal"&&(!!old.quiet||old.plan.voice))
      still=b.still===true||b.motion===false||b.motion!==true&&!!old.still
    }
    if(old&&plan.id===old.plan.id&&plan.show&&!b.correction&&
      (plan.strong||plan.flags!=="---"||/affiche|application|modale|anim|display|show/i.test(b.task??""))&&
      !/actualis|refresh|nouvelle recherche/i.test(b.task??""))plan.cache=old.cache
  }
  if(!live())return stopped
  state.scope??=crypto.randomUUID()
  plan.scope=state.scope
  if(plan.calc){
    delete state.previous
    const c=plan.calc
    let result
    if(Number.isFinite(c.expected))try{result=verifyMath(c,await run(plan))}catch{}
    if(seq!==state.sequence||!live())return {result:"",superseded:true}
    return result?{result,card:plan.show?{title:plan.fr?"Calcul":"Calculation",source:"Tool Factory",rows:[result],motion:false,color:false,calculation:{value:c.expected,unit:c.unit}}:undefined}:
      {result:plan.fr?"Calcul indisponible.":"Calculation unavailable."}
  }
  if(!plan.id.startsWith("open-")&&!plan.id.startsWith("pick-")){
    // No continuation key or raw response is needed for in-flight corrections.
    const saved={plan:{...plan,cache:undefined,resume:undefined},quiet,still,until:plan.resume?expires:now+120000}
    rememberPlan(state,saved)
  }else delete state.previous
  let out
  try{out=await run(plan)}catch{out=null}
  if(seq!==state.sequence||!live()){
    if(out?.status==="need"&&uuid(out.ticket?.key))state.revoke?.(state.scope,out.ticket.key)
    return {result:"",superseded:true}
  }
  if(out?.status==="need"&&validNeed(out,plan,Date.now())&&count<4&&Date.now()<expires){
    const field=out.field as Field
    const key=crypto.randomUUID()
    expires=Math.min(expires,out.ticket.expires)
    state.pending={key,quiet,still,plan:{...plan,resume:out.ticket},field,expires,count:count+1}
    delete state.previous
    setTimeout(()=>{if(state.pending?.key===key)cancelPending(state)},Math.max(1,expires-Date.now())).unref()
    return {result:JSON.stringify({tag:"NEED_PARAMS",field:fields[field][plan.fr?0:1]}),ticket:key}
  }
  if(out?.status==="need"&&uuid(out.ticket?.key))state.revoke?.(state.scope,out.ticket.key)
  if(out?.status==="navigation"&&uuid(out.receipt)&&isTarget(out)&&plan.id===(out.pick?"pick-":"open-")+out.destination)
    return {receipt:out.receipt,result:plan.fr?"Le bouton affiché est prêt pour cette page.":"The button shown is ready for that page.",nav:{destination:out.destination,pick:out.pick}}
  const safe=displayCard(out?.card)
  const protectedResult=out?.card!=null&&protectedContent(JSON.stringify(out.card))
  if(out?.status==="ok"&&publicText(out.speech,320)&&!protectedResult){
    const receipt=uuid(out.receipt)?out.receipt:undefined
    const visible=!plan.voice&&!quiet
    const displayFailed=visible&&(plan.show||!!out.card||!!receipt)&&(!safe||!receipt)
    const saved={plan:{...plan,resume:undefined,cache:undefined},quiet,still,until:now+120000,cache:out.cache}
    rememberPlan(state,saved)
    return {result:out.speech,receipt,displayFailed,card:!visible||!safe||!receipt?undefined:still?{...safe,motion:false}:safe}
  }
  delete state.previous
  if(out?.status==="uncertain")return {result:plan.fr?"Précise la fonction souhaitée.":"Please clarify which function you want."}
  return {result:plan.fr?"Outil indisponible. Aucune relance.":"Tool unavailable. No retry."}
}
