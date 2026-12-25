export const norm=(text:string)=>text.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase()
let currencyNames:Set<string>|undefined
// Strip only the presentation clause. A refusal to display a card is
// independent of the requested date and overrides a model's display hint.
const refusals=[
  /\b(?:do not|don[' ]?t|never|without) (?:show|display|open|render)(?:ing)?(?: (?:me|us))?(?: (?:a |the |any |an )?(?:anything|nothing|it|that|this|cards?|modals?|windows?|pop ups?|visuals?))?\b/g,
  /\b(?:no|without|not in) (?:a |an |the |any )?(?:cards?|modals?|windows?|pop ups?|display|visuals?|screen)\b/g,
  /\b(?:ne |n[' ]|sans )?(?:me |m[' ])?(?:montr\w*|affich\w*|ouvr\w*) (?:moi |le |la )?(?:rien|pas|jamais|aucune?)(?: (?:de |la |une? |les )?(?:carte|modale?|fenetre|ecran|affichage|ca|resultat))?\b/g,
  /\b(?:ne |sans )?rien (?:montrer|afficher|ouvrir)\b/g,
  /\b(?:sans|pas|aucune?) (?:dans )?(?:de |d[' ]|une? |la |le |l[' ]|aucune? )?(?:cartes?|modales?|affichage|fenetre|ecran)\b/g,
  /\b(?:(?:voice|audio|speech) only|(?:only|just) (?:by voice|out loud)|(?:oralement|a voix haute|par la voix|en audio|a l[' ]oral) (?:seulement|uniquement))\b/g
]
export function presentationScope(input:string){
  let text=norm(input).replace(/[’‘]/g,"'").replace(/[-‐‑–—\s]+/g," ").trim()
  let voice=false
  for(const rule of refusals)text=text.replace(rule,()=>{voice=true;return " voice "})
  return {voice,text:text.replace(/\b(?:but|mais) +voice\b/g,"voice").trim()}
}

// The direct adapter can focus today or tomorrow, with an optional daily
// display range. Other time units, offsets and parts of a day must not be
// reduced to their last word (for example "two days from today").
export function lookupDay(text:string,id:string,day?:number,days?:string,correction=false,previous?:number,places:string[]=[]):0|1|undefined{
  // An introductory reply marker is not an exclusion. Require a pause or
  // an explicit correction cue. "No tomorrow" by itself is still ambiguous.
  if(correction)text=text.replace(/^\s*(?:no|non)\b(?:\s*[,;:!.\u2013\u2014-]+\s*|\s+(?=i meant\b|je voulais dire\b|plutot\b|(?:today|tomorrow) instead\b|(?:demain|aujourd[ ’\x27]?hui) plutot\b))/,"")
  if(day!==undefined&&day!==0&&day!==1)return
  // Reject non-ASCII Unicode numbers/digits (e.g. Arabic-Indic ١٢/٠٥) before
  // ASCII normalization so explicit unsupported dates are never dropped.
  if(/(?![0-9])\p{N}/u.test(text))return
  // Reject non-Latin script letters outside validated place spans before
  // ASCII normalization deletes non-Latin calendar evidence.
  let scriptCheck=" "+text.replace(/[^\p{L}\p{N}]+/gu," ").trim()+" "
  for(const place of places){
    const name=norm(place).replace(/[^\p{L}\p{N}]+/gu," ").trim()
    if(!name)continue
    if(correction)scriptCheck=scriptCheck.split(" "+name+" ").join(" ")
    else for(const prep of ["in","at","a","de","pour","for","dans"]){
      scriptCheck=scriptCheck.split(" "+prep+" "+name+" ").join(" ")
    }
  }
  if(/(?![a-z])\p{L}/u.test(scriptCheck))return
  let words=text.replace(/[^a-z0-9]+/g," ").trim()
    .replace(/\bmay (i|we|you)\b/g,"$1").replace(/\bi am\b/g,"i")
    .replace(/\bsept iles\b/g,"septiles")
    .replace(/\baujourd ?hui\b/g,"aujourdhui")
    .replace(/\b(?:sunny|cloudy|clear|rainy|beautiful|nice) days\b|\bbelles? journees?\b|\bjournees? (?:ensoleillees?|nuageuses?|de pluie)\b/g," ")
  if(!words)return
  let hadStructured=false
  // "Between EUR and CAD" names a pair, while "between nine and ten"
  // specifies a time window. Only remove recognized ISO currency pairs.
  if(id.includes("rates"))words=words.replace(/\b(?:from|between|entre) ([a-z]{3}) (?:to|and|et) ([a-z]{3})\b/g,
    (phrase,a,b)=>{if(isCurrency(a)&&isCurrency(b)){hadStructured=true;return " "}return phrase})
  // Weather exposes daily extrema, never a real-time observation. Check
  // the fresh question before inheriting the previous focus.
  if(id.includes("weather")&&/\b(?:now|current\w*|presently|at (?:the|this) moment|real ?time|live|right away|instant\w*|maintenant|actuel\w*|en ce moment|a present|tout de suite|temps reel|sur le moment|ahora|actualmente|jetzt|gerade|aktuell\w*)\b/.test(words))return
  // A model hint cannot disambiguate exclusions, alternatives or a clock.
  const today=/\b(?:today|aujourdhui)\b/.test(words)
  const tomorrow=/\b(?:tomorrow|demain)\b/.test(words)
  if(today&&tomorrow||today&&day===1||tomorrow&&day===0)return
  // Never change an established day on the sole authority of a model hint.
  const focus=tomorrow?1:today?0:correction&&previous!==undefined?previous:day??previous??0
  // Air is a current reading and exchange is the latest published rate.
  // A weather component cannot add forecasting to either adapter.
  if(id!=="weather"&&(/\b(?:forecast\w*|predict\w*|outlooks?|projected|projections?|expect\w*|anticipat\w*|will|going to|prevoi\w*|prevu\w*|prevision\w*|predi\w*|attendu\w*|sera\w*|futur\w*|a venir|pronostic\w*|vorhersage\w*|prognos\w*)\b/.test(words)||day===1))return
  if((focus!==0&&focus!==1)||(id!=="weather"&&focus===1))return
  if(/\b(?:or|ou) (?:today|tomorrow|aujourdhui|demain)\b|\b(?:today|tomorrow|aujourdhui|demain) (?:or|ou)\b/.test(words))return
  if((today||tomorrow||day!==undefined)&&
     /\b(?:not|non|pas|no|ni|neither|except|excluding|unless|sauf|excepte|hors|evite|instead of|rather than|plutot que|au lieu|without|sans)\b/.test(
       words.replace(/\b(?:no|without|sans|pas d|pas de) (?:animations?|motion|mouvement|modale?|carte|card|affichage|couleur|color|sound|son)\b/g," ")))return
  if(/\b(?:between|from .{1,48} (?:to|until|through|till|til)|entre|jusqu|jusque|until|through|thru|till|til|around|quarters?|quarts?|halves|half|demi|demie|moins le|pile|sharp|a peu pres|clock|heure\w*|time slots?|plages? horaires?)\b/.test(words))return
  if(/\b(?:nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|neuf|dix|onze|douze|treize|quatorze|quinze|seize|vingt|trente|quarante|cinquante)\b/.test(words))return
  if(/\b(?:one|two|three|four|five|six|seven|eight|une|deux|trois|quatre|cinq|sept|huit) (?:to|through|past|and|a|et) (?:one|two|three|four|five|six|seven|eight|une|deux|trois|quatre|cinq|sept|huit)\b/.test(words))return
  // Localized public questions without a supported calendar grammar
  // remain with the relay, including novel offsets and compound nouns.
  if(/\b(?:calidad del aire|calidad de aire|aire|tasas?|cotizaci\w*|tipos? de cambio|divisas?|clima|tiempo|meteorologi\w*|temperatura\w*|luftqualit\w*|luftgut\w*|luftguet\w*|wechselkurs\w*|devisenkurs\w*|wahrung\w*|waehrung\w*|wetter\w*)\b/.test(words))return
  if(/\b(?:quincen\w*|bimestr\w*|trimestr\w*|cuatrimestr\w*|semestr\w*|lustros?|milenios?|temporadas?|\w*quartal\w*|\w*semester\w*|\w*jahrhundert\w*|\w*jahrtausend\w*|\w*zeitraum\w*|\w*stunden?tage\w*|\w*jahr(?:es|en|e|s)?|\w*wochen\w*|\w*monaten?)\b/.test(words))return
  if(/\b(?:en|dentro de|in|nach|binnen|innerhalb von) (?:uno?|una|unos|unas|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|varios|varias|ein(?:em|er|es|en|e)?|zwei|drei|vier|funf|sechs|sieben|acht|neun|zehn|einigen|mehreren)\b/.test(words))return
  // The direct calendar only understands French and English. Keep other
  // languages' dates, forecasts and time windows out of the current adapter.
  if(/\b(?:proxim\w*|siguient\w*|pasad\w*|anterior\w*|futur\w*|venider\w*|dentro de|despues|antes|luego|pronto|sera|habra|pronostic\w*|prevision\w*|dias?|seman\w*|mes|meses|anos?|decadas?|siglos?|horas?|minutos?|segundos?|mediodia|medianoche|mananas?|tardes?|noches?|verano|invierno|primavera|otono|enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)\b/.test(words))return
  if(/\b(?:n(?:a|ae)chst\w*|kommend\w*|letzt\w*|vorig\w*|folgend\w*|zukunft\w*|kunftig\w*|bald|spater|spaeter|wird|werden|prognos\w*|vorhersag\w*|\w*(?:woche|wochen|monat|monate|monaten|jahr|jahre|jahren|jahrzehnt\w*|stunde|stunden|minute|minuten|sekunde|sekunden|morgen|abend|nacht|mittag|wochenende)|tag|tage|tagen|(?:feier|wochen|werk|urlaubs|geburts|jahres|vor|folge|stich|sams|sonn|mon|diens|donners|frei|nachmit|vormit|mit|sonnen|regen|schnee)tag(?:e|en|es|s)?|fruhling|sommer|herbst|winter|januar|februar|marz|maerz|april|mai|juni|juli|august|september|oktober|november|dezember)\b/.test(words))return
  if(/\b(?:hoy|manana|pasado manana|ayer|noche|tarde|lunes|martes|miercoles|jueves|viernes|sabado|domingo|heute|morgen|ubermorgen|gestern|abend|nacht|montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag)\b/.test(words))return
  // Accept only an actual display range, tied to the requested card length.
  // In particular, "in 2 days" and "2 days from today" are never ranges.
  if(id==="weather"&&days&&/^[1-7]$/.test(days)){
    const en=["","one","two","three","four","five","six","seven"][Number(days)]
    const fr=["","un","deux","trois","quatre","cinq","six","sept"][Number(days)]
    const count="(?:"+days+"|"+en+"|"+fr+")"
    words=words.replace(new RegExp("\\b(?:(?:for|over) (?:the )?(?:next )?"+count+" days?|"+count+" day forecast|(?:sur|pour) (?:les )?"+count+" (?:prochains? )?jours?)\\b","g"),()=>{hadStructured=true;return " "})
  }
  // Count words left after removing verified ranges may indicate a clock,
  // even if "at" or an endpoint was dropped during transcription.
  if(/\b(?:two|three|four|five|six|seven|eight|deux|trois|quatre|cinq|sept|huit|one (?:to|past)|(?:from|at|by|vers) (?:one|une)|a une(?:$| (?:pile|precise|exactement)))\b/.test(words))return
  if(/\b(?:from (?:now|today|tomorrow)|a (?:partir|compter) de|a (?:partir|compter) d|before|after|plus (?:one|two|three|four|five|six|seven|un|deux|trois|quatre|cinq|sept)|avant|apres|apresdemain|overmorrow|surlendemain|lendemain|hier|yesterday|ago|later|earlier|next|last|following|prochain\w*|suivant\w*|dernier\w*|a venir|d ici|plus tard|plus tot|veilles?|passees?|futures?|precedent\w*)\b/.test(words))return
  if(/\b(?:in|within|after|during|dans|sous|pendant|d ici|en) (?:a|an|one|un|une|quelques|several|many|plusieurs|a few|une? demi)\b/.test(words))return
  if(/\b(?:decades?|decennies?|centur(?:y|ies)|siecles?|millenni\w*|millenaires?|trimestres?|quarters?|semestres?|quinquenna\w*|lustres?|generations?|seasons?|saisons?|eventually|someday|bientot|prochainement|soon|long term|long terme)\b/.test(words))return
  if(/\b(?:days?|jours?|journees?|weeks?|week ?ends?|fortnights?|semaines?|quinzaines?|months?|mois|years?|annees?|ans|un an|cet an|par an|hours?|hrs?|heures?|minutes?|min|seconds?|secondes?|hourly|h|am|pm|a m|p m|o clock|oclock)\b/.test(words))return
  if(/\b(?:tonight|overnight|mornings?|afternoons?|evenings?|nights?|daytime|nighttime|noon|midday|midnight|dinnertime|lunchtime|breakfast|sunup|sundown|daybreak|lunch|dejeuner|diner|souper|dawn|dusk|sunrise|sunset|twilight|early|late|bedtime|matins?|matinees?|midi|minuit|soirs?|soirees?|nuits?|nocturne|aube|aurore|crepuscule|lever|coucher|tard|tot)\b/.test(words))return
  if(/\b(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|monday|tuesday|wednesday|thursday|friday|saturday|sunday|lun|mar|mer|jeu|ven|sam|dim|tues?|wed|thur?s?|fri|sat|(?:on|next|this|for) (?:mon|sun))\b/.test(words))return
  if(/\b(?:jan(?:v|uary|vier)?|fev(?:r|rier)?|feb(?:ruary)?|mars|march|avr(?:il)?|apr(?:il)?|mai|may|juin|jun(?:e)?|juil(?:let)?|jul(?:y)?|aout|aug(?:ust)?|sept?(?:embre|ember)?|oct(?:obre|ober)?|nov(?:embre|ember)?|dec(?:embre|ember)?)\b/.test(words))return
  if(/\b(?:christmas|noel|easter|paques|halloween|thanksgiving|new year|nouvel an|ferie|holiday|spring|summer|autumn|fall|winter|printemps|ete|automne|hiver)\b/.test(words))return
  // Dates, clock readings, numerical offsets and ordinal days. The protocol
  // and its numeric flags have already been removed from this text.
  if(/\d/.test(words)||/\b(?:at|by|a|vers|entre|around|past|for the|le) (?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|first|second|third|fourth|fifth|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|onze|douze|premier|deuxieme)\b/.test(words))return
  if(/\b(?:passover|yom kippur|school break|vacances scolaires|upcoming|holidays?|festivals?|vacations?|vacances|fetes?|feries?|toussaint|saint valentin|saint jean|saint patrick|st patrick|paques|pentecote|ascension|assomption|reveillon|thanksgiving|halloween|valentine\w*|boxing day|ramadan|hanoukka|hanukkah|diwali|advent|birthday|anniversary|anniversaire)\b/.test(words))return
  // Every initial direct lookup requires positive calendar evidence. Unknown calendar words
  // must not silently become today. The relay retains the complete question.
  // Corrections have a separate closed grammar for location and pair edits.
  if(!correction){
    let rest=" "+words+" "
    for(const place of places){
      const name=norm(place).replace(/[^a-z0-9]+/g," ").trim().replace(/\bsept iles\b/g,"septiles")
      if(!name)continue
      for(const prep of ["in","at","a","de","pour","for","dans"]){
        rest=rest.replace(" "+prep+" "+name+" "," ")
      }
    }
    const weatherWord=/^(?:tomorrow|demain|forecast|forecasts|previsions?|temps|fera|fait|il|will|be|like|i|can|could|you|we|see|give|tell|check|verifie|voir|peux|tu|m|afficher|me|montrer|anime|animer|animate|soleil|nuages?|sunny|cloudy|rain|pluie|snow|neige|more|stronger|intense|davantage|plus|prononce\w*|fortes?|actualise\w*|refresh|application|it|couleurs?|colors?|animated|animee?|au|aux|maximum|minimum|high|low|max|min|daily|journaliere?)$/
    const allowedCurrent=/^(?:air|quality|qualite|aqi|iqa|indice|index|de|du|des|l|la|le|les|d|weather|meteo|temperature|taux|change|exchange|rates?|currency|currencies|devises?|convert|convertir|convertis|dollars?|euros?|canadiens?|canadian|us|and|et|from|to|en|a|vers|entre|between|for|pour|in|dans|the|of|is|what|s|whats|how|much|quel|quelle|quels|quelles|est|sont|donne|moi|please|merci|today|aujourdhui|now|maintenant|current|currently|latest|actuel|actuelle|actuels|actuelles|derniers?|disponibles?|show|display|affiche|montre|me|on|sur|screen|ecran|browser|navigateur|voice|voix|only|seulement|card|carte|modal|modale|with|avec|without|sans|animations?|static|statique|un|une|an)$/
    const meaningful=/^(?:today|aujourdhui|tomorrow|demain|weather|meteo|temperature|forecast|forecasts|previsions?|temps|air|aqi|iqa|qualite|quality|rates?|taux|change|exchange|currency|currencies|devises?|convert|convertir|convertis|dollars?|euros?|anime|animer|animate|animated|animee?|animations?|soleil|nuages?|sunny|cloudy|rain|pluie|snow|neige|davantage|stronger|intense|actualise\w*|refresh|affiche|afficher|montre|montrer|show|display|modale?|carte|card|static|statique)$/
    const tokens=rest.trim().split(/ +/).filter(Boolean)
    if(!hadStructured&&!tokens.some(w=>meaningful.test(w)||id.includes("rates")&&isCurrency(w)))return
    if(tokens.some(w=>!allowedCurrent.test(w)&&!(id==="weather"&&weatherWord.test(w))&&!(id.includes("rates")&&isCurrency(w))))return
  }
  return focus
}
export const correctionWords=(s:string)=>norm(s).replace(/['’]/g,"").replace(/[^a-z0-9]+/g," ").trim()

type Pair={base?:string,quote?:string}
type RateEdit={pair:Pair,remaining:string,changed:boolean}
const sourceLabel=/^(?:base|source|depart|origine|initiale?|premiere?|first)$/
const named=/\b(?:(?:change|switch|replace|set|remplace|modifie|mets|passe|changer|remplacer) )?(?:(?:the|la|le|ma) )?(?:devise (?:de |d )?)?(base|source|depart|origine|initiale?|premiere?|first|quote|target|counter|destination|cible|arrivee|finale?|seconde?|deuxieme)(?: currency| devise)?(?: (?:from|de) ([a-z]{3}))?(?: to| for| with| by| a| en| par| pour| vers)? ([a-z]{3})\b/
const replacement=/\b(?:change|switch|replace|swap|remplace|modifie|troque|passe|changer|remplacer|substitue) (?:le |la |the |les )?([a-z]{3}) (?:to|for|with|by|a|en|par|pour|vers|contre) (?:le |la |the |les )?([a-z]{3})\b/
const instead=/\b([a-z]{3}) (?:instead of|rather than|au lieu de|plutot que) ([a-z]{3})\b/
const ordered=/\b(?:from |de |convert |convertis |convertir )?([a-z]{3}) (?:to|into|vers|en|a) ([a-z]{3})\b/
function rateWords(text:string){
  return correctionWords(text.replace(/\b([a-z]{3})\s*(?:\/|→|->|\|)\s*([a-z]{3})\b/g,"$1 to $2"))
    .replace(/\b(?:us dollars?|dollars? americains?)\b/g,"usd")
    .replace(/\b(?:canadian dollars?|dollars? canadiens?)\b/g,"cad")
    .replace(/\b(?:pounds? sterling|livres? sterling)\b/g,"gbp")
    .replace(/\beuros?\b/g,"eur")
}
function isCurrency(s:string){
  if(s.length!==3)return false
  currencyNames??=new Set(Intl.supportedValuesOf("currency"))
  return currencyNames.has(s.toUpperCase())
}
export function currencyCorrection(heard:string){
  const words=rateWords(norm(heard))
  const edit=replacement.exec(words)??instead.exec(words)
  if(edit)return isCurrency(edit[1]!)&&isCurrency(edit[2]!)
  const side=named.exec(words)
  return !!side&&isCurrency(side[3]!)
}
function displayOnly(words:string){
  return words.split(" ").every(w=>/^(same|meme|memes|devises?|currenc(?:y|ies)|paire?|pairs|rates?|taux|de|change|exchange|show|display|me|affiche|montre|only|just|seulement|uniquement|en|a|the|le|la|les|dans|in|on|sur|un|une|l|ecran|voice|voix|browser|navigateur|modale?|carte|card|plutot|instead|with|without|avec|sans|colors?|couleurs?|animations?|motion|statique|static)$/.test(w))&&
    /\b(?:same|meme|memes|show|display|affiche|montre|voice|voix|browser|navigateur|modale?|carte|card|colors?|couleurs?|animations?|motion|statique|static)\b/.test(words)
}
// Resolve the spoken edit independently, then compare it with the supplied
// slots. Return the unconsumed location/date clause for a combined lookup.
export function resolveRates(text:string,old:Pair,base?:string,quote?:string,combined=false):RateEdit|undefined{
  const words=rateWords(text)
  const next={base:base??old.base,quote:quote??old.quote}
  const unchanged=next.base===old.base&&next.quote===old.quote
  const codes=words.split(" ").filter(isCurrency)
  if(!codes.length){
    const rateCue=/\b(?:base|source|depart|origine|target|quote|cible|arrivee|devises?|currenc(?:y|ies)|dollars?|pounds?|yen|francs?|swap|invert|inverse|reverse|flip|intervertis)\b/.test(words)
    if(unchanged&&(displayOnly(words)||combined&&!rateCue))return {pair:next,remaining:words,changed:false}
    return
  }
  if(unchanged||codes.length>2||next.base&&next.base===next.quote)return
  if(/\b(?:refus\w*|reject\w*|declin\w*|avoid\w*|cancel\w*|annul\w*|interdi\w*|evit\w*|oppos\w*|stop|not|don ?t|doesn ?t|didn ?t|won ?t|can ?t|cannot|never|no|pas|jamais|aucun|aucune|neither|ni|except|sauf|or|ou)\b/.test(words))return
  function accept(m:RegExpExecArray,expected:Pair):RateEdit|undefined{
    if(expected.base!==next.base||expected.quote!==next.quote)return
    const remaining=words.replace(m[0]," ").trim().replace(/ +/g," ")
    // Unknown wording cannot authorize a replacement. Combined requests
    // additionally validate the unconsumed clause as a location edit.
    if(!combined&&remaining&&!/^(?:(?:please|merci|i meant|je voulais dire|plutot|instead|now|maintenant|for the exchange rate|pour le taux de change|in the browser|dans la modale|voice only|en voix)(?: |$))+$/.test(remaining))return
    if(remaining.split(" ").some(isCurrency)||/\b(?:change|replace|swap|remplace|source|base|cible|quote|target|depart|arrivee|instead of|plutot que|au lieu de)\b/.test(remaining))return
    return {pair:next,remaining,changed:true}
  }
  function update(m:RegExpExecArray,side:"base"|"quote",prior:string|undefined,value:string){
    if(!isCurrency(value)||prior&&old[side]!==prior.toUpperCase())return
    return accept(m,{base:old.base,quote:old.quote,[side]:value.toUpperCase()})
  }
  const side=named.exec(words)
  if(side)return update(side,sourceLabel.test(side[1]!)?"base":"quote",side[2],side[3]!)
  // "Change CAD to USD" replaces CAD on its existing side, whereas
  // "CAD to USD" is a new ordered pair. Do not fall through on ambiguity.
  const forward=replacement.exec(words),edit=forward??instead.exec(words)
  if(edit){
    const before=edit[forward?1:2]!.toUpperCase(),after=edit[forward?2:1]!
    if((old.base===before)===(old.quote===before))return
    return update(edit,old.base===before?"base":"quote",before,after)
  }
  if(/\b(?:change|swap|replace|substitute|switch|remplace\w*|modifie\w*|echang\w*|instead of|rather than|au lieu de|plutot que)\b/.test(words))return
  const pair=ordered.exec(words)
  if(pair&&isCurrency(pair[1]!)&&isCurrency(pair[2]!))
    return accept(pair,{base:pair[1]!.toUpperCase(),quote:pair[2]!.toUpperCase()})
  const direction=/^(from|depuis|to|vers) ([a-z]{3})(?: instead| plutot)?$/.exec(words)
  if(direction)return update(direction,/^(?:from|depuis)$/.test(direction[1]!)?"base":"quote",undefined,direction[2]!)
}
