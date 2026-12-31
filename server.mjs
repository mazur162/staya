import {createTrial} from './trial.mjs'
import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import {randomUUID,createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {initialize,loadCity,catalog,stations,plan,verify,moscow,routes} from './engine.mjs'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
// По умолчанию приложение доступно только на этой машине.
const nowMs=()=>Date.now()+Number(process.env.TRIP_CLOCK_OFFSET_MS||0)
const host=process.env.HOST_ADDR||'127.0.0.1'
const port=Number(process.env.PORT||4178)
const external=host!=='127.0.0.1'||process.env.PILOT==='1'
if(external&&(!process.env.DB||!process.env.REVIEW_KEY||process.env.REVIEW_KEY.length<20))throw Error('Для внешнего адреса нужны DB и REVIEW_KEY длиной от 20 символов.')
const db=new DatabaseSync(process.env.DB||'pilot.sqlite')
db.exec(`CREATE TABLE IF NOT EXISTS tasks(id TEXT PRIMARY KEY,at INTEGER,mode TEXT,day TEXT,src TEXT,stamp INTEGER);
CREATE TABLE IF NOT EXISTS events(id INTEGER PRIMARY KEY,task TEXT,at INTEGER,name TEXT,params TEXT);
CREATE TABLE IF NOT EXISTS plans(task TEXT PRIMARY KEY,owner TEXT,body TEXT);
CREATE TABLE IF NOT EXISTS cache(day TEXT PRIMARY KEY,stamp INTEGER,body TEXT)`)
const example=JSON.parse(readFileSync('example.json'))
const extra=JSON.parse(readFileSync('destinations.json'))
const snapshot={...example,...extra.data}
db.exec("CREATE TABLE IF NOT EXISTS participants(task TEXT PRIMARY KEY, visitor TEXT NOT NULL)")
const defaults=['Сергиев Посад','Тверь','Дубна']
if(extra.day!=='2026-12-26'||Object.keys(snapshot).length!==16)throw Error('Проверьте учебные расписания.')
const study=createTrial(db,example)
const passes=process.env.TRIAL_CODES?new Set(readFileSync(process.env.TRIAL_CODES,'utf8').split(/\s+/).filter(Boolean)):null
if(passes&&(!passes.size||[...passes].some(x=>!/^[-a-f0-9]{36}$/.test(x))))throw Error('Проверьте файл кодов для задания.')
db.exec("UPDATE tasks SET src='failed' WHERE src='pending'")
const throttle=new Map()
function admit(addr){
 const now=nowMs()
 let row=throttle.get(addr)
 if(!row||row.until<now){row={hits:0,until:now+60000};throttle.set(addr,row)}
 return ++row.hits<=40
}
const inflight=new Map(),active=new Map()
function event(id,name,params={}){db.prepare('INSERT INTO events(task,at,name,params) VALUES (?,?,?,?)').run(id,nowMs(),name,JSON.stringify(params))}
const stamp0=Date.parse('2026-12-20T21:53:00+03:00')
// Ограничение общее для всех вкладок. Каждая пара станций имеет свой кэш.
let slots=4
const waiting=[]
async function limited(fn){
 if(slots)slots--
 else await new Promise(resolve=>waiting.push(resolve))
 try{return await fn()}finally{if(waiting.length)waiting.shift()();else slots++}
}
async function source(day,offline,cities){
 let handshake
 async function one(city){
  if(offline&&!snapshot[city])throw Error('Только живое расписание')
  if(offline)return {city,data:snapshot[city],stamp:example[city]?stamp0:extra.stamp,src:'example'}
  const key=day+'|'+city
  const old=db.prepare('SELECT * FROM cache WHERE day=?').get(key)
  if(old&&old.stamp<=nowMs()&&nowMs()-old.stamp<900000)return {city,data:JSON.parse(old.body),stamp:old.stamp,src:'cache'}
  if(!inflight.has(key)){
   const job=(async()=>{
    handshake??=initialize()
    await handshake
    const data=await loadCity(city,day,limited)
    const stamp=nowMs()
    db.prepare('INSERT OR REPLACE INTO cache VALUES (?,?,?)').run(key,stamp,JSON.stringify(data))
    return {city,data,stamp,src:'live'}
   })().finally(()=>inflight.delete(key))
   inflight.set(key,job)
  }
  return inflight.get(key)
 }
 const results=await Promise.allSettled(cities.map(one))
 const items=results.filter(r=>r.status==='fulfilled').map(r=>r.value)
 const missing=cities.filter((_,i)=>results[i].status==='rejected')
 if(!items.length)throw Error('Нет расписаний за выбранную дату')
 const cached=items.filter(x=>x.src==='cache').length
 return {data:Object.fromEntries(items.map(x=>[x.city,x.data])),missing,cached,
  stamps:Object.fromEntries(items.map(x=>[x.city,x.stamp])),
  stamp:Math.min(...items.map(x=>x.stamp)),src:offline?'example':cached===items.length?'cache':'live'}
}
function stats(){
 const firstTasks=new Set(db.prepare(`SELECT p.task FROM plans p
 JOIN tasks t ON t.id=p.task
 WHERE p.rowid IN (SELECT MIN(p2.rowid) FROM plans p2 JOIN tasks t2 ON t2.id=p2.task
 GROUP BY p2.owner,t2.mode,t2.src='example')`).all().map(r=>r.task))
 return db.prepare(`SELECT id,at,day,mode,src,stamp FROM tasks ORDER BY at DESC`).all().map(t=>{
  const logs=db.prepare('SELECT name,at,params FROM events WHERE task=? ORDER BY id').all(t.id)
  const saved=logs.find(e=>e.name==='plan_saved'),loaded=logs.find(e=>e.name==='schedule_loaded')
  const first=logs.find(e=>e.name==='results_ready')
  const offer=logs.some(e=>e.name==='comparison_offered')
  const cluster=JSON.parse(logs[0]?.params||'{}').channel||'direct'
  if(t.src==='failed'&&!logs.some(e=>e.name==='schedule_failed'))logs.push({name:'schedule_failed'})
  const {origin='Москва',cities=origin==='Москва'?defaults:[origin]}=JSON.parse(logs[0]?.params||'{}')
  const missing=JSON.parse(loaded?.params||'{}').missing||[]
  return {visitor:db.prepare("SELECT visitor FROM participants WHERE task=?").get(t.id)?.visitor,cities,missing,firstSave:firstTasks.has(t.id),cluster,delay:loaded?(loaded.at-t.at)/1000:null,initial:first?JSON.parse(first.params).count:null,offer,origin,at:t.at,mode:t.mode,day:t.day,src:t.src,steps:[...new Set(logs.map(e=>e.name))],city:saved?JSON.parse(saved.params).city:null,seconds:saved?(saved.at-t.at)/1000:null}
 })
}
function integer(x,a,b){return Number.isInteger(x)&&x>=a&&x<=b}
const allowed=x=>typeof x==='string'&&/^[a-f0-9-]{36}$/.test(x)
const server=createServer(async(req,res)=>{
 const send=(obj,code=200)=>{res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(obj))}
 try{
 const path=req.url.split('?')[0]
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Referrer-Policy','no-referrer')
 res.setHeader('Cache-Control','no-store')
 if(path==='/health')return send({ok:db.prepare('SELECT 1 AS ok').get().ok===1})
 if(path==='/study/config')return send({codes:Boolean(passes)})
 if(['/report','/study/report','/stats'].includes(path)&&process.env.REVIEW_KEY){
  if(req.headers.authorization!=='Basic '+Buffer.from('review:'+process.env.REVIEW_KEY).toString('base64')){
   res.setHeader('WWW-Authenticate','Basic realm="Dashboard"')
   return send({error:'Для отчёта нужен вход проверяющего.'},401)
  }
 }
 if(external&&['/search','/study/begin'].includes(path)&&!admit(process.env.CADDY==='1'?req.headers['x-real-ip']||req.socket.remoteAddress:req.socket.remoteAddress))return send({error:'Много запросов. Повторите через минуту.'},429)
 const pages={'/trial':'trial.html','/':'index.html','/stats':'stats.html','/style.css':'style.css'}
 if(Object.hasOwn(pages,path)){
  let raw=readFileSync('public/'+pages[path])
  if(path==='/')raw=raw.toString().replace('/*ROUTES*/null',JSON.stringify({catalog,defaults})).replace('/*CURRENT_TIME*/Date.now()',String(nowMs()))
  res.writeHead(200,{'Content-Type':(path.endsWith('css')?'text/css':'text/html')+'; charset=utf-8','Cache-Control':'no-store'});return res.end(raw)
 }
 if(path==='/study/report')return send(study.report())
 if(path==='/report'){res.setHeader('X-Trip-Time',String(nowMs()));return send(stats())}
 if(req.method!=='POST'||req.headers['content-type']!=='application/json'||(req.headers.origin&&new URL(req.headers.origin).host!==req.headers.host))return send({},403)
 req.setEncoding("utf8");let s=''
 for await(const chunk of req){s+=chunk;if(s.length>5000)return send({},413)}
 const b=JSON.parse(s)
 if(!allowed(b.owner))return send({},400)
 if(passes&&['/study/begin','/study/submit'].includes(path)&&!passes.has(b.owner))return send({error:'Нужен код приглашения.'},403)
 if(path==='/study/begin')return send(study.begin(b.owner))
 if(path==='/study/submit')return send(study.submit(b.owner,b.answer))
 if(path==='/plans')return send(db.prepare('SELECT body FROM plans WHERE owner=? ORDER BY rowid DESC LIMIT 10').all(b.owner).map(x=>JSON.parse(x.body)))
 if(path==='/search'){
  const origin=b.origin??'Москва'
  if(typeof origin!=='string'||(origin!=='Москва'&&!Object.hasOwn(stations,origin)))return send({error:'Нет такого направления.'},400)
  const cities=origin==='Москва'?(b.cities===undefined?defaults:b.cities):[origin]
  if(!Array.isArray(cities)||!cities.length||cities.length>catalog.length||new Set(cities).size!==cities.length||
     cities.some(city=>typeof city!=='string'||!Object.hasOwn(stations,city)))return send({error:'Выберите города из списка.'},400)
  const day=b.example?'2026-12-26':b.day,id=randomUUID(),mode=b.test?'test':'pilot'
  if(!b.example&&(!/^\d{4}-\d\d-\d\d$/.test(day)||day<moscow(nowMs())||!(Date.parse(day)-Date.parse(moscow(nowMs()))<=30*86400000)))return send({error:'Выберите дату в ближайший месяц.'},400)
  db.prepare('INSERT INTO tasks VALUES(?,?,?,?,?,?)').run(id,nowMs(),mode,day,'pending',0)
  db.prepare("INSERT INTO participants VALUES(?,?)").run(id,createHash('sha256').update(b.owner).digest('hex').slice(0,24))
  event(id,'search_started',{day,origin,cities,example:b.example,channel:['club','guide','campus'].includes(b.channel)?b.channel:'direct'})
  let item
  try{item=await source(day,b.example,cities)}catch(e){
   console.error(e.message)
   db.prepare("UPDATE tasks SET src='failed' WHERE id=?").run(id);event(id,'schedule_failed')
   return send({error:'Расписание пришло не полностью. Повторите поиск или выберите учебный пример.'},503)
  }
  db.prepare('UPDATE tasks SET src=?,stamp=? WHERE id=?').run(item.src,item.stamp,id)
  event(id,'schedule_loaded',{source:item.src,stamp:item.stamp,missing:item.missing,cached:item.cached})
  active.set(id,{...item,data:routes(item.data,origin),origin,owner:b.owner,day,created:nowMs()})
  return send({id,src:item.src,day,stamp:item.stamp,missing:item.missing,cached:item.cached,stamps:item.stamps})
 }
 const t=active.get(b.id)
 if(!t||t.owner!==b.owner||nowMs()-t.created>3600000)return send({error:'Начните новый поиск.'},400)
 if(path==='/results'){
  const a=b.args
  if(!Array.isArray(a)||a.length!==4||!integer(a[0],0,1439)||!integer(a[1],1,1439)||!integer(a[2],1,720)||!integer(a[3],0,120)||a[0]>=a[1])return send({error:'Проверьте время выезда и возвращения.'},400)
  if(t.args)event(b.id,'constraint_changed',{before:t.args,after:a,assistant:b.assistant===true})
  t.shown=false
  t.args=a
  t.rows=Object.entries(t.data).map(x=>plan(x,...a)).sort((x,y)=>y.maximum-x.maximum||y.limit-x.limit)
  const count=t.rows.filter(x=>x.alt).length
  event(b.id,'results_ready',{args:a,count})
  if(!count)event(b.id,'no_reserve')
  return send(t.rows)
 }
 if(path==='/shown'&&t.rows){
  t.shown=true
  event(b.id,'results_shown')
  const cities=t.rows.filter(row=>row.choices.length>=2).map(row=>row.name)
  if(cities.length)event(b.id,'comparison_offered',{cities})
  return send({})
 }
 const r=t.rows?.find(x=>x.name===b.city)
 if(!r)return send({},400)
 if(!t.shown)return send({error:'Дождитесь загрузки вариантов и повторите выбор.'},409)
 if(path==='/compare'&&r.choices.length>=2){
  event(b.id,'comparison_opened',{city:r.name,count:r.choices.length})
  return send({})
 }
 if(path==='/open'){event(b.id,'timetable_opened',{city:r.name});return send({})}
 if(path==='/save'){
  const stamp=t.stamps[t.origin==='Москва'?r.name:t.origin]
  if(t.src!=='example'&&nowMs()-stamp>900000)return send({error:'Сведения старше 15 минут. Обновите расписание.'},409)
  if(!r.alt)return send({error:'Нет резерва.'},400)
  if(db.prepare('SELECT 1 FROM plans WHERE task=?').get(b.id))return send({error:'Этот поиск уже сохранён. Начните новый для другого плана.'},409)
  event(b.id,'route_selected',{city:r.name})
  const valid=verify(t.data[r.name],r,t.args)
  if(!valid){event(b.id,'check_failed');return send({error:'Не удалось подтвердить рейсы.'},409)}
  const {choices,...savedPlan}=r
  const result={...savedPlan,origin:t.origin,day:t.day,src:t.src,stamp,args:t.args}
  db.exec('BEGIN')
  try{
   db.prepare('INSERT INTO plans VALUES(?,?,?)').run(b.id,b.owner,JSON.stringify(result))
   event(b.id,'plan_saved',{city:r.name});event(b.id,'plan_checked',{valid})
   db.exec('COMMIT')
  }catch(e){db.exec('ROLLBACK');throw e}
  return send(result)
 }
 send({},404)
 }catch(e){console.error(e.message);send({error:'Не удалось обработать запрос.'},400)}
})
setInterval(()=>{for(const [k,v] of active)if(nowMs()-v.created>3600000)active.delete(k)},300000).unref()
setInterval(()=>{for(const [k,v] of throttle)if(v.until<nowMs())throttle.delete(k)},60000).unref()
server.listen(port,host,()=>console.log('Поездки · http://'+host+':'+server.address().port))
