// Absolute deadlines keep concurrent optional tasks from adding their waits together.
export async function byDeadline(task,deadline,otherwise){
 let timer
 try{return await Promise.race([task,new Promise(resolve=>{timer=setTimeout(()=>resolve(otherwise),Math.max(0,deadline-Date.now()))})])}
 finally{clearTimeout(timer)}
}
export function alternativesForTime(pairs,start,end,people){
 const sorted=pairs.map(p=>({...p,earlier:Math.max(0,start-p.from),later:Math.max(0,p.to-end),
 affected:people.filter(m=>p.from<m.from||p.to>m.to).length}))
 .filter(p=>p.earlier||p.later)
 .sort((a,b)=>a.delta-b.delta||a.affected-b.affected||b.from-a.from)
 const best=sorted[0]
 if(!best)return []
 const different=sorted.find(p=>p.city===best.city&&((!p.earlier&&best.earlier)||(!p.later&&best.later)))
 return different?[best,different]:[best]
}
