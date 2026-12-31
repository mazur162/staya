// A suggestion from the planner has a fixed start but is never a user commitment.
export async function recover({route,pairs,events,ideas,program,build,check}){
 const locked=program.find(x=>x.link)
 if(!locked)return
 const buffer=r=>Math.min(locked.at-r.out[1],r.main[0]-locked.at-locked.duration)
 const wider=pairs.filter(p=>buffer(p)>buffer(route)).sort((a,b)=>buffer(b)-buffer(a)||b.score-a.score)[0]
 const remaining=events.filter(e=>e.url!==locked.link)
 const attempts=[]
 if(wider){
 const {score,...times}=wider
 attempts.push([{...route,...times},events.filter(e=>e.url===locked.link)])
 }
 if(remaining.length)attempts.push([route,remaining])
 attempts.push([route,[]])
 for(const [option,offers] of attempts){
 const proposed=build(option,offers)
 if(offers.length&&!proposed.some(x=>x.link))continue
 try{
 const plan=await check(proposed,ideas,option)
 if(plan.length||ideas.length)return {route:option,program:plan}
 }catch(e){if(e.code!=='FIXED_CONFLICT'||!offers.length)throw e}
 }
}
