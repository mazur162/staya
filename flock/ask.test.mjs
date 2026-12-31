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
 const impossible=await call({...request,question:'Тверь, выезд в 18:00, вернуться до 19:00'})
 assert.match(impossible.error,/Доступно 60 мин/)
 assert.equal(db.prepare("select count(*) n from journey where qa=1 and step='reason_constraints'").get().n,1)
 db.close()
}finally{server.kill();rmSync(dir,{recursive:true,force:true})}
