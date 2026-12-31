// All amounts are integer kopecks. No refund for failed calls or missing usage.
export const ceiling=97000
const monthKey=()=>new Date(Date.now()+10800000).toISOString().slice(0,7)
export function hold(db,cost){
 const month=monthKey()
 db.prepare('INSERT OR IGNORE INTO ai_cost VALUES(?,0)').run(month)
 if(!db.prepare('UPDATE ai_cost SET units=units+? WHERE month=? AND units+?<=?').run(cost,month,cost,ceiling).changes)throw Error('limit')
 return month
}
export async function generation(db,fn){
 const month=hold(db,165)
 const result=await fn()
 const {prompt_tokens:p,completion_tokens:c}=result?.usage||{}
 if(Number.isSafeInteger(p)&&p>0&&Number.isSafeInteger(c)&&c>0){
 // Flash: 10 and 20 kopecks / 1k tokens, plus 25% safety margin.
 const amount=Math.ceil((p*10+c*20)*1.25/1000)
 db.prepare('UPDATE ai_cost SET units=units+? WHERE month=?').run(amount-165,month)
 }
 return result
}
// One bucket per browser, even behind the same NAT. No timer resets at the hour.
export function makeGate(){
 const buckets=new Map()
 return (profile,now=Date.now())=>{
 const state=buckets.get(profile)??{tokens:12,last:now}
 state.tokens=Math.min(12,state.tokens+(now-state.last)/10000)
 state.last=now
 buckets.set(profile,state)
 if(buckets.size>512)for(const [k,v] of buckets)if(now-v.last>120000)buckets.delete(k)
 if(state.tokens<1)return Math.ceil((1-state.tokens)*10)
 state.tokens--
 return 0
 }
}
