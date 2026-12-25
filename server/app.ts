import {presentationScope,currencyCorrection} from "./criteria"
import {matchesCalculation} from "./math"
import {protectedContent,safeSpeech} from "./card"
import {isTarget,navigate,targetName} from "./navigation"
import {animateOrb, presenceLink, showOrb, type DisplayMode} from "./orb";
import {dispatchVoiceTool,Listener,inputDb,tapSource,requestMic,blockSize,ProbeLevels,startPlayout} from "./wake";

export type SettingsData={
  options:Record<string,string[]>,values:Record<string,string>,personaNames:Record<string,string>,
  ready:Record<string,boolean>,relay?:string,manager?:string,missingPersona?:string,effectivePersona?:string
}
export type Fields={data:SettingsData,labels:Record<string,string>,names:Record<string,string>,fr:boolean,setup:string}
export type Message={id:number,who:string,cls:string,text:string}
export {displayCard,type Card} from "./card"
export function silenceSeconds(value:unknown){
  return value==="never"?0:["15","30","60","120"].includes(String(value))?Number(value):30
}
export function standbyDue(seconds:number,elapsedMs:number){
  return seconds>0 && elapsedMs>=seconds*1000
}
// The dashboard alone owns presentation. Keep the request scoped to this call.
type Destination="modal"|"voice"|"other"|"auto"
export function responseOrigin(queue:string[],current:string){
  const pending=queue.shift()
  if(pending===undefined||pending===current)return current
  if(pending)queue.unshift("")
  return ""
}
export function correctionCue(input:string){
  const words=input.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase()
  return /\b(?:je (?:voulais|veux) dire|j['’]ai (?:dit|voulu dire)|je me suis trompe[e]?|en fait plutot|non[, ]+plutot|i (?:meant|mean)|i said|correction|(?:today|tomorrow) instead|(?:demain|aujourd['’ ]?hui) plutot|plutot (?:demain|aujourd['’ ]?hui))\b/.test(words)||currencyCorrection(words)
}
// Construct this field from the final transcript only, never from a tool
// argument. It is consumed by the owner route and never enters the plan.
export function correctionInput(heard:string,task:string,marked:boolean,topic?:string){
  const correction=marked||correctionCue(heard)
  const publicLookup=/^CARD (?:weather|air|rates)\b/.test(task.trim())||
    !/^(?:RUN|DASH|CALC|CARD)\b/.test(task.trim())&&(!topic||/^(?:weather|air|rates)(?:-(?:air|rates))*$/.test(topic))
  return publicLookup&&(correction||heard.trim())?{correction,spoken:heard.trim()}:{correction}
}
function displayCue(input:string):Destination{
  if(presentationScope(input).voice)return "voice"
  const t=input.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase()
    .replace(/[’‘]/g,"'").replace(/[-‐‑–—\s]+/g," ").trim()
  if(/\b(?:sans (?:l[' ]|une? |la |aucune? )?(?:affichage|modale?s?|fenetre|ecran)|(?:affiche|montre)\w* (?:le |la |les |moi |surtout )*pas|ne rien afficher|pas (?:de |dans (?:une? |la )?)?modale?s?|(?:oralement|a voix haute|par la voix|en audio|a l'oral) (?:seulement|uniquement)|(?:seulement|uniquement|juste) (?:oralement|a voix haute|par la voix|en audio|a l'oral)|(?:voice|audio|speech) only|(?:only|just) (?:by voice|out loud)|(?:dis|lis) (?:le |la )?moi (?:juste|seulement)|just (?:say|read|tell)|(?:do not|don't) (?:show|display|open a modal)|(?:no|without|not in) (?:a |the )?(?:modal|pop up|window))\b/.test(t))return "voice"
  if(/\b(?:(?:dans|sur|via|in|on|using) (?:un |une |le |la |mon |ma |the |my |a |an |l'|ce |cet |nouvel |new ){0,3}(?:navigateur|browser|onglet|tab|chat|clavardage|bureau|desktop|fichier|file|conversation|terminal|application|chrome|firefox|safari)|(?:en|par|as a|by|via) (?:pdf|courriel|e ?mail|sms))\b/.test(t))return "other"
  if(/\b(?:montre(?:z)? (?:moi|nous|le moi|la moi)|me montrer|nous montrer|fais (?:moi )?voir|affich(?:e|es|er|ez)|modale?s?|ouvre (?:moi )?(?:une |la )?fenetre|carte meteo animee|animated weather card|a l'ecran|show (?:me|us)|show (?:the|this|that)|let me see|display|on screen|pop up)\b/.test(t)||/^montre (?:la |le |les |un |une |ce |cette )/.test(t))return "modal"
  return "auto"
}
export function displayDestination(task:string,transcript:string,flag?:boolean,destination?:unknown):Destination{
  const spoken=displayCue(transcript)
  if(spoken==="voice"||spoken==="other")return spoken
  if(spoken==="modal")return spoken
  if(destination==="voice"||destination==="other")return destination
  const fallback=displayCue(task)
  if(fallback!=="auto")return fallback
  return flag===true||destination==="modal"?"modal":"auto"
}
export function animationPreference(text:string):boolean|undefined{
  const s=text.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase()
  if(/\b(?:sans (?:d['’])?animations?|pas d['’]animations?|no animations?|without animations?|static card|carte statique)\b/.test(s))return false
  if(/\b(?:animations?|anime(?:e|es|s|r)?|animated|animate)\b/.test(s))return true
  return undefined
}
export function repeatDisplay(text:string){
  const s=text.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase()
    .replace(/[-‐‑–—,\s]+/g," ").replace(/[.!?]+$/,"").trim()
    .replace(/^(?:please |peux tu |tu peux |can you |could you )/,"")
    .replace(/ (?:please|s['’]il te plait)$/,"")
  return /^(?:(?:rouvre|rouvrir|reouvre|reafficher|reaffiche|remontre|reaffiche la moi)(?: moi)?(?: (?:la|le|ca|la modale|la carte|la fenetre|l['’]affichage|le resultat))?|(?:ouvre|affiche|montre)(?: moi)? (?:encore |a nouveau )?(?:la modale|la carte|le resultat|ca|l['’]affichage)(?: encore| a nouveau)?|(?:montre|affiche) (?:le|la) moi(?: encore| a nouveau)?|(?:reopen|redisplay|show|open)(?: me)? (?:it|that|the (?:card|modal|display|result))(?: again)?)$/.test(s)
}
export function wantsDisplay(task:string,transcript:string,flag?:boolean){
  return displayDestination(task,transcript,flag)==="modal"
}

export function noteStep(ref:string,code:string){
  if(typeof ref!=="string"||!/^[a-f0-9]{12}$/.test(ref))return
  try{
    void fetch("api/diagnostics",{method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({ref,code}),keepalive:true}).catch(()=>{})
  }catch{/* Diagnostics must never block audio. */}
}
export function connectVoice(language:string,ui:{
  fields:(data:Fields|null)=>void,
  calls:(rows:string[][])=>void,
  messages:(rows:Message[])=>void
}){
const life=new AbortController();
const releases:Array<()=>void>=[];
var D={
en:{sub:'Real-time speech-to-speech. Press the button, talk, hang up.',ready:'Ready — your key is set.',
setup:'Setup needed · Settings → Extensions → Voice Agent',
idle:'Press to start',conn:'Connecting…',live:'Live — just talk',ending:'Hanging up…',you:'You',agent:'Agent',
emptyTrans:'The conversation transcript appears here.',noCalls:'No calls yet.',when:'When',dur:'Duration',turns:'Turns',calls:'Calls',
mic:'Microphone permission denied — allow the mic in your browser and retry.',micNone:'No microphone found on this device — use a device that has one (this remote desktop has none).',audio:'Audio initialisation failed on this browser — try Chrome or a recent Safari.',net:'Could not reach the voice service.',
prov:'Provider error',disc:'Connection lost',tok:'Session token problem — try again.',
speak:'Agent speaking',listen:'Listening',reconnect:'Reconnecting…',auto:'Hands-free',hfStop:'Stop hands-free',delegating:'Delegating to the desktop agent: ',foot:'Your browser sends audio to the voice provider. OpenBot keeps a call log and may query public services, open a chat for a delegated request or save a generic tool proposal. Keep secrets in the vault.'},
fr:{sub:'Agent vocal temps réel. Appuie, parle, raccroche.',ready:'Prêt — ta clé est en place.',
setup:'Configuration requise · Paramètres → Extensions → Voice Agent',
idle:'Appuie pour parler',conn:'Connexion…',live:'En ligne — parle naturellement',ending:'Raccrochage…',you:'Toi',agent:'Agent',
emptyTrans:'La transcription de la conversation apparaîtra ici.',noCalls:'Aucun appel pour le moment.',when:'Quand',dur:'Durée',turns:'Tours',calls:'Appels',
mic:'Micro refusé — autorise le micro dans le navigateur et réessaie.',micNone:'Aucun micro détecté sur cet appareil — utilise ton ordinateur (le bureau distant n\'en a pas).',audio:'Échec de l\'initialisation audio sur ce navigateur — essaie Chrome ou un Safari récent.',net:'Service vocal injoignable.',
prov:'Erreur du fournisseur',disc:'Connexion perdue',tok:'Problème de jeton de session — réessaie.',
speak:'L\'agent parle',listen:'Écoute',reconnect:'Reconnexion…',auto:'Mains libres',hfStop:'Arrêter le mode mains libres',delegating:'Délégation à l\'agent du bureau : ',foot:'Ton navigateur transmet le son au fournisseur vocal. OpenBot garde le journal des appels et peut consulter des services publics, ouvrir une conversation pour une demande déléguée ou enregistrer un modèle d’outil générique. Garde tes secrets dans le coffre.'},
es:{sub:'Agente de voz en tiempo real. Pulsa, habla y cuelga.',ready:'Listo — tu clave está puesta.',
setup:'Configuración necesaria · Ajustes → Extensiones → Voice Agent',
idle:'Pulsa para hablar',conn:'Conectando…',live:'En línea — habla con normalidad',ending:'Colgando…',you:'Tú',agent:'Agente',
emptyTrans:'Aquí aparecerá la transcripción.',noCalls:'Aún no hay llamadas.',when:'Cuándo',dur:'Duración',turns:'Turnos',calls:'Llamadas',
mic:'Micrófono denegado — permítelo en el navegador y reintenta.',micNone:'No se detectó micrófono en este dispositivo — usa tu propio equipo.',audio:'Fallo al iniciar el audio en este navegador — prueba Chrome o un Safari reciente.',net:'No se pudo contactar el servicio de voz.',
prov:'Error del proveedor',disc:'Conexión perdida',tok:'Problema de token — inténtalo de nuevo.',
speak:'El agente habla',listen:'Escuchando',reconnect:'Reconectando…',auto:'Manos libres',hfStop:'Detener el modo manos libres',delegating:'Delegando al agente de escritorio: ',foot:'El audio va de tu navegador al proveedor con un token efímero.'},
de:{sub:'Echtzeit-Sprachagent. Drücken, sprechen, auflegen.',ready:'Bereit — dein Schlüssel ist hinterlegt.',
setup:'Einrichtung nötig · Einstellungen → Erweiterungen → Voice Agent',
idle:'Zum Sprechen drücken',conn:'Verbinde…',live:'Live — sprich einfach',ending:'Lege auf…',you:'Du',agent:'Agent',
emptyTrans:'Hier erscheint das Transkript.',noCalls:'Noch keine Anrufe.',when:'Wann',dur:'Dauer',turns:'Runden',calls:'Anrufe',
mic:'Mikrofon verweigert — im Browser erlauben und erneut versuchen.',micNone:'Kein Mikrofon an diesem Gerät gefunden — benutze deinen eigenen Rechner.',audio:'Audio-Initialisierung fehlgeschlagen — Chrome oder aktuelles Safari versuchen.',net:'Sprachdienst nicht erreichbar.',
prov:'Anbieterfehler',disc:'Verbindung verloren',tok:'Token-Problem — nochmals versuchen.',
speak:'Agent spricht',listen:'Hört zu',reconnect:'Verbinde erneut…',auto:'Freihändig',hfStop:'Freihändig-Modus beenden',delegating:'An den Desktop-Agenten delegiert: ',foot:'Audio läuft direkt vom Browser zum Anbieter mit kurzlebigem Token.'}
};
var preferred=new URLSearchParams(window.location.search).get('lang');
var lang=(preferred||language||navigator.language||'en').slice(0,2).toLowerCase();
if(!Object.hasOwn(D,lang)) lang='en';
document.documentElement.lang=lang;
var T=D[lang]||D.en;
var guide=document.getElementById('guide');
var tours=(window as any).openbot?.tours;
if(guide && typeof tours?.offer==='function'){
  guide.hidden=false;
  guide.textContent=lang==='fr'?'Visite guidée':'Guided tour';
  guide.onclick=()=>tours.offer('voice-guide');
}
document.getElementById('mic')?.setAttribute('aria-label',lang==='fr'?'Démarrer un appel':'Start a call');
function $(id){return document.getElementById(id)}
$('t-sub').textContent=T.sub;$('t-empty').textContent=T.emptyTrans;$('t-nocalls').textContent=T.noCalls;$('btn-auto').textContent=T.auto;
$('t-tr').textContent=T.you+'/'+T.agent;$('t-when').textContent=T.when;$('t-dur').textContent=T.dur;$('t-turns').textContent=T.turns;
$('foot').textContent=T.foot;$('t-calls').textContent=T.calls;
var st={ws:null,sid:null,src:null,ctx:null,pctx:null,playing:[],playT:0,t0:0,ut:0,at:0,abuf:'',ap:null,resp:false,timer:null,busy:false,auto:false,manual:false,tries:0,stage:'',inRate:24000};
document.addEventListener('click',function(){try{if(st.pctx&&st.pctx.state==='suspended')st.pctx.resume();if(st.ctx&&st.ctx.state==='suspended')st.ctx.resume();}catch(e){}},{capture:true,signal:life.signal});

function banner(kind,text){var b=$('banner');b.className='banner '+kind;b.textContent=text;}
function pill(text,cls){if(life.signal.aborted)return;var p=$('pill');p.textContent=text;p.className='pill'+(cls?' '+cls:'');}
function fmt(s){s=Math.max(0,Math.round(s));var m=Math.floor(s/60);return m+':'+(s%60<10?'0':'')+(s%60);}

function readResponse(r:Response){
  if(!r.ok) throw new Error('Request failed');
  return r.json();
}
let statusVersion=0;
function refreshStatus(){
  const version=++statusVersion;
  $('mic').disabled=$('btn-auto').disabled=true;
  fetch('api/status',{cache:'no-store'}).then(readResponse).then(function(s){
    if(version!==statusVersion||armed)return;
    const service=s.provider==='openai'?'OpenAI':'xAI';
    if(s.hasKey){banner('ok',T.ready+' · '+service+' · '+s.voice);$('mic').disabled=false;$('btn-auto').disabled=false;}
    else banner('setup',T.setup+' · '+s.provider+'-api-key');
  }).catch(function(){if(version===statusVersion)banner('err',T.net);});
}
refreshStatus();

const fr=lang==='fr';
const labels:Record<string,string>={
  floating_mode:fr?'Application flottante':'Floating app',
  provider:fr?'Service vocal':'Voice service',voice:fr?'Voix xAI':'xAI voice',
  openai_voice:fr?'Voix OpenAI':'OpenAI voice',openai_model:fr?'Modèle OpenAI':'OpenAI model',
  wake_phrase:fr?'Phrase de réveil':'Wake phrase',
  wake_delay:fr?'Retour en veille après silence':'Return to standby after silence',
  style:fr?'Style des réponses':'Response style',
  persona:'Persona',
  tool_factory:fr?'Utiliser Tool Factory':'Use Tool Factory',
  delegate_timeout:fr?'Durée maximale d’une tâche OpenBot':'Time limit per OpenBot task'
};
const names:Record<string,string>={
  yes:fr?"Oui":"Yes",no:fr?"Non":"No",
  always:fr?'Toujours visible':'Always visible',
  conversation:fr?'Visible uniquement en conversation':'Only during calls',
  disabled:fr?'Désactivée':'Disabled',
  xai:'xAI · Grok Voice',openai:'OpenAI Realtime',
  'gpt-realtime':'GPT Realtime','gpt-realtime-mini':'GPT Realtime Mini',
  Naturel:fr?'Naturel':'Natural',Bref:fr?'Bref':'Brief',Détaillé:fr?'Détaillé':'Detailed'
};
const openPrefs=$('preferences'), save=$('save'), cancel=$('cancel'), fields=$('fields');
const feedback=$('feedback');
openPrefs.textContent=$('heading').textContent=fr?'Réglages':'Settings';
$('intro').textContent=fr?'La visibilité change dès l’enregistrement. Les autres choix s’appliquent au prochain appel. Seules les clés API se gèrent dans Paramètres → Extensions.':'Visibility changes on save. Other changes apply to your next call. Manage API keys in Settings → Extensions.';
save.textContent=fr?'Enregistrer':'Save';
cancel.textContent=fr?'Annuler':'Cancel';
let view=0;
function closePrefs(){
  view++;
  ui.fields(null);
  $('settings').hidden=true;
  $('home').hidden=false;
  if(navigator.userActivation?.isActive)openPrefs.focus();
}
cancel.onclick=closePrefs;
openPrefs.onclick=async()=>{
  if(armed||st.busy||st.ws||st.auto){
    banner('setup',fr?'Termine l’appel et désactive le mode mains libres pour modifier les réglages.':'End the call and stop hands-free to change settings.');
    return;
  }
  const current=++view;
  $('home').hidden=true;
  $('settings').hidden=false;
  if(navigator.userActivation?.isActive)$('heading').focus();
  fields.hidden=save.disabled=true;
  ui.fields(null);
  feedback.textContent=fr?'Chargement…':'Loading…';
  try{
    const data=await fetch('api/preferences',{cache:'no-store'}).then(readResponse);
    if(current!==view)return;
    ui.fields({data,labels,names,fr,setup:T.setup});
    feedback.textContent='';
    fields.hidden=save.disabled=false;
  }catch{if(current===view)feedback.textContent=T.net;}
};
$('choices').onsubmit=async(event:SubmitEvent)=>{
  event.preventDefault();
  if(save.disabled)return;
  const values:Record<string,string>={};
  const selects=fields.querySelectorAll('select');
  selects.forEach((select:HTMLSelectElement)=>{values[select.name]=select.value;select.disabled=true;});
  save.disabled=cancel.disabled=true;
  feedback.textContent=fr?'Enregistrement…':'Saving…';
  try{
    await fetch('api/preferences',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(values)}).then(readResponse);
    closePrefs();
    refreshStatus();
  }catch{
    feedback.textContent=fr?'Échec de l’enregistrement. Réessaie.':'Could not save. Try again.';
  }finally{
    selects.forEach((select:HTMLSelectElement)=>{select.disabled=false;});
    save.disabled=cancel.disabled=false;
  }
};
loadCalls();
function loadCalls(){
  if(life.signal.aborted)return;
  fetch('api/calls',{signal:life.signal}).then(readResponse).then(function(j){
    if(life.signal.aborted)return;
    $('t-nocalls').textContent=T.noCalls;
    renderCalls(j.calls||[]);
  }).catch(function(){
    if(life.signal.aborted)return;
    $('t-nocalls').textContent=T.net;
    $('t-nocalls').style.display='block';
  });
}
function renderCalls(calls){
  const shown=calls.slice(0,10);
  $('t-nocalls').style.display=shown.length?'none':'block';
  ui.calls(shown.map(c=>[new Date(c.ts).toLocaleString(),c.ended?fmt(c.durationSec||0):'…',(c.userTurns||0)+'/'+(c.agentTurns||0)]));
}

var mic=$('mic');
mic.onclick=function(){ if(armed)return;st.manual=!!(st.ws||st.busy); if(st.manual){epoch++;hangup();} else {start();} };

var btnAuto=$('btn-auto');
function setAutoUi(on){btnAuto.textContent=on?T.hfStop:T.auto;btnAuto.style.borderColor=on?'var(--err)':'';btnAuto.style.color=on?'var(--err)':'';mic.style.display=on?'none':'';}
btnAuto.onclick=function(){
  if(armed)return;
  if(st.auto){cancelRetry();st.auto=false;setAutoUi(false);if(st.ws||st.busy||st.src){st.manual=true;epoch++;hangup();}else{pill(T.idle);}}
  else{cancelRetry();st.tries=0;st.auto=true;st.manual=false;setAutoUi(true);if(!st.ws)start();}
};



const floating=window.location.pathname.replace(/\/+$/,'').endsWith('/orb');
const bridge=(window as any).openbot?.floating;
const orb=$('orb') as HTMLButtonElement;
const wake=$('wake') as HTMLButtonElement;
let visual:ReturnType<typeof animateOrb>;
let expanded=!floating;
let muted=floating, hostVisible=true, remoteCall=false;
const publishCall=presenceLink();
let armed=false, live=false, epoch=0, lastActivity=0, timeout=30, warmup=0;
let detector:Listener|null=null, localAudio:AudioContext|null=null, localMic:MediaStream|null=null;
let watch:number|undefined, phrase='Hey OpenBot', provider='';
const say=(a:string,b:string)=>fr?a:b;
function resizeOrb(on:boolean){
  on=on&&!muted;
  expanded=on;
  $('panel').hidden=!on;
  orb.setAttribute('aria-expanded',String(on));
  $('orbMark').textContent=on?'−':live||remoteCall?'■':'•';
  orb.setAttribute('aria-label',(on?say('Réduire','Collapse'):say('Ouvrir','Open'))+' Voice Agent · '+$('wakeState').textContent);
}
function syncBubble(mode:DisplayMode,active:boolean){
  const hide=!showOrb(mode,active);
  const collapse=hide&&expanded;
  muted=hide;
  if(mode!=='always'&&(armed||st.busy||st.auto))releaseAudio();
  if(hide){
    resizeOrb(false);
    if(!$('settings').hidden)closePrefs();
  }
  document.body.classList.toggle('orb-muted',hide);
  orb.hidden=hide;
  visual?.visible(!hide&&hostVisible);
  if(collapse)Promise.resolve(bridge?.collapse?.()).catch(()=>{});
  const remote=mode==='conversation'&&active;
  remoteCall=remote;
  wake.hidden=remote;
  if(remote){
    signal('call',say('En conversation','In a call'),say('Gère cet appel dans Voice Agent.','Manage this call in Voice Agent.'));
    if(!expanded)$('orbMark').textContent='■';
  }else if(!armed)off();
}
if(floating){
  document.body.classList.add('floating','orb-muted');
  try{visual=animateOrb($('pearls') as HTMLCanvasElement);}catch{visual=undefined;}
  visual?.visible(false);
  const observe=presenceLink(syncBubble,()=>hostVisible&&!muted&&(st.busy||armed));
  function attachBubble(){
    resizeOrb(false);
    observe(true);
  }
  attachBubble();
  releases.push(()=>observe(false));
  window.addEventListener('pagehide',()=>observe(false),{signal:life.signal});
  window.addEventListener('pageshow',e=>{if(e.persisted)attachBubble();},{signal:life.signal});
  // animateOrb pauses painting in background tabs. Keep the same observer
  // and panel until the host actually hides the widget or the page exits.
  orb.onclick=()=>{
    resizeOrb(!expanded);
    if(expanded)bridge?.expand?.();else bridge?.collapse?.();
  };
  const offonVisibilityChange=bridge?.onVisibilityChange?.((visible:unknown)=>{hostVisible=visible!==false;visual?.visible(hostVisible&&!muted);if(!hostVisible)releaseAudio();});
  if(typeof offonVisibilityChange==='function')releases.push(offonVisibilityChange);
  const offonExpand=bridge?.onExpand?.(()=>resizeOrb(true));
  if(typeof offonExpand==='function')releases.push(offonExpand);
  const offonCollapse=bridge?.onCollapse?.(()=>resizeOrb(false));
  if(typeof offonCollapse==='function')releases.push(offonCollapse);
}
const profileKey="voice-wake-v1";
const forgetWake=$("forgetWake") as HTMLButtonElement;
const memoryHint=$("memoryHint") as HTMLElement;
const store=(window as any).openbot?.storage;
async function storedProfile(){
  const raw=await store.get(profileKey);
  return raw&&typeof raw==="object"&&"value" in raw?raw.value:raw;
}
let saved=false, reused=false, writing=false, memoryError="", readId=0;
forgetWake.textContent=say("Effacer l’apprentissage","Forget wake phrase");
function showMemory(){
  wake.disabled=writing&&!armed;
  forgetWake.disabled=writing;
  forgetWake.hidden=armed||!saved;
  memoryHint.textContent=memoryError||(writing?say("Mise à jour…","Updating…"):
    testing?"":
    reused&&armed?say("Apprentissage mémorisé utilisé.","Using saved wake profile."):
    saved&&!armed?say("Modèle local enregistré. Deux nouveaux essais concordants le remplaceront automatiquement.","Local profile saved. Two new matching training samples will replace it automatically."):
    !store?say("Mode temporaire. Stockage local indisponible.","Temporary mode. Local storage unavailable."):
    say("Après deux essais concordants, le modèle est enregistré automatiquement dans ce navigateur, sans audio brut.","Two matching samples automatically save the profile in this browser, without raw audio."));
}
async function readProfile(){
  const turn=++readId;
  if(!store||writing)return null;
  try{
    const value=await storedProfile();
    if(turn!==readId||life.signal.aborted)return null;
    saved=value!=null;
    memoryError="";
    showMemory();
    return value;
  }catch{
    if(turn===readId&&!life.signal.aborted){
      memoryError=say("Lecture impossible. Veille temporaire.","Cannot load profile. Temporary standby.");
      showMemory();
    }
    return null;
  }
}
async function editProfile(remove:boolean){
  if(writing||!store||testing)return;
  const source=detector;
  const value=source&&localAudio?source.profile(phrase,localAudio.sampleRate):null;
  if(remove?armed:(!armed||!value||reused))return;
  writing=true;
  readId++;
  memoryError="";
  showMemory();
  try{
    if(remove)await store.remove(profileKey);
    else await store.set(profileKey,value);
    const check=await storedProfile();
    if(remove?check!=null:(!value||!new Listener().restore(check,value.phrase,value.rate)))throw new Error("storage");
    saved=!remove;
    reused=!remove&&source===detector;
  }catch{
    memoryError=remove?say("Effacement non confirmé. Réessaie.","Could not confirm removal. Try again."):
      say("Sauvegarde non confirmée. La veille reste utilisable pour cette session.","Save not confirmed. Standby still works for this session.");
  }finally{
    writing=false;
    if(!life.signal.aborted)showMemory();
  }
}
forgetWake.onclick=()=>void editProfile(true);
function signal(mode:string,title:string,hint:string){
  showMemory();
  document.body.dataset.wake=mode;
  $('wakeState').textContent=title;
  $('wakeHint').textContent=hint;
  wake.textContent=armed?say('Couper le micro','Stop listening'):say('Activer la veille','Enable standby');
  wake.setAttribute('aria-pressed',String(armed));
  if(floating)resizeOrb(expanded);
}
function off(message=''){
  signal('off',say('Veille désactivée','Standby off'),(message?message+' · ':'')+say(
    'Deux essais au premier usage. Un son similaire peut lancer un appel payant et autoriser des tâches. Utilise un seul micro en lieu privé.',
    'Two samples on first use. Similar sounds may start paid calls and allow tasks. Use one microphone in private.'));
}
const tryWake=$('tryWake') as HTMLButtonElement;
let standbyPlayer:ReturnType<typeof startPlayout>|undefined, callPlayer:ReturnType<typeof startPlayout>|undefined;
let probeLevels:ProbeLevels|null=null;
let testing=false, lastFrame=0, nextMeter=0, testEnd=0;
tryWake.textContent=say('Tester le réveil sans appel','Test wake phrase without calling');
tryWake.hidden=floating;
$('probeHelp').textContent=say('Test local • 90 s • aucun appel. Parle au-dessus du seuil, puis laisse une seconde de silence.','Local test • 90 s • no calls. Speak above the threshold, then pause for a second.');
function meter(listener:Listener){
  lastFrame=Date.now();
  if(lastFrame<nextMeter)return;
  nextMeter=lastFrame+120;
  const db=(v:number)=>Math.round(20*Math.log10(Math.max(.000032,v)));
  ($('sound') as HTMLMeterElement).value=db(listener.level);
  if(probeLevels){
    const source=probeLevels.source;
    $('comparison').textContent=say('Maxima du test · entrée Web Audio ','Test peaks · Web Audio input ')+
      (source===null?say('indisponible','unavailable'):source+' dB')+
      say(' · détecteur ',' · detector ')+probeLevels.detector+' dB · '+localAudio?.sampleRate+' Hz · '+
      (standbyPlayer?.status==='playing'?say('Lecture muette démarrée','Muted playback started'):
       standbyPlayer?.status==='blocked'?say('Lecture muette indisponible','Muted playback unavailable'):
       say('Lecture muette en attente','Muted playback pending'));
  }
  const track=localMic?.getAudioTracks()[0];
  if(track?.muted||track?.enabled===false){
    $('levels').textContent=say('Micro coupé à la source. Vérifie le navigateur.','Microphone muted at source. Check browser settings.');
    return;
  }
  $('levels').textContent=say('Micro ','Mic ')+db(listener.level)+say(' dB · seuil ',' dB · threshold ')+db(listener.gate)+' dB · '+
    (listener.active?say('Son détecté','Sound detected'):say('En attente','Waiting'));
}
off();
void readProfile();
function standby(){
  live=false;
  warmup=0;
  if(testing){
    signal('listen',say('Test sans appel','Test without calling'),say('Répète maintenant ','Now repeat ')+phrase);
    return;
  }
  signal('listen',say('En veille','Listening')+' · '+phrase,
    say('Dis la phrase puis attends le bleu.','Say the phrase and wait for blue.')+' · '+provider+' · '+(timeout?timeout+' s':say('Veille automatique désactivée','Auto standby off')));
}
function stopWake(message=''){
  if(!armed)return;
  armed=false;live=false;epoch++;
  testing=false;
  tryWake.hidden=floating;
  probeLevels=null;
  $('comparison').textContent='';
  $('probe').hidden=true;
  $('levels').textContent=$('verdict').textContent='';
  clearInterval(watch);
  detector=null;
  standbyPlayer?.stop();standbyPlayer=undefined;
  localMic?.getTracks().forEach(t=>t.stop());
  localMic=null;
  if(st.pctx===localAudio)st.pctx=null;
  if(localAudio)void localAudio.close().catch(()=>{});
  localAudio=null;
  if(st.busy)hangup(true);
  openPrefs.disabled=false;
  off(message);
  refreshStatus();
}
function processLocal(event:AudioProcessingEvent,ctx:AudioContext){
  if(!armed||ctx!==localAudio||!detector)return;
  const samples=event.inputBuffer.getChannelData(0);
  if(st.busy){
    if(live && event.playbackTime>=audioStart)sendChunk(samples);
    return;
  }
  if(warmup<0)return;
  if(warmup>0){
    detector.calibrate(samples);
    if(--warmup>0)return;
    if(detector.ready){standby();return;}
    signal('setup',phrase,say('Dis cette phrase, puis marque une pause.','Say this phrase, then pause.'));
    return;
  }
  const result=detector.feed(samples,ctx.sampleRate);
  if(testing){
    probeLevels?.update(samples);
    meter(detector);
    if(result!=='skip'){
      const score=detector.comparison;
      const compared=['retry','match','miss','ready'].includes(result);
      $('verdict').textContent=(result==='match'?say('Phrase reconnue. Aucun appel.','Recognized. No call.'):
        result==='ready'?say('Deux essais validés.','Both samples accepted.'):
        result==='again'?say('Premier essai validé.','First sample accepted.'):
        say('Essai rejeté.','Sample rejected.'))+
        (!compared?'':score==='duration'?say(' Durées trop différentes.',' Durations too different.'):
        say(' Écart / limite ',' Difference / limit ')+score);
    }
    if(result==='match'){
      standby();
      return;
    }
  }
  if(result==='noise'){
    $('wakeHint').textContent=say('Bruit continu. Seuil recalculé. Fais une pause puis répète la phrase.','Continuous noise. Threshold reset. Pause and repeat the phrase.');
  }else if(result==='short'||result==='long'||result==='miss'){
    $('wakeHint').textContent=result==='short'?say('Son trop court. Rapproche-toi et répète la phrase.','Sound too short. Move closer and repeat the phrase.'):
      result==='long'?say('Son trop long. Fais une pause et répète la phrase.','Sound too long. Pause and repeat the phrase.'):
      say('Son détecté, phrase non reconnue. Répète comme pendant les essais.','Sound detected. Repeat the phrase as you did during setup.');
  }else if(result==='again'||result==='retry'){
    signal('setup',phrase,result==='again'?say('Répète encore une fois.','Repeat once more.'):say('Essais différents. Répète la première phrase.','Samples differ. Repeat the first phrase.'));
  }else if(result==='ready'){
    standby();
    if(!testing&&!reused&&!memoryError)void editProfile(false);
  }else if(result==='match'){
    lastActivity=Date.now();
    signal('setup',T.conn,say('Attends le bleu pour parler.','Wait for blue to speak.'));
    start();
  }
}
let audioStart=0;
wake.onclick=()=>beginWake(false);
tryWake.onclick=()=>beginWake(true);
async function beginWake(test:boolean){
  if(armed){stopWake();return;}
  if(floating&&(!hostVisible||muted||remoteCall))return;
  if(st.busy||st.auto||st.ws){
    banner('setup',say('Termine l’appel et désactive le mode mains libres.','End the call and turn off hands-free.'));
    return;
  }
  if(writing)return;
  const id=++epoch;
  reused=false;
  testing=test;
  tryWake.hidden=true;
  $('probe').hidden=!test;
  ($('sound') as HTMLMeterElement).value=-90;
  armed=true;st.t0=0;st.ut=st.at=0;
  openPrefs.disabled=mic.disabled=btnAuto.disabled=true;
  signal('setup',T.conn,say('Préparation de la veille…','Preparing standby…'));
  try{
    const ctx=new AudioContext();
    localAudio=ctx;
    const resumed=ctx.resume();
    const capture=requestMic(navigator.mediaDevices).then(stream=>{
      if(id!==epoch)stream.getTracks().forEach(t=>t.stop());
      else {
        localMic=stream;
        stream.getAudioTracks()[0]!.onended=()=>{if(id===epoch)stopWake(T.mic);};
      }
      return stream;
    });
    const [,data,profile,stream]=await Promise.all([resumed,fetch('api/preferences',{cache:'no-store'}).then(readResponse),test?null:readProfile(),capture]);
    if(id!==epoch)return;
    provider=data.values.provider;
    phrase=data.values.wake_phrase;
    timeout=silenceSeconds(data.values.wake_delay);
    if(!testing&&!data.ready[provider]){stopWake(T.setup+' · '+provider+'-api-key');return;}
    if(!stream.active){stopWake(T.mic);return;}
    standbyPlayer=startPlayout(stream);
    detector=new Listener();
    reused=!test&&detector.restore(profile,phrase,ctx.sampleRate);
    const node=ctx.createScriptProcessor(blockSize(ctx.sampleRate),1,1);
    node.onaudioprocess=e=>processLocal(e,ctx);
    const gain=ctx.createGain();gain.gain.value=0;
    const source=ctx.createMediaStreamSource(stream);
    source.connect(node);
    if(test){
      try{
        const analyser=ctx.createAnalyser();
        analyser.fftSize=blockSize(ctx.sampleRate)*2;
        source.connect(analyser);
        probeLevels=new ProbeLevels(analyser);
      }catch{probeLevels=new ProbeLevels(null);}
    }
    node.connect(gain);gain.connect(ctx.destination);
    lastFrame=Date.now();
    testEnd=lastFrame+90000;
    warmup=21;
    banner('ok',provider+' · '+phrase);
    signal('setup',say('Mesure du bruit','Checking noise'),say('Garde le silence un instant.','Stay quiet for a moment.'));
    let suspendedAt=0;
    watch=window.setInterval(()=>{
      if(id!==epoch)return;
      if(testing&&Date.now()>=testEnd){stopWake(say('Test terminé','Test ended'));return;}
      if(testing&&Date.now()-lastFrame>3000){stopWake(say('Aucun flux audio. Vérifie le micro du navigateur.','No audio stream. Check your browser microphone.'));return;}
      if(!stream.active||ctx.state==='closed'){stopWake(T.audio);return;}
      if(ctx.state!=='running'){
        if(!suspendedAt){
          suspendedAt=Date.now();
          if(st.busy)hangup(true);
          banner('setup',say('Audio en pause.','Audio paused.'));
          // Resume only the already armed audio context. Never request another stream.
          void ctx.resume().catch(()=>{});
        }else if(Date.now()-suspendedAt>=8000)stopWake(T.audio);
        return;
      }
      if(suspendedAt){suspendedAt=0;banner('ok',provider+' · '+phrase);}
      if(!st.busy)return;
      if(!live){if(Date.now()-lastActivity>20000){banner('err',T.net);hangup(true);}return;}
      if(st.playing.length)lastActivity=Date.now();
      else if(standbyDue(timeout,Date.now()-lastActivity))hangup(true);
    },400);
  }catch(e){
    if(id===epoch)stopWake(e instanceof Error&&e.name==='NotAllowedError'?T.mic:e instanceof Error&&e.name==='NotFoundError'?T.micNone:T.audio);
  }
};
function releaseAudio(){
  cancelRetry()
  if(st.auto)setAutoUi(false);
  st.auto=false;
  epoch++;
  publishCall(false);
  stopWake();
  if(st.busy||st.ws||st.src||st.sid)hangup(true);
}
window.addEventListener('pagehide',releaseAudio,{signal:life.signal});

let connectionGeneration=0;
let retryTimer:ReturnType<typeof setTimeout>|undefined
function cancelRetry(){clearTimeout(retryTimer);retryTimer=undefined}
function start(reuse?:MediaStream,boundProvider?:string){
  if(reuse&&(!boundProvider||!["openai","xai"].includes(boundProvider)||!reuse.active||reuse!==st.src||!st.auto||armed||st.manual||testing||floating&&(!hostVisible||muted||remoteCall))){
    st.auto=false;setAutoUi(false);hangup(true);return
  }
  if(floating&&(!hostVisible||muted||remoteCall))return;
  if(testing)return;
  const attempt=epoch;
  if(st.busy)return; st.busy=true; mic.disabled=armed; pill(T.conn);
  if(!armed){mic.textContent='■';mic.setAttribute('aria-label',say('Annuler la connexion','Cancel connection'))}
  const generation=++connectionGeneration;
  const expectedProvider=armed?provider:boundProvider
  fetch('api/session',{method:'POST',...(expectedProvider?{headers:{'Content-Type':'application/json'},body:JSON.stringify({expectedProvider})}:{})}).then(function(r){
    return r.json().then(function(j){return {ok:r.ok,status:r.status,j:j}});
  }).then(function(res){
    if(attempt!==epoch||generation!==connectionGeneration){
      if(res.ok&&res.j.sessionId)fetch('api/calls/end',{method:'POST',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify({id:res.j.sessionId,durationSec:0,userTurns:0,agentTurns:0})}).catch(()=>{});
      return;
    }
    if(!res.ok){showErr(res.j);if(armed&&[401,403].includes(res.status))stopWake(T.setup);else reset();return;}
    if(expectedProvider&&res.j.provider!==expectedProvider){
      if(res.j.sessionId)void fetch("api/calls/end",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:res.j.sessionId,durationSec:0,userTurns:0,agentTurns:0})}).catch(()=>{})
      showErr({error:"provider_changed"})
      if(armed)stopWake(T.setup)
      else reset()
      return
    }
    openCall(res.j,reuse);
  }).catch(function(){if(attempt!==epoch||generation!==connectionGeneration)return;banner('err',T.net);reset();});
}

function openCall(s,reuse?:MediaStream){
  st.openai=s.provider==='openai';st.sid=s.sessionId;st.stage='mic';
  const fromWake=armed;
  const attempt=epoch;
  (fromWake?Promise.resolve(null):reuse?Promise.resolve(reuse):requestMic(navigator.mediaDevices)).then(function(stream){
    if(reuse&&(!reuse.active||reuse!==st.src||!st.auto)){if(attempt===epoch){st.auto=false;setAutoUi(false);hangup(true)}return}
    if(attempt!==epoch){stream?.getTracks().forEach(t=>t.stop());return;}
    var src;
    if(fromWake){
      st.inRate=localAudio!.sampleRate;
      st.pctx=localAudio;
    }else{
    st.src=stream;callPlayer=startPlayout(stream);st.stage='audio';
    var AC=window.AudioContext||window.webkitAudioContext;
    st.ctx=new AC();
    try{ if(st.ctx.resume)void st.ctx.resume().catch(()=>{}); }catch(e){}
    try{ st.pctx=new AC({sampleRate:24000}); }catch(e){ st.pctx=new AC(); }
    st.inRate=st.ctx.sampleRate||24000;
    src=st.ctx.createMediaStreamSource(stream);
    }
    var startWs=function(){
      try{
        var ws=new WebSocket(s.wsUrl,s.provider==='openai'?['realtime','openai-insecure-api-key.'+s.token]:['xai-client-secret.'+s.token]);
        responses.clear();inputs.clear();handled.clear();pendingResponses.length=0;trace=crypto.randomUUID().slice(-12);seenTool=false;heardTurn=false;displayTranscript=""; replayKey=""; replayTurn=undefined; delegated=false;
        st.ws=ws;
        ws.onopen=function(){
          if(st.ws!==ws)return;

          ws.send(JSON.stringify({type:'session.update',session:s.provider==='openai'?{
            type:'realtime',instructions:s.instructions,tools:s.tools||[],
            audio:{input:{format:{type:'audio/pcm',rate:24000},turn_detection:{type:'server_vad'},transcription:{model:'gpt-4o-mini-transcribe'}},
                   output:{format:{type:'audio/pcm',rate:24000},voice:s.voice}}
          }:{voice:s.voice,instructions:s.instructions,turn_detection:{type:'server_vad'},tools:s.tools||[]}}));
          st.t0=Date.now();st.ut=0;st.at=0;st.abuf='';st.ap=null;st.resp=false;
          if(fromWake){
            audioStart=localAudio!.currentTime+.12;
            live=true;lastActivity=Date.now();
            signal('call',say('En conversation','Live')+' · '+provider,timeout?say('Parle maintenant. Retour en veille après ','Speak now. Standby after ')+timeout+' s':say('Veille automatique désactivée · Pense à raccrocher','Auto standby off · Remember to hang up'));
          }
          mic.disabled=fromWake;mic.setAttribute('aria-label',say('Terminer l’appel','End call'));mic.classList.add('active');mic.textContent='■';
          pill(T.live,'on');
          sentAt=0;heard=false;peak=-90;
          $('inputStats').hidden=floating;
          drawInput();nextDraw=0;
          if(!floating)publishCall(true);
          st.timer=setInterval(function(){if(Date.now()-sentAt>1500)drawInput();$('timer').textContent=fmt((Date.now()-st.t0)/1000);},500);
        };
        ws.onmessage=e=>{if(st.ws===ws)onEvent(e);};
        ws.onclose=function(){
          if(st.ws!==ws)return;
          if(st.auto&&st.t0&&Date.now()-st.t0>=30000)st.tries=0
          if(st.auto&&!armed&&!st.manual&&st.tries<5&&st.src?.active){
            const stream=st.src
            hangup(true,true);pill(T.reconnect);st.tries++
            retryTimer=setTimeout(function(){if(st.auto&&!armed&&!st.manual&&st.src===stream)start(stream,s.provider)},1500*st.tries);
          } else { st.auto=false;setAutoUi(false);banner('err',T.disc);hangup(true); }
        };
        ws.onerror=function(){};
      }catch(e){banner('err',T.audio);hangup(true);}
    };
    if(fromWake){startWs();return;}
    const capture=st.ctx;
    const current=()=>st.ctx===capture&&attempt===epoch;
    const sink=capture.createGain();
    sink.gain.value=0;sink.connect(capture.destination);
    const scriptCapture=()=>{
      if(!current())return;
      const sp=capture.createScriptProcessor(2048,1,1);
      sp.onaudioprocess=ev=>{if(current())sendChunk(ev.inputBuffer.getChannelData(0));};
      sp.connect(sink);src.connect(sp);
      startWs();
    };
    if(!capture.audioWorklet?.addModule){scriptCapture();return;}
    let url:string;
    try{url=workletUrl();}catch{scriptCapture();return;}
    return capture.audioWorklet.addModule(url).then(()=>{
      if(!current())return;
      const tap=new AudioWorkletNode(capture,'tap');
      tap.port.onmessage=ev=>{if(current())sendChunk(new Float32Array(ev.data));};
      tap.connect(sink);src.connect(tap);
      startWs();
    }).catch(scriptCapture).finally(()=>URL.revokeObjectURL(url));
  }).catch(function(e){
    if(attempt!==epoch)return;
    if(st.stage==='mic'){var none=e&&(e.name==='NotFoundError'||e.name==='DevicesNotFoundError'||e.name==='OverconstrainedError');banner('err',none?T.micNone:e?.name==="NotSupportedError"?T.audio:T.mic);}
    else{banner('err',T.audio);}
    hangup(true);
  });
}

let sentAt=0, peak=-90, heard=false, nextDraw=0;
function drawInput(){
  const ctx=localAudio||st.ctx;
  const track=(localMic||st.src)?.getAudioTracks?.()[0];
  const absent=!sentAt||Date.now()-sentAt>1500;
  const level=absent?-90:peak;
  const label=track?.readyState==='ended'?say('Micro déconnecté','Microphone disconnected'):
    track?.muted||track?.enabled===false?say('Micro coupé à la source','Microphone muted at source'):
    ctx?.state==='suspended'?say('Audio suspendu par le navigateur','Browser audio suspended'):
    absent?say('Aucun flux micro envoyé','No microphone frames sent'):
    level<=-90?say('Flux envoyé · silence','Sending silence'):
    say('Micro envoyé · ','Mic sent · ')+level+' dB';
  ($('inputMeter') as HTMLMeterElement).value=level;
  $('inputLabel').textContent=label+(heard?say(' · Parole détectée par le service',' · Service detected speech'):'');
  peak=-90;
  nextDraw=Date.now()+200;
}
function sendChunk(ch){
  if(!st.ws||st.ws.readyState!==1)return;
  st.ws.send(JSON.stringify({type:'input_audio_buffer.append',audio:f32ToB64(to24k(ch,st.inRate))}));
  sentAt=Date.now();
  peak=Math.max(peak,inputDb(ch));
  if(sentAt>=nextDraw)drawInput();
}
function to24k(f,rate){
  rate=rate||24000;if(rate===24000)return f;
  var n=Math.max(1,Math.round(f.length*24000/rate)),out=new Float32Array(n);
  for(var i=0;i<n;i++){var t=i*rate/24000,i0=Math.floor(t),fr=t-i0,a=f[i0]||0,b=(f[i0+1]===undefined)?a:f[i0+1];out[i]=a+(b-a)*fr;}
  return out;
}

function onEvent(ev){
  var m;try{m=JSON.parse(ev.data);}catch(e){return;}
  var t=m.type||'';
  if(armed&&['input_audio_buffer.speech_started','input_audio_buffer.speech_stopped','response.output_audio.delta','response.audio.delta','response.output_audio_delta'].includes(t))lastActivity=Date.now();
  const responseId=m.response_id||m.response?.id
  if(t==='input_audio_buffer.committed'&&m.item_id&&!inputs.has(m.item_id)&&heardTurn&&!inputsHasCurrent())linkTurn(inputs,m.item_id)
  if(t==='response.created'&&responseId&&!responses.has(responseId)){
    // During overlap neither untagged response can be assigned safely.
    const origin=responseOrigin(pendingResponses,trace)
    linkTurn(responses,responseId,origin)
  }
  const ref=responseId?(responses.get(responseId)??''):trace
  if(t==='error')noteStep(ref,'provider')
  if(armed&&t==='error'){banner('err',T.prov);hangup(true);return;}
  if(t==='response.output_audio.delta'||t==='response.output_audio_delta'||t==='response.audio.delta'){
    if(ref!==trace)return
    if(m.delta||m.audio){play(m.delta||m.audio);st.resp=true;}
  } else if(t==='response.output_audio_transcript.delta'||t==='response.output_audio.transcript.delta'||t==='response.audio_transcript.delta'){
    if(ref!==trace)return
    agentTxt(m.delta||m.text||'');
  } else if(t==='response.done'||t==='response.completed'){
    if(ref!==trace)return
    // Some providers only include the function call in the completed response.
    // Ignore mirrored items and cancelled responses. Never infer a task from speech.
    if((!m.response?.status||m.response.status==="completed")&&Array.isArray(m.response?.output)){
      for(const item of m.response.output){
        if(item?.type==="function_call"&&!handled.has(item.call_id))handleTool(item,ref)
        if(!st.ws)return
      }
    }
    if(heardTurn&&!seenTool&&!replayTurn)noteStep(ref,'no_tool')
    if(pendingField&&fieldTurn!==ref&&heardTurn&&pendingDelegation!==ref)abandonField()
    heardTurn=false
    st.resp=false;st.abuf='';st.ap=null;}
  else if(t==='input_audio_buffer.speech_started'){
    $("jump").hidden=true;turnNumber++;st.abuf="";st.ap=null;trace=crypto.randomUUID().slice(-12);seenTool=false;heardTurn=true;linkTurn(inputs,m.item_id);noteStep(trace,'speech')
    displayTranscript=''; replayTurn=undefined; delegated=false;
    heard=true;
    stopPlay();
    if(!st.openai&&st.resp&&st.ws&&st.ws.readyState===1){try{st.ws.send(JSON.stringify({type:'response.cancel'}));}catch(e){}}
  }
  else if(t.indexOf('input_audio_transcription')>=0&&typeof m.transcript==='string'&&m.transcript){
    if(t.endsWith('.delta')||!m.transcript.trim()||transcribed===trace||(m.item_id&&inputs.get(m.item_id)!==trace))return
    transcribed=trace
    if(displayCue(m.transcript)==='modal'||repeatDisplay(m.transcript))noteStep(trace,'visual')
    userTxt(m.transcript);st.ut++;
  }
  else if(t==='response.output_item.done'&&m.item&&m.item.type==='function_call'){
    handleTool(m.item,ref)
  }
  else if(t==='error'){var d=(m.error&&(m.error.message||m.error.code))||'unknown';banner('err',T.prov+': '+String(d).slice(0,160));}
}

function handleTool(item,ref:string){
  if(ref!==trace){noteStep(ref,'cancelled');return}
  const call=item.call_id
  if(typeof call!=="string"||!call||call.length>256){noteStep(ref,"invalid");return}
  if(handled.has(call)){noteStep(ref,"duplicate");return}
  handled.add(call)
  seenTool=true
  noteStep(trace,item.status&&item.status!=='completed'?'cancelled':
    ['end_call','delegate_openbot','close_voice_card','reopen_voice_card'].includes(item.name)?'tool':'unknown')
  if(item.name==="reopen_voice_card"){
    if(!item.status||item.status==="completed")void runDelegate(item)
    return
  }
  if(replayTurn&&item.name==='close_voice_card'){
    toolOut(item.call_id,'Reopening the same card. Do not close it.');return
  }
  dispatchVoiceTool(item,()=>{
    st.manual=true;
    st.auto=false;
    setAutoUi(false);
    st.resp=false;
    // Only end the provider session. Keep an already armed local listener.
    hangup(false);
  },runDelegate,closeVoiceCard);
}

function workletUrl(){
  return URL.createObjectURL(new Blob([tapSource],{type:'application/javascript'}));
}
function f32ToB64(f){
  var n=f.length,out=new Uint8Array(n*2);
  for(var i=0;i<n;i++){var v=Math.max(-1,Math.min(1,f[i]));var s=v<0?v*32768:v*32767;var x=Math.round(s);
    out[2*i]=x&255;out[2*i+1]=(x>>8)&255;}
  var bin='';for(var j=0;j<out.length;j+=8192){bin+=String.fromCharCode.apply(null,out.subarray(j,j+8192));}
  return btoa(bin);
}
function b64ToF32(b64){
  var bin=atob(b64),n=bin.length>>1,f=new Float32Array(n);
  for(var i=0;i<n;i++){var v=(bin.charCodeAt(2*i+1)<<8)|bin.charCodeAt(2*i);if(v>=32768)v-=65536;f[i]=v/32768;}
  return f;
}
function play(b64){
  var f=b64ToF32(b64);if(!f.length)return;
  var ctx=st.pctx,buf=ctx.createBuffer(1,f.length,24000);buf.copyToChannel(f,0);
  var src=ctx.createBufferSource();src.buffer=buf;src.connect(ctx.destination);
  var now=ctx.currentTime;if(st.playT<now)st.playT=now+0.02;
  try{visual?.attach(src);}catch{visual?.reset();}
  src.start(st.playT);st.playT+=buf.duration;
  st.playing.push(src);pill(T.speak,'speak');
  src.onended=function(){var i=st.playing.indexOf(src);if(i>=0)st.playing.splice(i,1);if(!st.playing.length){visual?.reset();if(st.ws)pill(T.live,'on');
          }};
}
function stopPlay(){visual?.reset();st.playing.forEach(function(s){try{s.stop();}catch(e){}});st.playing=[];st.playT=0;}

let sequence=0;
let messages:Message[]=[];
function addMsg(cls:string,text:string){
  const msg={id:++sequence,cls,text,who:cls==='sys'?'':cls==='user'?T.you:T.agent};
  messages=[...messages.slice(-199),msg];
  ui.messages(messages);
  return msg.id;
}
const conversationScope=crypto.randomUUID();
let displayTranscript='';
const handled=new Set<string>()
const pendingResponses:string[]=[]
const responses=new Map<string,string>(),inputs=new Map<string,string>()
function inputsHasCurrent(){return Array.from(inputs.values()).includes(trace)}
function linkTurn(map:Map<string,string>,id:unknown,origin=trace){
  if(typeof id!=="string"||!id)return
  if(map.size>=100)map.delete([...map.keys()][0]!)
  map.set(id,origin)
}
let turnNumber=0
let trace:string=crypto.randomUUID().slice(-12)
let seenTool=false
let heardTurn=false
let pendingField=''
let fieldTurn=''
function abandonField(){
  const key=pendingField
  pendingField=''
  if(key&&st.sid)void fetch('api/relay/cancel',{method:'POST',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify({sid:st.sid,key})}).catch(()=>{})
}
let replayKey=''
let replayTurn:Promise<string>|undefined
let pendingDelegation=''
let pendingReopen=''
let transcribed=''
let delegated=false
async function reopenResult(key:string){
  const ref=trace
  noteStep(ref,'reopen')
  const socket=st.ws
  try{
    const r=await fetch('api/card/reopen',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({key,ref,sid:st.sid}),signal:AbortSignal.timeout(5000)})
    if(r.status===404)noteStep(ref,'expired')
    if(r.ok&&(await r.json()).status==='requested'){
      if(socket===st.ws)$('voiceNotice').textContent=say('Réouverture demandée.','Reopening requested.')
      return 'The relay requested the same snapshot again. Do not claim verified visibility.'
    }
  }catch{noteStep(ref,'offline')}
  if(socket===st.ws)$('voiceNotice').textContent=say('Réouverture non confirmée.','Reopening unconfirmed.')
  if(socket===st.ws)banner('err',say('Réouverture non confirmée. Demande une nouvelle recherche.','Reopening unconfirmed. Ask for a fresh lookup.'))
  return 'Reopening unconfirmed. Offer a fresh lookup. Do not retry automatically.'
}
function userTxt(t){
  if(pendingField&&/^(?:annule|annuler|oublie|laisse tomber|cancel|stop|never mind|change de sujet|new topic)\b/i.test(t.trim()))abandonField()
  displayTranscript=t
  addMsg("user",protectedContent(t)?say("Contenu protégé","Protected information"):t)
  if(!delegated&&!replayTurn&&repeatDisplay(t)&&(replayKey||/rouvr|rouvre|réaffiche|reopen|again|à nouveau|encore|remontre|réouvre|reaffiche|redisplay/i.test(t)))replayTurn=reopenResult(replayKey)
}
async function closeVoiceCard(id:string){
  const ref=trace
  noteStep(ref,'close')
  const socket=st.ws;
  let result="Card unavailable. Do not close any other dialog.";
  try{
    const response=await fetch("api/card/close",{method:"POST",headers:{"Content-Type":"application/json"},body:"{}",signal:AbortSignal.timeout(3000)});
    if(response.ok){
      const {status}=await response.json();
      if(status==='absent'||status==='ambiguous')noteStep(ref,status)
      if(status==="requested")result="Closure requested for Voice Agent card. Do not claim verified closure.";
      if(status==="absent")result="No connected Voice Agent card.";
    }
  }catch{/* Never retry against a later card. */}
  if(socket===st.ws)toolOut(id,result,ref);
}
async function runDelegate(item){
  const ref=trace
  const socket=st.ws;
  const reopen=item.name==="reopen_voice_card"
  if(delegated||pendingDelegation===ref||(reopen&&pendingReopen===ref)){
    noteStep(ref,"duplicate")
    toolOut(item.call_id,"Already handled this turn. Do not repeat.",ref,false)
    return
  }
  if(reopen)pendingReopen=ref
  else pendingDelegation=ref
  if(!displayTranscript&&!replayTurn){
    for(let i=0;i<30&&!displayTranscript&&ref===trace&&socket===st.ws;i++)await new Promise(resolve=>setTimeout(resolve,50))
    if(socket!==st.ws)return
    if(reopen&&ref===trace&&pendingDelegation===ref){
      toolOut(item.call_id,"Display already being handled.",ref,false)
      return
    }
    if(ref!==trace||!displayTranscript){
      noteStep(ref,'cancelled')
      if(ref!==trace)return
      abandonField()
      toolOut(item.call_id,"Unconfirmed intent. Ask for clarification. Never repeat the earlier task.",ref)
      return
    }
  }
  if(reopen&&!replayTurn){
    // A mistaken replay tool must not consume the only actual delegation slot.
    noteStep(ref,"invalid")
    toolOut(item.call_id,"No unchanged replay requested. For new or modified visual content use delegate_openbot once with the complete new request. Never replay the earlier task.",ref)
    return
  }
  delegated=true
  if(replayTurn){
    void replayTurn.then(out=>{if(socket===st.ws)toolOut(item.call_id,out,ref)})
    return
  }
  var task='';
  try{var a=JSON.parse(item.arguments||'{}');task=String(a.task||'');}catch(e){}
  if([displayTranscript,task,a?.parameter,a?.direct,a?.pair,a?.region,a?.topic].some(x=>typeof x==="string"&&protectedContent(x))){
    abandonField()
    displayTranscript=""
    toolOut(item.call_id,"Use the secure dashboard vault. Do not request or repeat private information.",ref)
    return
  }
  const param=typeof a?.parameter==="string"
  if(param&&(!pendingField||task||Object.keys(a).some(k=>k!=="parameter"&&k!=="task"&&!(k==="destination"&&(a.destination==="voice"||a.destination==="other"))&&!(k==="motion"&&a.motion===false)))){
    abandonField()
    toolOut(item.call_id,"No matching pending parameter. Do not repeat.",ref);return
  }
  if(!task&&!param){abandonField();noteStep(ref,'invalid');toolOut(item.call_id,'No task was provided.');return;}
  if(a?.correction!==undefined&&typeof a.correction!=="boolean"){
    noteStep(ref,"invalid");toolOut(item.call_id,"Invalid correction. Ask for clarification.",ref);return
  }
  const edit=correctionInput(displayTranscript,task,a?.correction===true,a?.topic)
  const correction=edit.correction
  const motion=animationPreference(displayTranscript)??(correction?(a?.motion===false?false:undefined):animationPreference(task)??(typeof a?.motion==="boolean"?a.motion:undefined));
  const spokenDestination=displayCue(displayTranscript)
  const restricted=a?.destination==="voice"||a?.destination==="other"
  const destination=correction?(spokenDestination==="auto"&&restricted?a.destination:spokenDestination):
    displayDestination(task,displayTranscript,a?.display===true||motion===true,a?.destination);
  const display=destination==="modal";
  const strong=a?.strong===true||/plus (?:d.animations|prononc|intens)|davantage|stronger|more animation/i.test(displayTranscript)
  const ticket=pendingField
  if(!param&&!correction)abandonField()
  pendingField=""
  $("jump").hidden=true
  displayTranscript='';
  if(!param)addMsg('sys',say('Demande · ','Request · ')+task)
  const payload=param?{parameter:a.parameter,ticket,quiet:destination==="voice"||destination==="other"||a?.destination==="voice"||a?.destination==="other",still:motion===false}:{task,combine:a?.combine,pair:a?.pair,...edit,direct:a?.direct,day:a?.day,region:a?.region,strong,display,destination,motion,scope:conversationScope,topic:a?.topic,fresh:a?.fresh===true}
  fetch('api/delegate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({sid:st.sid,ref,turn:turnNumber,fr:language.startsWith("fr"),...payload})})
    .then(async function(r){
      if(r.status===401||r.status===403)noteStep(ref,'denied')
      if(!r.ok){
        const body=await r.json().catch(()=>null)
        return {error:body?.error??'unavailable'}
      }
      return r.json()
    })
    .then(function(j){
      if(socket!==st.ws){noteStep(ref,'lost');return}
      if(j?.done){
        if(j.superseded||ref!==trace){toolOut(item.call_id,"Superseded. Do not replay.",ref,false);return}
        if(!safeSpeech(j.result)&&!matchesCalculation(task,j.result)){toolOut(item.call_id,"Protected information. Check OpenBot.",ref);return}
        if(typeof j.ticket==="string"&&j.result?.startsWith('{"tag":"NEED_PARAMS"')){pendingField=j.ticket;fieldTurn=ref}
        if(j.modal==="requested"&&typeof j.replay==="string")replayKey=j.replay
        if(isTarget(j.nav)&&typeof j.navKey==="string"){
          const btn=$("jump") as HTMLButtonElement
          const fr=language.startsWith("fr")
          btn.textContent=targetName(j.nav,fr)
          btn.disabled=false
          btn.hidden=false
          btn.onclick=async e=>{
            if(!e.isTrusted||btn.disabled||socket!==st.ws||ref!==trace)return
            btn.disabled=true
            const sid=st.sid
            const status=await navigate((window as any).openbot,j.nav,e.isTrusted)
            void fetch("api/relay/receipt",{method:"POST",keepalive:true,headers:{"Content-Type":"application/json"},body:JSON.stringify({sid,key:j.navKey,status})}).catch(()=>{})
            if(socket!==st.ws||ref!==trace)return
            btn.textContent=status==="completed"?say("Page ouverte","Page opened"):
              status==="denied"?say("Accès refusé","Access denied"):
              status==="unavailable"?say("Navigation indisponible","Navigation unavailable"):say("Ouverture non confirmée","Opening unconfirmed")
          }
        }
        if(j.modal==="unavailable")banner("err",say("Affichage indisponible. La réponse reste disponible à la voix.","Display unavailable. Speech is still available."))
        if(j.modal==="unconfirmed")banner("err",say("Ouverture non confirmée.","Opening unconfirmed."))
        const prefix=j.modal==="unavailable"?"Display unavailable. ":j.modal==="unconfirmed"?"Opening unconfirmed. ":j.modal==="requested"?"Native display requested, visibility unverified. ":""
        toolOut(item.call_id,prefix+String(j.result??""),ref)
        return
      }
      if(j?.error==='invalid_correction'){toolOut(item.call_id,'Correction not applied. Ask the caller to clarify the request. Never replay another action.',ref);return}
      if(j?.error==='topic_busy'){noteStep(ref,'busy');toolOut(item.call_id,'This topic is already being processed. Do not retry automatically.',ref);return;}
      if(!j||!j.id){noteStep(ref,'start_failed');toolOut(item.call_id,'Delegation failed to start.',ref);return;}
      const deadline=Date.now()+(Number(j.waitMs)||285000)
      pollDelegate(j.id,0,item.call_id,socket,display,ref,deadline);
    })
    .catch(function(){noteStep(ref,'offline');if(st.ws===socket)toolOut(item.call_id,'Delegation failed: network.',ref);});
}
function pollDelegate(id,n,callId,socket,display,ref,deadline){
  if(socket!==st.ws||!st.ws||st.ws.readyState!==1){noteStep(ref,'lost');return}
  if(Date.now()>deadline){noteStep(ref,'timeout');toolOut(callId,'The task did not finish in time.',ref);return;}
  fetch('api/delegate?id='+encodeURIComponent(id))
    .then(function(r){if(r.ok===false){if(n===0||n%20===0)noteStep(ref,r.status===403||r.status===401?'denied':'poll_failed');return {done:false}}return r.json()})
    .then(function(j){
      if(socket!==st.ws){noteStep(ref,'lost');return}
      if(j&&j.done){
        if(ref!==trace||j.superseded){toolOut(callId,'Superseded by a correction. Ignore this result. Do not retry.',ref);return}
        if(!safeSpeech(j.result)){toolOut(callId,"Protected information. Check OpenBot.",ref);return}
        const result=String(j.result||'');
        if(j.modal==="requested"||j.modal==="unconfirmed"){
          if(j.modal==="requested"&&typeof j.replay==="string")replayKey=j.replay
          const failed=j.modal==="unconfirmed";
          if(failed)banner('err',say('Ouverture de la modale non confirmée.','Modal opening unconfirmed.'));
          toolOut(callId,(failed?'Opening unconfirmed. ':'Relay requested native display. Visibility unverified. ')+result,ref);
          return;
        }
        // Only the OpenBot page server requests native display. Ignore legacy payloads.
        if(j.chatQuestion){toolOut(callId,"For this chat clarification only, return the full clarified task. "+result,ref);return}
        const missing=display&&!result.includes('NEED_PARAMS');
        toolOut(callId,(missing?'Display unavailable. ':'')+(result||'(empty response)'),ref);
      }
      else{setTimeout(function(){pollDelegate(id,n+1,callId,socket,display,ref,deadline);},n<5?120:1500);}
    })
    .catch(function(){if(n===0||n%20===0)noteStep(ref,'poll_failed');setTimeout(function(){pollDelegate(id,n+1,callId,socket,display,ref,deadline);},3000);});
}
function toolOut(callId,out,ref=trace,speak=true){
  if(!st.ws||st.ws.readyState!==1||!callId){noteStep(ref,'lost');return;}
  if(ref!==trace)out='Previous turn ended. Ignore this output.'
  st.ws.send(JSON.stringify({type:'conversation.item.create',item:{type:'function_call_output',call_id:callId,output:String(out).slice(0,4000)}}));
  if(!speak)return
  noteStep(ref,'delivered')
  if(ref!==trace)return
  if(pendingResponses.length>=16)pendingResponses.shift()
  pendingResponses.push(ref)
  st.ws.send(JSON.stringify({type:'response.create'}));
}
function agentTxt(d){
  if(typeof d!=="string"||!d||(!st.ap&&!d.trim()))return
  st.abuf=(st.abuf+d).slice(-4000);
  if(st.ap){messages=messages.map(m=>m.id===st.ap?{...m,text:st.abuf}:m);ui.messages(messages);}
  else{st.ap=addMsg('agent',st.abuf);st.at++;}
}

function showErr(j){
  var code=(j&&j.error)||'net';
  if(code==="provider_changed")banner("err",say("Le service vocal a changé. Démarre un nouvel appel.","Voice service changed. Start a new call."))
  else if(code==='missing_key')banner('setup',T.setup);
  else if(code==='mic')banner('err',T.mic);
  else if(code==='micnone')banner('err',T.micNone);
  else if(code==='token')banner('err',T.tok);
  else banner('err',T.net+((j&&j.detail)?' ('+String(j.detail).slice(0,160)+')':''));
}
function reset(){if(st.auto){st.auto=false;setAutoUi(false);hangup(true);return}if(armed){hangup(true);return;}st.busy=false;mic.disabled=false;mic.textContent='●';mic.setAttribute('aria-label',say('Démarrer un appel','Start a call'));}
function hangup(fromClose,keepCapture=false){
  cancelRetry()
  pendingField=""
  $("jump").hidden=true
  connectionGeneration++;
  $('inputStats').hidden=true;
  publishCall(false);
  var dur=st.t0?(Date.now()-st.t0)/1000:0;
  st.t0=0
  if(st.timer){clearInterval(st.timer);st.timer=null;}
  $('timer').textContent='';
  stopPlay();
  if(st.ws){var w=st.ws;st.ws=null;try{w.onclose=null;w.close();}catch(e){}}
  callPlayer?.stop();callPlayer=undefined;
  if(!keepCapture&&st.src){st.src.getTracks().forEach(function(t){t.stop();});st.src=null;}
  if(st.ctx){try{st.ctx.close();}catch(e){}st.ctx=null;}
  if(st.pctx===localAudio)st.pctx=null;
  if(st.pctx){try{st.pctx.close();}catch(e){}st.pctx=null;}
  mic.setAttribute('aria-label',say('Démarrer un appel','Start a call'));mic.classList.remove('active');mic.textContent='●';pill(T.idle);
  if(!armed)mic.disabled=false;
  const userTurns=st.ut,agentTurns=st.at;
  if(st.sid)noteStep(trace,'end')
  var sid=st.sid;st.sid=null;st.busy=false;st.ap=null;st.abuf='';
  if(armed){
    st.t0=0;st.ut=st.at=0;live=false;
    const current=epoch;
    warmup=-1;
    signal('setup',say('Retour en veille…','Returning to standby…'),say('Attends le vert.','Wait for green.'));
    window.setTimeout(()=>{if(armed&&current===epoch&&!st.busy)standby();},800);
  }
  if(sid){
    const endedGeneration=connectionGeneration
    const afterEnd=()=>{
      if(life.signal.aborted||connectionGeneration!==endedGeneration)return
      pill(T.idle)
      loadCalls()
    }
    if(!fromClose)pill(T.ending);
    fetch('api/calls/end',{method:'POST',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify({id:sid,durationSec:Math.round(dur),userTurns,agentTurns})})
      .then(afterEnd,afterEnd);
  } else { pill(T.idle); loadCalls(); }
}
pill(T.idle);
return ()=>{
  life.abort();
  releaseAudio();
  visual?.dispose();
  for(const release of releases)release();
  statusVersion++;
  view++;
  document.body.classList.remove("floating","orb-muted");
  delete document.body.dataset.wake;
};
}
