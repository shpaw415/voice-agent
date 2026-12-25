// Values stay on the authenticated request path. No transcript or shell expression enters the engine.
export function math(task:string){
  const u=/^(\d{1,6}(?:[.,]\d{1,3})?) (km en m|kg en g|h en min|l en ml)$/i.exec(task)
  if(u){
    const unit=u[2]!.toLowerCase().split(" ")[2]!
    const id=unit==="m"?"distance":unit==="g"?"masse":unit==="min"?"temps":"volume"
    const n=u[1]!.replace(",",".")
    return {arg:id+":"+n,unit,expected:Number((Number(n)*(unit==="min"?60:1000)).toFixed(3))}
  }
  const pair=/^(\d{1,6}(?:[.,]\d{1,3})?) *([+−×÷*/-]) *(\d{1,6}(?:[.,]\d{1,3})?)$/.exec(task)
  let code="",raw=""
  if(pair){
    const op=pair[2]!
    code=op==="+"?"plus":op==="-"||op==="−"?"moins":op==="*"||op==="×"?"fois":"sur"
    raw=pair[1]+":"+pair[3]
  }else{
    const chain=/^CALC ((?:plus|moins|fois|sur|taux)(?:-(?:plus|moins|fois|sur|taux)){0,2}) ((?:\d{1,6}(?:[.,]\d{1,3})?:){1,3}\d{1,6}(?:[.,]\d{1,3})?)$/.exec(task)
    if(!chain)return
    code=chain[1]!
    raw=chain[2]!
  }
  raw=raw.replaceAll(",",".")
  const ops=code.split("-"),values=raw.split(":").map(Number)
  if(values.length!==ops.length+1)return
  // Exact base-ten operands. Avoid magnifying rounding errors after subtraction.
  let a=BigInt(Math.round(values[0]!*1000)),b=1000n
  for(const [i,op] of ops.entries()){
    const y=BigInt(Math.round(values[i+1]!*1000))
    if(op==="sur"){a*=1000n;b*=y}
    else if(op==="taux"||op==="fois"){a*=y;b*=op==="taux"?100000n:1000n}
    else{a=a*1000n+(op==="plus"?y:-y)*b;b*=1000n}
  }
  const expected=b?Number(a)/Number(b):NaN
  return {arg:code+":"+raw,unit:"",expected}
}
export function verifyMath(c:NonNullable<ReturnType<typeof math>>,r:any){
  if(!Number.isFinite(c.expected)||r?.ok!==true||r.route!=="local"||r.unit!==c.unit||
    !Number.isFinite(r.value)||(c.expected===0?r.value!==0:Math.abs(c.expected-r.value)>1e-12*Math.abs(c.expected)))return
  return formatCalculation(c)
}
function formatCalculation(c:{expected:number,unit:string}){
  return (Number(c.expected.toPrecision(15))+" "+c.unit).trim()
}
// The browser checks the original bounded expression independently of the reply.
export function matchesCalculation(task:string,text:unknown){
  const c=math(task)
  return !!c&&Number.isFinite(c.expected)&&formatCalculation(c)===text
}
