import {useLayoutEffect,useRef,useState} from "react"
import {noteStep,connectVoice,displayCard,type Card,type Fields,type Message} from "./app"


function Preferences({model}:{model:Fields}){
  const {data,labels,names,fr,setup}=model
  const [values,setValues]=useState(data.values)
  const {provider,persona,tool_factory}=values
  const relay=data.relay && data.relay===persona
  const skip=(relay||persona===data.manager)&&tool_factory==="no"
  const hints:Record<string,string>={
    persona:data.missingPersona===persona?(fr?"Sélection conservée. Cette personne est temporairement indisponible.":"Selection saved. This persona is temporarily unavailable."):skip?(fr?"Tool Factory désactivé. Assistant prendra le relais.":"Tool Factory is off. Assistant will handle requests."):relay?(fr?"Répond d’abord. Le gestionnaire dépose les créations et réparations dans Outils pour vérification.":"Answers first. The manager submits new and repaired calculations to Tools for review."):(fr?"Reçoit les tâches déléguées dans un fil OpenBot.":"Handles delegated tasks in an OpenBot thread."),
    tool_factory:fr?"Calculs locaux et cartes publiques personnalisables avec le Relais Tool Factory.":"Local calculations and customizable public cards with the Tool Factory relay.",
    wake_delay:values.wake_delay==="never"?(fr?"Le micro reste actif pendant les silences. Raccroche pour éviter des frais supplémentaires.":"The microphone stays on during silence. Hang up to avoid extra charges."):"",
    floating_mode:fr?"Masquer la bulle coupe son micro et son appel. Pour la réactiver ou lancer un appel, ouvre Apps → Voice Agent.":"Hiding the orb stops its microphone and call. To restore it or start a call, open Apps → Voice Agent."
  }
  function title(key:string,value:string){
    if(key==="persona")return data.missingPersona===value?(fr?"Indisponible · ":"Unavailable · ")+value:data.personaNames[value]
    if(key==="wake_delay")return value==="never"?(fr?"Jamais":"Never"):value+" s"
    if(key==="delegate_timeout")return Number(value)/60+" min"
    return names[value]??value.charAt(0).toUpperCase()+value.slice(1)
  }
  return <>{Object.entries(labels).map(([key,label])=>
    <label key={key} hidden={key==="voice"?provider!=="xai":key.startsWith("openai_")&&provider!=="openai"}>
      {label}
      <select name={key} value={values[key]} onChange={e=>setValues({...values,[key]:e.currentTarget.value})}>
        {data.options[key]!.map(v=><option key={v} value={v}>{title(key,v)}</option>)}
      </select>
      {hints[key]&&<small>{hints[key]}</small>}
    </label>)}
    {!data.ready[provider!]&&<p role="status">{setup} · {provider}-api-key</p>}
  </>
}

