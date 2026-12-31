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
 const timetable={out:[[510,595,'1'],[600,680,'3']],back:[[1050,1140,'2'],[1100,1190,'4']],station:'Москва'}
 db.prepare('INSERT INTO rail_cache VALUES(?,?,?)').run('0'+opts.day,Date.now(),JSON.stringify(timetable))
 const request={test:true,op:'ask',question:'Сергиев Посад, прогулка и кафе',history:[],token:randomUUID(),context:{city:0,day:opts.day,from:'08:00',to:'21:00',minimum:180,maximum:500,auto:true,interests:[1]}}
 const result=await call(request)
 assert.ok(result.draft?.program?.length,result.error)
 assert.ok(result.variants.length>0)
 const choices=[result,...result.variants]
 assert.equal(new Set(choices.map(x=>x.draftId)).size,choices.length)
 for(const {draft} of choices){
 assert.equal(draft.city,0)
 assert.ok(draft.route.out[0]>=480&&draft.route.main[1]<=1260)
 assert.ok(draft.program.every(x=>x.at>=draft.route.out[1]&&x.at+x.duration<=draft.route.main[0]))
 }
 assert.equal(result.draft.route.main[1],1140)
 // Independent browsers on the same network, same trains and simultaneous arrival.
 const batch=await Promise.all(Array.from({length:10},()=>call({...request,token:randomUUID()})))
 assert.equal(new Set(batch.map(x=>x.draftId)).size,10)
 for(const result of batch){
  assert.ok(result.draft?.program.length,result.error)
  assert.ok(result.draft.route.main[1]<=1260)
  assert.ok(result.draft.program.every(x=>x.tag!=='Театр'))
 }
 const impossible=await call({...request,question:'Тверь, выезд в 18:00, вернуться до 19:00'})
 assert.match(impossible.error,/Доступно 60 мин/)
 assert.equal(db.prepare("select count(*) n from journey where qa=1 and step='reason_constraints'").get().n,1)
 // API-level regression: three friends, independent profiles and a hard return time.
 const owner={day:opts.day,from:480,to:1260,token:randomUUID(),name:'Аня',walk:150,limit:500,tickets:0,votes:[0],vote:0,test:true,interests:[1],destination:0}
 const room=await call({...owner,op:'create'})
 const guest={...owner,op:'join',id:room.id,name:'Юля',interests:[2],token:randomUUID(),from:540,walk:180}
 await call(guest)
 const third={...guest,token:randomUUID(),name:'Ира',interests:[3],to:1160}
 const joined=await call(third)
 const group={...request,id:room.id,revision:joined.revision,token:owner.token,stream:true}
 const response=await fetch('http://127.0.0.1:'+port+'/go/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(group)})
 const events=(await response.text()).trim().split('\n').map(row=>JSON.parse(row))
 assert.ok(events.some(x=>x.step?.includes('Идеи из каталога')))
 const last=events.at(-1).result
 assert.equal(last.participants,3)
 assert.equal(last.draft.route.out[0],600)
 assert.equal(last.draft.route.main[1],1140)
 assert.deepEqual(last.draft.missing,[])
 assert.ok(last.times.intent<=last.times.done)
 const changed=await call({...third,from:300,to:460})
 const clash=await call({...group,stream:false,revision:changed.revision})
 assert.ok(clash.error&&!clash.draft)
 db.close()
}finally{server.kill();rmSync(dir,{recursive:true,force:true})}
