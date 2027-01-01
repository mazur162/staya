import {DatabaseSync} from 'node:sqlite'
import {spawn} from 'node:child_process'
import {randomUUID} from 'node:crypto'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import assert from 'node:assert/strict'
const dir=mkdtempSync(tmpdir()+'/staya-'),path=dir+'/test.sqlite'
const port=34000+Math.floor(Math.random()*9000)
const offline='data:text/javascript,'+encodeURIComponent("globalThis.fetch=async()=>{throw Error('offline')}")
const server=spawn(process.execPath,['--import',offline,'server.mjs'],{stdio:'inherit',env:{PATH:process.env.PATH,STAYA_PORT:String(port),FLOCK_DB:path}})
const call=async data=>(await fetch('http://127.0.0.1:'+port+'/go/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})).json()
try{
 let opts
 for(let i=0;i<50&&!opts;i++){await new Promise(r=>setTimeout(r,60));opts=await call({op:'options'}).catch(()=>null)}
 const db=new DatabaseSync(path)
 const {createHash}=await import('node:crypto')
 const id=randomUUID(),tokens=[randomUUID(),randomUUID(),randomUUID()]
 const people=tokens.map(token=>({key:createHash('sha256').update(token).digest('hex'),name:'QA',from:480,to:1260}))
 const route={name:'Дубна',station:'Лобня',kind:'outside',out:[494,618,'1'],main:[938,1107,'2']}
 const room={day:opts.day,people,ideas:[],revision:4,pin:{city:3,day:opts.day,program:[{note:'Музей'}],route,savedRevision:4}}
 db.prepare('INSERT INTO rooms VALUES(?,?,?)').run(id,JSON.stringify(room),Date.now()+360000)
 const vote=(i,op,yes=true,version=4)=>call({id,token:tokens[i],station:'Лобня',op,yes,version})
 assert.ok((await vote(0,'confirm')).error)
 let v
 for(let i=0;i<3;i++){
  v=await vote(i,'station')
  assert.equal(v.people.filter(p=>p.stationYes).length,i+1)
  v=await vote(i,'confirm')
  assert.equal(v.people.filter(p=>p.confirmed).length,i+1)
 }
 v=await vote(1,'station',false)
 assert.equal(v.people.filter(p=>p.confirmed).length,2)
 assert.equal(v.people.filter(p=>p.stationNo).length,1)
 assert.ok((await vote(1,'confirm')).error)
 assert.ok((await vote(1,'station',true,3)).error)
 db.close()
}finally{server.kill();rmSync(dir,{recursive:true,force:true})}