function Sky({sky}:{sky:string}){
  const sun=sky==="sun"
  return <svg className="sky" aria-hidden="true" viewBox="0 0 96 80">
    {sun?<g className="sun">
      <circle cx="48" cy="40" r="18" fill="currentColor"/>
      <g className="rays">{Array.from({length:12},(_,i)=><path key={i} transform={`rotate(${i*30} 48 40)`}
        d="M48 14V7" stroke="currentColor" strokeWidth="4" strokeLinecap="round"/>)}</g>
    </g>:sky==="unknown"?<path d="M34 40h28" stroke="currentColor" strokeWidth="4"/>:<>
      <path className="drift back" d="M28 41a10 10 0 0 1 0-20 16 16 0 0 1 31-3 12 12 0 1 1 3 23Z" fill="currentColor"/>
      <path className="drift front" d="M26 57a12 12 0 0 1 0-24 21 21 0 0 1 40-2 13 13 0 1 1 1 26Z" fill="currentColor"/>
      {sky==="rain"&&<path className="drops" d="M32 62l-4 9m21-9-4 9m21-9-4 9" stroke="currentColor" strokeLinecap="round" strokeWidth="4"/>}
      {sky==="snow"&&[32,48,64].map(x=><circle key={x} cx={x} cy="67" r="3" fill="currentColor"/>)}
      {sky==="fog"&&<path d="M27 64h42m-33 6h24" stroke="currentColor" strokeWidth="3"/>}
      {sky==="storm"&&<path d="M49 50 37 65h10l-3 13 16-18H50l6-10" className="sun" fill="currentColor"/>}
    </>}
  </svg>
}
function ForecastView({card,fr}:{card:Card,fr:boolean}){
  const w=card.weather!
  const [active,setActive]=useState(w.focus)
  const day=w.days[active]??w.days[w.focus]!
  const labels:Record<string,string[]>={sun:["Ciel clair","Clear"],cloud:["Nuageux","Cloudy"],rain:["Précipitations","Rain"],
    fog:["Brouillard","Fog"],snow:["Neige","Snow"],storm:["Orage","Thunderstorm"],unknown:["Ciel indéterminé","Sky unknown"]}
  const when=(i:number)=>i===0?(fr?"Aujourd’hui":"Today"):i===1?(fr?"Demain":"Tomorrow"):
    new Intl.DateTimeFormat(fr?"fr":"en",{weekday:"short",day:"numeric",timeZone:"UTC"}).format(new Date(w.days[i]!.date))

  return <section className="forecast" data-strong={w.strong}>
    <div className="forecastLead" aria-live="polite">
      <Sky sky={day.sky}/>
      <div><strong>{when(active)}</strong><span>{day.date}</span>
        <div className="range">{day.min}° – {day.max} °C</div>
        <span>{labels[day.sky]![fr?0:1]}</span></div>
    </div>
    <p>{fr?"Probabilité de précipitations":"Precipitation chance"} · {day.rain} %</p>
    {w.extras?.map((item,i)=><p key={i}>{item}</p>)}
    <div className="days">{w.days.map((d,i)=><button key={d.date} type="button" aria-pressed={active===i} onClick={()=>setActive(i)}>
      <strong>{when(i)}</strong><span>{d.min}° – {d.max}°</span></button>)}</div>
    <p className="cityHint">{fr?"Pour changer de ville, dis son nom à l’agent vocal.":"Tell the voice agent a different city to switch."}</p>
  </section>
}
function CardContent({card,fr}:{card:Card,fr:boolean}){
  return <article aria-labelledby="cardTitle">
    <header>
      <span className="relayCaption">{fr?"Résultat du relais":"Relay result"}</span>
      <h1 id="cardTitle">{card.title}</h1>
    </header>
    {card.weather?<ForecastView card={card} fr={fr}/>:<ul className="resultRows" role="list">
      {card.rows.map((row,i)=><li key={i} dir="auto">{row}</li>)}
    </ul>}
    <footer><strong>Source</strong> <bdi>{card.source}</bdi></footer>
  </article>
}

