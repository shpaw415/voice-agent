
(function(){
var D={
en:{sub:'Real-time speech-to-speech. Press the button, talk, hang up.',ready:'Ready — your key is set.',
setup:'Setup needed: Dashboard → Plugins → Voice Agent → Settings: paste your xAI API key (the same one you use for Grok image/video works), or fill the vault slug xai-api-key.',
idle:'Press to start',conn:'Connecting…',live:'Live — just talk',ending:'Hanging up…',you:'You',agent:'Agent',
emptyTrans:'The conversation transcript appears here.',noCalls:'No calls yet.',when:'When',dur:'Duration',turns:'Turns',calls:'Calls',
mic:'Microphone permission denied — allow the mic in your browser and retry.',micNone:'No microphone found on this device — use a device that has one (this remote desktop has none).',bridge:'Device access could not be bridged inside this frame — refresh the dashboard tab (Ctrl+Shift+R) and retry.',audio:'Audio initialisation failed on this browser — try Chrome or a recent Safari.',net:'Could not reach the voice service.',
prov:'Provider error',disc:'Connection lost',tok:'Session token problem — try again.',
speak:'Agent speaking',listen:'Listening',reconnect:'Reconnecting…',auto:'Hands-free',hfStop:'Stop hands-free',delegating:'Delegating to the desktop agent: ',foot:'Audio goes from your browser straight to the provider with a short-lived token — the plugin only mints tokens and keeps this log.',silence:'The microphone is sending silence — no speech can be detected. Check the right mic is picked (mic icon in the browser address bar) and that you are not muted, then press the button again.',micmute:'The microphone track reports muted — the browser is not delivering audio. Refresh the dashboard tab and accept the microphone prompt again.'},
fr:{sub:'Agent vocal temps réel. Appuie, parle, raccroche.',ready:'Prêt — ta clé est en place.',
setup:'Configuration requise : tableau de bord → Plugins → Voice Agent → Settings : colle ta clé API xAI (celle de Grok image/vidéo convient), ou remplis le slug de coffre xai-api-key.',
idle:'Appuie pour parler',conn:'Connexion…',live:'En ligne — parle naturellement',ending:'Raccrochage…',you:'Toi',agent:'Agent',
emptyTrans:'La transcription de la conversation apparaîtra ici.',noCalls:'Aucun appel pour le moment.',when:'Quand',dur:'Durée',turns:'Tours',calls:'Appels',
mic:'Micro refusé — autorise le micro dans le navigateur et réessaie.',micNone:'Aucun micro détecté sur cet appareil — utilise ton ordinateur (le bureau distant n\'en a pas).',bridge:'L\'accès aux périphériques n\'a pas pu être ponté dans ce cadre — rafraîchis l\'onglet du tableau de bord (Ctrl+Shift+R) et réessaie.',audio:'Échec de l\'initialisation audio sur ce navigateur — essaie Chrome ou un Safari récent.',net:'Service vocal injoignable.',
prov:'Erreur du fournisseur',disc:'Connexion perdue',tok:'Problème de jeton de session — réessaie.',
speak:'L\'agent parle',listen:'Écoute',reconnect:'Reconnexion…',auto:'Mains libres',hfStop:'Arrêter le mode mains libres',delegating:'Délégation à l\'agent du bureau : ',foot:'L\'audio va de ton navigateur au fournisseur avec un jeton éphémère — le plugin ne frappe que les jetons et tient ce journal.',silence:'Le micro n\'envoie que du silence — aucune parole ne peut être détectée. Vérifie que le bon micro est choisi (icône micro dans la barre d\'adresse) et que tu n\'es pas en sourdine, puis rappuie sur le bouton.',micmute:'La piste micro est signalée muette — le navigateur ne livre pas d\'audio. Rafraîchis l\'onglet du tableau de bord et réautorise le micro.'},
es:{sub:'Agente de voz en tiempo real. Pulsa, habla y cuelga.',ready:'Listo — tu clave está puesta.',
setup:'Falta configurar: Panel → Plugins → Voice Agent → Settings: pega tu clave de API de xAI (sirve la misma que usas para Grok imagen/vídeo), o rellena el slug xai-api-key.',
idle:'Pulsa para hablar',conn:'Conectando…',live:'En línea — habla con normalidad',ending:'Colgando…',you:'Tú',agent:'Agente',
emptyTrans:'Aquí aparecerá la transcripción.',noCalls:'Aún no hay llamadas.',when:'Cuándo',dur:'Duración',turns:'Turnos',calls:'Llamadas',
mic:'Micrófono denegado — permítelo en el navegador y reintenta.',micNone:'No se detectó micrófono en este dispositivo — usa tu propio equipo.',bridge:'No se pudo puentear el acceso a los dispositivos en este marco — actualiza la pestaña del panel (Ctrl+Shift+R) y reintenta.',audio:'Fallo al iniciar el audio en este navegador — prueba Chrome o un Safari reciente.',net:'No se pudo contactar el servicio de voz.',
prov:'Error del proveedor',disc:'Conexión perdida',tok:'Problema de token — inténtalo de nuevo.',
speak:'El agente habla',listen:'Escuchando',reconnect:'Reconectando…',auto:'Manos libres',hfStop:'Detener el modo manos libres',delegating:'Delegando al agente de escritorio: ',foot:'El audio va de tu navegador al proveedor con un token efímero.',silence:'El micrófono solo envía silencio — no se detecta habla. Verifica que esté elegido el micrófono correcto (icono en la barra de direcciones) y que no esté silenciado, y vuelve a pulsar el botón.',micmute:'La pista de micrófono está silenciada — el navegador no entrega audio. Recarga la pestaña del panel y vuelve a permitir el micrófono.'},
de:{sub:'Echtzeit-Sprachagent. Drücken, sprechen, auflegen.',ready:'Bereit — dein Schlüssel ist hinterlegt.',
setup:'Einrichtung nötig: Dashboard → Plugins → Voice Agent → Settings: xAI-API-Schlüssel einfügen (der Grok-Bild/Video-Schlüssel reicht) oder Vault-Slug xai-api-key füllen.',
idle:'Zum Sprechen drücken',conn:'Verbinde…',live:'Live — sprich einfach',ending:'Lege auf…',you:'Du',agent:'Agent',
emptyTrans:'Hier erscheint das Transkript.',noCalls:'Noch keine Anrufe.',when:'Wann',dur:'Dauer',turns:'Runden',calls:'Anrufe',
mic:'Mikrofon verweigert — im Browser erlauben und erneut versuchen.',micNone:'Kein Mikrofon an diesem Gerät gefunden — benutze deinen eigenen Rechner.',bridge:'Gerätezugriff konnte in diesem Frame nicht überbrückt werden — lade den Dashboard-Tab neu (Strg+Umschalt+R) und versuche es erneut.',audio:'Audio-Initialisierung fehlgeschlagen — Chrome oder aktuelles Safari versuchen.',net:'Sprachdienst nicht erreichbar.',
prov:'Anbieterfehler',disc:'Verbindung verloren',tok:'Token-Problem — nochmals versuchen.',
speak:'Agent spricht',listen:'Hört zu',reconnect:'Verbinde erneut…',auto:'Freihändig',hfStop:'Freihändig-Modus beenden',delegating:'An den Desktop-Agenten delegiert: ',foot:'Audio läuft direkt vom Browser zum Anbieter mit kurzlebigem Token.',silence:'Das Mikrofon sendet nur Stille — Sprache kann nicht erkannt werden. Prüfe, ob das richtige Mikro gewählt ist (Mikro-Symbol in der Adressleiste) und nicht stummgeschaltet ist, und drücke den Knopf erneut.',micmute:'Die Mikrofonspur ist stummgeschaltet — der Browser liefert kein Audio. Lade den Dashboard-Tab neu und erlaube das Mikrofon erneut.'}
};
var lang=(new URLSearchParams(location.search).get('lang')||navigator.language||'en').slice(0,2).toLowerCase();
var T=D[lang]||D.en;
var labels={
 fr:['Nouvelle conversation','Conversations sauvegardées','La transcription est conservée, pas l’audio.','Aucune conversation sauvegardée.','Lire','Reprendre','Voir plus','Échanges précédents','Fils de travail liés','Chargement…','Impossible de charger. Réessayer','Conversation sans titre','Échec de la sauvegarde d’un échange.','Aucun message dans ce fil.','Raccrocher','Transcription'],
 en:['New conversation','Saved conversations','Transcripts are saved, not audio.','No saved conversations yet.','Read','Resume','Show more','Earlier messages','Linked work threads','Loading…','Could not load. Try again','Untitled conversation','A turn could not be saved.','No text messages in this thread.','Hang up','Transcript'],
 es:['Nueva conversación','Conversaciones guardadas','Se guarda la transcripción, no el audio.','Aún no hay conversaciones guardadas.','Leer','Reanudar','Ver más','Mensajes anteriores','Hilos vinculados','Cargando…','No se pudo cargar. Reintentar','Conversación sin título','No se pudo guardar un turno.','Este hilo no tiene mensajes de texto.','Colgar','Transcripción'],
 de:['Neues Gespräch','Gespeicherte Gespräche','Nur das Transkript wird gespeichert, kein Audio.','Keine gespeicherten Gespräche.','Lesen','Fortsetzen','Mehr anzeigen','Frühere Nachrichten','Verknüpfte Arbeitschats','Lädt…','Laden fehlgeschlagen. Erneut versuchen','Unbenanntes Gespräch','Ein Beitrag konnte nicht gespeichert werden.','Keine Textnachrichten in diesem Chat.','Auflegen','Transkript']
};
var H=labels[lang]||labels.en;
document.documentElement.lang=D[lang]?lang:'en';
function $(id){return document.getElementById(id)}
$('t-sub').textContent=T.sub;$('t-empty').textContent=T.emptyTrans;$('t-nocalls').textContent=T.noCalls;$('btn-auto').textContent=T.auto;
$('t-tr').textContent=H[15];$('t-when').textContent=T.when;$('t-dur').textContent=T.dur;$('t-turns').textContent=T.turns;
$('t-calls').textContent=T.calls;$('foot').remove();
(function(){var b=$('tour-replay');if(b&&window.openbot&&window.openbot.tours&&window.openbot.tours.offer){b.hidden=false;b.textContent=(lang==='fr')?'Visite guidée':'Guided tour';b.addEventListener('click',function(){try{window.openbot.tours.offer('voice-agent-tour');}catch(e){}});}})();
$('history-title').textContent=H[1];$('history-note').textContent=H[2];$('history-more').textContent=H[6];$('older-turns').textContent=H[7];$('thread-title').textContent=H[8];
var st={ws:null,sid:null,src:null,ctx:null,pctx:null,monitor:null,node:null,playing:[],playT:0,t0:0,ut:0,at:0,abuf:'',ap:null,resp:false,timer:null,busy:false,auto:false,manual:false,tries:0,stage:'',inRate:24000,peak:0,silwarn:false,recov:0,tlog:'',wpeak:0,wins:'',wt0:0,lastLoud:0,loudMs:0,loudTotal:0,deadTimer:null};
document.addEventListener('click',function(){try{if(st.pctx&&st.pctx.state==='suspended')st.pctx.resume();if(st.ctx&&st.ctx.state==='suspended')st.ctx.resume();}catch(e){}},true);

function banner(kind,text){var b=$('banner');b.className='banner '+kind;b.textContent=text;}
function trackInfo(trk){
  st.tmuted=trk?(trk.muted||trk.enabled===false):false;
  st.tready=trk?trk.readyState:'none';
  if(trk&&trk.addEventListener){
    trk.addEventListener('mute',function(){st.tlog=(''+st.tlog+'M').slice(-16);});
    trk.addEventListener('unmute',function(){st.tlog=(''+st.tlog+'U').slice(-16);});
    trk.addEventListener('ended',function(){st.tlog=(''+st.tlog+'E').slice(-16);});
  }
}
function recoverMic(){
  if(!st.ws||st.ws.readyState!==1||st.recov>=2||!st.node)return false;
  st.recov++;
  try{
    navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true}}).then(function(ns){
      if(!st.ws)return;
      try{ if(st.src)st.src.getTracks().forEach(function(t){t.stop();}); }catch(e){}
      st.src=ns;
      trackInfo(ns.getAudioTracks()[0]);
      st.tlog=(''+st.tlog+'R'+st.recov).slice(-16);
      try{ st.ctx.createMediaStreamSource(ns).connect(st.node); }catch(e){}
      st.peak=0;st.wpeak=0;st.wt0=Date.now();st.loudMs=0;st.lastLoud=Date.now();
    }).catch(function(){st.tlog=(''+st.tlog+'X').slice(-16);});
  }catch(e){st.tlog=(''+st.tlog+'X').slice(-16);}
  return true;
}
function checkDead(){
  if(!st.ws||st.ws.readyState!==1)return;
  var now=Date.now();
  if(now-st.t0<5000)return;
  var quietFor=now-(st.lastLoud||st.t0);
  if(st.loudMs>0&&quietFor<2500)return;           // audio récent → sain
  if(st.loudMs>=4000)return;                      // flux prouvé, simple pause de parole
  if(st.loudMs===0&&quietFor<8000)return;         // grâce pour un départ lent
  if(recoverMic())return;
  if(!st.silwarn&&st.recov>=2&&(st.loudTotal<1000||quietFor>8000)){st.silwarn=true;banner('warn',st.tmuted?T.micmute:T.silence);}
}
function pill(text,cls){var p=$('pill');p.textContent=text;p.className='pill'+(cls?' '+cls:'');}
function fmt(s){s=Math.max(0,Math.round(s));var m=Math.floor(s/60);return m+':'+(s%60<10?'0':'')+(s%60);}

 var canTalk=false, conversation=null, opened=null, listRun=0, detailRun=0, threadRun=0, reconnectTimer=null;
 var providerList=[], selection=null, providerEl=$('voice-provider'), modelEl=$('voice-model'), voiceEl=$('voice-choice'), customEl=$('custom-voice'), shareEl=$('share-history');
 var languageEl=$('conversation-language'), languageMode='none';
 var L=({
   fr:{label:'Langue de conversation',auto:'Automatique',none:'Ce modèle ou cette voix ne permet pas de choisir la langue dans Voice Agent.',prompt:'La langue des réponses est demandée au modèle; elle n’est pas verrouillée.',transcript:'Langue demandée au modèle et indiquée pour la transcription; les réponses ne sont pas verrouillées.',native:'Le réglage de langue est transmis au fournisseur au démarrage.',voice:'Les langues proposées dépendent de la voix choisie.',hint:'Ce choix guide le fournisseur sans verrouiller la langue.',reset:'La langue sélectionnée n’est plus disponible. Retour à Automatique.',unsupported:'Cette langue n’est pas disponible avec ce modèle et cette voix.'},
   es:{label:'Idioma de conversación',auto:'Automático',none:'No se puede elegir el idioma para este modelo o voz.',prompt:'El idioma solicitado guía al modelo, pero no lo fija.',transcript:'El idioma guía las respuestas y la transcripción; las respuestas no están bloqueadas.',native:'El idioma se envía al proveedor al iniciar.',voice:'Los idiomas disponibles dependen de la voz.',hint:'La selección orienta al proveedor sin fijar el idioma.',reset:'El idioma elegido ya no está disponible. Se volvió a Automático.',unsupported:'Este idioma no está disponible con este modelo y voz.'},
   de:{label:'Gesprächssprache',auto:'Automatisch',none:'Für dieses Modell oder diese Stimme ist keine Sprachauswahl verfügbar.',prompt:'Die gewählte Sprache ist eine Anweisung, keine feste Vorgabe.',transcript:'Die Sprache steuert die Transkription und dient dem Modell als Hinweis.',native:'Die Sprachauswahl wird beim Start an den Anbieter gesendet.',voice:'Welche Sprachen verfügbar sind, hängt von der Stimme ab.',hint:'Die Sprache ist ein Hinweis für den Anbieter, keine feste Vorgabe.',reset:'Die gewählte Sprache ist nicht mehr verfügbar. Zurück zu Automatisch.',unsupported:'Diese Sprache ist mit diesem Modell und dieser Stimme nicht verfügbar.'}
 })[lang]||{label:'Conversation language',auto:'Automatic',none:'Language selection is not available for this model or voice.',prompt:'The model is asked to reply in this language; it is not locked.',transcript:'This sets a transcription hint and guides replies; replies are not locked.',native:'The provider receives the language setting when the session starts.',voice:'The available languages depend on the selected voice.',hint:'This guides the provider without locking the language.',reset:'The selected language is no longer available. Switched to Automatic.',unsupported:'This language is not available with this model and voice.'};
 $('conversation-language-label').textContent=L.label;
 const languageLabels=new Intl.DisplayNames([D[lang]?lang:'en'],{type:'language'});
 function refreshConversationLanguages(){
   const previous=languageEl.value||'auto';
   const models=selection?.languageOptions, voices=models&&Object.hasOwn(models,modelEl.value)?models[modelEl.value]:null;
   const profile=voices&&Object.hasOwn(voices,voiceEl.value)?voices[voiceEl.value]:null;
   const codes=profile?.choices??[];
   languageMode=profile?.mode??'none';
   languageEl.replaceChildren(new Option(L.auto,'auto'),...codes.map(code=>new Option(languageLabels.of(code),code)));
   const keep=previous==='auto'||codes.includes(previous);
   languageEl.value=keep?previous:'auto';
   $('conversation-language-note').textContent=(keep?'':L.reset+' ')+L[languageMode];
   updateHistoryButtons();
 }
 var P=({fr:['Fournisseur','Modèle','Voix','Identifiant de voix','Autre…','Autoriser l’envoi d’un extrait du fil sauvegardé au fournisseur sélectionné lors d’une reprise.','Paramètres requis','Sélectionne un fournisseur.','Modèle vocal natif','Plateforme','Pipeline STT/LLM/TTS','Reprise par extrait texte','Sans reprise','Outils intégrés','Outils préconfigurés','Sans outils','Préconfiguré; connexion réelle non vérifiée.','Expiration annoncée par le fournisseur.'],
 de:['Anbieter','Modell','Stimme','Stimmen-ID','Andere…','Bei Fortsetzung einen Auszug an den ausgewählten Anbieter senden.','Konfiguration nötig','Anbieter auswählen.','Natives Sprachmodell','Plattform','STT/LLM/TTS-Pipeline','Fortsetzung mit Textauszug','Keine Fortsetzung','Integrierte Werkzeuge','Vorkonfigurierte Werkzeuge','Keine Werkzeuge','Konfiguriert; Live-Verbindung ungeprüft.','Anbieter meldet bevorstehenden Ablauf.'],
 es:['Proveedor','Modelo','Voz','ID de voz','Otra…','Al reanudar, permitir el envío de un extracto al proveedor elegido.','Configuración necesaria','Elige un proveedor.','Modelo de voz nativo','Plataforma','Pipeline STT/LLM/TTS','Reanudación por extracto','Sin reanudación','Herramientas integradas','Herramientas preconfiguradas','Sin herramientas','Configurado; conexión real no verificada.','El proveedor anuncia la caducidad.']})[lang]||['Provider','Model','Voice','Voice ID','Other…','Allow sending a saved conversation excerpt to the selected provider when resuming.','Setup needed','Select a provider.','Native voice model','Platform','STT/LLM/TTS pipeline','Resume from text excerpt','No resume','Built-in tools','Preconfigured tools','No tools','Configured; live connection not verified.','Provider reports upcoming expiry.'];
 function choices(el,values,current){el.replaceChildren();values.forEach(function(v){el.add(new Option(v,v));});if(current)el.value=current;}
 function selectProvider(){
   selection=providerList.find(function(p){return p.id===providerEl.value;})||null;shareEl.checked=false;customEl.value='';
   var p=selection;
   choices(modelEl,p?Array.from(new Set([p.model,...p.models])):[],p?.model);
   choices(voiceEl,p?Array.from(new Set([p.voice,...p.voices])):[],p?.voice);
   if(p&&['xai','elevenlabs','deepgram','ultravox'].includes(p.id))voiceEl.add(new Option(P[4],'__custom'));
   $('custom-voice-row').hidden=true;$('share-row').hidden=!p||p.id==='xai'||!p.resume;
   canTalk=!!p&&!p.issue;
   $('provider-note').textContent=p?[P[p.kind==='native'?8:p.kind==='pipeline'?10:9],P[p.resume?11:12],P[p.tools==='none'?15:p.tools==='configured'?14:13],p.hint].join(' · '):P[7];
   banner(canTalk?'ok':'setup',canTalk?(p.id==='xai'?T.ready:P[16]):p?(p.id==='xai'?T.setup:P[6]+': '+p.hint+' ('+p.issue+')'):P[7]);
   $('btn-auto').style.display=canTalk?'inline-block':'none';refreshConversationLanguages();reset();
 }
 [providerEl,modelEl,voiceEl,customEl,shareEl].forEach(function(x){x.disabled=true;});
 ['provider-label','model-label','voice-label','custom-voice-label','share-label'].forEach(function(id,n){$(id).textContent=P[[0,1,2,3,5][n]];});
 providerEl.onchange=selectProvider;modelEl.onchange=refreshConversationLanguages;
 voiceEl.onchange=function(){$('custom-voice-row').hidden=voiceEl.value!=='__custom';refreshConversationLanguages();};shareEl.onchange=updateHistoryButtons;
