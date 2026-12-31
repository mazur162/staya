import {spawn} from 'node:child_process'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {interpret} from './agent.mjs'
const port=17500+Math.floor(Math.random()*18000)
const server=spawn(process.execPath,['server.mjs'],{stdio:'inherit',env:{PATH:process.env.PATH,STAYA_PORT:String(port),FLOCK_DB:':memory:'}})
const base='http://127.0.0.1:'+port
const call=async(op,data={})=>(await fetch(base+'/go/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({op,...data})})).json()
try{
 let opts
 for(let i=0;i<50&&!opts;i++){await new Promise(r=>setTimeout(r,65));opts=await call('options').catch(()=>null)}
 const a={day:opts.day,from:480,to:1200,token:randomUUID(),name:'Оля',walk:180,limit:360,tickets:0,votes:[],vote:null,test:true,interests:[1]}
 assert((await call('guide',{kind:'stay',city:1,day:a.day,until:a.day})).error)
 assert((await call('guide',{kind:'sights',city:18,day:a.day})).error)
 assert((await call('guide',{kind:'unknown',city:1,day:a.day})).error)
 a.destination=1
 const first=await call('create',a)
 assert.equal(first.destination,1)
 assert.deepEqual(first.people[0].votes,[])
 assert(first.owner);a.id=first.id
 const b={...a,token:randomUUID(),name:'Друг',from:600,destination:2,votes:[0,2],vote:2}
 let r=await call('join',b);assert.equal(r.people.length,2);assert(!r.owner);assert.equal(r.destination,1);assert.deepEqual(r.people[1].votes,[0,2])
 assert.equal((await call('join',a)).revision,r.revision)
 r=await call('dateVote',{...b,day:opts.max})
 assert.deepEqual(r.people[1].days,[opts.max])
 assert.equal((await call('join',b)).revision,r.revision)
 assert((await call('rotate',{...b,revision:r.revision})).error)
 assert((await call('changeDay',{...a,day:opts.max,revision:r.revision})).error)
 r=await call('dateVote',{...a,day:opts.max})
 assert((await call('changeDay',{...b,day:opts.max,revision:r.revision})).error)
 r=await call('changeDay',{...a,day:opts.max,revision:r.revision})
 assert.equal(r.day,opts.max)
 assert((await call('join',b)).error)
 const next=await call('rotate',{...a,revision:r.revision})
 assert(next.id&&next.id!==a.id&&next.qa)
 assert((await call('read',a)).error)
 assert.equal((await call('read',{...b,id:next.id})).people.length,2)
 const m=await (await fetch(base+'/internal-flock')).json()
 assert.equal(m.created,0);assert.equal(m.qa.created,1);assert.equal(m.testJourney.group,1)
 assert.equal(m.testJourney.dateVote,2)
 assert.equal(interpret('могу до 22:00',{today:opts.today}).patch.to,'22:00')
 console.log('OK · invite, flexible votes, idempotence, dates, revocation, QA, clock')
}finally{server.kill()}