const labels:Record<string,string[]>={
duplicate:["Appel en double bloqué","Duplicate call blocked"],
api_failed:["Source externe indisponible ou invalide","External data unavailable or invalid"],
api_timeout:["Délai de la source externe dépassé","External request timed out"],
bad_receipt:["Reçu de modale invalide","Invalid modal receipt"],
modal_missing:["Service de modales introuvable","Modal service missing"],
modal_failed:["Ouverture non confirmée par OpenBot","OpenBot did not confirm opening"],
voice_target:["Voix seule","Voice only"],other_target:["Autre destination","Other destination"],
speech:["Parole détectée","Speech detected"],
visual:["Demande visuelle reconnue","Visual request detected"],
no_tool:["Fin de réponse sans outil observé","Response ended without observed tool"],
tool:["Appel d’outil reçu","Tool call received"],
cancelled:["Outil annulé ou incomplet","Cancelled or incomplete tool"],
unknown:["Outil inconnu","Unknown tool"],
invalid:["Paramètres invalides","Invalid arguments"],
busy:["Sujet déjà en traitement","Topic already busy"],
offline:["Échec réseau","Network failure"],
denied:["Accès refusé","Access denied"],
start_failed:["Démarrage impossible","Start failed"],
queued:["Demande acceptée","Request accepted"],
worker_failed:["Processus en erreur","Worker failed"],
local:["Calcul local","Local calculation"],
lookup:["Recherche directe","Direct lookup"],
hit:["Résultat direct","Direct result"],
fallback:["Repli vers le relais","Using relay fallback"],
new_thread:["Nouveau fil demandé","New thread requested"],
reuse:["Reprise du fil demandée","Thread reuse requested"],
wait_failed:["Vérification du fil impossible","Thread check failed"],
post_failed:["Envoi au fil impossible","Thread post failed"],
read_error:["Erreur de lecture du fil","Thread read error"],
read_retry:["Nouvelle lecture du même fil","Retrying the same thread"],
read_recovered:["Réponse récupérée après relecture","Reply recovered after retry"],
read_failed:["Lecture du fil impossible","Thread read failed"],
thread_failed:["Création du fil impossible","Thread creation failed"],
corrected:["Correction reçue","Correction received"],superseded:["Recherche remplacée","Lookup superseded"],
precheck_failed:["État initial du fil non vérifié","Initial thread status unverified"],
post_receipt_failed:["Envoi de la précision non confirmé","Follow-up post unconfirmed"],
wait_receipt_failed:["État final du fil non vérifié","Final thread status unverified"],
anchor_missing:["Demande introuvable dans le fil","Request not found in thread"],
turn_changed:["Autre demande intervenue dans le fil","Intervening request in thread"],
reply_missing:["Réponse finale introuvable","Final reply missing"],
receipt_failed:["Réponse du fil non vérifiée","Thread reply unverified"],
pending:["Fil occupé ou en attente","Thread busy or pending"],
timeout:["Délai dépassé","Timed out"],
params:["Précision demandée","Parameter needed"],
malformed:["Format de carte invalide","Invalid card format"],
suppressed:["Autre destination ou refus","Other destination or opt-out"],
filtered:["Contenu écarté par le filtre","Content filtered"],
requested:["Ouverture acceptée par OpenBot","Open request accepted"],
unconfirmed:["Ouverture non confirmée","Opening unconfirmed"],
loaded:["Carte chargée dans la modale","Card mounted in modal"],
render_failed:["Données de modale invalides","Invalid modal data"],
reopen:["Réouverture demandée","Replay requested"],
expired:["Carte expirée ou absente","Card expired or missing"],
close:["Fermeture demandée","Close requested"],
absent:["Aucune carte connectée","No card connected"],
ambiguous:["Plusieurs cartes connectées","Multiple cards connected"],
delivered:["Résultat envoyé au service vocal","Result sent to voice service"],
lost:["Canal vocal indisponible","Voice channel unavailable"],
provider:["Erreur du service vocal","Voice service error"],
end:["Fin de l’appel","Call ended"],
relay_ok:["Réponse du relais reçue","Relay reply received"],
modal_target:["Destination modale","Modal destination"],
auto_target:["Destination automatique","Automatic destination"],
poll_failed:["Lecture du résultat impossible","Result poll failed"]
}
function Diagnostics({fr}:{fr:boolean}){
  const [rows,setRows]=useState<{ref:string,at:number,code:string}[]>([])
  const [state,setState]=useState("idle")
  const [focus,setFocus]=useState("")
  async function load(){
    setState("loading")
    try{
      const r=await fetch("api/diagnostics",{cache:"no-store"})
      if(!r.ok)throw Error()
      const data=await r.json()
      if(!Array.isArray(data.rows))throw Error()
      setRows(data.rows.reverse());setState("ready")
      if(!data.rows.some((e:any)=>e.ref===focus))setFocus("")
    }catch{setRows([]);setState("error")}
  }
  const list=rows.filter(e=>!focus||e.ref===focus)
  return <details className="card" onToggle={e=>{if(e.currentTarget.open)void load()}}>
    <summary style={{cursor:"pointer",minHeight:44}}>{fr?"Diagnostic des outils":"Tool diagnostics"}</summary>
    <p className="sub">{fr?"300 dernières étapes sur 24 h, les plus récentes en premier. Sélectionne un numéro pour isoler une demande.":"Last 300 steps within 24 hours, newest first. Select a number to isolate a request."}</p>
    <div className="btnrow">
      <button type="button" className="mini" disabled={state==="loading"} onClick={()=>void load()}>{fr?"Actualiser":"Refresh"}</button>
      {focus&&<button type="button" className="mini" onClick={e=>{(e.currentTarget.previousElementSibling as HTMLButtonElement)?.focus();setFocus("")}}>{fr?"Tout voir":"Show all"}</button>}
    </div>
    <div role="status">{state==="error"?(fr?"Journal indisponible":"Log unavailable"):state==="loading"?"…":!list.length?(fr?"Aucune étape":"No steps"):""}</div>
    <div role="status">{state==="ready"&&list.length>0?((focus?"#"+focus+" · ":"")+list.length+(fr?" étapes":" steps")):""}</div>
    <ol style={{padding:0,listStyle:"none",maxHeight:340,overflow:"auto",overflowWrap:"anywhere"}}>
      {list.map(e=><li key={e.ref+e.at+e.code} style={{marginBlock:8}}>
        <time>{new Date(e.at).toLocaleString()}.{String(e.at%1000).padStart(3,"0")} </time>
        <button type="button" className="mini" style={{minHeight:44}} aria-label={(fr?"Filtrer le tour ":"Filter turn ")+e.ref} onClick={()=>setFocus(e.ref)}>#{e.ref}</button>
        {" "}{labels[e.code]?.[fr?0:1]} <small>({e.code})</small>
      </li>)}
    </ol>
  </details>
}