var saveQueue=Promise.resolve(), turnKeys=new Set(), toolKeys=new Set(), pendingTools=new Set(), toolTimer=null, turnSeq=0;
fetch('api/status').then(function(r){return r.json()}).then(function(s){
   if(!Array.isArray(s.providers))throw Error('providers');
   providerList=s.providers;providerEl.replaceChildren();
   if(!s.provider)providerEl.add(new Option(P[7],''));
   providerList.forEach(function(p){providerEl.add(new Option(p.title,p.id));});
   providerEl.value=s.provider||'';$('voice-options').hidden=false;selectProvider();
}).catch(function(){banner('err',T.net);});
loadCalls();
function loadCalls(){fetch('api/calls').then(function(r){return r.json()}).then(function(j){renderCalls(j.calls||[])}).catch(function(){});}
function renderCalls(calls){
  var tb=$('calls');tb.innerHTML='';
  var shown=calls.slice(0,10);
  $('t-nocalls').style.display=shown.length?'none':'block';
  shown.forEach(function(c){
    var tr=document.createElement('tr');
    var d=new Date(c.ts);
    var cells=[d.toLocaleString(),(c.ended?fmt(c.durationSec||0):'…'),(c.userTurns||0)+'/'+(c.agentTurns||0)];
    cells.forEach(function(v){var td=document.createElement('td');td.textContent=v;tr.appendChild(td);});
    tb.appendChild(tr);
  });
}

