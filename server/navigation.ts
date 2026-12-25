const labels:Record<string,[string,string]>={
  apps:["Applications","Apps"],home:["Accueil","Home"],help:["Aide","Help"],chat:["Chat","Chat"],
  media:["Médias","Media"],projects:["Projets","Projects"],automations:["Automatisations","Automations"],
  voice:["Voix","Voice"],language:["Langue","Language"]
}
export type Target={destination:string,pick:boolean}
export function isTarget(v:any):v is Target{
  return typeof v?.destination==="string"&&Object.hasOwn(labels,v.destination)&&typeof v.pick==="boolean"&&
    (!v.pick||["chat","projects","media","automations"].includes(v.destination))
}
export function targetName(t:Target,fr:boolean){
  return (t.pick?(fr?"Choisir dans ":"Choose in "):(fr?"Ouvrir ":"Open "))+labels[t.destination]![fr?0:1]
}
export async function navigate(host:any,t:Target,gesture:boolean){
  try{
    if(!gesture||!isTarget(t)||!host?.navigation?.open||!host.supports?.("navigation.open"))return "unavailable"
    const receipt=await host.navigation.open({destination:t.destination,target:"beside",...(t.pick?{pick:true}:{})})
    if(receipt?.status==="completed")return "completed"
    if(receipt?.status==="denied")return "denied"
    return "unconfirmed"
  }catch{return "unconfirmed"}
}