export function DashboardCard({language}:{language:string}){
  const fr=language.startsWith("fr")
  const [card,setCard]=useState<Card|null|undefined>(undefined)
  const [failed,setFailed]=useState(false)
  const diagnosticRef=useRef("")
  useLayoutEffect(()=>{
    if(card!==undefined)noteStep(diagnosticRef.current,card?"loaded":"render_failed")
  },[card])
  useLayoutEffect(()=>{
    let active=true
    Promise.resolve().then(()=>(window as any).openbot?.modal?.getData())
      .then(data=>{if(active){diagnosticRef.current=data?.ref;setCard(displayCard(data,true))}})
      .catch(()=>{if(active)setCard(null)})
    return ()=>{active=false}
  },[])
  const closing=useRef(false)
  useLayoutEffect(()=>{
    let active=true
    let socket:WebSocket|undefined
    let retry:ReturnType<typeof setTimeout>|undefined
    let failures=0
    function connect(){
      if(!active)return
      try{
        const url=new URL("api/card/events",document.baseURI)
        url.protocol=url.protocol==="https:"?"wss:":"ws:"
        const channel=new WebSocket(url.href)
        socket=channel
        channel.onmessage=event=>{
          if(!active||socket!==channel)return
          try{
            if(JSON.parse(event.data)?.type==="dismiss-result")void dismiss()
          }catch{/* Ignore unknown events. */}
        }
        channel.onclose=e=>{
          if(!active||e.code===1008||failures>=5)return
          retry=setTimeout(connect,1000*2**failures++)
        }
      }catch{/* Manual close remains available. */}
    }
    connect()
    return ()=>{active=false;clearTimeout(retry);socket?.close()}
  },[])
  async function dismiss(){
    if(closing.current)return
    closing.current=true
    try{await (window as any).openbot.modal.close()}catch{closing.current=false;setFailed(true)}
  }
  return <main className="voiceCard dashboardCard" data-color={card?.color} data-motion={card?.motion}>
    {card?<CardContent card={card} fr={fr}/>:<p role="status">{card===undefined?(fr?"Chargement…":"Loading…"):(fr?"Carte indisponible":"Card unavailable")}</p>}
    {failed&&<p role="alert">{fr?"Ferme avec la croix de la fenêtre.":"Use the window close button."}</p>}
    <button onClick={dismiss}>{fr?"Fermer":"Close"}</button>
  </main>
}