var mic=$('mic');
mic.textContent=H[0];
mic.onclick=function(){ st.manual=!!st.ws; if(st.ws){hangup();} else {start(null);} };

function callerTimeZone(){
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return undefined; }
}
function api(path,data,keepalive){
  return fetch(path,data===undefined?undefined:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),keepalive:!!keepalive})
    .then(function(r){ if(!r.ok) throw Error(String(r.status)); return r.json(); });
}
function mini(label,fn,blocked){var b=document.createElement('button');b.type='button';b.className='mini';b.textContent=label;b.onclick=fn;if(blocked)b.dataset.voiceLock=blocked;return b;}
 function updateHistoryButtons(){
   var locked=st.busy||!!reconnectTimer||st.auto;
   [providerEl,modelEl,voiceEl,customEl,shareEl].forEach(function(x){x.disabled=locked;});
   languageEl.disabled=locked||languageMode==='none';
   document.querySelectorAll('button[data-voice-lock]').forEach(function(b){b.disabled=locked||(b.dataset.voiceLock==='resume'&&(!canTalk||!selection?.resume||(selection.id!=='xai'&&!shareEl.checked)));});
 }
function loadHistory(offset=0){
  var run=++listRun, state=$('history-state'), more=$('history-more');
  state.textContent=H[9];more.hidden=true;
  return api('api/conversations?offset='+offset).then(function(j){
    if(run!==listRun)return;
    var ul=$('history-list');if(!offset)ul.replaceChildren();
    (j.conversations||[]).forEach(function(c){
      var li=document.createElement('li'), meta=document.createElement('div'), title=document.createElement('strong'), date=document.createElement('time'), actions=document.createElement('div');
      title.textContent=c.title||H[11];date.dateTime=c.updatedAt;date.textContent=new Date(c.updatedAt).toLocaleString(lang);meta.append(title,date);
      actions.className='history-actions';
      actions.append(mini(H[4],function(){openSaved(c.id,true).catch(function(){});},'read'),mini(H[5],function(){start(c.id);},'resume'));
      li.append(meta,actions);ul.append(li);
    });
    state.textContent=ul.children.length?'':H[3];more.textContent=H[6];more.hidden=j.next==null;more.onclick=function(){loadHistory(j.next);};updateHistoryButtons();
  }).catch(function(){if(run!==listRun)return;state.textContent='';more.hidden=false;more.textContent=H[10];more.onclick=function(){loadHistory(offset);};});
}
function clearLog(){var empty=document.createElement('div');empty.id='t-empty';empty.className='empty';empty.textContent=T.emptyTrans;$('log').replaceChildren(empty);$('older-turns').hidden=true;}
function showThreads(items){
  var list=$('thread-list');list.replaceChildren();$('thread-panel').hidden=!items.length;
  items.forEach(function(t){var li=document.createElement('li');var b=mini(t.title,function(){readThread(t.id);});li.append(b);list.append(li);});
}
function readThread(id){
  var run=++threadRun;$('thread-detail').hidden=false;$('thread-name').textContent=H[8];$('thread-state').textContent=H[9];$('thread-messages').replaceChildren();
  return api('api/thread?id='+encodeURIComponent(id)).then(function(j){
    if(run!==threadRun)return;
    $('thread-name').textContent=j.thread.title;$('thread-state').textContent=j.messages.length?'':H[13];
    j.messages.forEach(function(m){var p=document.createElement('p');p.textContent=(m.role==='user'?T.you:T.agent)+': '+m.text;$('thread-messages').append(p);});
  }).catch(function(){if(run===threadRun){$('thread-state').textContent='';$('thread-messages').append(mini(H[10],function(){readThread(id);}));}});
}
function openSaved(id,focus,before){
  var run=++detailRun;
  if(!before){opened=id;++threadRun;$('thread-detail').hidden=true;$('active-title').textContent=H[9];clearLog();showThreads([]);}
  return api('api/conversation?id='+encodeURIComponent(id)+(before?'&before='+before:'')).then(function(j){
    if(run!==detailRun||opened!==id)return;
    $('active-title').textContent=j.chat.title||H[11];
    if(before){for(var i=j.turns.length-1;i>=0;i--)addMsg(j.turns[i].role==='user'?'user':'agent',j.turns[i].text,true);}
    else{j.turns.forEach(function(t){addMsg(t.role==='user'?'user':'agent',t.text);});showThreads(j.threads||[]);}
    var older=$('older-turns');older.textContent=H[7];older.hidden=j.before==null;older.onclick=function(){openSaved(id,false,j.before).catch(function(){});};
    if(focus)$('log').focus();
  }).catch(function(){if(run!==detailRun)return;var older=$('older-turns');older.hidden=false;older.textContent=H[10];older.onclick=function(){openSaved(id,focus,before).catch(function(){});};throw Error('history');});
}
loadHistory();

