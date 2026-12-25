// Shared by the owner-only page server and the React modal. No model-provided UI.
export type Card={title:string,source:string,rows:string[],color:boolean,motion:boolean,weather?:Forecast,calculation?:{value:number,unit:string}}

export function publicText(value:unknown,limit=150):value is string{
  if(typeof value!=="string"||!value.trim()||value.length>limit)return false
  return !/need_params/i.test(value)&&!protectedContent(value)
}
// The UI and transcription can use any of the four supported languages.
// Keep the check independent of the selected language, also for mixed speech.
function localizedPrivate(words:string){
  if(/\b(?:contrasenas?|contrasenyas?|claves?|codigos?|credenciales?|usuario|autenticacion|autentificacion|verificacion|confirmacion|iniciar sesion|inicio de sesion|acceso privado|doble factor|dos pasos|dos factores|frase semilla|frase de recuperacion|semilla de recuperacion|llave (?:privada|de acceso|de seguridad)|datos (?:personales|bancarios)|numero de (?:cuenta|tarjeta|telefono|seguridad social|identificacion)|tarjeta de (?:credito|debito)|pasaporte|dni|nif|nie|curp|nombre completo|apellidos?|me llamo|fecha de nacimiento|correo electronico|telefono|domicilio|direccion (?:postal|personal|privada))\b/.test(words))return true
  if(/\b[a-z0-9]*(?:passwort(?:er)?|passwoerter|kennwort(?:er)?|kennwoerter|passphrase|passcode|schlussel|schluessel|zugangsdaten|anmeldedaten|geheimzahl|geheimnis|benutzername|nutzernamen?|losungswort|sicherheitscode|einmalcode|zugangscode|bestatigungscode|bestatigung|prufcode|anmeldecode|zahlencode|verifizierungscode|verifikation|authentifizierung|authentifikation|wiederherstellungs\w+|telefonnummer|rufnummer|handynummer|kontonummer|bankverbindung|kreditkarte\w*|versicherung\w*|ausweis\w*|reisepass\w*|steuerid|geburtsdatum|geburtsort|anschrift|wohnadresse|postadresse|mailadresse|vorname|nachname|familienname)\b/.test(words))return true
  if(/\b(?:zwei (?:faktor|schritt|stufen)|einmal passwort|mein name|ich heisse|vollstandige[rsn]? name|personliche daten|kredit karte|steuer id|geheime phrase|tan|mtan|itan|seed phrase)\b/.test(words))return true
  if(/\b(?:mi|mis|tu|tus|su|sus|nuestro|nuestra)\s+(?:\w+ ){0,5}(?:es|son|nombre|correo|cuenta|direccion|movil|celular|identidad|tarjeta)\b/.test(words))return true
  return /\b(?:mein|dein|sein|ihr|unser)(?:e|er|en|em|es)?\s+(?:\w+ ){0,5}(?:ist|sind|name|konto|code|adresse|telefon|handy|identitat)\b/.test(words)
}
const spokenDigit="(?:zero|oh|one|two|three|four|five|six|seven|eight|nine|un|une|deux|trois|quatre|cinq|sept|huit|neuf|cero|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|null|eins|ein|zwei|zwo|drei|vier|funf|fuenf|sechs|sieben|acht|neun|[0-9])"
const adjacentDigits=new RegExp("\\b"+spokenDigit+" "+spokenDigit+"\\b")
const dictatedDigits=new RegExp("\\b(?:"+spokenDigit+" ){3}"+spokenDigit+"\\b")
// A phone number can be dictated in groups ("douze", "thirty-four")
// or as individual digits. A contact cue plus either form is sufficient.
const numberWords=new Set(("zero oh one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty thirty forty fifty sixty seventy eighty ninety hundred thousand double triple "+
  "un une deux trois quatre cinq sept huit neuf dix onze douze treize quatorze quinze seize vingt trente quarante cinquante soixante septante huitante nonante cent mille "+
  "cero uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciseis diecisiete dieciocho diecinueve veinte treinta cuarenta cincuenta sesenta setenta ochenta noventa cien mil "+
  "null ein eins zwei zwo drei vier funf fuenf sechs sieben acht neun zehn elf zwolf zwoelf zwanzig dreissig vierzig funfzig sechzig siebzig achtzig neunzig hundert tausend").split(" "))
