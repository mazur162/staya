import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
const url=(process.env.PILOT_URL||'http://127.0.0.1:4265/go/')+'api'
const tokens=Array.from({length:11},()=>randomUUID())
let id,day,revision
async function api(i,op,data={}){
 const res=await fetch(url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({test:true,token:tokens[i],id,op,day,revision,...data}),signal:AbortSignal.timeout(15000)})
 const v=await res.json()
 if(v.error&&op!=='edit')throw Error(v.error)
 return v
}
const profile=i=>({name:'Друг'+i,from:480,to:1200,walk:180,limit:360,tickets:0,vote:null,votes:[],interests:[1]})
day=(await api(0,'options')).day
;({id,revision}=await api(0,'create',profile(0)))
const read=()=>api(0,'read')
async function batch(label,fn,n=10){
 const start=Date.now()
 const results=await Promise.all(tokens.slice(1).map((_,j)=>fn(j+1)))
 const saved=results.filter(x=>!x.error).length
 console.log(label,saved,Date.now()-start,results.find(x=>x.error)?.error||'')
 assert.equal(saved,n)
 const state=await read()
 assert.equal(state.revision,revision+n)
 revision=state.revision
 return state
}
let r=await batch('join',i=>api(i,'join',profile(i)))
assert.equal(r.people.length,11)
r=await batch('votes',i=>api(i,'join',{...profile(i),from:480+i,vote:1,votes:[1,2]}))
for(let i=1;i<=10;i++)assert.equal(r.people.find(p=>p.name==='Друг'+i&&p.votes.length===2)?.from,480+i)
const idea=i=>({city:1,at:600+30*i,duration:20,note:'Идея'+i})
r=await batch('add',i=>api(i,'edit',idea(i)))
assert.equal(r.ideas.length,10)
const ids=r.ideas.map(x=>x.id)
r=await batch('update',i=>api(i,'edit',{...idea(i),idea:ids[i-1],note:'Правка'+i}))
ids.forEach((x,j)=>assert.equal(r.ideas.find(y=>y.id===x).note,'Правка'+(j+1)))
r=await batch('conflict',i=>api(i,'edit',{...idea(i),idea:ids[0]}),1)
assert.equal(r.ideas.length,10)
await Promise.all(tokens.slice(1).map(async(_,i)=>assert.deepEqual((await api(i+1,'read')).ideas,r.ideas)))
console.log('consistent',10)