var btnAuto=$('btn-auto');
function setAutoUi(on){btnAuto.textContent=on?T.hfStop:T.auto;btnAuto.style.borderColor=on?'var(--err)':'';btnAuto.style.color=on?'var(--err)':'';mic.style.display=on?'none':'';}
btnAuto.onclick=function(){
  if(st.auto){st.auto=false;setAutoUi(false);if(reconnectTimer){clearTimeout(reconnectTimer);reconnectTimer=null;updateHistoryButtons();}if(st.ws){st.manual=true;hangup();}else{pill(T.idle);}}
  else{st.auto=true;st.manual=false;setAutoUi(true);if(!st.ws)start(null);}
};



// Live breadcrumbs for /api/debug — the desktop agent cannot read this
// frame's console (opaque origin), so the page ships its own telemetry.
function dbg(ev){
  try{
    fetch('api/debug',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({sid:st.sid||null,ev:String(ev).slice(0,220)})}).catch(function(){});
  }catch(e){}
}

function start(resumeId){
   if(st.busy||!canTalk||!selection)return;
   var voice=voiceEl.value==='__custom'?customEl.value.trim():voiceEl.value;
   if(!voice){banner('setup',P[6]+': '+P[3]);return;}
   var options={timeZone:callerTimeZone(),provider:selection.id,model:modelEl.value,voice:voice,language:languageEl.value||'auto'};
   if(resumeId){options.resumeId=resumeId;options.shareContext=shareEl.checked;}
   st.busy=true; mic.disabled=true; pill(T.conn);
  updateHistoryButtons();
  dbg('start mode='+(st.manual?'manual':'auto'));
  saveQueue.then(function(){
    if(resumeId)return openSaved(resumeId,false);
    ++detailRun;++threadRun;opened=null;clearLog();showThreads([]);$('thread-detail').hidden=true;$('active-title').textContent=H[0];
   }).then(function(){return fetch('api/session',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(options)});}).then(function(r){
    return r.json().then(function(j){return {ok:r.ok,j:j}});
  }).then(function(res){
    if(!res.ok){showErr(res.j);reset();return;}
    openCall(res.j);
  }).catch(function(){banner('err',T.net);reset();});
}

 function openCall(s){
  st.sid=s.sessionId;st.stage='mic';conversation=s.conversationId||null;if(conversation)opened=conversation;
  turnKeys=new Set();toolKeys=new Set();pendingTools=new Set();clearTimeout(toolTimer);turnSeq=0;
  if(!navigator.mediaDevices?.getUserMedia){banner('err',T.bridge);hangup();return;}
  navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true}}).then(function(stream){
    st.src=stream;st.stage='audio';
    st.recov=0;st.tlog='';st.wins='';st.wpeak=0;st.wt0=0;st.node=null;st.nRes=0;st.nSnd=0;st.mode='';
    st.lastLoud=0;st.loudMs=0;st.loudTotal=0;st.lastDbg=0;
    var tr0=stream.getAudioTracks()[0];
    trackInfo(tr0);
    dbg('mic stream tracks='+stream.getAudioTracks().length+' muted='+tr0.muted+' ready='+tr0.readyState);
    // NOTE: relayed tracks often report muted=true spuriously (audio still flows —
    // proven by peak/speech counters), so no immediate banner: the 4 s silence check
    // below picks the precise wording if input really is dead.
    var AC=window.AudioContext||window.webkitAudioContext;
    // Capture at the context's DEFAULT rate: Chrome delivers all-zero samples from
    // MediaStreamAudioSourceNode on rate-constrained contexts ({sampleRate:24000}).
    // to24k() below resamples to the 24 kHz the provider expects.
    st.ctx=new AC();
    try{ if(st.ctx.resume)st.ctx.resume(); }catch(e){}
    st.pctx=new AC();
    try{ if(st.pctx.resume)st.pctx.resume(); }catch(e){}
    st.inRate=st.ctx.sampleRate||24000;
    // Chrome pumps bridged (remote) WebRTC streams into WebAudio only while a
    // media element renders them — the muted sink must exist and be PLAYING
    // before the source node pulls, or every sample reads digital silence.
    st.monitor=document.createElement('audio');
    st.monitor.muted=true;st.monitor.autoplay=true;
    st.monitor.srcObject=stream;
    try{
      var pp=st.monitor.play();
      if(pp&&pp.then)pp.then(function(){dbg('sink playing')}).catch(function(e){
        dbg('sink play failed: '+((e&&e.name)||e));
        try{st.monitor.play()}catch(e2){}
      });
    }catch(e){dbg('sink sync fail: '+e)}
    var src=st.ctx.createMediaStreamSource(stream);
    dbg('ctx '+st.ctx.state+' rate='+st.inRate);
    var startWs=function(){
      try{
        var ws=s.transport==='relay'?relaySocket(s.sessionId):new WebSocket(s.wsUrl,['xai-client-secret.'+s.token]);
        st.ws=ws;
        st.targetRate=24000;st.playItems=new Map();
        ws.onopen=function(){
          if(!ws.relay)st.tries=0;
          dbg('ws open');
          if(!ws.relay)ws.send(JSON.stringify({type:'session.update',session:{voice:s.voice,instructions:s.instructions,turn_detection:{type:'server_vad'},tools:s.tools||[]}}));
          st.t0=Date.now();st.ut=0;st.at=0;st.abuf='';st.ap=null;st.resp=false;st.peak=0;st.silwarn=false;
          mic.disabled=false;mic.classList.add('active');mic.textContent=H[14];
          pill(T.live,'on');
          st.timer=setInterval(function(){$('timer').textContent=fmt((Date.now()-st.t0)/1000);},500);
          st.deadTimer=setInterval(checkDead,2000);
        };
        ws.onmessage=ws.relay?onRelayEvent:onEvent;
        ws.onclose=function(){
          if(st.ws!==ws)return;
          dbg('ws close tries='+st.tries+' auto='+st.auto+' peak='+Math.round((st.peak||0)*1000)+'e-3 snd='+st.nSnd+' res='+st.nRes);
          if(st.auto&&!st.manual&&st.tries<5&&(!ws.relay||(ws.readyState===3&&ws.wasReady&&ws.reason==='disconnected'&&shareEl.checked))){
            pill(T.reconnect);hangup(true);st.tries++;
            reconnectTimer=setTimeout(function(){reconnectTimer=null;if(st.auto)start(conversation);},1500*st.tries);updateHistoryButtons();
          } else { if(st.auto){st.auto=false;setAutoUi(false);} banner('err',ws.reason&&ws.reason!=='disconnected'?T.prov+' ('+ws.reason+')':T.disc);hangup(true); }
        };
        ws.onerror=function(){};
      }catch(e){banner('err',T.audio);hangup();}
    };
    var scriptCapture=function(){
      st.mode='script';
      dbg('capture script (workless='+workless+')');
      var sp=st.ctx.createScriptProcessor(4096,1,1);
      sp.onaudioprocess=function(ev){ sendChunk(ev.inputBuffer.getChannelData(0)); };
      var g=st.ctx.createGain();g.gain.value=0;
      src.connect(sp);sp.connect(g);g.connect(st.ctx.destination);
      st.node=sp;
    };
    var workless=false;
    try{ workless=!(st.ctx.audioWorklet&&st.ctx.audioWorklet.addModule); }catch(e){ workless=true; }
    if(workless){ scriptCapture();startWs(); }
    else{
      var workUrl=workletUrl();
      st.ctx.audioWorklet.addModule(workUrl).then(function(){
        st.mode='worklet';
        dbg('capture worklet');
        var tap=new AudioWorkletNode(st.ctx,'tap');
        tap.port.onmessage=function(ev){ sendChunk(new Float32Array(ev.data)); };
        src.connect(tap);st.node=tap;startWs();
      }).catch(function(e){ dbg('worklet failed: '+((e&&e.name)||'error')); scriptCapture();startWs(); }).finally(function(){URL.revokeObjectURL(workUrl);});
    }
  }).catch(function(e){
    if(st.stage==='mic'){
      var none=e&&(e.name==='NotFoundError'||e.name==='DevicesNotFoundError'||e.name==='OverconstrainedError');
      var m=(e&&e.message)||'';
      banner('err',none?T.micNone:(/bridge|unavailable in this frame/.test(m)?T.bridge:T.mic));
    }
    else{banner('err',T.audio);}
    hangup();
  });
}

