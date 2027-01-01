import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {createHash,createHmac} from 'node:crypto'
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {miniPlanner} from './mini-planner.mjs'
import {agreement} from './participation.mjs'

const now=Date.parse('2027-01-01T08:00:00Z'),token='TEST'
function signed(id){
 const user=JSON.stringify({id})
 const auth_date=now/1000
 const sec=createHmac('sha256','WebAppData').update(token).digest()
 const hash=createHmac('sha256',sec).update('auth_date='+auth_date+'\nuser='+user).digest('hex')
 return new URLSearchParams({auth_date,user,hash}).toString()
}
const form={day:'2027-01-02',from:480,to:1260,cities:[2],interests:[2],name:'Аня'}
async function scenario(t){
 const dir=mkdtempSync(join(tmpdir(),'v-test-'))
 const old=process.env.CREDENTIALS_DIRECTORY
 const db=new DatabaseSync(':memory:')
 db.exec('CREATE TABLE rooms(id TEXT PRIMARY KEY,body TEXT,expires INTEGER); CREATE TABLE journey(at,room,actor,qa,step,ms,rev)')
 process.env.CREDENTIALS_DIRECTORY=dir
 writeFileSync(join(dir,'travel'),JSON.stringify({voltTelegram:token}))
 t.after(()=>{db.close();if(old)process.env.CREDENTIALS_DIRECTORY=old;else delete process.env.CREDENTIALS_DIRECTORY;rmSync(dir,{recursive:true})})
 const f={db,now,railCount:0}
 const execute=miniPlanner({db,moscow:ms=>new Date(ms).toISOString().slice(0,10),now:()=>f.now,
  rail:async()=>{f.railCount++;if(f.block)await f.block;return {out:f.cancelled?[]:[[620,700,'1',260]],back:[[1050,1140,'2',300]]}},
  forecast:async()=>null,arrange:async({program})=>({program})})
 const user=async id=>{
  const {ticket}=await execute({op:'open',data:signed(id)})
  return (op,x={})=>execute({op,ticket,code:f.code,...x})
 }
 Object.assign(f,{execute,a:await user(111),b:await user(222),c:await user(333)})
 const d=await f.a('create',form)
 f.code=d.code
 f.join=()=>f.b('respond',{...form,name:'Лена',from:560,to:1200,interests:[1]})
 f.vote=(who,d,i,yes=true)=>who('vote',{round:d.round,index:i,yes})
 return f
}
test('Приглашение не выдаёт чужие часы или Telegram ID. Ответы и сохранение доступны по ролям',async t=>{
 const f=await scenario(t)
 const guest=await f.b('read')
 assert(guest.guest&&!guest.people&&!guest.options)
 assert.equal((await f.b('list')).drafts.length,0)
 await assert.rejects(f.b('vote'),e=>e.status===403)
 await assert.rejects(f.b('respond',{...form,name:'Даша',from:1300}))
 const d=await f.join()
 assert.equal(d.people[1].me,true)
 assert(!d.people.some(p=>p.user));assert(!d.owner)
 await assert.rejects(f.b('build',{rev:d.rev}),e=>e.status===403)
 const v=await f.a('build',{rev:d.rev})
 assert.equal(v.options.length,3)
 await f.vote(f.a,v,0);await f.vote(f.a,v,1);await f.vote(f.a,v,1)
 const n=await f.vote(f.a,v,1,false)
 assert.deepEqual(n.options.map(x=>x.votes),[1,0,0])
 await assert.rejects(f.a('save',{index:0,rev:n.rev,round:v.round}),/все/)
 await assert.rejects(f.c('respond',{...form,name:'Таня'}),/Голосование/)
 const end=await f.vote(f.b,v,0)
 const x={index:0,rev:end.rev,round:end.round}
 await assert.rejects(f.b('save',x),e=>e.status===403)
 const {saved}=await f.a('save',x)
 assert.equal(saved.count,2)
 assert.deepEqual(saved.stops,v.options[0].stops)
 assert.deepEqual((await f.b('read')).saved,saved)
 assert.equal((await f.a('save',x)).saved.id,saved.id)
 assert.equal((await f.b('list')).rooms[0].id,saved.id)
 assert.equal((await f.c('list')).rooms.length,0)
 assert.equal((await f.a('list')).drafts.length,0)
 assert.ok(agreement(JSON.parse(f.db.prepare('select body from rooms').get().body)).complete)
})
test('Защита от устаревших результатов, подмены подписи, старого голоса и снятого поезда',async t=>{
 const f=await scenario(t)
 await assert.rejects(f.execute({op:'open',data:signed(123).replace('123','444')}),e=>e.status===401)
 await assert.rejects(f.execute({op:'list',ticket:'fake'}),e=>e.status===401)
 await assert.rejects(f.a('build',{rev:0}),e=>e.status===409)
 let release
 f.block=new Promise(resolve=>{release=resolve})
 const pending=f.a('build',{rev:1})
 const d=await f.join();release()
 await assert.rejects(pending,e=>e.status===409)
 f.now+=7000
 const v=await f.a('build',{rev:d.rev})
 const reset=await f.a('reset',{rev:v.rev})
 f.now+=7000
 const fresh=await f.a('build',{rev:reset.rev})
 await assert.rejects(f.vote(f.a,v,0),e=>e.status===409)
 await f.vote(f.a,fresh,0)
 const end=await f.vote(f.b,fresh,0)
 f.cancelled=true
 await assert.rejects(f.a('save',{round:end.round,index:0,rev:end.rev}),/изменилось/)
 assert.equal(f.db.prepare('SELECT COUNT(*) n FROM rooms').get().n,0)
})
test('Нет пересечения времени, выход участника и закрытие черновика',async t=>{
 const f=await scenario(t)
 const d=await f.b('respond',{...form,name:'Лена',from:60,to:320})
 await assert.rejects(f.a('build',{rev:d.rev}),/времени/)
 assert.equal(f.railCount,0)
 await f.b('leave',{rev:d.rev})
 const one=await f.a('read')
 assert.equal(one.count,1)
 await f.a('cancel',{rev:one.rev})
 await assert.rejects(f.b('read'),e=>e.status===404)
})