export function VoiceSurface({language}:{language:string}){
  const [fields,setFields]=useState<Fields|null>(null)
  const [calls,setCalls]=useState<string[][]>([])
  const [messages,setMessages]=useState<Message[]>([])
  const log=useRef<HTMLDivElement>(null)
  // Keep the audio graph alive across host theme and language updates.
  const initialLanguage=useRef(language)
  useLayoutEffect(()=>connectVoice(initialLanguage.current,{
    fields:setFields,calls:setCalls,messages:setMessages
  }),[])
  useLayoutEffect(()=>{
    if(log.current)log.current.scrollTop=log.current.scrollHeight
  },[messages])
  return <>
<span role="status" id="voiceNotice"></span>
<button id="orb" hidden aria-expanded="false" aria-controls="panel"><canvas id="pearls" aria-hidden="true"></canvas><span aria-hidden="true" id="orbMark"></span></button>
<div className="wrap" id="panel">
<main id="home">
<button id="jump" hidden type="button" aria-live="polite"></button>
<div className="btnrow">
<button id="preferences" className="mini" data-ob-tour="preferences">Settings</button>
<button id="guide" className="mini" hidden>Guide</button></div>
<h1 id="t-title">Voice Agent</h1>
<p className="sub" id="t-sub">
</p>
<div id="banner" className="banner setup">
</div>
<div className="card" id="wakeBox">
<strong role="status" id="wakeState"></strong>
<p id="wakeHint"></p>
<button id="wake" type="button" className="mini" data-ob-tour="wake"></button>
<button id="tryWake" type="button" className="mini" hidden></button>
<div id="wakeMemory">
<small role="status" id="memoryHint"></small>
<button id="forgetWake" type="button" className="mini" hidden></button>
</div>
<div id="probe" hidden>
<p id="probeHelp"></p>
<meter id="sound" min={-90} max={0} value={-90} aria-labelledby="levels"></meter>
<div id="levels"></div>
<div id="comparison"></div>
<p id="verdict" role="status"></p>
</div>
</div>
<div className="card">
<div className="callbox">
<span className="pill" id="pill">—</span>
<button id="mic" data-ob-tour="microphone" disabled>●</button>
<button id="btn-auto" data-ob-tour="hands-free" className="mini" disabled>
</button>
<div id="inputStats" hidden><meter id="inputMeter" min={-90} max={0} value={-90} aria-labelledby="inputLabel"></meter><div id="inputLabel"></div></div>
<div className="timer" id="timer">
</div>
</div>
</div>
<div className="card">
<div className="btnrow" style={{marginBottom:10}}>
<strong id="t-tr" data-ob-tour="transcript">Transcript</strong>
</div>
<div id="log" ref={log} role="log">
<div className="empty" id="t-empty" hidden={messages.length>0}></div>
{messages.map(m=><div key={m.id} className={"msg "+m.cls}>
  {m.who && <span className="who">{m.who}</span>}<span>{m.text}</span>
</div>)}
</div>
</div>
<div className="card">
<strong id="t-calls" data-ob-tour="history">Calls</strong>
<div style={{marginTop:10}}>
<table>
<thead>
<tr>
<th id="t-when">
</th>
<th id="t-dur">
</th>
<th id="t-turns">
</th>
</tr>
</thead>
<tbody id="calls">{calls.map((cells,i)=><tr key={i}>{cells.map((value,j)=><td key={j}>{value}</td>)}</tr>)}
</tbody>
</table>
<div className="empty" id="t-nocalls">
</div>
</div>
</div>
<Diagnostics fr={language.startsWith("fr")}/>
<p className="sub" id="foot">
</p>
</main>
<section id="settings" hidden aria-labelledby="heading">
<h1 id="heading" tabIndex={-1}></h1>
<p id="intro" className="sub"></p>
<form id="choices">
<div className="card" id="fields" hidden>{fields && <Preferences model={fields}/>}</div>
<p id="feedback" role="status"></p>
<div className="btnrow">
<button type="submit" className="mini" id="save" disabled></button>
<button type="button" className="mini" id="cancel"></button>
</div>
</form>
</section>
</div>
  </>
}