function sendChunk(ch){
  if(!st.ws||st.ws.readyState!==1)return;
  var p=0;for(var i=0;i<ch.length;i++){var a=ch[i]<0?-ch[i]:ch[i];if(a>p)p=a;}
  if(p>st.peak)st.peak=p;
  if(p>0.0015)st.lastLoud=Date.now();
  var now=Date.now();
  if(!st.wt0)st.wt0=now;
  if(now-st.wt0>=2000){
    if(st.wpeak>0.0015){st.loudMs+=2000;st.loudTotal+=2000;}
    st.wins=(st.wins?st.wins+',':'')+Math.round(st.wpeak*1000);
    if(st.wins.length>60)st.wins=st.wins.slice(-60);
    st.wpeak=0;st.wt0=now;
  }
  if(p>st.wpeak)st.wpeak=p;
  var lv=$('lvl');if(lv)lv.style.transform='scaleX('+Math.min(1,p*3).toFixed(3)+')';
  if(now-(st.lastDbg||0)>=10000){
    st.lastDbg=now;
    dbg('hb peak='+Math.round(st.peak*1000)+'e-3 snd='+st.nSnd+' res='+st.nRes+' muted='+st.tmuted+' tl='+(st.tlog||''));
  }
  var samples=resample(ch,st.inRate,st.targetRate||24000);
  if(st.ws.relay)st.ws.audio(samples);
  else st.ws.send(JSON.stringify({type:'input_audio_buffer.append',audio:f32ToB64(samples)}));
 }
 function resample(f,rate,target){
   rate=rate||24000;if(rate===target)return f;
   var n=Math.max(1,Math.round(f.length*target/rate)),out=new Float32Array(n);
   for(var i=0;i<n;i++){var t=i*rate/target,i0=Math.floor(t),fr=t-i0,a=f[i0]||0,b=(f[i0+1]===undefined)?a:f[i0+1];out[i]=a+(b-a)*fr;}
   return out;
 }

 function relaySocket(id){
   var controller=new AbortController(),seq=0,timer,frames=[],size=0,controls=[];
   var sock={relay:true,readyState:0,wasReady:false,reason:'',onopen:null,onmessage:null,onclose:null,onerror:null,
     close:function(){clearTimeout(timer);controller.abort();sock.readyState=3;frames=[];controls=[];},
     audio:function(samples){
       if(size+samples.length>st.targetRate*.45){stop('buffer_limit');return;}
       frames.push(samples);size+=samples.length;
     },
     control:function(c){if(controls.length>=24)stop('buffer_limit');else controls.push(c);}
   };
   function stop(reason){if(sock.readyState===3)return;sock.reason=reason;sock.close();sock.onclose?.();}
   async function tick(){
     if(sock.readyState===3)return;
     var started=performance.now(),payload={id:id,seq:seq++};
     if(controls.length)payload.controls=controls.splice(0,1);
     else if(size){
       var n=Math.min(size,Math.floor(st.targetRate*.18)), joined=new Float32Array(n), at=0;
       while(at<n){var f=frames[0], take=Math.min(f.length,n-at);joined.set(f.subarray(0,take),at);at+=take;
         if(take===f.length)frames.shift();else frames[0]=f.subarray(take);}
       size-=n;payload.audio=f32ToB64(joined);
     }
     try{
       var r=await fetch('api/relay',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.any([controller.signal,AbortSignal.timeout(3500)])});
       if(!r.ok) return stop(r.status===404?'session_expired':'relay_unavailable');
       var data=await r.json();
       for(var m of data.events){
         if(sock.readyState===3)return;
         if(m.type==='ready'){st.targetRate=m.rate;sock.readyState=1;sock.wasReady=true;sock.onopen?.();}
         else if(['provider_error','disconnected','provider_timeout','audio_format','buffer_limit'].includes(m.type))return stop(m.type);
         else sock.onmessage?.(m);
       }
       if(sock.readyState!==3)timer=setTimeout(tick,Math.max(0,55-(performance.now()-started)));
     }catch{stop('relay_unavailable');}
   }
   timer=setTimeout(tick,0);return sock;
 }

 function onRelayEvent(m){
   if(m.type==='audio'){play(m.audio,m.rate,m.item);st.nRes++;}
   if(m.type==='text'){
     if(m.role==='user'){if(saveTurn('user',m.key,m.text)){userTxt(m.text);st.ut++;}}
     else finishAgent(m.key,m.text);
   }
   if(m.type==='tool')runTool(m);
   if(m.type==='tool_cancel')pendingTools.delete(m.call_id);
   if(m.type==='provider_expiring')banner('warn',P[17]);
   if(m.type==='interrupt'){
     var now=st.pctx?.currentTime||0;
     for(var [id,item] of st.playItems)if(now<item.end && st.playT>now){st.ws.control({type:'truncate',id:id,ms:Math.floor(Math.max(0,now-item.start)*1000)});break;}
     st.playItems.clear();stopPlay();st.nSnd++;
   }
 }