test('Личный маршрут привязан к автору и действующей сессии Telegram, общий план сохраняется через голосование',async t=>{
 const f=await scenario(t)
 const {ticket}=await f.execute({op:'open',data:signed(111)})
 const second=await f.execute({op:'open',data:signed(222)})
 const member=async who=>createHash('sha256').update((await who('list')).token).digest('hex')
 const owner=await member(f.a),other=await member(f.b)
 const note='Встреча у любимой кофейни'
 const pin={day:form.day,city:2,route:{out:[620,700,'1',260],main:[1050,1140,'2',300]},
  program:[{at:750,note,duration:30,tag:'Еда'}]}
 const room={owner,day:form.day,people:[{key:owner}],pin}
 const save=(session=ticket,trip=room)=>f.execute.savePersonal(session,owner,'personal',trip)
 assert.throws(()=>save(second.ticket),e=>e.status===401)
 assert.throws(()=>save(ticket,{...room,people:[{key:owner},{key:other}]}),e=>e.status===409)
 assert.throws(()=>save(ticket,{...room,owner:other}),e=>e.status===409)
 assert.throws(()=>save(ticket,{...room,people:[{key:other}]}),e=>e.status===409)
 assert.equal(f.db.prepare('SELECT count(*) n FROM rooms').get().n,0)
 assert.equal(f.db.prepare('SELECT count(*) n FROM volt_person').get().n,0)

 // Fail the second write, after the room has been inserted, then retry the same id.
 f.db.exec("CREATE TEMP TRIGGER reject_link BEFORE INSERT ON volt_person BEGIN SELECT RAISE(ABORT,'link failed'); END")
 assert.throws(()=>save(),/link failed/)
 assert.equal(f.db.prepare('SELECT count(*) n FROM rooms').get().n,0)
 assert.equal(f.db.prepare('SELECT count(*) n FROM volt_person').get().n,0)
 f.db.exec('DROP TRIGGER reject_link')
 save()
 const {rooms}=await f.a('list')
 assert.deepEqual(rooms.map(r=>r.id),['personal'])
 assert.equal(rooms[0].stops[0].name,note)
 assert.deepEqual((await f.b('list')).rooms,[])
 f.now+=2*3600000
 assert.throws(()=>f.execute.savePersonal(ticket,owner,'expired',room),e=>e.status===401)
 assert.equal(f.db.prepare('SELECT count(*) n FROM rooms').get().n,1)
 assert.equal(f.db.prepare('SELECT count(*) n FROM volt_person').get().n,1)
})
