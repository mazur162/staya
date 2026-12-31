import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
const dir=mkdtempSync(join(tmpdir(),'trip-review-'))
const key=randomUUID(),person=randomUUID(),passPath=join(dir,'codes'),token='Basic '+Buffer.from('review:'+key).toString('base64')
writeFileSync(passPath,person)
const child=spawn(process.execPath,[fileURLToPath(new URL('server.mjs',import.meta.url))],{env:{...process.env,PORT:'0',HOST_ADDR:'127.0.0.1',DB:join(dir,'test.sqlite'),REVIEW_KEY:key,TRIAL_CODES:passPath},stdio:['ignore','pipe','inherit']})
try{
 const [log]=await once(child.stdout,'data',{signal:AbortSignal.timeout(5000)})
 const url=String(log).match(/http:\/\/127.0.0.1:\d+/)[0]
 const get=(page,review=false)=>fetch(url+page,{headers:review?{Authorization:token}:{}})
 const post=(page,body={})=>fetch(url+page,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({owner:person,...body})})
 assert.equal((await get('/health')).status,200)
 for(const page of ['/stats','/report','/study/report']){
  assert.equal((await get(page)).status,401)
  assert.equal((await get(page,true)).status,200)
 }
 assert.equal((await post('/study/begin',{owner:randomUUID()})).status,403)
 const trial=await(await post('/study/begin')).json()
 assert.equal((await(await post('/study/begin')).json()).arm,trial.arm)
 assert((await(await post('/study/submit',{answer:{city:'Сергиев Посад',out:'6314',main:'6249',alt:'6337'}})).json()).ok)
 assert((await(await post('/study/submit',{answer:{}})).json()).ok)
 for(let n=0;n<2;n++){
  const {id}=await(await post('/search',{example:true,test:true,channel:'club'})).json()
  const rows=await(await post('/results',{id,args:[540,1200,360,20]})).json()
  const city=rows[0].name
  assert.equal((await post('/save',{id,city})).status,409)
  await post('/shown',{id})
  assert.equal((await post('/save',{id,city})).status,200)
  assert.equal((await post('/save',{id,city})).status,409)
 }
 const entries=await(await get('/report',true)).json()
 assert.equal(entries.length,2)
 assert.equal(entries.filter(x=>x.firstSave).length,1)
 assert(entries.every(x=>x.cluster==='club'&&x.initial===1))
 assert.equal((await (await post('/plans',{owner:randomUUID()})).json()).length,0)
 console.log('Отдельная база. Проверены вход в отчёт, коды, повтор ответа, порядок событий и одно первое сохранение на браузер.')
}finally{
 if(child.exitCode===null){child.kill();await once(child,'exit')}
 rmSync(dir,{recursive:true,force:true})
}