function onEvent(ev){
  var m;try{m=JSON.parse(ev.data);}catch(e){return;}
  var t=m.type||'';
  if(t==='response.output_audio.delta'||t==='response.output_audio_delta'||t==='response.audio.delta'){
    if(m.delta||m.audio){
      if(!st.nRes)dbg('first audio delta');
      play(m.delta||m.audio);st.resp=true;st.nRes++;
    }
  } else if(t==='response.output_audio_transcript.delta'||t==='response.output_audio.transcript.delta'||t==='response.audio_transcript.delta'){
    agentTxt(m.delta||m.text||'');
  } else if(t==='response.output_audio_transcript.done'||t==='response.output_audio.transcript.done'||t==='response.audio_transcript.done'){
    finishAgent(m.item_id,m.transcript||m.text);
  } else if(t==='response.done'||t==='response.completed'){
    var finalText=false;
    (m.response?.output||[]).forEach(function(item){
      if(item.type!=='message'||item.role!=='assistant')return;
      var text=(item.content||[]).map(function(c){return c.transcript||c.text||'';}).join('');
      if(text){finalText=true;finishAgent(item.id,text);}
    });
    if(!finalText&&st.abuf)finishAgent(m.item_id||m.response?.id,st.abuf);
    st.resp=false;st.abuf='';st.ap=null;
  }
  else if(t==='input_audio_buffer.speech_started'){
    st.nSnd++;
    dbg('speech started #'+st.nSnd);
    stopPlay();
    if(st.resp&&st.ws&&st.ws.readyState===1){try{st.ws.send(JSON.stringify({type:'response.cancel'}));}catch(e){}}
  }
  else if(t.indexOf('input_audio_transcription')>=0&&/\.(completed|done)$/.test(t)&&typeof m.transcript==='string'&&m.transcript){
    if(saveTurn('user',m.item_id||m.event_id,m.transcript)){userTxt(m.transcript);st.ut++;}
  }
  else if(t==='response.output_item.done'&&m.item&&m.item.type==='function_call'){runTool(m.item);}
  else if(t==='response.function_call_arguments.done'&&m.name){runTool(m);}
  else if(t==='error'){var d=(m.error&&(m.error.message||m.error.code))||'unknown';banner('err',T.prov+': '+String(d).slice(0,160));}
}