function spokenNumbers(words:string){
  let span=0,highest=0
  for(const w of words.split(" ")){
    if(numberWords.has(w)||/^(?:\d+|veinti[a-z]+|[a-z]+(?:zehn|zig|ssig|hundert|tausend))$/.test(w)){
      highest=Math.max(highest,++span)
    }else if(!/^(?:and|et|und|y)$/.test(w))span=0
  }
  return highest
}
// Remove measurements only after checking contact cues. An explicit unit
// is required and a measurement cannot start inside a dotted digit group.
const temperature=/(?<![\d.,])(?:[+−-]?\d{1,2}(?:[.,]\d{1,2})?\s*(?:°\s*[cf])?\s*(?:to|a|–|—|-|−|\/)\s*)?[+−-]?\d{1,2}(?:[.,]\d{1,2})?\s*(?:°\s*[cf]|(?:degrees?|degres?)(?:\s+(?:celsius|fahrenheit))?)\b/g
function disclosedNumber(words:string,text:string){
  // An unspaced local dialling format is ambiguous. Keep it private even
  // though a hyphen can also indicate subtraction.
  if(/^\d{3,4}-\d{4}$/.test(text))return true
  // Only the complete numeric grammar is exempt from grouping heuristics.
  // Prefixing a disclosure with "calc" must not be enough to exempt it.
  if(/^\d{1,6}(?:[.,]\d{1,3})? *[+−×÷*/-] *\d{1,6}(?:[.,]\d{1,3})?$/.test(text))return false
  const chain=/^calc ((?:plus|moins|fois|sur|taux)(?:-(?:plus|moins|fois|sur|taux)){0,2}) ((?:\d{1,6}(?:[.,]\d{1,3})?:){1,3}\d{1,6}(?:[.,]\d{1,3})?)$/.exec(text)
  if(chain&&chain[1]!.split("-").length+1===chain[2]!.split(":").length)return false
  const contact=/\b(?:numeros?|num|numbers?|nummer\w*|telefono\w*|telephone\w*|compose\w*|composer|landline|hotline|whats ?app|messag\w*|sms|texto|fixed line|ligne fixe|ligne directe|au bout du fil|cellphone|phonebook|call(?:ed|ing|s)?|reach(?:able|ed|ing)?|text(?:ed|ing|s)?|contact\w*|dial(?:s|ed|led|ing|ling)?|ring|whatsapp|phone\w*|mobile|cell|tel|fax|appel\w*|rappel\w*|joind\w*|joign\w*|joins?|joint|telephone\w*|cellulaire|portable|llam\w*|marca\w*|ruf\w*|anrufen|telefon\w*|handy)\b/.test(words)
  if(contact&&(/\p{Nd}/u.test(text)||spokenNumbers(words)>0||
     /\b(?:me|moi|nous|us|at|au|numero|number|nummer|mich|unter|al)\b/.test(words)))return true
  // Exclude whole ISO calendar dates, not all text containing a date. No
  // punctuation or grouping convention is assumed for the remaining digits.
  const body=text.replace(temperature," temperature ").replace(/\b(?:19|20)\d{2}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])(?:t(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?z?)?\b/g," ")
  // Keep the sequence intact across transitions from digits to words.
  // Ignore structured calendar stamps and the card's presentation flags.
  const sequence=body.replace(/^card (?:weather|air|rates|news) (?:use|save|once) [1-7-][01-][01-] /,"").replace(/[^a-z0-9]+/g," ").trim()
  if(dictatedDigits.test(sequence)||spokenNumbers(sequence)>=4)return true
  for(const m of body.matchAll(/(?:\+\s*)?\(?\p{Nd}(?:[\s().\u2010-\u2015-]*\p{Nd})+/gu)){
    const count=m[0].replace(/[^\p{Nd}]/gu,"").length
    if(count>=7&&(count>=9||/[+()\s\u2010-\u2015-]/.test(m[0])||(m[0].match(/\./g)?.length??0)>1))return true
  }
  return false
}
// Match categories across the whole utterance. A qualifier, model name or
// punctuation between "my", "wireless" and "key" must not bypass the rule.
function privateFields(words:string,text:string){
  const personal=/\b(?:my|mine|your|yours|our|ours|his|her|their|mon|ma|mes|ton|ta|tes|son|sa|ses|votre|vos|notre|nos|leur|leurs)\b/.test(words)
  const assigned=/[:=]|\b(?:is|are|was|equals?|reads?|consists? of|est|sont|vaut|voici|voila|contient|correspond a|se compose de|c est|cest)\b/.test(text)
  // Private assertions can contain unfamiliar labels. Ordinary voice slots are
  // passed as values, never as personal records or open-ended field assignments.
  if(personal){
    const labels=/\b(?:my|our|your|mon|ma|mes|notre|nos|tes|ton|ta|vos|votre)\s+([\p{L}\p{M}\p{N} '’._‑-]{1,80}?)(?:\s+(?:is|are|est|sont|vaut)\b|[:=])/gu
    for(const match of text.matchAll(labels))if(!/^(?:city|ville|country|pays|region|province|devise|currency|language|langue)$/.test(match[1]!.trim()))return true
  }
  if(/\b(?:full|legal|first|last|given|family|maiden|middle|birth|real|complete|sur) ?names?\b|\b(?:nom(?:s)? (?:et prenoms?|complets?|legaux|legal|de (?:famille|naissance|jeune fille))|prenoms?|je m appelle|je me nomme|my name s|i am called)\b/.test(words))return true
  if((personal||assigned)&&/\b(?:names?|noms?|named|address(?:es)?|adresses?|coordinates|coordonnees|residence|domicile|birthdays?|naissance|anniversaire|e ?mails?|courriels?|phone|mobile|cell(?:phone)?|telephone|portable|banking|bancaires?|medical|medicaux|dossier|licen[cs]e|registration|matricule|signature|fingerprints?|empreintes?|identity|identite|identification|ids?|identifiers?|passport|passeport)\b/.test(words))return true
  if(/\b(?:i live at|i reside at|j habite au|je vis au|born on|ne le|nee le|numero de dossier|license plate|plaque d immatriculation|student number|employee number|patient number|member number|medical record|national id|numero de securite|social security|personal identification)\b/.test(words))return true
  const network=/\b(?:wi ?fi|wlan|wireless|network|reseaux?|ssid|hotspot|router|routeur|modem|internet|wpa[23]?|wep|vpn|ethernet|bluetooth|pairing|jumelage|appariement)\b/.test(words)
  const credential=/\b(?:keys?|cles?|clefs?|codes?|pins?|nips?|seeds?|graines?|semences?|phrases?|mnemon\w*|mots?|words?|pass\w*|logins?|credentials?|identifiants?|tokens?|jetons?|psk|certificat\w*|chaines?|strings?|liens?|links?|qr|combinaisons?|combinations?)\b/.test(words)
  const protectedContext=/\b(?:recovery|recover|restore|restoration|backup|rescue|unlock|wallet|vault|private|confidential|master|security|access|encryption|signing|authentication|decryption|emergency|temporary|shared|ssh|pgp|gpg|api|oauth|cloud|database|license|licence|product|door|alarm|lock|safe|garage|entry|reset|portefeuille|coffre|confidentiel\w*|personnel\w*|prive\w*|recuperation|sauvegarde|restauration|chiffrement|dechiffrement|maitre|securite|acces|authentification|connexion|secours|temporaire|deverrouillage|serrure|alarme|porte|entree)\b/.test(words)
  if(credential&&(network||protectedContext))return true
  if(/\b(?:keys?|cles?|clefs?|codes?|seeds?|graines?|combinaisons?|combinations?)\b/.test(words)&&(personal||assigned))return true
  if(/\b(?:psk|backup seeds?|recovery seeds?|seed words?|seed phrases?|mnemonics?|mnemoniques?|seedphrases?|walletseeds?|recoveryseeds?|passphrases?|pre shared keys?|preshared keys?|phrases? de secours|graines? de recuperation|security answers?|questions? secretes?|session cookies?|cookies? de session|connection strings?|chaines? de connexion|client secrets?|privatekeys?|wifi(?:key|pass)|digicodes?)\b/.test(words))return true
  if(network&&/\b(?:psk|pwd|ssid|pass|secrets?|wpa[23]?|wep|identification)\b/.test(words))return true
  if(/\b(?:debit|credit|bank|card|compte|bancaire|paiement|payment|carte bancaire|wallet|portefeuille)\b/.test(words)&&
    /\b(?:expir\w*|valid thru|routing|sort code|titulaire|cryptogramme|iban|swift|account id|account no|cardholder|numero|digits|chiffres)\b/.test(words))return true
  return false
}
// Public lookups cannot carry explicitly restricted disclosures or private
// financial and medical records, even without a value or an account number.
function restrictedDisclosure(words:string){
  // Credential labels alone are enough, even without an assignment, a
  // verification verb or digits. Include spelled and hyphenated labels.
  if(/\b(?:c ?o ?d ?e|pass ?code|pass ?key|k ?e ?y|c ?l ?e ?f?|cipher|credential|access ?code|security ?code|auth ?code|unlock ?code|digicode|passphrase|p ?i ?n|o ?t ?p|token|jeton|password|identifiant)s?\b/.test(words))return true
  if(/\b(?:confidenti\w*|confidenci\w*|vertraulich\w*|geheim\w*|private\w*|prive\w*|privad\w*|privat\w*|sensitive|sensibles?|restricted|classified|secret\w*|strictement personnel\w*|donnees? personnelles?|personal (?:details|data|information)|do not (?:share|disclose|repeat)|ne (?:pas |jamais )?(?:divulgue\w*|partage\w*|repete\w*)|entre nous|keep (?:this|it) between us)\b/.test(words))return true
  if(/\b(?:balances?|soldes?|saldos?|kontostand\w*|guthaben|salary|salaries|salaire\w*|salario\w*|gehalt|revenus?|income|einkommen|paychecks?|payroll|payslips?|fiches? de paie|patrimoine|net worth|credit limit|limite de credit|debt\w*|dettes?|account statement|releve de compte|compte courant|checking account|savings account|diagnos\w*|prescriptions?|medical (?:history|results?|condition)|dossier medical|resultats? medicaux)\b/.test(words))return true
  if(/\b(?:enter|type|input|paste|submit|saisis\w*|tape\w*|recopi\w*|colle\w*|introdui\w*)\b/.test(words)&&
    /\b(?:to (?:continue|proceed|complete|finish)|pour (?:continuer|poursuivre|terminer)|letters?|lettres?|digits?|chiffres?|combinaison|combination|sequence|characters?|caracteres?)\b/.test(words))return true
  // An imperative can carry a purely alphabetic value. Only keep verification
  // verbs that directly introduce a public data request, never a value.
  const prompt=words.replace(/\b(?:verify|verifie|verifiez|verifier|validate|valide|validez|validar|verifica|verificar) (?:the |la |le |les |el |los |las )?(?:weather|forecast|meteo|previsions?|temperature|qualite de l air|air quality|exchange rates?|taux de change)\b/g," ")
  if(/\b(?:verify|verifying|verifie|verifiez|verifier|verifions|authenticate|authentifier|validate|validating|valider|validez|verifica\w*|validar|verifizier\w*|bestatig\w*)\b/.test(prompt))return true
  return /\b(?:use|enter|type|submit|provide|input|send|copy|paste|dial|saisis\w*|entre\w*|utilis\w*|tape\w*|envoi\w*|recopi\w*)\b/.test(words)&&
    /\b(?:verif\w*|valid\w*|secure\w*|securis\w*|approve\w*|approb\w*|confirme\w*|unlock\w*|autorise\w*|authoriz\w*|activat\w*|acces\w*|authent\w*)\b/.test(words)
}
export function protectedContent(value:string){
  const text=value.normalize("NFKD").replace(/[\u0300-\u036f\u200b-\u200f\ufeff]/g,"").toLowerCase().replace(/ß/g,"ss")
  // The protocol's presentation flags are not part of the spoken content.
  const words=text.replace(/^card (?:weather|air|rates|news) (?:use|save|once) [1-7-][01-][01-] /,"").replace(/[^a-z0-9]+/g," ").trim()
  if(/(?:<\/?[a-z][^>]*>|[\x00-\x08\x0b\x0c\x0e-\x1f]|open-bot:\/\/|ob-ask|sk-[\w-]{8}|-----begin .*private key)/.test(text))return true
  // Reject credential-entry prompts even when the value has no digits,
  // the purpose is implicit, or login verbs are separated by adverbs.
  if(/\b(?:enter|paste|input|type|submit|saisis\w*|saisie|recopi\w*|collez?|tapez?|introduc\w*|ingres\w*|escrib\w*|pega\w*|eing\w*ben|eintipp\w*|gib .+ ein|geben .+ ein)\b/.test(words))return true
  if(/\b(?:(?:re ?)?(?:log(?:g(?:ed|ing))?|sign(?:ed|ing)?|logs|signs) (?:\w+ )*(?:in|into|on|onto|up|ein)|session|sesion|desbloqu\w*|destrav\w*|acced\w*|accesos?|autentic\w*|anmeld\w*|einlogg\w*|entsperr\w*|freischalt\w*|anmelde\w*|zugang\w*|reconnect\w*|reconnexion\w*)\b/.test(words))return true
  // An access instruction is sensitive regardless of the object named.
  // Check the action and means in either order, even across modifiers.
  const accessAction=/\b(?:access\w*|acces|acced\w*|acces\w*|entrar|entra|ouvrir|ouvre\w*|ouvr\w*|open(?:s|ed|ing)?|abr(?:ir|e|es|en|id|iendo|io|a|an)?|offne\w*|oeffne\w*|zugreif\w*|betret\w*|get (?:in|into|inside)|gain entry|let .+ in|entrer|penetre\w*|rentre\w*|disarm\w*|desarm\w*|deactivat\w*|desactiv\w*|connect\w*|conect\w*|verbind\w*|join(?:s|ed|ing)?|rejoin\w*|pair(?:s|ed|ing)?|jumel\w*|appari\w*|einwahl\w*|einwaehl\w*|beitret\w*|tritt|unir\w*|unet\w*)\b/
  const means=/\b(?:with|using|use|via|by|through|avec|a l aide|au moyen|grace|utilis\w*|par|con|usando|usa\w*|utiliz\w*|mediante|mit|durch|per|uber|ueber|nutz\w*|benutz\w*|verwende\w*)\b/
  const instruction=words.replace(/\bopen ?(?:meteo|bot)\b/g," ")
  if(accessAction.test(instruction)&&means.test(instruction))return true
  if(/\b(?:padlocks?|locks?|locked|lockbox\w*|lockers?|cadenas|serrures?|verrous?|candados?|cerraduras?|vorhangeschloss\w*|schlosser|schloesser|(?:the|a|my|your) safe|vaults?|coffres?|keypads?|digicodes?|passphrases?)\b/.test(words))return true
  if(/\b(?:laptops?|notebooks?|computers?|desktops?|ordinateurs?|portables?|tablets?|tablettes?|phones?|smartphones?|mobiles?|dispositivos?|ordenador\w*|rechner|tresor\w*|doors?|gates?|portes?|puertas?|turen?|tueren?|garages?|alarms?|alarmes?|wi ?fi|wlan|wireless|networks?|reseaux?|ssid|hotspot|router|routeur|modem|vpn|proxy|ssh|rdp|sftp|ftp|smb|intranet|ethernet|bluetooth|servers?|serveurs?)\b/.test(words)&&(means.test(words)||accessAction.test(words)))return true
  // Protect device access and unlocking independently of the inflection,
  // separable prefix, device name, language and credential format.
  if(/\b(?:\w*(?:sperr|schliess|schloss|schluessel|entriegel|verriegel|entsicher|freigab|freigeb|freischalt|aufschalt|authentifiz)\w*|(?:auf|ab|ein|aus|frei)schalt\w*|(?:de|re)?verrou\w*|(?:des|un|de)blo[qc]\w*|unloc\w*|access (?:my|your|this|the) (?:device|phone|tablet|computer|profile|account)|(?:ouvrir|ouvre|ouvrez|open|offne\w*|oeffne\w*|abrir|abre) (?:le |la |l |my |your |the |el |das |dein |mein )?(?:appareil|compte|device|phone|account|gerat|geraet|konto|dispositivo|cuenta))\b/.test(words))return true
  if(/\b(?:gerat|geraet|handy|konto|zugang|appareil|telephone|compte|dispositivo|cuenta|device|phone|account)\b/.test(words)&&
     /\b(?:mit|durch|per|avec|grace a|using|with|via|con|mediante)\b/.test(words))return true
  // German separable verbs can surround the entire credential clause.
  if(/\b(?:meld\w*|logg?\w*|wahl\w*|waehl\w*|schalt\w*|gib|geb\w*|trag\w*|tipp\w*|fug\w*|fueg\w*)\b.*\b(?:an|ein|frei)\b/.test(words))return true
  if(/\b(?:anmelden|anmeldung|anzumelden|einzuloggen|einzugeben|einzutragen|freizuschalten|authentifiz\w*|bestatig\w*|bestaetig\w*|verifiz\w*|legitimier\w*|kennungen?|einmalig\w*|einwahl|anmelde\w*|identifi\w*|logu\w*|logue\w*|conect\w*|registrars\w*|verific\w*|desbloque\w*)\b/.test(words))return true
  if(restrictedDisclosure(words)||localizedPrivate(words)||disclosedNumber(words,text)||privateFields(words,text))return true
  // Protect the field itself. A value can be alphabetic, alphanumeric,
  // transcribed in groups or separated from its label by punctuation.
  // Keep public requests with verbs like "vérifie la météo" admissible.
  if(/\b(?:verifications?|validations?|authentications?|authentifications?|confirmations?|verificacion(?:es)?|validacion(?:es)?|verifizierung\w*|bestatigung\w*|prufkennzeichen|kennzahlen?|authenticator|challenges? codes?|security (?:answer|question|check|phrase)|recovery|recuperation|reinitialisation|reset|otp|pin|nip|passcodes?)\b/.test(words))return true
  if(/\b(?:codes?|verify|verifie\w*|validate|valide\w*|authenticate|authentifie\w*|pass|keys?|cles?|clefs?|secret\w*)\b\s*(?:[:=]|(?:is|are|est|sont|vaut|voici|avec|with|equals?|value|valeur)\b)/u.test(text))return true
  if(/\b(?:code|verify|verifie\w*|validate|valide\w*|access|acces|unlock|secure|securite|authenticate|authentifie\w*)\b/.test(words)&&
     (/\b\w*(?:[0-9][a-z]|[a-z][0-9])\w*\b/.test(words)||spokenNumbers(words)>=2))return true
  // Treat private fields as protected even without a value. Speech recognition
  // can split initials into words, remove punctuation or pluralize the label.
  if(/\b(?:m ?d ?p|p ?w ?d|p ?i ?n|n ?i ?p|o ?t ?p|t ?o ?t ?p|h ?o ?t ?p|c ?v ?[vc](?: ?2)?|j ?w ?t|pass ?word|passwds?|jeton|token|bearer|login|user ?name|identifiants?|clefs? api|cles? api|api ?(?:key|secret|token)|client secret|private key|cles? privees?|pass ?phrase|mots? ?de ?passe|access ?token|refresh ?token|api ?credential|client ?id|session ?id)s?\b/.test(words))return true
  if(/\b(?:n ?a ?s|s ?s ?n|s ?i ?n|n ?i ?f|n ?i ?r|i ?t ?i ?n|r ?a ?m ?q|d ?o ?b|passport|passeport|taxpayer id|national insurance|numero d assurance|carte vitale|carte soleil|social (?:security|insurance)|securite sociale|assurance (?:sociale|maladie)|health (?:card|insurance)|permis de conduire|driver(?: s|s)? licen[cs]e|(?:national|government|personal|tax|student) (?:id|identification|number)|id (?:card|number)|(?:carte|piece|numero) d identite|numero fiscal|identifiant fiscal|date (?:of birth|de naissance)|birth ?date)s?\b/.test(words))return true
  if(/\b(?:bank|banking|bancaires?|payment|paiement|card|account|compte|carte|routing|transit|phone|mobile|telephone|cellulaire|tax|insurance) (?:numbers?|no|details|digits|numeros?)\b/.test(words)||
    /\b(?:adresse (?:postale|personnelle|privee|de domicile|courriel|electronique|mail)|(?:home|street|postal|email|e mail|private) address|numero (?:de |du )?(?:telephone|cellulaire|mobile|transit|banque|securite sociale)|coordonnees bancaires|releve d identite bancaire|rib|iban|cryptogrammes?)\b/.test(words))return true
  if(/\b(?:my|your|our|mon|ma|mes|ton|ta|tes|votre|vos|notre|nos) (?:e ?mail|courriel|telephone|phone|cellulaire|address|adresse|identite|identification|id|cles?|clefs?|keys?|credentials?|comptes?|accounts?|numero|numbers?|code|codes)\b/.test(words))return true
  if(/\b[\w.+-]+@[\w.-]+\.[a-z]{2,}\b/.test(text)||/\b\d{3}[ .-]?(?:\d{2}[ .-]?\d{4}|\d{3}[ .-]?\d{3,4})\b/.test(text))return true
  // Block authentication contexts independently of the particular label or
  // value. Codes may be numeric, spelled out, or split by the transcription.
  if(/\b(?:debloqu\w*|debloc\w*|deverrouill\w*|unlock\w*|unblock\w*|relogin|reauth\w*|reidentifi\w*|reconnect\w*|acces au compte|sign ?(?:in|into|on|onto|up)|log ?(?:in|into|on|onto)|login|signin|auth(?:n|z|ent\w*|orization\w*|orisation\w*)?|connect\w*|connexions?|verbind\w*|access (?:your|my|the|an) account|acced\w* (?:a |au )?(?:ton |votre |mon |notre |ce |un )?compte)\b/.test(words))return true
  const verification=/\b(?:verif\w*|valid\w*|secur\w*|confirm\w*|reset|recover\w*|recuper\w*|deverrouill\w*|unlock\w*|identif\w*|activation|activat\w*|desactiv\w*|approve\w*|approb\w*|protect\w*|acces|access)\b/.test(words)
  const account=/\b(?:account\w*|comptes?|identity|identite|identifiants?|device|appareil|profil\w*|email|courriel|telephone|phone|mobile|sms|wallet|portefeuille|payment|paiement|session|transaction|banque|bank)\b/.test(words)
  if(verification&&(account||/(?:\d ?){3}/.test(words)||adjacentDigits.test(words)))return true
  if(/\b(?:(?:two|multi|second|double|2) (?:steps?|stages?|factors?|fa|etapes?|facteurs?)|(?:deux|plusieurs|2) (?:etapes?|facteurs?)|(?:multifactor|multifacteur|multi etapes?|2sv|2fa|mfa|otp|totp)|(?:verification|validation|confirmation|authentication) (?:number|value|digits?|phrase|key)|(?:valeur|chiffres?|numero) (?:de |d )?(?:verification|validation|confirmation|authentification))\b/.test(words))return true
  if(/\b(?:sms|text message|texto|one time|single use|usage unique|double facteur|two factor|second factor|double verification|magic links?|lien magique|security answers?|reponses? de securite|chiffres de controle|numero d identification personnel)\b/.test(words))return true
  if(/\b(?:mots?|phrases?|paroles?|cles?|clefs?|liens?) (?:de |d |du |des )?(?:passe\w*|securite|authentification|secours|recuperation|restauration|sauvegarde|connexion|validation|verification|confirmation|acces|secretes?|confidentielles?|privee?s?|api|mnemonique\w*|reinitialisation|deverrouillage|usage unique)\b/.test(words))return true
  if(/\b(?:passwords?|pass ?codes?|pass ?phrases?|pass ?keys?|credentials?|secrets?|secretes?|bearer|tokens?|otp|totp|2fa|mfa|pin|nip|cvv2?|cvc2?|iban|swift|bic|mnemonic|private keys?|api ?keys?|access keys?|security keys?|identifiants?|consent|confirmation|confirm|confirmer|confirmez|approval|approve)\b|autoris|authoriz|approbation|approuv/.test(words))return true
  if(/\b(?:backup|recovery|restore|emergency|rescue|seed|verification|access|security|validation|reset|wallet|unlock) (?:codes?|words?|phrases?|keys?|links?|number|credentials?)\b/.test(words))return true
  if(/\b(?:use|enter|type|provide|submit|saisis\w*|entre\w*|utilis\w*|tape\w*|compose\w*|envoie\w*|recop\w*) (?:the |le |ce )?(?:[0-9] ?){4,10}\b/.test(words))return true
  if(/\b(?:numero|no|n) (?:de |du |d |a )?(?:carte|compte|identification)\b/.test(words))return true
  if(/\b(?:bank accounts?|card numbers?|credit cards?|debit cards?|cartes? (?:de credit|de debit|bancaires?)|comptes? bancaires?|cryptogramme|routing numbers?|social security|assurance sociale|digicodes?|secret questions?|security questions?|questions? de securite|questions? secretes?)\b/.test(words))return true
  return /(?:^|[^0-9])(?:\d[ -]?){13,19}(?:$|[^0-9])/.test(text)||/\b[a-z]{2}\d{2}(?: ?[a-z0-9]){11,30}\b/.test(text)
}
// Only ordinary, non-identifying slot names may be spoken as clarification prompts.
const ordinary=new Set([
  "ville","city","region","province","etat","state","pays","country","lieu public","public location",
  "devise","devise source","devise de depart","devise cible","currency","base currency","target currency","quote currency",
  "date","jour","day","heure","time","date de debut","date de fin","start date","end date","duree","duration","periode","period",
  "mois","month","annee","year","fuseau horaire","time zone","nombre de jours","number of days",
  "langue","language","unite","unit","quantite","quantity","mesure","measurement","valeur","value",
  "sujet","topic","theme","category","categorie","source","format","type","produit","product","modele","model",
  "couleur","color","animation","affichage","display","niveau de detail","detail level","destination","page","application"
])
export const VAULT_GUIDANCE_FR="Ouvre le coffre du tableau de bord. Ne dicte pas cette information."
export const VAULT_GUIDANCE_EN="Open the dashboard vault. Do not dictate this information."
export function isVaultGuidance(value:unknown):value is string{
  return value===VAULT_GUIDANCE_FR||value===VAULT_GUIDANCE_EN
}
export function ordinaryField(field:unknown):field is string{
  if(typeof field!=="string")return false
  const clean=field.trim()
  if(!clean||clean.length>48||/[<>]|[\x00-\x1f]/.test(clean))return false
  return ordinary.has(clean.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase())
}
export function subjectSlug(value:unknown):value is string{
  return typeof value==="string"&&/^[a-z][a-z0-9-]{0,47}$/.test(value)&&!protectedContent(value)
}
export function isOrdinaryParams(value:unknown):value is string{
  if(typeof value!=="string"||value.length>256||!value.trimStart().startsWith("{"))return false
  try{
    const q=JSON.parse(value)
    return !!q&&typeof q==="object"&&!Array.isArray(q)&&q.tag==="NEED_PARAMS"&&ordinaryField(q.field)&&
      Object.keys(q).every(k=>["tag","field","topic"].includes(k))&&
      (q.topic===undefined||subjectSlug(q.topic))
  }catch{return false}
}
export function safeSpeech(value:unknown){
  if(typeof value!=="string"||value.length>4000)return false
  if(isVaultGuidance(value)||isOrdinaryParams(value))return true
  return !/need_params/i.test(value)&&!protectedContent(value)
}
// This branch is reserved for numeric results constructed by the direct route.
// Stored worker replies and adapter payloads never opt into it.
export function displayCard(input:unknown,trustedCalculation=false):Card|null{
  if(!input||typeof input!=="object"||Array.isArray(input))return null
  const {title,source,rows,color,motion}=input as Partial<Card>
  const c=(input as Partial<Card>).calculation
  if(trustedCalculation&&c&&typeof c==="object"&&Number.isFinite(c.value)&&typeof c.unit==="string"&&["","g","m","ml","min"].includes(c.unit)&&
     (title==="Calcul"||title==="Calculation")&&source==="Tool Factory"&&color===false&&motion===false&&
     Array.isArray(rows)&&rows.length===1&&rows[0]===(Number(c.value.toPrecision(15))+" "+c.unit).trim()){
    return {title,source,color,motion,rows:[rows[0]],calculation:{value:c.value,unit:c.unit}}
  }
  if(!publicText(title)||!publicText(source)||!Array.isArray(rows)||!rows.length||rows.length>7||
     typeof color!=="boolean"||typeof motion!=="boolean")return null
  const limit=rows.length===1&&source==="Voice Agent"?4000:150
  if(!rows.every(row=>publicText(row,limit)))return null
  const w=(input as Partial<Card>).weather
  if(w!==undefined){
    if(!isForecast(w,rows.length))return null
    const days=w.days.map(({date,min,max,rain,sky})=>({date,min,max,rain,sky}))
    return {title,source,rows,color,motion,weather:{days,strong:w.strong,focus:w.focus,...(w.extras?{extras:w.extras.slice()}: {})}}
  }
  return {title,source,rows,color,motion}
}

type ForecastDay={date:string,min:number,max:number,rain:number,sky:string}
type Forecast={days:ForecastDay[],extras?:string[],strong:boolean,focus:number}
function isoDay(value:string){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return NaN
  const ms=Date.parse(value+"T00:00:00Z")
  return Number.isFinite(ms)&&new Date(ms).toISOString().slice(0,10)===value?ms:NaN
}
function isForecast(w:Forecast,count:number){
  const first=w?.days?.[0]?.date?isoDay(w.days[0].date):NaN
  return !!w&&(!w.extras||Array.isArray(w.extras)&&w.extras.length<=2&&w.extras.every(x=>publicText(x)))&&typeof w.strong==="boolean"&&Array.isArray(w.days)&&w.days.length===count&&
    Number.isInteger(w.focus)&&w.focus>=0&&w.focus<count&&Number.isFinite(first)&&w.days.every((d,i)=>
      !!d&&typeof d.date==="string"&&isoDay(d.date)===first+86400000*i&&
      [d.min,d.max,d.rain].every(Number.isFinite)&&d.min>=-100&&d.max<=70&&d.min<=d.max&&d.rain>=0&&d.rain<=100&&
      ["sun","cloud","rain","fog","snow","storm","unknown"].includes(d.sky))
}
