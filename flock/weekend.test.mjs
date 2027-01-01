import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {calendarStore,connector,scope} from './composio-calendar.mjs'
import {weekends,freeDays,compareDates,fits} from './weekend.mjs'

const today='2027-01-01',dates=weekends(today)
const team={day:today,ideas:[],walk:120,people:[{from:480,to:1260,days:dates},{from:540,to:1200,calendarRef:'test',agenda:freeDays([],dates,540,1200)}]}
test('Субботы и воскресенья, занятость, пропущенные данные и два разных тарифа',async()=>{
 assert.deepEqual(dates,['2027-01-02','2027-01-03','2027-01-09','2027-01-10'])
 const room=structuredClone(team)
 room.people[1].agenda[dates[0]]=[]
 delete room.people[1].agenda[dates[1]]
 const c=await compareDates(room,today,0,async(_,d)=>({out:[[560,620,'1',250]],back:[[1010,1090,'2',d===today?null:350]]}),async(_,d)=>({rain:d===dates[3]?12:60}))
 assert.equal(c.best,dates[3]);assert.equal(c.rows[0].fare,null)
 assert.equal(c.rows[1].slot,undefined);assert.equal(c.rows[2].missing,1)
 assert.equal(c.rows[4].fare,600)
 assert(!fits([[480,600],[660,1200]],{out:[500],main:[1050,1130]}))
 assert.deepEqual(freeDays([{start:today+'T20:00:00Z',end:'2027-01-02T07:00:00Z'}],[dates[0]],480,1200)[dates[0]],[[600,1200]])
})
test('Более широкое разрешение Google блокирует чтение до вызова инструмента',async()=>{
 let calls=0
 const conn=connector({key:'test',ac:'ac_test'},async()=>{
  calls++
  return Response.json({status:'ACTIVE',user_id:'alice',auth_config:{id:'ac_test'},state:{val:{scope:scope+' https://www.googleapis.com/auth/calendar.readonly'}}})
 })
 await assert.rejects(()=>conn.read({user:'alice',account:'ca_test'},dates,0,1200),/Доступ/)
 assert.equal(calls,1)
})
test('Доступ привязан к браузеру, предварительное согласие, проверка конфликта и отключение',async()=>{
 const db=new DatabaseSync(':memory:')
 db.exec('CREATE TABLE rooms(id TEXT,body TEXT)')
 let state,cookie,updated=false,removed=false
 const fake={async start(u,s){state=s;return {url:'https://connect.composio.dev/',account:'ca_test'}},async remove(){removed=true},
 async read(row,days,from,to){return freeDays(updated?[{start:today+'T07:00:00Z',end:today+'T10:00:00Z'}]:[],days,from,to)}}
 const c=calendarStore(db,{},fake)
 const res={setHeader(k,v){cookie=v.split(';')[0]},writeHead(n){this.status=n},end(){}},req={headers:{}}
 await c.handle(req,res,{op:'calendarConnect'},'me',today,'1')
 c.callback(req,res,state);assert.equal(res.status,400)
 req.headers.cookie=cookie
 c.callback(req,res,state);assert.equal(res.status,200)
 c.callback(req,res,state);assert.equal(res.status,400)
 const draft=await c.handle(req,res,{op:'calendarRead',day:today,from:480,to:1200},'me',today,'1')
 assert.throws(()=>c.commit('me',draft.ref,today,480,1200,{headers:{}}))
 const p={...c.commit('me',draft.ref,today,480,1200,req),key:'me',from:480,to:1200}
 assert.equal(p.agenda[dates[0]].length,1)
 updated=true
 assert.deepEqual((await c.refresh(p,today,today)).windows,[[480,600],[780,1200]])
 db.prepare('INSERT INTO rooms VALUES(?,?)').run('id',JSON.stringify({people:[p],revision:1}))
 await c.handle(req,res,{op:'calendarDisconnect'},'me',today,'1')
 assert(removed)
 assert.deepEqual(JSON.parse(db.prepare('SELECT body FROM rooms').get().body).people,[{key:'me',from:480,to:1200}])
 db.close()
})