function workletUrl(){
  var code='class Tap extends AudioWorkletProcessor{constructor(){super();this.n=0;this.b=new Float32Array(2048);}' +
    'process(inputs){var c=inputs[0][0];if(c){for(var i=0;i<c.length;i++){this.b[this.n++]=c[i];' +
    'if(this.n===2048){this.port.postMessage(this.b.slice(0));this.n=0;}}}}return true;}}' +
    'registerProcessor(\'tap\',Tap);';
  return URL.createObjectURL(new Blob([code],{type:'application/javascript'}));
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
 function play(b64,rate=24000,item){
  var f=b64ToF32(b64);if(!f.length)return;
   var ctx=st.pctx,buf=ctx.createBuffer(1,f.length,rate);buf.copyToChannel(f,0);
  var src=ctx.createBufferSource();src.buffer=buf;src.connect(ctx.destination);
  var now=ctx.currentTime;if(st.playT<now)st.playT=now+0.02;
   if(st.playT-now>12){if(st.ws?.relay){banner('err',T.net);hangup();}return;}
   if(item){if(st.playItems.size>=20&&!st.playItems.has(item))st.playItems.delete(st.playItems.keys().next().value);var prev=st.playItems.get(item);st.playItems.set(item,{start:prev?.start??st.playT,end:st.playT+buf.duration});}
   src.start(st.playT);st.playT+=buf.duration;
  st.playing.push(src);pill(T.speak,'speak');
  src.onended=function(){var i=st.playing.indexOf(src);if(i>=0)st.playing.splice(i,1);if(!st.playing.length&&st.ws)pill(T.live,'on');};
}
function stopPlay(){st.playing.forEach(function(s){try{s.stop();}catch(e){}});st.playing=[];st.playT=0;}

function addMsg(cls,text,prepend){
  var box=$('log');var e=$('t-empty');if(e)e.style.display='none';
  var div=document.createElement('div');div.className='msg '+cls;
  if(cls!=='sys'){var w=document.createElement('span');w.className='who';w.textContent=cls==='user'?T.you:T.agent;div.appendChild(w);}
  var p=document.createElement('span');p.textContent=text;
  div.appendChild(p);if(prepend)box.prepend(div);else box.appendChild(div);
  if(!prepend)box.scrollTop=box.scrollHeight;
  return p;
}
function userTxt(t){addMsg('user',t);}
function saveTurn(role,key,text){
  if(typeof text!=='string'||!text.trim())return false;
  key=typeof key==='string'&&/^[\w:.-]{1,160}$/.test(key)?key:'local-'+(++turnSeq);
  if(turnKeys.has(role+':'+key))return false;
  turnKeys.add(role+':'+key);
  if(!st.sid||!conversation)return true;
  var data={id:st.sid,key:key,role:role,text:text.slice(0,4000)};
  saveQueue=saveQueue.then(function(){return api('api/transcript',data,true);})
    .catch(function(){return api('api/transcript',data,true);})
    .then(function(){if(!st.busy)loadHistory();})
    .catch(function(){banner('warn',H[12]);});
  return true;
}
function finishAgent(key,text){
  text=text||st.abuf;
  if(!saveTurn('assistant',key,text))return;
  if(st.ap)st.ap.textContent=text;else addMsg('agent',text);
  st.at++;st.abuf='';st.ap=null;
}
function runTool(item){
  var ws=st.ws,sid=st.sid,chat=conversation,name=item.name||'delegate_openbot',call=item.call_id,a;
  if(!call||toolKeys.has(call))return;toolKeys.add(call);pendingTools.add(call);
  var out=function(text){toolOut(ws,call,text);};
  try{a=JSON.parse(item.arguments||'{}')||{};}catch(e){out('Invalid arguments.');return;}
  if(name==='list_threads'){
    var offset=Number.isSafeInteger(a.offset)&&a.offset>=0?a.offset:0;
    var p='api/threads?offset='+offset;
    Promise.all([!offset&&chat?api('api/threads?conversationId='+encodeURIComponent(chat)):Promise.resolve({threads:[]}),api(p)])
      .then(function(results){var brief=function(t){return {id:t.id,title:t.title};};out(JSON.stringify({linked:results[0].threads.slice(0,4).map(brief),all:results[1].threads.map(brief),next:results[1].next}));}).catch(function(){out('Could not list Voice Agent threads.');});return;
  }
  if(name==='read_thread'){
    api('api/thread?id='+encodeURIComponent(String(a.id||''))).then(function(j){out(JSON.stringify({title:j.thread.title,messages:j.messages.slice(-3).map(function(m){return {role:m.role,text:m.text.slice(0,500)};})}));}).catch(function(){out('This Voice Agent thread could not be read.');});return;
  }
  if(name!=='delegate_openbot'&&name!=='continue_thread'){out('Unknown tool.');return;}
  if(typeof a.task!=='string'||!a.task.trim()||(name==='continue_thread'&&typeof a.id!=='string')){out('No valid task or thread was provided.');return;}
  addMsg('sys',T.delegating+a.task);
  var data={task:a.task,timeZone:callerTimeZone()};if(chat)data.sessionId=sid;if(name==='continue_thread')data.threadId=a.id;
  saveQueue.then(function(){return api('api/delegate',data);}).then(function(j){
    if(!j?.id){out('Delegation failed to start.');return;}pollDelegate(j.id,0,ws,call,chat);
  }).catch(function(){out('Delegation failed to start.');});
}
function pollDelegate(id,n,ws,callId,chat){
  if(n>410){toolOut(ws,callId,'The task did not finish in time.');return;}
  api('api/delegate?id='+encodeURIComponent(id))
    .then(function(j){
      if(j&&j.done){
        toolOut(ws,callId,j.threadId?JSON.stringify({threadId:j.threadId,result:String(j.result).slice(0,3400),error:!!j.error}):j.result||'(empty response)');
        if(j.threadId&&chat){loadHistory();if(opened===chat)api('api/threads?conversationId='+encodeURIComponent(chat)).then(function(k){if(opened===chat)showThreads(k.threads);}).catch(function(){});}
      }
      else{setTimeout(function(){pollDelegate(id,n+1,ws,callId,chat);},1500);}
    })
    .catch(function(){setTimeout(function(){pollDelegate(id,n+1,ws,callId,chat);},1500);});
}
 function toolOut(ws,callId,out){
  if(!ws||st.ws!==ws||ws.readyState!==1||!callId)return;
   if(ws.relay){if(pendingTools.delete(callId))ws.control({type:'result',id:callId,text:String(out).slice(0,4000)});return;}
   ws.send(JSON.stringify({type:'conversation.item.create',item:{type:'function_call_output',call_id:callId,output:String(out).slice(0,4000)}}));
  pendingTools.delete(callId);clearTimeout(toolTimer);
  if(!pendingTools.size)toolTimer=setTimeout(function(){if(st.ws===ws&&ws.readyState===1&&!pendingTools.size)ws.send(JSON.stringify({type:'response.create'}));},100);
}
function agentTxt(d){st.abuf=(st.abuf+d).slice(-4000);
  if(st.ap){st.ap.textContent=st.abuf;}
  else{st.ap=addMsg('agent',st.abuf);}
  $('log').scrollTop=$('log').scrollHeight;}

function showErr(j){
  var code=(j&&j.error)||'net';
   if(code==='language_unsupported')banner('warn',L.unsupported);
   else if(code==='missing_key')banner('setup',selection?.id==='xai'?T.setup:P[6]+': '+selection?.hint);
  else if(code==='mic')banner('err',T.mic);
  else if(code==='micnone')banner('err',T.micNone);
  else if(code==='token')banner('err',T.tok);
   else banner('err',T.net+' ('+code+')');
}
function reset(){st.busy=false;mic.disabled=!canTalk;updateHistoryButtons();pill(T.idle);}
function hangup(fromClose){
  if(st.abuf)finishAgent(null,st.abuf);
  var diagStr='mode='+(st.mode||'?')+' in='+st.inRate+' peak='+Math.round((st.peak||0)*1000)+'e-3 loud='+Math.round(st.loudTotal/1000)+'s track='+(st.tmuted?'muted':(st.tready||'?'))+' pctx='+((st.pctx&&st.pctx.state)||'?')+' speech='+st.nSnd+' audioDelta='+st.nRes+' recov='+st.recov+' tl='+(st.tlog||'-')+' w=['+(st.wins||'')+']';
  if(st.deadTimer){clearInterval(st.deadTimer);st.deadTimer=null;}
  var dur=st.t0?(Date.now()-st.t0)/1000:0;
  if(st.timer){clearInterval(st.timer);st.timer=null;}
  $('timer').textContent='';
  stopPlay();
  if(st.ws){var w=st.ws;st.ws=null;try{w.onclose=null;w.close();}catch(e){}}
  if(st.src){st.src.getTracks().forEach(function(t){t.stop();});st.src=null;}
  if(st.monitor){try{st.monitor.pause();st.monitor.srcObject=null;}catch(e){}st.monitor=null;}
  if(st.ctx){try{st.ctx.close();}catch(e){}st.ctx=null;}
  if(st.pctx){try{st.pctx.close();}catch(e){}st.pctx=null;}
   mic.classList.remove('active');mic.textContent=H[0];mic.disabled=!canTalk;pill(T.idle);var lv=$('lvl');if(lv)lv.style.transform='scaleX(0)';
  var sid=st.sid;st.sid=null;st.busy=false;st.ap=null;st.abuf='';
  st.t0=0;updateHistoryButtons();saveQueue.then(function(){loadHistory();});
  if(sid){
    if(!fromClose)pill(T.ending);
     fetch('api/calls/end',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:sid,durationSec:Math.round(dur),userTurns:st.ut,agentTurns:st.at,diag:diagStr.slice(0,220)})})
      .then(function(){if(!st.busy&&!reconnectTimer)pill(T.idle);loadCalls();})
      .catch(function(){if(!st.busy&&!reconnectTimer)pill(T.idle);loadCalls();});
  } else { pill(T.idle); loadCalls(); }
}
pill(T.idle);
})();
