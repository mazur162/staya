import {choices as leisureChoices,poll as leisurePoll,vote as leisureVote,rebuildProgram} from './leisure-vote.mjs'
import {checkRail} from './group-seats.mjs'
import {AsyncLocalStorage} from 'node:async_hooks'
const railScope=new AsyncLocalStorage()
import {quality,suggestions,searchCatalog} from './catalog.mjs'
import {byDeadline,alternativesForTime} from './pace.mjs'
import {recover} from './recover.mjs'
import {withdrawn,rankOffers} from './replace.mjs'
import {explain} from './wish.mjs'
import {changeRequest,rebuild,expenses,spendingLimit,conflict} from './copilot.mjs'
import {groupWindow,alternatives} from './group-tools.mjs'
import {companyPath,participation,agreement} from './participation.mjs'
import {listings,allowedLink} from './listings.mjs'
const verified=rows=>rows.filter(e=>e.at!=null&&e.length&&(e.available===true||e.offer)&&e.available!==false)
import {makeGate} from './allowance.mjs'
const aiGate=makeGate()
import {mapAction} from './map.mjs'
import {explore} from './extras.mjs'
import {schedule} from './schedule.mjs'
import {footEnabled,daylight,walkBetween,measureGis} from './travel.mjs'

import {createServer} from 'node:http'
import {spawn} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {createInterface} from 'node:readline'
import {atlas,tags,build} from './guide.mjs'
let feed,until=0
async function agenda(){
 if(Date.now()<until)return feed
 until=Date.now()+120000
 feed=tool('afisha.mjs','tver_events',{}).catch(()=>{until=Date.now()+30000;throw Error('Афиша временно недоступна')});return feed
}
function tool(file,name,args){return new Promise((resolve,reject)=>{
 const proc=spawn(process.execPath,[fileURLToPath(new URL(file,import.meta.url))],{timeout:12000})
 const call=(id,method,params={})=>proc.stdin.write(JSON.stringify({jsonrpc:'2.0',id,method,params})+'\n')
 proc.on('error',reject);proc.on('close',()=>reject(Error('Нет ответа')))
 proc.stdin.on('error',reject)
 createInterface({input:proc.stdout}).on('line',line=>{
 try{
 const {id,result}=JSON.parse(line)
 if(id===1){call(undefined,'notifications/initialized');call(2,'tools/call',{name,arguments:args});proc.stdin.end()}
 if(id===2)resolve(JSON.parse(result.content[0].text))
 }catch(e){reject(e)}
 })
 call(1,'initialize',{protocolVersion:'2025-06-18',clientInfo:{name:'staya',version:'1'},capabilities:{}})
 })
}
import {DatabaseSync} from 'node:sqlite'
import {randomUUID,createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {loadCity,initialize,plan,moscow} from '../engine.mjs'
const read=f=>readFileSync(new URL(f,import.meta.url))
const snapshot={...JSON.parse(read('../example.json')),...JSON.parse(read('../destinations.json')).data}
const cities=atlas.map(x=>x[0])
const prefs=x=>Array.isArray(x)?[...new Set(x.filter(i=>Number.isInteger(i)&&i>=0&&i<tags.length))]:[]
// guide.mjs exposes the same builder via MCP. No child process per HTTP request.
function assemble(route,city,day,people,ideas,events=[]){
 if(!route.main)return []
 return build({city,day,start:route.out[1]+30,end:Math.min(1320,route.main[0]-30),people:people.map(p=>({interests:prefs(p.interests)})),ideas:ideas.filter(x=>x.city===city),events})
}
import {fit,shiftDay,withReturn} from './window.mjs'
async function tripData(city,day,to,demo){
 const delta=Math.floor(to/1440)
 if(demo&&delta)throw Error('В примере только один день. Для другой даты выбери живой подбор.')
 if(demo)return snapshot[cities[city]]
 if(!delta)return trains(city,day)
 const [out,back]=await Promise.all([trains(city,day),trains(city,shiftDay(day,delta))])
 return withReturn(out,back,delta)
}
function itinerary(data,city,from,to,walk,ideas,limit){
 return {kind:data.kind,asOf:data.asOf,...fit(data,from,to,walk,limit,ideas.filter(x=>x.city===city)),name:cities[city]}
}
import {setup,enrich,consult,interpret,searchSources} from './agent.mjs'
const previews=new Map()
const db=new DatabaseSync(process.env.FLOCK_DB||':memory:')
db.exec('PRAGMA busy_timeout=1500')
setup(db)
measureGis(db)
import {calendarStore} from './composio-calendar.mjs'
import {compareDates,fits,weekends} from './weekend.mjs'
const calendars=calendarStore(db),comparing=new Set()
db.exec('CREATE TABLE IF NOT EXISTS rooms(id TEXT PRIMARY KEY,body TEXT,expires INTEGER)')
db.exec('CREATE TABLE IF NOT EXISTS funnel(k TEXT PRIMARY KEY,created INTEGER,joined INTEGER DEFAULT 0,built INTEGER DEFAULT 0,pinned INTEGER DEFAULT 0,edited INTEGER DEFAULT 0,preferences INTEGER DEFAULT 0,failed INTEGER DEFAULT 0,backup INTEGER DEFAULT 0,copied INTEGER DEFAULT 0)')
function mark(id,step){
 db.prepare('UPDATE funnel SET '+step+'=1 WHERE k=?').run(id)
}
db.exec('CREATE TABLE IF NOT EXISTS checks(k TEXT PRIMARY KEY,joined INTEGER DEFAULT 0,built INTEGER DEFAULT 0,pinned INTEGER DEFAULT 0)')
db.exec(`CREATE TABLE IF NOT EXISTS journey(at INTEGER,room TEXT,actor TEXT,qa INTEGER,step TEXT,ms INTEGER,rev INTEGER);
CREATE INDEX IF NOT EXISTS journey_step ON journey(qa,step,room,at)`)
function journey(qa){
 const counts=Object.fromEntries(db.prepare('SELECT step,count(*) n FROM journey WHERE qa=? GROUP BY step').all(qa).map(x=>[x.step,x.n]))
 const cohort=db.prepare(`WITH groups AS (SELECT room,min(at) t FROM journey WHERE qa=? AND step='group' GROUP BY room)
 SELECT count(*) mature,total(EXISTS(SELECT 1 FROM journey j WHERE j.qa=? AND j.room=g.room AND j.step='agreed' AND j.at BETWEEN t AND t+86400000)) won FROM groups g WHERE t<=?`).get(qa,qa,Date.now()-86400000)
 const speed=db.prepare("SELECT ms FROM journey WHERE qa=? AND step IN ('ask_ok','ask_error') ORDER BY ms").all(qa)
 const audience=db.prepare(`SELECT count(DISTINCT actor) profiles,
 count(DISTINCT CASE WHEN step IN ('ask_start','route_start') THEN actor END) seekers,
 count(DISTINCT CASE WHEN step IN ('ask_ok','route_ok') THEN actor END) finders,
 count(DISTINCT CASE WHEN step='map_ready' THEN actor END) maps,
 count(DISTINCT CASE WHEN step='map_select' THEN actor END) selectors,
 count(DISTINCT CASE WHEN step='map_replace' THEN actor END) changers,
 count(DISTINCT CASE WHEN step='map_swapped' THEN actor END) swapped,
 count(DISTINCT CASE WHEN step='map_saved' THEN actor END) kept
 FROM journey WHERE qa=?`).get(qa)
 const daily=db.prepare(`SELECT date(at/1000,'unixepoch','+3 hours') day,count(distinct actor) users,
 sum(step IN ('ask_ok','route_ok')) plans,sum(step='agreed') saves FROM journey WHERE qa=? GROUP BY 1 ORDER BY 1 DESC LIMIT 7`).all(qa)
 // Twelve consecutive five-minute intervals ending in the last active interval (Moscow).
 const intervals=db.prepare(`SELECT CAST(at/300000 AS INTEGER) slot,count(*) events,
 count(distinct actor) users,sum(step IN ('ask_start','route_start')) requests,
 sum(step IN ('ask_ok','route_ok')) results,sum(step IN ('ask_error','route_error')) errors
 FROM journey WHERE qa=? AND at>=(SELECT CAST(max(at)/300000 AS INTEGER)*300000-3300000 FROM journey WHERE qa=?)
 GROUP BY 1 ORDER BY 1`).all(qa,qa)
 const series=intervals.length?Array.from({length:12},(_,i)=>{
  const slot=intervals.at(-1).slot-11+i
  return {time:new Date(slot*300000+10800000).toISOString().slice(5,16).replace('T',' '),events:0,users:0,requests:0,results:0,errors:0,...intervals.find(x=>x.slot===slot)}
 }):[]
 const ratio=(a,b)=>counts[b]?Math.round(1000*(counts[a]||0)/counts[b])/10:null
 const qualityStats={wishPercent:ratio('quality_covered','quality_requested'),walkPercent:ratio('quality_calculated','quality_legs'),localLegs:counts.quality_osm||0,catalogStops:counts.quality_catalog||0,railTimeouts:counts.rail_deadline||0}
 return {leisureStats:{success:ratio('leisure_rebuilt','leisure_consensus'),votes:counts.leisure_vote||0},qualityStats,series,path:companyPath(db,qa),participation:participation(db,qa),...counts,...cohort,...audience,daily,median:speed[Math.ceil(speed.length*.5)-1]?.ms??null,p95:speed[Math.ceil(speed.length*.95)-1]?.ms??null}
}
const stats=()=>({journey:journey(0),testJourney:journey(1),...db.prepare('SELECT count(*) created,total(joined) joined,total(built) built,total(pinned) pinned,total(edited) edited,total(preferences) preferences,total(failed) failed,total(backup) backup,total(copied) copied,min(created) since FROM funnel').get(),qa:db.prepare('SELECT count(*) created,total(joined) joined,total(built) built,total(pinned) pinned FROM checks').get()})
const files={'/go/mini.html':['mini.html','text/html'],'/go/mini.js':['mini.js','text/javascript'],'/go/mini.css':['mini.css','text/css'],'/go/volt-avatar.jpg':['volt-avatar.jpg','image/jpeg'],'/go/tickets.css':['tickets.css','text/css'],'/go/tickets.js':['tickets.js','text/javascript'],'/go/consent.css':['consent.css','text/css'],'/go/consent.js':['consent.js','text/javascript'],'/go/volt.js':['volt.js','text/javascript'],...Object.fromEntries(['unbounded-en.woff2','unbounded-ru.woff2'].map(f=>['/go/'+f,[f,'font/woff2']])),'/go/unbounded-LICENSE':['unbounded-LICENSE','text/plain'],'/go/manrope-LICENSE':['manrope-LICENSE','text/plain'],'/go/faces.webp':['faces.webp','image/webp'],'/go/walk.webp':['walk.webp','image/webp'],...Object.fromEntries(['leaflet.js','leaflet.css','map.js','map.css'].map(f=>['/go/'+f,[f,f.endsWith('.js')?'text/javascript':'text/css']])),'/go/volt.webp':['volt.webp','image/webp'],'/go/wolf.svg':['wolf.svg','image/svg+xml'],...Object.fromEntries(Array.from({length:6},(_,i)=>['/go/city'+i+'.webp',['city'+i+'.webp','image/webp']])),'/go/':['index.html','text/html'],'/go/app.js':['app.js','text/javascript'],'/go/app.css':['app.css','text/css'],'/go/bird.svg':['bird.svg','image/svg+xml'],'/go/sky.svg':['sky.svg','image/svg+xml'],'/go/ru.woff2':['ru.woff2','font/woff2'],'/go/en.woff2':['en.woff2','font/woff2']}
const waterfront=new Map([[3,2],[2,4],[17,2],[11,2],[8,2],[15,4],[0,2],[9,4],[16,2],[4,4]])
const coordinates=[[56.31,38.13],[55.1,38.76],[56.86,35.91],[56.74,37.17],[56.39,38.72],[56.13,40.41],[56.04,35.96],[56.34,37.52],[55.73,36.86],[55.91,36.86],[54.51,36.26],[56.87,37.35],[56.33,36.73],[55.51,36.03],[54.92,37.41],[54.19,37.62],[56.29,37.48],[56.18,36.98]]
import {forecastAt,adapt,googleClientId} from './sky.mjs'
import {commonTime,validSlots} from './availability.mjs'
for(const [type,names] of Object.entries({
 'text/css':['ui.css','common.css','poster.css','chat.css','board.css'],
 'text/javascript':['ui.js'],
 'font/woff2':['sofia-en.woff2','sofia-ru.woff2','golos-en.woff2','golos-ru.woff2'],
 'text/plain':['golos-LICENSE','sofia-LICENSE']
}))for(const name of names)files['/go/'+name]=[name,type]
for(const file of ['volt-alerts.js','volt-alerts.css','calendar-done.js','calendar-reader.mjs','ical.min.mjs','together.js','together.css','ical-LICENSE'])files['/go/'+file]=[file,file.endsWith('css')?'text/css':file.endsWith('LICENSE')?'text/plain':'text/javascript']
const forecast=(i,day)=>forecastAt(coordinates[i],day)
const cache=new Map(),rates=new Map()
let active=0
setInterval(()=>{rates.clear();for(const [k,v] of previews)if(Date.now()-v.stamp>900000)previews.delete(k);db.prepare('DELETE FROM ai_cache WHERE expires<?').run(Date.now());db.prepare('DELETE FROM rooms WHERE expires<?').run(Date.now());for(const [k,v] of cache)if(Date.now()-v.at>900000)cache.delete(k)},60000)
// Single MCP handshake per process. A failed initialization never poisons later calls.
let opening
function connectRail(){
 if(!opening)opening=initialize().catch(e=>{opening=null;throw e})
 return opening
}
if(process.env.CREDENTIALS_DIRECTORY)void connectRail().catch(()=>{})
const waiting=[]
import {withRasp,retryDirection,scheduleLinks} from './rasp.mjs'
function fetchTimetable(i,date){
 return withRasp(()=>tutuSchedule(i,date),cities[i],date,db,railScope.getStore()===true)
}
async function tutuSchedule(i,date){
 if(active>=4){
  if(waiting.length>=20)throw Error('Очередь занята. Повтори через минуту.')
  await new Promise((resolve,reject)=>{
   const wake=()=>{clearTimeout(timeout);resolve()}
   const timeout=setTimeout(()=>{waiting.splice(waiting.indexOf(wake),1);reject(Error('Очередь занята. Повтори через минуту.'))},2500)
   waiting.push(wake)
  })
 }else active++
 try{
  await retryDirection(connectRail)
  return await loadCity(cities[i],date,retryDirection)
 }finally{if(waiting.length)waiting.shift()();else active--}
}
// Only confirmed schedules. Keep the original 15 minute TTL across deployments.
db.exec('CREATE TABLE IF NOT EXISTS rail_cache(k TEXT PRIMARY KEY, at INTEGER, data TEXT)')
db.prepare('DELETE FROM rail_cache WHERE at<?').run(Date.now()-900000)
function freshRail(i,date){
 const key=i+date
 const local=cache.get(key)
 if(local&&Date.now()-local.at<=900000)return !!local.ready
 const row=db.prepare('SELECT at,data FROM rail_cache WHERE k=? AND at>=?').get(key,Date.now()-900000)
 if(!row)return false
 cache.set(key,{at:row.at,data:Promise.resolve(JSON.parse(row.data)),ready:true})
 return true
}
import {book} from './rail-book.mjs'
import {modes,fetchAlternatives} from './alternate-rail.mjs'
const pendingOptions=new Map()
const lateSeats=new WeakMap()
function ticketCheck(p,party,ms){
 const previous=lateSeats.get(p.route)
 if(previous&&previous.until>Date.now()&&previous.party===party){
  lateSeats.delete(p.route)
  return byDeadline(previous.task,Date.now()+ms,{status:'unknown',party})
 }
 const task=checkRail(p,party,timetable?.alternatives(p.route.name,p.day)||[],connectRail)
 if(ms<=1000&&p.route.kind==='rail')lateSeats.set(p.route,{party,task,until:Date.now()+60000})
 return byDeadline(task,Date.now()+ms,{status:'unknown',party})
}
async function alternateDepartures(city,day,deadline){
 if(!timetable||!modes[city])return []
 const existing=timetable.alternatives(city,day)
 if(existing.length)return existing
 const k=city+day
 if(!pendingOptions.has(k)){
  if(pendingOptions.size>=6)return []
  const task=connectRail().then(()=>fetchAlternatives(city,day)).then(rows=>{
   timetable.saveOptions(city,day,rows)
   return timetable.alternatives(city,day)
  }).catch(()=>[]).finally(()=>pendingOptions.delete(k))
  pendingOptions.set(k,task)
 }
 return byDeadline(pendingOptions.get(k),deadline,[])
}
const timetable=process.env.RAIL_BOOK?book(process.env.RAIL_BOOK):null
async function trains(i,date){
 if(timetable){
  try{
   timetable.request(cities[i],date)
   const saved=timetable.get(cities[i],date)
   if(saved)return saved
  }catch{console.warn('Timetable unavailable')}
 }
 freshRail(i,date)
 const key=i+date
 let hit=cache.get(key)
 if(!hit||Date.now()-hit.at>900000){
  hit={at:Date.now(),ready:false,data:fetchTimetable(i,date).then(data=>{
   hit.ready=true
   if(!data.provider)try{timetable?.put(cities[i],date,data)}catch{console.warn('Timetable write failed')}
   try{if(data.provider!=='yandex')db.prepare('INSERT OR REPLACE INTO rail_cache VALUES(?,?,?)').run(key,hit.at,JSON.stringify(data))}catch{}
   return data
  })}
  cache.set(key,hit)
 }
 try{return await hit.data}catch{if(cache.get(key)===hit)cache.delete(key);throw Error('Не удалось получить расписание поездов. Попробуй позже или выбери другой город.')}
}
const valid=(n,m)=>Number.isInteger(n)&&n>=0&&n<=m
const check=x=>{if(!x)throw Error('Проверь дату, имя и время поездки.')}
import {simpleIntent,failureKind} from './intent-fast.mjs'
import {telegramWatch} from './volt-notify.mjs'
import {miniPlanner} from './mini-planner.mjs'
const voltConfig={db,calendars,forecast,rail:(i,d,t)=>tripData(i,d,t,false),moscow,
 understand:(me,q,ctx)=>consult(db,me,q,{...ctx,telegram:true},[]),
 arrange:async({program,ideas,route,city,day,weather,priority})=>{
  const checked=await schedule(program,ideas,route,city,day,coordinates[city],priority)
  return adapt(checked,ideas,route,city,day,coordinates[city],weather,priority)
 }}
const watch=telegramWatch(voltConfig)
const mini=miniPlanner(voltConfig)
const server=createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store')
 res.setHeader('Referrer-Policy','strict-origin-when-cross-origin')
 res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' data: https://thumb.wikimedia.org https://upload.wikimedia.org https://tile.openstreetmap.org https://spontanno.space; frame-src https://yandex.st https://accounts.google.com; worker-src 'self'; script-src 'self' https://accounts.google.com/gsi/client; style-src 'self' https://accounts.google.com; connect-src 'self' https://www.googleapis.com https://accounts.google.com; frame-ancestors 'self' https://web.telegram.org https://webk.telegram.org https://webz.telegram.org; base-uri 'none'; object-src 'none'")
 const started=Date.now()
 let streaming=false
 let shown=false
 const stage=step=>{if(!shown&&streaming&&!res.destroyed)res.write(JSON.stringify({step})+'\n')}
 let observe=()=>{}
 const send=(v,s=200)=>{try{observe(v,s)}catch{console.warn('journey write failed')}if(streaming)return res.end(JSON.stringify({result:v})+'\n');res.writeHead(s,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(v))}
 try{
 if(req.url==='/internal-flock')return send(stats())
 if(req.url==='/go')return res.writeHead(302,{Location:'/go/'}).end()
 if(req.url.startsWith('/go/?calendarReturn='))return calendars.callback(req,res,new URL(req.url,'https://localhost').searchParams.get('calendarReturn'))
 if(req.url.startsWith('/go/?')){
  const variant=new URL(req.url,'http://localhost').searchParams.get('v')
  if(variant==='2'||variant==='3'){
   res.setHeader('Content-Type','text/html; charset=utf-8')
   return res.end(read('page'+variant+'.html'))
  }
 }
 const file=files[req.url.split("?")[0]]
 if(Array.isArray(file)){res.setHeader('Content-Type',file[1]);return res.end(read(file[0]))}
 if(req.url==='/go/mini'&&req.method==='POST'&&req.headers['content-type']==='application/json'){
  let raw=''
  for await(const b of req){raw+=b;if(raw.length>12000)return send({},413)}
  const ip='mini:'+String(req.headers['x-real-ip']||req.socket.remoteAddress)
  rates.set(ip,(rates.get(ip)||0)+1)
  if(rates.get(ip)>300)return send({error:'Подожди минуту перед следующим запросом.'},429)
  try{return send(await mini(JSON.parse(raw)))}
  catch(e){
   if(e.public)return send({error:e.message},e.status||400)
   if(e instanceof SyntaxError)return send({error:'Не удалось прочитать данные.'},400)
   console.warn('Mini App operation failed')
   return send({error:'Не удалось обновить поездку. Повтори попытку.'},503)
  }
 }
 if(req.url==='/go/session'&&req.method==='POST'&&req.headers['content-type']==='application/json'){
  let raw=''
  for await(const b of req){raw+=b;if(raw.length>10000)return send({},413)}
  const session=watch.chat.session(JSON.parse(raw).data)
  return session?send(session):send({},401)
 }
 if(req.url!=='/go/api'||req.method!=='POST'||req.headers['content-type']!=='application/json')return send({},404)
 let raw=''
 for await(const b of req){raw+=b;if(raw.length>4096)return send({},413)}
 let {op,id,token,name,vote,votes,from,to,day,city,demo,walk,limit=43200,tickets,idea,revision,at,duration,note,interests,test}=JSON.parse(raw)
 const ip=req.headers['x-real-ip']||req.socket.remoteAddress
 const profile=typeof token==='string'&&/^[a-f0-9-]{36}$/.test(token)?token:ip
 rates.set(profile,(rates.get(profile)||0)+1)
 if(rates.get(profile)>140)return send({error:'Слишком много запросов. Подожди минуту.'},429)
 const today=moscow(),max=moscow(Date.now()+29*86400000)
 const validDay=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&d>=today&&d<=max&&new Date(d).toISOString().slice(0,10)===d
 const qa=id&&op!=='create'?!!db.prepare('SELECT 1 FROM checks WHERE k=?').get(String(id)):test===true
 railScope.enterWith(qa)
 const record=(step,key=id,rev=revision)=>{
 if(typeof token!=='string'||!/^[a-f0-9-]{36}$/.test(token))return
 const actor=createHash('sha256').update('journey:'+token).digest('hex')
 db.prepare('INSERT INTO journey VALUES(?,?,?,?,?,?,?)').run(Date.now(),typeof key==='string'?key.slice(0,36):'',actor,+qa,step,Date.now()-started,Number.isInteger(rev)?rev:null)
 }
 if(op==='catalog'){
  const q=JSON.parse(raw).query
  check(valid(city,cities.length-1)&&validDay(day)&&typeof q==='string'&&q.length<=70)
  record('catalog_search')
  return send({places:searchCatalog(city,q,day)})
 }
 if(op==='track'){
 const step=JSON.parse(raw).step
 check(['share_open','native_share','join_submit','compare_open','variant_pick','review_open','confirm_attempt','rebuild_start','open','invite_open','input','conflict','ticket_open','ticket_alternatives','map_ready','map_select','map_replace'].includes(step))
 record(step);return send({ok:true})
 }
 if(['ask','route'].includes(op)&&!demo){
 const action=op
 const wait=aiGate(profile)
 if(wait){record('paced');return send({error:'Подожди '+wait+' с и повтори запрос. Пожелания сохранены.'},429)}
 record(action+'_start')
 observe=(v,status)=>{try{
 const ok=status===200&&(action==='ask'?v.draft:v.route?.main)
 record(action+(ok?'_ok':'_error'))
 if(action==='ask'&&!ok)record('reason_'+failureKind(v.error))
 if(ok){
 if(action==='ask'&&v.draft?.program){
  const q=quality(v.draft)
  record('quality_plan')
  for(const [key,count] of Object.entries(q))for(let i=0;i<count;i++)record('quality_'+key)
  if(q.requested&&q.covered===q.requested)record('quality_full')
  if(v.variants?.length)record('quality_choices')
  for(const gap of v.draft.gaps||[])record('gap_'+gap.code)
 }
 const ai=(v.draft||v).ai
 record(action+(!ai||ai.error?'_local':ai.sources?.length?'_ai_web':'_ai'))
 }
 if(!ok&&id&&!qa)mark(id,'failed')
 }catch{}}
 }
 if(op==='guide'){
 const {kind,until}=JSON.parse(raw)
 check(valid(city,cities.length-1)&&validDay(day)&&['cafe','sights','stay','conditions'].includes(kind))
 if(kind==='stay')check(validDay(until)&&until>day)
 const data=await explore({city:cities[city],center:coordinates[city],day,kind,until,weather:()=>forecast(city,day)})
 if(kind!=='conditions')record('guide_'+kind+(data.unavailable?'_error':''))
 return send(data)
 }
 if(op==='foot'){
 const {a,b}=JSON.parse(raw)
 if(!Number.isInteger(city)||!atlas[city]||a===b||![a,b].every(n=>Number.isInteger(n)&&n>0&&atlas[city][n]))return send({},400)
 return send(await walkBetween(atlas[city],coordinates[city],a,b)||{status:'unknown'})
 }
 if(op==='ask'){
 const params=JSON.parse(raw)
 if(params.stream===true){
  streaming=true
  res.writeHead(200,{'Content-Type':'application/x-ndjson; charset=utf-8','X-Accel-Buffering':'no','Cache-Control':'no-store, no-transform'})
  stage('Проверяю условия поездки')
 }
 const times={}
 const tick=k=>{times[k]??=Date.now()-started}
 const {question,context,history}=JSON.parse(raw)
 check(typeof question==='string'&&question.trim()&&question.length<=420&&context&&valid(context.city,17)&&Array.isArray(history))
 const safe={today,city:context.city,destination:cities[context.city],interests:prefs(context.interests).map(i=>tags[i]),day:validDay(context.day)?context.day:today}
 for(const k of ['from','to'])if(/^([01]\d|2[0-3]):[0-5]\d$/.test(context[k]))safe[k]=context[k]
 for(const k of ['minimum','maximum'])if(valid(context[k],43200))safe[k]=context[k]
 const me=createHash('sha256').update(String(token)).digest('hex')
 check(typeof token==='string'&&/^[a-f0-9-]{36}$/.test(token))
 const existing=id?db.prepare('SELECT body FROM rooms WHERE id=? AND expires>?').get(id,Date.now()):null
 if(id&&!existing)throw Error('Поездка устарела. Создай новую.')
 const group=existing?JSON.parse(existing.body):null
 if(group&&revision!==group.revision)throw Error('Друзья изменили план. Повтори запрос после обновления.')
 const roster=group?.people||[],mine=roster.find(p=>p.key===me)
 const ballot=context.votes??mine?.votes??[]
 check(Array.isArray(ballot)&&ballot.length<=cities.length&&ballot.every(i=>valid(i,cities.length-1)))
 const currentVotes=[...new Set(ballot)]
 const voters=roster.filter(p=>p.key!==me)
 if(currentVotes.length||mine)voters.push({...mine,votes:currentVotes,interests:context.interests})
 safe.friends=voters.map(p=>({votes:(p.votes||[p.vote]).map(i=>cities[i]),interests:prefs(p.interests).map(i=>tags[i]),from:p.from,to:p.to}))
 const budget=expenses(context.budget)
 const cap=spendingLimit(question)
 if(cap!==undefined)budget.cap=cap
 const change=changeRequest(question)
 const source=params.previous?previews.get(params.previous):null
 if(change&&(params.previous||group?.pin)){
  if(params.previous&&(!source?.draft||source.id!==(id||'')||source.owner!==me||Date.now()-source.stamp>900000||source.revision!==group?.revision))throw Error('Черновик устарел. Открой сохранённый план или собери новый.')
  const d=source?.draft||group.pin
  if(group&&(!mine||!source&&d.savedRevision!==group.revision))throw Error('Изменились условия группы. Собери новый план.')
  if(d.city!==context.city||d.day!==context.day||!validDay(d.day))throw Error('Открой исходный город и дату или собери новый план.')
  if(params.fromAt!=null&&!valid(params.fromAt,1439))throw Error('Уточни время начала.')
  const personal=source?.personal||{from:mine.from,to:mine.to,walk:mine.walk??group.walk,limit:mine.limit??43200,interests:mine.interests||[]}
  const people=[...roster.filter(p=>p.key!==me),personal]
  let {end,low,high}=groupWindow({people:people.map(p=>({...p,walk:p.walk??group?.walk,limit:p.limit??43200}))})
  const fitSlot=commonTime([...people.slice(0,-1),{...personal,windows:mine?.windows}]).find(([a,b])=>a<=d.route.out[0]&&b>=d.route.main[1])
  if(!fitSlot)throw Error('Поездка не помещается в общее время. Собери маршрут заново.')
  end=fitSlot[1]
  const city=d.city,day=d.day
  record('replan_start')
  stage('Сверяю обратные электрички и афишу · '+cities[city])
  const [data,feed,weather,sun]=await Promise.all([tripData(city,day,end,false),listings(city,day,agenda).catch(()=>({events:[],failed:true})),forecast(city,day),daylight(coordinates[city],day)])
  stage('Проверяю сеансы и время до вокзала')
  const now=day===today?Math.floor((Date.now()+10800000)%86400000/60000):0
  const climateByStop=new WeakMap()
  const arrange=async (...args)=>{
   const planned=await schedule(...args)
   if(change.rain||!weather)return planned
   const result=await adapt(planned,...args.slice(1,6),weather,args[6])
   for(const x of result.program)climateByStop.set(x,result.weatherChange)
   return result.program
  }
  const updates=await rebuild({arrange,previous:d,change,now,fromAt:params.fromAt,data,feed:feed.events,people,ideas:source?.ideas||group?.ideas||[],center:coordinates[city],low,high,end})
  const {ideas,...plan}=updates
  stage('Сверяю новый маршрут с прежним')
  const stamp=Date.now(),draftId=randomUUID()
  const draft={...d,...plan,stamp,weather,weatherChange:climateByStop.get(plan.program.at(-1)),sun,ai:null,waterPlace:null,missingFeeds:feed.failed,budget,sessions:feed.events.filter(x=>x.at==null||x.at>=d.route.out[1]&&x.at<plan.route.main[0]).slice(0,24)}
  for(const k of ['snapshot','version','savedRevision'])delete draft[k]
  const selected=people.map(x=>prefs(x.interests).map(i=>tags[i]))
  explain(draft,selected.flat(),ideas,draft.program,feed.events,people.length)
  previews.set(draftId,{stamp,owner:me,id:id||'',revision:group?.revision,draft,ideas,personal,ballot:source?.ballot??mine?.votes??[]})
  record('replan_ready')
  return send({draft,draftId,ideas:ideas.filter(x=>x.city===city),participants:people.length,votes:voters.filter(p=>p.votes?.includes(city)).length,personal,selected,variants:[]})
 }
 if(change&&(change.minutes!==0||change.sold)&&!group?.pin)throw Error('Сначала собери маршрут, чтобы изменить оставшуюся часть дня.')
 let fallback=''
 const simple=simpleIntent(question,safe,history)
 const hint=simple||interpret(question,safe)
 if(!simple&&(hint.explicit||context.auto===false)&&!/[0-9][.\/]|январ|феврал/i.test(question)){
 const date=hint.patch.day||safe.day
 if(validDay(date))trains(hint.explicit?hint.patch.city:safe.city,date).catch(()=>{})
 }
 stage(simple?'Разбираю город и пожелания':'Вольт разбирает пожелания')
 const {patch,explicit}=simple||await consult(db,me,question,safe,history.filter(x=>typeof x==='string').slice(-2).map(x=>x.slice(0,240))).catch(e=>{
 fallback=(e.message.includes('месяц')?'Месячный бюджет ИИ исчерпан.':'Вольт не ответил.')+' План собран по расписанию и простым правилам. Проверь условия.'
 const result=interpret(question,safe)
 const literal=question.toLowerCase().match(/(?:^|\s)(\d{1,2})\s*(янв|фев|мар|апр|мая|июн|июл|авг|сен|окт|ноя|дек)/)
 if(literal){
 const m='янв фев мар апр мая июн июл авг сен окт ноя дек'.split(' ').indexOf(literal[2])+1
 const md=String(m).padStart(2,'0')+'-'+literal[1].padStart(2,'0')
 result.patch.day=(Number(today.slice(0,4))+Number(md<today.slice(5)))+'-'+md
 }
 if(/\d[./-]\d/.test(question))throw Error(fallback+' Выбери дату в календаре и укажи время через двоеточие.')
 return result
 })
 if(group&&patch.day&&patch.day!==group.day)throw Error('У группы уже выбрана дата '+group.day+'. Для другой даты открой новую поездку.')
 const day=group?.day||patch.day||safe.day
 if(!validDay(day))throw Error('Нужна дата в ближайшие 30 дней.')
 const minutes=t=>Number(t.slice(0,2))*60+Number(t.slice(3))
 const votes=cities.map((_,i)=>voters.filter(p=>(p.votes||[p.vote]).includes(i)).length)
 const personal={
 from:minutes(patch.from||safe.from||'08:00'),
 to:minutes(patch.to||safe.to||'21:00')+1440*(valid(context.offset,29)?context.offset:0),
 walk:patch.minimum||safe.minimum||180,limit:patch.maximum||safe.maximum||43200,
 interests:prefs(patch.interests??context.interests)}
 for(const i of simple?.ids||[])if(!personal.interests.includes(i))personal.interests.push(i)
 const noTheatre=/без (?:театр|спектакл)|не хочу (?:в )?(?:театр|спектакл)/i.test(question)
 if(noTheatre)personal.interests=personal.interests.filter(i=>i!==5)
 check(personal.from<personal.to&&personal.walk>0&&personal.limit>=personal.walk&&personal.to<=43199)
 const team=[...roster.filter(p=>p.key!==me),{...personal,windows:mine?.windows}]
 const windows=commonTime(team),usingCalendar=team.some(p=>p.windows)
 if(usingCalendar)stage('Сверяю свободное время · '+team.filter(p=>p.windows).length+' календ.')
 const members=team.map(({windows,...p})=>p)
 if(!noTheatre&&/театр|спектакл/i.test(question)&&!/без театра|не хочу театр/i.test(question)&&!personal.interests.includes(5))personal.interests.push(5)
 if(/обед|поесть/i.test(question)&&!/без обеда/i.test(question)&&!personal.interests.includes(3))personal.interests.push(3)
 if(/музе/i.test(question)&&!/без музе/i.test(question)&&!personal.interests.includes(2))personal.interests.push(2)
 if(/афиш|концерт|мероприят|событи|экскурси/i.test(question)&&!personal.interests.includes(6))personal.interests.push(6)
 stage('Ищу общее время · участников '+members.length)
 const {start,end,low,high,possible}=groupWindow({people:members.map(p=>({from:p.from,to:p.to,walk:p.walk??group?.walk,limit:p.limit??43200}))})
 if(usingCalendar&&!windows.some(([a,b])=>b-a>=low+60))throw Error('Нет общего времени на дорогу и прогулку. Проверь календари или выбери другой день.')
 if(!possible)throw Error('Не хватает общего времени. '+conflict({start,end,low,high}))
 if(!validDay(shiftDay(day,Math.floor(end/1440))))throw Error('Дата возвращения выходит за период расписания.')
 const current=new Date(Date.now()+10800000)
 const earliest=day===today?Math.max(start,current.getUTCHours()*60+current.getUTCMinutes()+10):start
 const water=/у вод|к вод|озер|озёр|набережн|рек[аеуи]|волг[еуа]|пляж/i.test(question)
 const auto=context.auto!==false
 const suggested=explicit?patch.city:!auto?safe.city:patch.city??safe.city
 if(water&&!personal.interests.includes(1))personal.interests.push(1)
 const ranking=cities.map((_,i)=>i).sort((a,b)=>votes[b]-votes[a]||Number(b===suggested)-Number(a===suggested)||Number(b===safe.city)-Number(a===safe.city))
 const waterRank=[...waterfront.keys()].sort((a,b)=>votes[b]-votes[a]||Number(b===suggested&&patch.city!==undefined)-Number(a===suggested&&patch.city!==undefined))
 const candidates=explicit||!auto?[suggested]:water?waterRank.slice(0,4):[...new Set([...ranking.filter(i=>votes[i]),suggested,...ranking])].slice(0,4)
 // Tie-break only unranked waterfront suggestions within the original shortlist.
 if(auto&&water&&!explicit&&patch.city===undefined){
 const warm=new Set(candidates.filter(i=>freshRail(i,day)))
 candidates.sort((a,b)=>votes[b]-votes[a]||Number(warm.has(b))-Number(warm.has(a)))
 }
 const variants=[]
 const clockLabel=m=>String(Math.floor(m/60)%24).padStart(2,'0')+':'+String(m%60).padStart(2,'0')
 const windowText=clockLabel(earliest)+'–'+clockLabel(end)+(end>=1440?' (+'+Math.floor(end/1440)+' дн.)':'')

 
 // Do not consume a reserve pair speculatively for an unselected city.
 tick('intent')
 const near=[]
 let failed=0
 for(const city of candidates){
 if(variants.length&&(variants.length>=2||!freshRail(city,day)||Date.now()-started>3300))break
 if(!variants.length){
 const samples=[...new Set(members.flatMap(p=>p.interests||[]))].map(i=>atlas[city][({0:1,1:2,2:3,4:4})[i]]).filter(Boolean)
 if(samples.length)stage('Идеи из каталога · '+samples.slice(0,2).join(', '))
 stage(cities[city]+' · '+windowText+' · ищу электрички и афишу')
 }
 try{

 // Only speculate on the first requested destination, never every city in the shortlist.
 const members=team.map(({windows,...p})=>({...p,interests:[...(p.interests||[])]}))
 const first=city===candidates[0]
 const sources=first&&!fallback?searchSources(db,city,day,members).catch(()=>[]):null
 const ticketPlan=group?.ideas.some(x=>x.city===city&&x.link)
 const wantsShows=members.some(p=>p.interests.includes(6)||(!noTheatre&&p.interests.includes(5)))||/сеанс|билет|афиш|концерт|фестивал|экскурс/i.test(question)
 const feedTime=ticketPlan?undefined:started+(wantsShows?2950:850)
 const listingTask=listings(city,day,agenda,feedTime).catch(()=>({events:[],failed:true}))
 const weatherTask=forecast(city,day),sunTask=daylight(coordinates[city],day)
 let data
 let timer
 try{
 // Continue fetching in the shared cache so a retry reuses work.
 const left=Math.max(0,3600-(Date.now()-started))
 if(!left&&!freshRail(city,day)){failed++;continue}
 data=await Promise.race([tripData(city,day,end,false),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('rail timeout')),Math.max(100,left))})])
  }catch(err){record(err.message==='rail timeout'?'rail_deadline':'rail_unavailable');failed++;continue}finally{clearTimeout(timer)}
 if(!variants.length){
 times.railSource=data.provider||'tutu'
 record('rail_'+times.railSource)
 }
 tick('rail')
 let feeds=await listingTask
 // If trains took longer than the optional feed, collect any completed cached results.
 if(feeds.failed&&feedTime&&Date.now()>feedTime+50)feeds=await listings(city,day,agenda,Date.now()+10).catch(()=>feeds)
 const {events:sessions,failed:missingFeeds}=feeds
 tick('feeds')
 const partySize=team.length
 const original=group?.ideas.filter(x=>x.city===city)||[]
 const removed=withdrawn(original,sessions,partySize)
 const ideas=original.filter(x=>!removed.includes(x))
 const savedIdeas=removed.length?group.ideas.filter(x=>!removed.includes(x)):undefined
 if(removed.length)stage('Ищу замену сеансу без мест')

 if(removed.length&&!members.some(m=>m.interests.some(i=>i===5||i===6)))members[0].interests.push(6)
 const ordered=ideas.slice().sort((a,b)=>a.at-b.at)
 if(ordered.some((x,i)=>i&&ordered[i-1].at+ordered[i-1].duration>x.at))throw Error('Идеи друзей в городе '+cities[city]+' пересекаются. Разнесите их по времени.')
 let route=windows.map(([a,b])=>itinerary(data,city,Math.max(a,earliest),b,low,ideas,high)).find(r=>r.main)||{}
 if(!route.main&&timetable&&end<1440){
 const options=await alternateDepartures(cities[city],day,started+2900)
 for(const option of options){
 const candidate={...data,...option}
 const match=windows.map(([a,b])=>itinerary(candidate,city,Math.max(a,earliest),b,low,ideas,high)).find(r=>r.main)
 if(!match)continue
 data=candidate
 route=match
 times.railSource=option.kind==='outside'?'offline_lobnya':'offline_train'
 record('rail_'+times.railSource)
 break
 }
 }
 if(!route.main){
 if(!usingCalendar)for(const a of data.out)for(const b of data.back){
 const minutes=b[0]-a[1]-60
 if(minutes<low||minutes>high||ordered.some(x=>x.at<a[1]+30||x.at+x.duration>b[0]-30))continue
 if(day===today&&a[0]<=current.getUTCHours()*60+current.getUTCMinutes()+10)continue
 near.push({city,from:a[0],to:b[1],delta:Math.max(0,earliest-a[0])+Math.max(0,b[1]-end)})
 }
 continue
 }
 const events=verified(sessions).filter(e=>!globalThis.StayaTickets.short(e,members.length)).filter(e=>!noTheatre||!/(театр|спектакл)/i.test([e.venue,e.category].join(' ')))
 rankOffers(events,removed,members)
 const pairs=[]
 let best=-Infinity,winningProgram
 const allTags=[...new Set(members.flatMap(m=>prefs(m.interests)))]
 // Reserve time for walking between requested activities before tie-breaking on trip length.
 const desired=allTags.filter(t=>t<=4||t===6)
 const activityMinutes=desired.reduce((sum,t)=>sum+[45,45,75,45,25,0,60][t],0)
 const targetStay=Math.min(high,Math.max(low,activityMinutes+Math.max(0,desired.length-1)*35+20))
 for(const out of data.out){
 if(out[0]<earliest||ordered.some(x=>x.at<out[1]+30))continue
 const backs=data.back.filter(b=>windows.some(([lo,hi])=>out[0]>=lo&&b[1]<=hi)&&b[1]<=end&&b[0]-out[1]-60>=low&&b[0]-out[1]-60<=high&&ordered.every(x=>x.at+x.duration<=b[0]-30))
 for(const main of backs){
 const stop=Math.min(main[0]-30,1320)
 const trial=build({city,day,start:out[1]+30,end:stop,people:members,ideas,events})
 const alt=backs.filter(x=>x[0]>=main[0]+15&&x[2]!==main[2]).at(-1)||null
 const included=new Set(trial.concat(ideas).map(x=>tags.indexOf(x.tag)))
 const covered=members.filter(p=>p.interests?.some(t=>included.has(t))).length
 const requested=allTags.filter(t=>included.has(t)).length
 const shortfall=Math.max(0,targetStay-(stop-out[1]-30))
 const score=covered*100+requested*15-Math.min(9,shortfall*.22)+(alt?6:0)+(included.has(5)?10:0)-(main[0]-out[1]-60-low)/1200-out[1]/5000
 pairs.push({out,main,alt,score,covered,requested,stay:main[0]-out[1]-60})
 if(score>best){best=score;winningProgram=trial;route={...route,out,main,alt,stay:main[0]-out[1]-60}}
 }
 }
 stage('Собираю день по интересам друзей')
 let program=winningProgram??assemble(route,city,day,members,ideas,events)
 if(!variants.length)stage('Есть поезда · '+clockLabel(route.out[0])+'–'+clockLabel(route.main[1]))
 tick('build')
 const baseProgram=structuredClone(program)
 const waterPlace=water&&waterfront.has(city)?atlas[city][waterfront.get(city)]:null
 // Verify alternative train pairs during generation. Publish only completed previews.
 const moreTask=variants.length?Promise.resolve([]):(()=>{
 const others=pairs.filter(x=>x.out[0]!==route.out[0]||x.main[1]!==route.main[1])
 const travel=x=>x.out[1]-x.out[0]+x.main[1]-x.main[0]
 const distinct=x=>Math.abs(x.out[0]-route.out[0])>=30||Math.abs(x.main[1]-route.main[1])>=30
 // Keep friends' requested stops ahead of marginal train-time savings.
 const quick=others.slice().sort((a,b)=>Number(distinct(b))-Number(distinct(a))||b.covered-a.covered||b.requested-a.requested||travel(a)-travel(b)||a.main[1]-b.main[1])[0]
 const late=others.filter(x=>x!==quick).sort((a,b)=>Number(distinct(b))-Number(distinct(a))||b.covered-a.covered||b.requested-a.requested||b.out[0]-a.out[0]||b.score-a.score)[0]
 return Promise.all([quick,late].filter(Boolean).map(async pair=>{
 const {score,covered,requested,...times}=pair
 const r={...route,...times}
 const stops=build({city,day,start:r.out[1]+30,end:Math.min(1320,r.main[0]-30),people:members,ideas,events})
 .filter(x=>!noTheatre||x.tag!==tags[5])
 if(waterPlace&&!stops.concat(ideas).some(x=>x.note===waterPlace)){
 const slot=stops.find(x=>x.tag==='Природа')||stops.find(x=>!x.link&&x.tag!=='Еда')
 if(slot){slot.note=waterPlace;slot.tag='Природа'}
 }
 const plan=await schedule(stops.map(x=>({...x,wanted:allTags.includes(tags.indexOf(x.tag))})),ideas,r,city,day,coordinates[city],waterPlace,undefined,members)
 if(!plan.length||waterPlace&&!plan.concat(ideas).some(x=>x.note===waterPlace))return
 return {r,plan}
 }).map(p=>p.catch(()=>null)))
 })()
 const prefer=plan=>plan.map(x=>({...x,wanted:allTags.includes(tags.indexOf(x.tag))}))
 const checked=schedule(prefer(baseProgram),ideas,route,city,day,coordinates[city],water&&waterfront.has(city)?atlas[city][waterfront.get(city)]:null,undefined,members).catch(()=>null)
 if(!variants.length&&!fallback)stage('Вольт уточняет программу')
 const aiJob=variants.length||fallback?null:enrich(db,city,day,members,ideas,route,program,sources)
 const ready=await checked
 const announce=stops=>{
 if(!streaming||shown||res.destroyed||!stops?.length||variants.length)return
 if(waterPlace&&!stops.concat(ideas).some(x=>x.note===waterPlace))return
 if(noTheatre&&stops.some(x=>x.tag===tags[5]))return
 shown=true
 tick('first')
 res.write(JSON.stringify({preview:{name:cities[city],day,out:route.out,back:route.main,items:stops.concat(ideas).sort((a,b)=>a.at-b.at).map(x=>({at:x.at,note:x.note,duration:x.duration}))}})+'\n')
 }
 if(ready?.length&&ready.every(x=>x.at>=route.out[1]&&x.at+x.duration<=route.main[0]))announce(ready)
 const sharedAI=fallback?{error:fallback}:aiJob?await byDeadline(aiJob,started+4020,{error:'ИИ не успел уточнить программу. Маршрут рассчитан по расписанию и интересам друзей.'}):null
 // Multiple requests may share a pending model result. Mutate only this copy.
 const ai=sharedAI?structuredClone(sharedAI):null
 tick('ai')
 if(ai?.program){
 if(!ready?.length||Date.now()-started<3200)program=ai.program
 delete ai.program
 }
 program=program.filter(x=>!sessions.some(e=>(e.available===false||Number.isInteger(e.remaining)&&e.remaining<members.length)&&(e.url===x.link||e.at===x.at&&e.title===x.note)))
 const stamp=Date.now(),draftId=randomUUID()

 if(waterPlace&&!program.concat(ideas).some(x=>x.note===waterPlace)){
 const slot=program.find(x=>x.tag==='Природа')||program.find(x=>x.tag==='Фото')||program.find(x=>!x.link&&x.tag!=='Еда')
 if(slot){slot.note=waterPlace;slot.tag='Природа'}
 else if(!explicit&&auto)continue
 }
 if(noTheatre)program=program.filter(x=>x.tag!==tags[5]&&!x.link?.includes('teatr'))
 if(!program.length&&!ideas.length)continue
 stage('Проверяю переходы и часы работы')
 const same=JSON.stringify(program)===JSON.stringify(baseProgram)
 const coverage=plan=>{
 const interests=new Set(plan.concat(ideas).map(x=>tags.indexOf(x.tag)))
 return members.filter(p=>p.interests?.some(t=>interests.has(t))).length*100+allTags.filter(t=>interests.has(t)).length
 }
 try{
 program=same&&ready?ready:await schedule(prefer(program),ideas,route,city,day,coordinates[city],waterPlace,undefined,members)
 }catch(error){
 if(error.code!=='FIXED_CONFLICT')throw error
 if(ready?.length&&(!waterPlace||ready.some(x=>x.note===waterPlace)))program=ready
 else{
 stage('Перепроверяю дорогу до сеанса и другие поезда')
 const retry=await recover({route,pairs,events,ideas,program,
 build:(r,offers)=>build({city,day,start:r.out[1]+30,end:Math.min(1320,r.main[0]-30),people:members,ideas,events:offers}),
 check:(p,locked,r)=>schedule(prefer(p),locked,r,city,day,coordinates[city],waterPlace,undefined,members)})
 if(!retry)throw error
 route=retry.route
 program=retry.program
 }
 }
 if(ready?.length&&(!program.length||(!program.some(x=>x.link)&&coverage(ready)>coverage(program)))&&!water&&!noTheatre&&!sessions.some(e=>e.available===false)){
 program=ready
 record('schedule_recovered')
 }
 if(!program.length&&!ideas.length)continue
 if(water&&auto&&!explicit&&!program.concat(ideas).some(x=>x.note===waterPlace))continue
 const seatTask=ticketCheck({route,day},partySize,Math.max(0,Math.min(1000,started+4150-Date.now())))
 const routedStops=program
 tick('walk')
 stage('Сверяю время прогулок с прогнозом · '+cities[city])
 const weather=await byDeadline(weatherTask,started+4250,null)
 const adapted=await adapt(program,ideas,route,city,day,coordinates[city],weather,waterPlace)
 program=adapted.program
 announce(program)
 if(adapted.weatherChange.changes.length){stage('Переношу прогулки с учётом осадков');record('weather_adjusted')}
 const actualTags=new Set([...program,...ideas].map(x=>x.tag))
 const missing=allTags.filter(i=>!actualTags.has(tags[i])).map(i=>tags[i])
 if(ai&&!ai.error){
  const asked=members.filter(p=>p.interests.length)
  const served=asked.filter(p=>p.interests.some(i=>actualTags.has(tags[i]))).length
  const matched=allTags.map(i=>tags[i]).filter(t=>actualTags.has(t))
  const why=[]
  if(asked.length>1)why.push('Есть занятие по интересам для '+served+' из '+asked.length+' участников с пожеланиями.')
  if(matched.length)why.push('В плане: '+matched.join(', ').toLowerCase()+'.')
  const until=Math.min(end,windows.find(([a,b])=>a<=route.out[0]&&b>=route.main[1])?.[1]??end)
  const margin=until-route.main[1]
  why.push(margin>0?'До ограничения по возврату остаётся '+margin+' мин.':'Возвращение без запаса по времени.')
  ai.why=why.join(' ')
 }
 const fitTime=r=>{const [from,to]=windows.find(([a,b])=>a<=r.out[0]&&b>=r.main[1]);return {from:Math.max(earliest,from),to}}
 const draft={seats:await seatTask,withdrawn:removed.map(x=>x.note),budget,weatherChange:adapted.weatherChange,sun:await byDeadline(sunTask,started+4320,null),weather,waterPlace:program.concat(ideas).some(x=>x.note===waterPlace)?waterPlace:null,missing,city,day,...fitTime(route),route,program,ai,outUrl:data.outUrl,stamp,missingFeeds,sessions:sessions.filter(x=>x.at==null||x.at>=route.out[1]+30&&x.at+(x.length||0)<=route.main[0]-30).slice(0,20)}
 if(draft.seats.checked)lateSeats.delete(route)
 if(city===2&&allTags.includes(5)&&missing.includes('Театр')){
 const options=await byDeadline(agenda().catch(()=>[]),started+4170,[])
 const nearShow=options.filter(e=>e.available===true&&e.day!==day&&validDay(e.day)&&e.length>0&&e.at>=route.out[1]+30&&e.at+e.length<=route.main[0]-30).sort((a,b)=>Math.abs(Date.parse(a.day)-Date.parse(day))-Math.abs(Date.parse(b.day)-Date.parse(day)))[0]
 if(nearShow)draft.nextShow=nearShow
 }
 explain(draft,allTags.map(i=>tags[i]),ideas,routedStops,sessions,members.length)
 previews.set(draftId,{stamp,owner:me,id:id||'',revision:group?.revision,draft,ideas:savedIdeas,personal,ballot:currentVotes})
 if(mine&&roster.length>=2&&program.length)for(const table of ['funnel','checks'])db.prepare('UPDATE '+table+' SET built=1 WHERE k=? AND joined=1').run(id)
 const primary={draft,draftId,ideas,participants:members.length,votes:votes[city],low,high,personal,guest:!!group&&!mine,selected:members.map(x=>prefs(x.interests).map(i=>tags[i]))}
 variants.push(primary)
 if(variants.length===1){
 stage('Сравниваю время в пути и запасные рейсы')
 const more=await byDeadline(moreTask,Math.min(started+4450,Date.now()+350),[])
 primary.more=await byDeadline(Promise.all(more.filter(Boolean).map(async ({r,plan})=>{
 const adjustment=await adapt(plan,ideas,r,city,day,coordinates[city],weather,waterPlace)
 plan=adjustment.program
 const copy={...draft,seats:{status:"unknown",party:partySize},...fitTime(r),weatherChange:adjustment.weatherChange,ai:null,route:r,program:plan,missing:allTags.filter(i=>!plan.some(x=>x.tag===tags[i])).map(i=>tags[i]),sessions:sessions.filter(x=>x.at==null||x.at>=r.out[1]+30&&x.at+(x.length||0)<=r.main[0]-30).slice(0,20)}
 const key=randomUUID()
 explain(copy,allTags.map(i=>tags[i]),ideas,plan,sessions,members.length)
 previews.set(key,{...previews.get(draftId),draft:copy})
 return {...primary,draft:copy,draftId:key}
 })),started+4590,[])
 }
 }catch(err){if(!variants.length)throw err;break}
 }
 if(variants.length){
 const [first,...rest]=variants
 const more=first.more||[]
 const proposals=[first,...rest,...more]
 for(const {draft:d} of proposals){
  for(const gap of d.gaps||[]){
   gap.options=suggestions(d.city,gap.tag,d.day,d.route.out[1]+30,d.route.main[0]-30,45,null,2).filter(p=>!d.program.some(x=>x.poi===p.id))
  }
  d.quality=quality(d)
 }
 delete first.more
 stage('Сопоставляю варианты для группы')
 tick('done')
 return send({times:qa?times:undefined,...first,variants:[...rest,...more].slice(0,2)})
 }
 const clock=t=>String(Math.floor(t/60)%24).padStart(2,'0')+':'+String(t%60).padStart(2,'0')
 const when=day.split('-').reverse().join('.')+' с '+clock(earliest)+' до '+clock(end)
 const options=alternativesForTime(near,earliest,end,members)
 const best=options[0]
 if(best)return send({error:'На '+when+' подходящей пары нет. Ближайший вариант — '+cities[best.city]+', выезд в '+clock(best.from)+', возвращение в '+clock(best.to)+(best.to>=1440?' (+'+Math.floor(best.to/1440)+' дн.)':'')+'.',near:options,day,allowShift:members.length===1&&!group},400)
 if(failed===candidates.length)return send({error:'Не удалось подтвердить расписание поездов. Проверь рейсы или повтори поиск.',railLinks:scheduleLinks(cities[candidates[0]],day,shiftDay(day,Math.floor(end/1440)))},400)
 throw Error('На '+when+' не удалось собрать поездку. Проверены города — '+candidates.map(i=>cities[i]).join(', ')+'. Попробуй другую дату или «Любое время».')
 }
 if(op==='options')return send({composio:calendars.enabled,connected:calendars.active(createHash('sha256').update(String(token)).digest('hex'),req),weekends:weekends(today),googleClientId,footEnabled,today,max,cities,atlas,tags,day:moscow(Date.now()+86400000)})
 if(op==='events'){
 check(valid(city,cities.length-1)&&validDay(day))
 return send(await listings(city,day,agenda))
 }
 if(op==='route'){
 check(valid(city,cities.length-1)&&valid(from,1439)&&valid(to,43199)&&from<to&&valid(walk,43200)&&walk>=1&&valid(limit,43200)&&limit>=walk&&(demo===true||validDay(shiftDay(day,Math.floor(to/1440))))&&(demo===true||validDay(day)))
 const shared=typeof id==='string'&&id.length===36?db.prepare('SELECT body FROM rooms WHERE id=? AND expires>?').get(id,Date.now()):null
 const room=shared?JSON.parse(shared.body):null
 const mine=room?.people.find(p=>p.key===createHash('sha256').update(String(token)).digest('hex'))
 let mapDraft,climate={}
 const real=mine&&!demo
 if(real)check(room.day===day&&Math.max(...room.people.map(p=>p.walk??room.walk))===walk&&Math.min(...room.people.map(p=>p.limit??43200))===limit&&commonTime(room.people).some(([a,b])=>a===from&&b===to))
 if(demo===true&&!snapshot[cities[city]])throw Error('Для города доступен только живой поиск.')
 try{
 const [data,shows]=await Promise.all([tripData(city,day,to,demo),demo?{events:[]}:listings(city,day,agenda)])
 const ideas=room?.ideas||[],people=room?.people.length?room.people:[{interests:prefs(interests)}]
 const route=itinerary(data,city,from,to,walk,ideas,limit)
 let program=await assemble(route,city,demo?'2026-12-26':day,people,ideas,verified(shows.events).filter(e=>!globalThis.StayaTickets.short(e,people.length)))
 let ai=null
 if(real&&route.main){
 ai=await enrich(db,city,day,people,ideas,route,program)
 if(ai?.program){program=ai.program;delete ai.program}
 try{program=await schedule(program,ideas,route,city,day,coordinates[city])}
 catch(error){
 if(error.code!=='FIXED_CONFLICT'||!program.some(x=>x.link))throw error
 program=await schedule(build({city,day,start:route.out[1]+30,end:Math.min(1320,route.main[0]-30),people,ideas,events:[]}),ideas,route,city,day,coordinates[city])
 }
 if(!demo){
 climate=await adapt(program,ideas,route,city,day,coordinates[city],await forecast(city,day))
 program=climate.program
 }
 mapDraft=randomUUID()
 previews.set(mapDraft,{owner:mine.key,id,revision:room.revision,stamp:Date.now(),draft:{...climate,city,day,route,program,from,to,outUrl:data.outUrl,sessions:shows.events.slice(0,20)}})
 previews.set([id,room.revision,city,from,to].join(':'),{...climate,program,ai,stamp:Date.now(),sessions:shows.events.slice(0,20)})
 }
 if(real&&room.people.length>1&&program.length)db.prepare('UPDATE funnel SET built=1 WHERE k=? AND joined=1').run(id)
 if(real&&room.people.length>1&&program.length)db.prepare('UPDATE checks SET built=1 WHERE k=? AND joined=1').run(id)
 let alternative=null
 if(!route.main&&!room?.people.some(p=>p.windows)){
 const pairs=[]
 for(const out of data.out)for(const back of data.back){
 if(back[0]-out[1]<walk+60||back[0]-out[1]>limit+60||ideas.some(x=>x.city===city&&(x.at<out[1]+30||x.at+x.duration>back[0]-30)))continue
 pairs.push({start:out[0],end:back[1],shift:Math.max(0,from-out[0])+Math.max(0,back[1]-to)})
 }
 alternative=pairs.sort((a,b)=>a.shift-b.shift)[0]||null
 }
 return send({...climate,mapDraft,route,alternative,ai,program,sessions:shows.events.slice(0,20),outUrl:data.outUrl,day:demo===true?'2026-12-26':day})
 }catch(e){if(real)mark(id,'failed');throw e}
 }
 check(typeof token==='string'&&/^[a-f0-9-]{36}$/.test(token))
 const me=createHash('sha256').update(token).digest('hex')
 if(['calendarConnect','calendarRead','calendarDisconnect'].includes(op)){
  check(op!=='calendarRead'||validDay(day))
  try{return send(await calendars.handle(req,res,JSON.parse(raw),me,today,ip))}
  catch(e){return send({error:/^[А-ЯЁ]/.test(e.message)?e.message:'Не удалось сверить календарь. Повтори через минуту.'},400)}
 }
 const requested=JSON.parse(raw).draftId
 if(['map','places','swap'].includes(op)){
 const input=JSON.parse(raw)
 const mapRoom=id?db.prepare('SELECT body FROM rooms WHERE id=? AND expires>?').get(id,Date.now()):null
 const group=mapRoom?JSON.parse(mapRoom.body):null
 const member=group?.people.some(x=>x.key===me)
 const source=requested?previews.get(requested):group?.pin?{draft:group.pin,owner:me,id,revision:group.pin.savedRevision}:null
 if(!source?.draft||source.owner!==me||source.id!==(id||'')||requested&&Date.now()-source.stamp>900000)throw Error('Обнови программу, чтобы открыть карту.')
 const canEdit=(!id||member&&source.revision===group.revision)&&validDay(source.draft.day)
 const ideas=source.ideas||source.draft.snapshot||group?.ideas||[]
 if(op==='swap')observe=(v,status)=>record(status===200?'map_swapped':'map_rejected')
 return send(await mapAction({op,input,source,ideas,center:coordinates[source.draft.city],previews,me,canEdit}))
 }
 if(op==='seats'&&requested){
 const x=previews.get(requested)
 check(x?.draft?.route?.kind==='rail'&&x.owner===me&&x.id===(id||'')&&Date.now()-x.stamp<900000)
 return send({seats:await ticketCheck(x.draft,x.draft.seats?.party||1,37000)})
 }
 const saved=op==='accept'?previews.get(requested):null
 if(op==='accept'){
 if(!saved?.draft||saved.owner!==me||saved.id!==(id||'')||Date.now()-saved.stamp>900000)throw Error('Срок проверки истёк. Собери программу заново.')
 if(JSON.parse(raw).budget)saved.draft={...saved.draft,budget:expenses(JSON.parse(raw).budget)}
 if(!id){
 op='create';name='Организатор';day=saved.draft.day;votes=saved.ballot??[saved.draft.city];vote=votes[0]??null;tickets=0
 ;({walk,limit,from,to,interests}=saved.personal)
 }else op='pin'
 }
 let key=op==='create'?randomUUID():id
 check(typeof key==='string'&&key.length===36)
 const row=db.prepare('SELECT body,expires FROM rooms WHERE id=? AND expires>?').get(key,Date.now())
 if(!row&&op!=='create')return send({error:'Ссылка устарела. Создай новую поездку.'},404)
 const room=row?JSON.parse(row.body):{owner:me,day,people:[],walk,ideas:[],revision:0}
 if(op==='copied'&&room.people.some(p=>p.key===me)){mark(key,'copied');record('copy')}
 const before=room.people.find(p=>p.key===me)
 const calendarConflict=()=>!!(room.pin?.route?.main&&room.pin.day===room.day&&room.people.some(p=>p.windows)&&!fits(commonTime(room.people),room.pin.route))
 const response=(extra={})=>send({...extra,leisure:leisurePoll(room,me),alerts:watch.status(key,me,room),calendarConflict:calendarConflict(),qa,destination:room.destination,planVersion:agreement(room)?.version,owner:room.owner===me,expires:row?.expires??Date.now()+30*86400000,id:key,day:room.day,walk:room.walk,revision:room.revision,pin:room.pin,ideas:room.ideas,sharedSlots:room.people.some(p=>p.windows)?commonTime(room.people):null,people:room.people.map(({key,windows,calendarRef,agenda,checked,...p})=>({...p,linked:!!calendarRef,calendar:!!windows,windows:key===me?windows:undefined,mine:key===me,stationYes:!!agreement(room)?.stationKeys?.includes(key),stationNo:!!agreement(room)?.declined?.includes(key),confirmed:!!agreement(room)?.keys.includes(key)}))})
 if(['tgGroup','tgUnlink','tgVote'].includes(op)){
  check(!!before)
  const {choice,act}=JSON.parse(raw)
  if(op==='tgGroup')return send({url:watch.chat.invite(key,me)})
  if(op==='tgUnlink')watch.chat.remove(key,me)
  if(op==='tgVote'){
   check(typeof choice==='string'&&['yes','no','close','apply'].includes(act))
   await watch.chat.ballot(key,me,choice,act)
   record('volt_'+act,key,room.revision)
  }
  return send({ok:true})
 }
 if(['tgConsent','tgOff','tgLink'].includes(op)){
  const value=watch.action(op,key,me,room,JSON.parse(raw))
  record(op,key,room.revision)
  return send(value)
 }
 if(op==='weekends'||op==='calendarSync'){
  check(!!before)
  if(op==='weekends'){
   check(city===null||valid(city,cities.length-1))
   if(comparing.has(key)||comparing.size>=6)throw Error('Сравнение уже идёт. Повтори через минуту.')
   comparing.add(key)
  }
  try{
   const linked=room.people.filter(p=>p.calendarRef)
   let stale=false
   const due=linked.filter(p=>!p.checked||Date.now()-p.checked>(op==='weekends'?60000:900000))
   const changes=await Promise.all(due.map(p=>calendars.refresh(p,room.day,today).catch(()=>null)))
   let changed=false
   for(const [i,data] of changes.entries()){
    if(!data){stale=true;continue}
    if(JSON.stringify(due[i].windows)!==JSON.stringify(data.windows))changed=true
    Object.assign(due[i],data)
   }
   if(changed){
    if(room.pin?.savedRevision===room.revision&&!calendarConflict())room.pin.savedRevision++
    room.revision++
   }
   if(due.length&&!db.prepare('UPDATE rooms SET body=? WHERE id=? AND body=?').run(JSON.stringify(room),key,row.body).changes)throw Error('Ответы изменились. Повтори проверку.')
   if(changed)watch.wake(key)
 if(op==='calendarSync')return response({stale})
   const comparison=await compareDates(room,today,city,(i,d,t)=>tripData(i,d,t,false),forecast)
   if(db.prepare('SELECT body FROM rooms WHERE id=?').get(key)?.body!==JSON.stringify(room))throw Error('Ответы изменились. Повтори сравнение.')
   record('weekends_compared',key,room.revision)
   return response({comparison,stale})
  }finally{if(op==='weekends')comparing.delete(key)}
 }
 if(op==='budget'){
 if(!before||!room.pin||room.revision!==revision||room.pin.savedRevision!==revision)throw Error('План изменился. Обнови маршрут перед сохранением сметы.')
 room.pin.budget=expenses(JSON.parse(raw).budget)
 room.pin.version=room.pin.savedRevision=++room.revision
 delete room.answers
 const update=db.prepare('UPDATE rooms SET body=? WHERE id=? AND body=?').run(JSON.stringify(room),key,row.body)
 if(!update.changes)throw Error('План изменился. Обнови страницу.')
 record('budget_saved',key,room.revision)
 return response()
 }
 if(op==='leisureVote'){
 check(before&&room.pin&&room.pin.day===room.day&&!calendarConflict())
 const body=JSON.parse(raw)
 const events=await leisureVote(room,me,body,(pin,option)=>rebuildProgram(pin,option,room.people,
   (program,priority,people)=>schedule(program,pin.snapshot||room.ideas,pin.route,pin.city,pin.day,coordinates[pin.city],priority,null,people)))
 if(!events.length)return response()
 db.exec('BEGIN IMMEDIATE')
 try{
  if(!db.prepare('UPDATE rooms SET body=? WHERE id=? AND body=? AND expires>?').run(JSON.stringify(room),key,row.body,Date.now()).changes)throw Error('Друзья обновили план. Открой его и проголосуй ещё раз.')
  for(const event of events)record(event,key,body.version)
  db.exec('COMMIT')
 }catch(e){db.exec('ROLLBACK');throw e}
 if(events.includes('leisure_rebuilt'))watch.wake(key)
 return response()
 }
 if(op==='seats'){
 const state=agreement(room)
 check(before&&room.pin&&room.pin.savedRevision===room.revision&&JSON.parse(raw).version===(state?.version??room.pin.savedRevision))
 const seats=await ticketCheck(room.pin,room.people.length,37000)
 if(db.prepare('SELECT body FROM rooms WHERE id=?').get(key)?.body!==row.body)throw Error('План изменился. Проверь билеты заново.')
 return send({seats})
 }
 if(op==='confirm'||op==='viewPlan'||op==='station'){
 const {version,yes}=JSON.parse(raw),state=agreement(room)
 if(!before||!state||state.version!==version)throw Error('План изменился. Открой обновлённый маршрут.')
 if(op==='viewPlan'){
 record('plan_viewed',key,version)
 return send({ok:true})
 }
 check(typeof yes==='boolean')
 if(op==='station'){
 check(state.station&&JSON.parse(raw).station===state.station)
 const stationKeys=state.stationKeys.filter(k=>k!==me)
 if(yes)stationKeys.push(me)
 const declined=state.declined.filter(k=>k!==me)
 if(!yes)declined.push(me)
 room.answers={version,station:state.station,stationKeys,declined,keys:state.keys.filter(k=>yes||k!==me)}
 }else{
 if(yes&&state.station&&!state.stationKeys.includes(me))throw Error('Сначала подтверди станцию отправления.')
 if(state.keys.includes(me)===yes)return response()
 room.answers={version,station:state.station,declined:state.declined,stationKeys:state.stationKeys,keys:yes?[...state.keys,me]:state.keys.filter(x=>x!==me)}
 }
 room.pin.version=version
 room.pin.savedRevision=++room.revision
 db.exec('BEGIN IMMEDIATE')
 try{
 const update=db.prepare('UPDATE rooms SET body=? WHERE id=? AND body=?').run(JSON.stringify(room),key,row.body)
 if(!update.changes)throw Error('План изменился. Обнови страницу.')
 if(op==='station')record(yes?'station_yes':'station_no',key,version)
 else record(yes?'confirmed':'withdrawn',key,version)
 if(agreement(room).complete)record('unanimous',key,version)
 db.exec('COMMIT')
 }catch(e){db.exec('ROLLBACK');throw e}
 return response()
 }
 if(op==='rotate'){
 check(room.owner===me&&before&&revision===room.revision)
 const replacement=randomUUID()
 db.exec('BEGIN IMMEDIATE')
 try{
 db.prepare('UPDATE rooms SET id=? WHERE id=?').run(replacement,key)
 watch.rotate(key,replacement)
 for(const table of ['funnel','checks'])db.prepare('UPDATE '+table+' SET k=? WHERE k=?').run(replacement,key)
 db.prepare('UPDATE journey SET room=? WHERE room=?').run(replacement,key)
 db.exec('COMMIT')
 }catch(e){db.exec('ROLLBACK');throw e}
 key=replacement
 return response()
 }
 if(op==='changeDay'){
 check(before&&room.owner===me&&validDay(day)&&day!==room.day)
 if(room.revision!==revision)throw Error('Ответы изменились. Проверь голоса ещё раз.')
 if(!room.people.every(p=>p.days?.includes(day)))throw Error('Нужны голоса всех участников.')
 if(room.people.some(p=>p.tickets)||room.ideas.some(x=>x.link))throw Error('В поездке есть отметки о билетах или сеанс. Проверь их до переноса.')
 if(room.people.some(p=>!validDay(shiftDay(day,Math.floor(p.to/1440)))))throw Error('Возвращение выходит за доступные даты.')
 if(room.people.some(p=>p.calendarRef)){
  if(room.people.some(p=>p.calendarRef&&!p.agenda?.[day]))throw Error('Сверьте календари на новую дату.')
  const slots=commonTime(room.people.map(p=>({...p,windows:p.agenda?.[day]})))
  if(!slots.some(([a,b])=>b-a>=60+Math.max(...room.people.map(p=>p.walk??room.walk))))throw Error('На эту дату не хватает общего времени.')
 }
 room.day=day
 for(const p of room.people){p.windows=p.agenda?.[day];p.days=p.days.filter(d=>d!==day)}
 room.revision++
 db.prepare('UPDATE rooms SET body=? WHERE id=?').run(JSON.stringify(room),key)
 record('changeDay',key,room.revision)
 return response()
 }
 if(op==='dateVote'){
 check(before&&validDay(day)&&day!==room.day)
 const days=new Set(before.days||[])
 if(days.has(day))days.delete(day);else days.add(day)
 check(days.size<=15)
 before.days=[...days]
 if(room.pin?.savedRevision===room.revision)room.pin.savedRevision++
 room.revision++
 db.prepare("UPDATE rooms SET body=? WHERE id=?").run(JSON.stringify(room),key)
 record('dateVote',key,room.revision)
 return response()
 }

 if(['create','join','leave','edit','remove','pin'].includes(op)){
 if(['edit','remove','pin'].includes(op)){
 if(!room.people.some(p=>p.key===me))throw Error('Сначала добавь себя в поездку.')
 if(revision!==room.revision){
 // Merge independent edits only within the same trip date and pinned plan.
 const target=room.ideas.find(x=>x.id===idea)
 if(op==='pin'||day!==room.day||!Number.isInteger(revision)||revision<1||revision>room.revision||
    revision<(room.pin?.version??0)||revision<(target?.changedAtRevision??0))
 throw Error('План изменился. Обнови страницу перед правкой.')
 }
 if(op==='pin'&&saved){
 if(saved.revision!==room.revision)throw Error('Ответы друзей изменились. Собери программу заново.')
 if(saved.ideas)room.ideas=saved.ideas
 if(saved.ballot){
 before.votes=saved.ballot
 if(!before.votes.includes(before.vote)){before.vote=before.votes[0]??null;before.tickets=0}
 }
 Object.assign(before,saved.personal)
 room.pin={snapshot:room.ideas,...saved.draft,savedRevision:room.revision+1}
 }else if(op==='pin'){
 check(valid(city,cities.length-1)&&valid(from,1439)&&valid(to,43199)&&from<to)
 const hit=cache.get(city+room.day)
 if((!hit||Date.now()-hit.at>900000)&&!timetable?.get(cities[city],room.day))throw Error('Сначала обнови поезда.')
 check(commonTime(room.people).some(([a,b])=>a===from&&b===to))
 const data=await tripData(city,room.day,to,false)
 const route=itinerary(data,city,from,to,Math.max(...room.people.map(p=>p.walk??room.walk)),room.ideas,Math.min(...room.people.map(p=>p.limit??43200)))
 check(route.main&&room.people.every(p=>p.from<=from&&p.to>=to))
 const preview=previews.get([id,room.revision,city,from,to].join(':'))
 const program=preview?.program||await assemble(route,city,room.day,room.people,room.ideas)
 if(db.prepare('SELECT body FROM rooms WHERE id=?').get(key)?.body!==row.body)throw Error('План изменился. Повтори поиск.')
 room.pin={snapshot:room.ideas,weather:preview?.weather,weatherChange:preview?.weatherChange,ai:preview?.ai,sessions:preview?.sessions,savedRevision:room.revision+1,program,route,city,from,to,day:room.day,outUrl:data.outUrl,stamp:Date.now()}
 }else{
 const existing=room.ideas.find(x=>x.id===idea)
 if(idea&&!existing)throw Error('Идея уже удалена.')
 if(op==='remove')room.ideas=room.ideas.filter(x=>x!==existing)
 else{
 check(typeof note==='string'&&note.trim()&&note.length<=100&&valid(at,1439)&&duration>0&&valid(duration,720)&&at+duration<=1440&&valid(city,cities.length-1))
 if(!existing&&room.ideas.length>=40)throw Error('В плане уже 40 идей.')
 const link=JSON.parse(raw).link
 const item={id:idea||randomUUID(),changedAtRevision:room.revision+1,city,at,duration,note:note.trim(),link:allowedLink(link,city)?link:null}
 if(existing)Object.assign(existing,item);else room.ideas.push(item)
 }
 }
 }else{
 const others=room.people.filter(p=>p.key!==me)
 if(op!=='leave'){
 if(op==='join'&&day!==room.day)throw Error('Дата изменилась. Проверь время и сохрани ответ заново.')
 check(validDay(room.day)&&typeof name==='string'&&/^[\p{L}\d ._-]{1,24}$/u.test(name)&&name.trim()&&valid(from,1439)&&valid(to,43199)&&from<to&&(vote===null||valid(vote,cities.length-1))&&valid(walk??room.walk,43200)&&(walk??room.walk)>=1&&valid(limit,43200)&&limit>=(walk??room.walk)&&validDay(shiftDay(room.day,Math.floor(to/1440)))&&valid(tickets,12))
 if(others.length>=12)throw Error('Все 12 мест в группе заняты.')
 if(others.some(p=>p.name.toLowerCase()===name.trim().toLowerCase()))throw Error('Это имя уже занято. Добавь инициал.')
 const selected=[...new Set(votes??[vote])]
 check(selected.length<=cities.length&&selected.every(i=>valid(i,cities.length-1))&&(selected.length?selected.includes(vote):vote===null&&tickets===0))
 const chosen=JSON.parse(raw).destination
 const changed=room.owner===me&&!room.pin&&chosen!==undefined&&room.destination!==chosen
 if(changed){check(chosen===null||valid(chosen,cities.length-1));room.destination=chosen}
 const {calendarDraft}=JSON.parse(raw)
 const consent=calendarDraft?calendars.commit(me,calendarDraft,day,from,to,req):null
 const submitted=consent?.windows??JSON.parse(raw).windows
 if(submitted!==undefined){
  if(before&&revision!==room.revision)throw Error('Время изменилось. Проверь календарь снова.')
  check(submitted===null||validSlots(submitted,from,to))
  record(submitted?'calendar_added':'calendar_removed',key,room.revision+1)
 }
 const fields=consent||(submitted===undefined&&before?.calendarRef?{calendarRef:before.calendarRef,agenda:before.agenda,checked:from===before.from&&to===before.to?before.checked:0}:{})
 const next={calendarRef:undefined,agenda:undefined,checked:undefined,...fields,windows:submitted===undefined?before?.windows:submitted??undefined,days:before?.days||[],walk:walk??room.walk,limit,votes:selected,interests:prefs(interests),key:me,name:name.trim(),vote,from,to,tickets}
 if(before){
 const same=k=>JSON.stringify(Array.isArray(next[k])?[...next[k]].sort():next[k])===JSON.stringify(Array.isArray(before[k])?[...before[k]].sort():before[k])
 if(!changed&&Object.keys(next).filter(k=>k!=="days").every(same))return response()
 if(room.pin?.savedRevision===room.revision&&['from','to','walk','limit','interests','votes','windows'].every(same))room.pin.savedRevision++
 }
 others.splice(before?room.people.indexOf(before):others.length,0,next)
 }
 room.people=others
 }
 if(saved&&op==='create')room.pin={snapshot:room.ideas,...saved.draft,savedRevision:room.revision+1}
 if(op==='pin'||saved&&op==='create'){
 room.pin.version=room.revision+1
 delete room.leisure
 if(room.people.length>=2)room.pin.leisureOptions=leisureChoices(room.pin)
 delete room.answers
 }
 room.revision++
 const miniTicket=saved&&op==='create'?JSON.parse(raw).miniTicket:undefined
 if(miniTicket!==undefined){
  try{mini.savePersonal(miniTicket,me,key,room)}
  catch(e){if(e.status===401)return send({error:e.message},401);throw e}
 }else db.prepare('INSERT INTO rooms VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET body=excluded.body').run(key,JSON.stringify(room),Date.now()+30*86400000)
 if(saved)previews.delete(requested)
 if(op==='pin'&&room.pin.leisureOptions?.length)record('leisure_offered',key,room.revision)
 if(op==='leave')watch.leave(key,me)
 if(op==='join'&&before?.calendarRef&&!room.people.find(x=>x.key===me)?.calendarRef)watch.withdraw(key,me)
 if(room.pin)watch.wake(key)
 if(op==='create'&&test===true)db.prepare('INSERT INTO checks(k) VALUES(?)').run(key)
 if(room.people.length>=2)db.prepare('UPDATE checks SET joined=1 WHERE k=?').run(key)
 if(op==='pin'&&room.people.length>=2&&room.pin.program.length)db.prepare('UPDATE checks SET pinned=1 WHERE k=? AND built=1').run(key)
 if(op==='create'&&test!==true)db.prepare('INSERT INTO funnel(k,created) VALUES(?,?)').run(key,Date.now())
 if(room.people.length>=2)mark(key,'joined')
 if(room.people.some(p=>p.interests?.length))mark(key,'preferences')
 if(op==='edit')mark(key,'edited')
 if(op==='pin'&&room.people.length>=2&&room.pin.program.length)db.prepare('UPDATE funnel SET pinned=1,backup=max(backup,?) WHERE k=? AND built=1').run(+!!room.pin.route.alt,key)
 }
 if(['create','join','leave','edit','remove','pin'].includes(op)){
 if(saved?.draft.adjustment)record('replan_accepted',key)
 else if(saved?.ideas)record('map_saved',key)
 if(op==='join'){
  const member=room.people.find(p=>p.key===me)
  if(member&&(!before||member.from!==before.from||member.to!==before.to))record('answer_time',key,room.revision)
  if(member?.interests?.length&&JSON.stringify(member.interests)!==JSON.stringify(before?.interests))record('answer_prefs',key,room.revision)
 }
 record(op,key,room.revision)
 if(op==='join'&&!before&&room.people.length===2)record('group',key,room.revision)
 if(op==='pin'&&room.people.length>=2&&room.pin.program.length)record('agreed',key,room.revision)
 }
 response()
 }catch(e){
 if(e.code==='ERR_SQLITE_ERROR')return send({error:'Сохранение временно недоступно. Проверь поездку и повтори через несколько секунд.'},409)
 send({error:/^[А-ЯЁ]/.test(e.message)?e.message:'Не получилось сохранить. Проверь поля.'},400)}
}).listen(Number(process.env.STAYA_PORT)||4265,'127.0.0.1')

server.once('listening',watch.start)

// Drain HTTP requests during deployment instead of dropping active searches.
process.once('SIGTERM',()=>{
 server.close(()=>process.exit(0))
 server.closeIdleConnections()
})
