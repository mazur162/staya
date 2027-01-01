export function validSlots(slots,from,to){
 return Array.isArray(slots)&&slots.length<=100&&slots.every((x,i)=>Array.isArray(x)&&x.length===2&&x.every(Number.isInteger)&&x[0]>=from&&x[0]<x[1]&&x[1]<=to&&(!i||x[0]>slots[i-1][1]))
}
export function commonTime(people){
 let slots=[[0,43200]]
 for(const p of people){
  const next=[]
  for(const [a,b] of slots)for(const [c,d] of p.windows??[[p.from,p.to]]){
   const s=Math.max(a,c,p.from),e=Math.min(b,d,p.to)
   if(s<e&&s<1440)next.push([s,e])
  }
  slots=next
 }
 return slots.sort(([a,b],[c,d])=>d-c-(b-a)||a-c)
}
