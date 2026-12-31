import {createServer} from 'node:http'
import {spawn} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {createInterface} from 'node:readline'
import {atlas,tags} from './guide.mjs'
let feed,until=0
async function agenda(){
 if(Date.now()<until)return feed
 until=Date.now()+600000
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
let concurrent=0
async function assemble(route,city,day,people,ideas){
 if(!route.main)return []
 if(concurrent>=5)throw Error('Чиж занят, повтори через минуту.')
 concurrent++
 try{
 const events=city===2&&people.some(p=>p.interests?.includes(5))?(await agenda().catch(()=>[])).filter(x=>x.day===day):[]
 return await tool('guide.mjs','build_day',{city,start:route.out[1]+30,end:Math.min(1320,route.main[0]-30),people:people.map(p=>({interests:prefs(p.interests)})),ideas:ideas.filter(x=>x.city===city),events})
 }finally{concurrent--}
}
import {fit,shiftDay,withReturn} from './window.mjs'
async function tripData(city,day,to,demo){
 const delta=Math.floor(to/1440)
 if(demo&&delta)throw Error('В примере только один день. Для другой даты выбери живой подбор.')
 const data=demo?snapshot[cities[city]]:await trains(city,day)
 return delta?withReturn(data,await trains(city,shiftDay(day,delta)),delta):data
}
function itinerary(data,city,from,to,walk,ideas,limit){
 return {...fit(data,from,to,walk,limit,ideas.filter(x=>x.city===city)),name:cities[city]}
}
import {setup,enrich,consult} from './agent.mjs'
const previews=new Map()
const db=new DatabaseSync(process.env.FLOCK_DB||':memory:')
setup(db)
db.exec('CREATE TABLE IF NOT EXISTS rooms(id TEXT PRIMARY KEY,body TEXT,expires INTEGER)')
db.exec('CREATE TABLE IF NOT EXISTS funnel(k TEXT PRIMARY KEY,created INTEGER,joined INTEGER DEFAULT 0,built INTEGER DEFAULT 0,pinned INTEGER DEFAULT 0,edited INTEGER DEFAULT 0,preferences INTEGER DEFAULT 0,failed INTEGER DEFAULT 0,backup INTEGER DEFAULT 0,copied INTEGER DEFAULT 0)')
function mark(id,step){
 db.prepare('UPDATE funnel SET '+step+'=1 WHERE k=?').run(id)
}
db.exec('CREATE TABLE IF NOT EXISTS checks(k TEXT PRIMARY KEY,joined INTEGER DEFAULT 0,built INTEGER DEFAULT 0,pinned INTEGER DEFAULT 0)')
const stats=()=>({...db.prepare('SELECT count(*) created,total(joined) joined,total(built) built,total(pinned) pinned,total(edited) edited,total(preferences) preferences,total(failed) failed,total(backup) backup,total(copied) copied,min(created) since FROM funnel').get(),qa:db.prepare('SELECT count(*) created,total(joined) joined,total(built) built,total(pinned) pinned FROM checks').get()})
const files={...Object.fromEntries(Array.from({length:6},(_,i)=>['/go/city'+i+'.webp',['city'+i+'.webp','image/webp']])),'/go/':['index.html','text/html'],'/go/app.js':['app.js','text/javascript'],'/go/app.css':['app.css','text/css'],'/go/bird.svg':['bird.svg','image/svg+xml'],'/go/sky.svg':['sky.svg','image/svg+xml'],'/go/ru.woff2':['ru.woff2','font/woff2'],'/go/en.woff2':['en.woff2','font/woff2']}
const cache=new Map(),rates=new Map()
let active=0
setInterval(()=>{rates.clear();for(const [k,v] of previews)if(Date.now()-v.stamp>900000)previews.delete(k);db.prepare('DELETE FROM ai_cache WHERE expires<?').run(Date.now());db.prepare('DELETE FROM rooms WHERE expires<?').run(Date.now());for(const [k,v] of cache)if(Date.now()-v.at>900000)cache.delete(k)},60000)
async function trains(i,date){
 const key=i+date
 let hit=cache.get(key)
 if(!hit||Date.now()-hit.at>900000){
  if(active>=4)throw Error('Очередь занята. Повтори через минуту.')
  active++
  hit={at:Date.now(),data:initialize().then(()=>loadCity(cities[i],date)).finally(()=>active--)}
  cache.set(key,hit)
 }
 try{return await hit.data}catch{cache.delete(key);throw Error('Не удалось получить расписание Туту. Попробуй позже или выбери другой город.')}
}
const valid=(n,m)=>Number.isInteger(n)&&n>=0&&n<=m
const check=x=>{if(!x)throw Error('Проверь дату, имя и время поездки.')}
createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store')
 res.setHeader('Referrer-Policy','no-referrer')
 res.setHeader('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'")
 const send=(v,s=200)=>{res.writeHead(s,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(v))}
 try{
 if(req.url==='/internal-flock')return send(stats())
 if(req.url==='/go')return res.writeHead(302,{Location:'/go/'}).end()
 const file=files[req.url.split("?")[0]]
 if(Array.isArray(file)){res.setHeader('Content-Type',file[1]);return res.end(read(file[0]))}
 if(req.url!=='/go/api'||req.method!=='POST'||req.headers['content-type']!=='application/json')return send({},404)
 let raw=''
 for await(const b of req){raw+=b;if(raw.length>4096)return send({},413)}
 const {op,id,token,name,vote,votes,from,to,day,city,demo,walk,limit=43200,tickets,idea,revision,at,duration,note,interests,test}=JSON.parse(raw)
 const ip=req.headers['x-real-ip']||req.socket.remoteAddress
 rates.set(ip,(rates.get(ip)||0)+1)
 if(rates.get(ip)>140)return send({error:'Слишком много запросов. Подожди минуту.'},429)
 const today=moscow(),max=moscow(Date.now()+29*86400000)
 const validDay=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&d>=today&&d<=max&&new Date(d).toISOString().slice(0,10)===d
 if(op==='ask'){
 const {question,context,history}=JSON.parse(raw)
 check(typeof question==='string'&&question.trim()&&question.length<=420&&context&&valid(context.city,17)&&Array.isArray(history))
 const safe={city:context.city,destination:cities[context.city],interests:prefs(context.interests).map(i=>tags[i]),day:validDay(context.day)?context.day:today}
 for(const k of ['from','to'])if(/^([01]\d|2[0-3]):[0-5]\d$/.test(context[k]))safe[k]=context[k]
 for(const k of ['minimum','maximum'])if(valid(context[k],43200))safe[k]=context[k]
 return send(await consult(db,ip,question,safe,history.filter(x=>typeof x==='string').slice(-2).map(x=>x.slice(0,240))))
 }
 if(op==='options')return send({today,max,cities,atlas,tags,day:moscow(Date.now()+86400000)})
 if(op==='events')return send({events:(await agenda()).filter(e=>e.day===day)})
 if(op==='route'){
 check(valid(city,cities.length-1)&&valid(from,1439)&&valid(to,43199)&&from<to&&valid(walk,43200)&&walk>=1&&valid(limit,43200)&&limit>=walk&&(demo===true||validDay(shiftDay(day,Math.floor(to/1440))))&&(demo===true||validDay(day)))
 const shared=typeof id==='string'&&id.length===36?db.prepare('SELECT body FROM rooms WHERE id=? AND expires>?').get(id,Date.now()):null
 const room=shared?JSON.parse(shared.body):null
 const mine=room?.people.find(p=>p.key===createHash('sha256').update(String(token)).digest('hex'))
 const real=mine&&!demo
 if(real)check(room.day===day&&Math.max(...room.people.map(p=>p.walk??room.walk))===walk&&Math.min(...room.people.map(p=>p.limit??43200))===limit&&Math.max(...room.people.map(p=>p.from))===from&&Math.min(...room.people.map(p=>p.to))===to)
 if(demo===true&&!snapshot[cities[city]])throw Error('Для города доступен только живой поиск.')
 try{
 const data=await tripData(city,day,to,demo)
 const ideas=room?.ideas||[],people=room?.people.length?room.people:[{interests:prefs(interests)}]
 const route=itinerary(data,city,from,to,walk,ideas,limit)
 let program=await assemble(route,city,demo?'2026-12-26':day,people,ideas)
 let ai=null
 if(real&&route.main){
 ai=await enrich(db,city,day,people,ideas,route,program,ip)
 if(ai?.program){program=ai.program;delete ai.program}
 previews.set([id,room.revision,city,from,to].join(':'),{program,ai,stamp:Date.now()})
 }
 if(real&&room.people.length>1&&program.length)db.prepare('UPDATE funnel SET built=1 WHERE k=? AND joined=1').run(id)
 if(real&&room.people.length>1&&program.length)db.prepare('UPDATE checks SET built=1 WHERE k=? AND joined=1').run(id)
 let alternative=null
 if(!route.main){
 const pairs=[]
 for(const out of data.out)for(const back of data.back){
 if(back[0]-out[1]<walk+60||back[0]-out[1]>limit+60||ideas.some(x=>x.city===city&&(x.at<out[1]+30||x.at+x.duration>back[0]-30)))continue
 pairs.push({start:out[0],end:back[1],shift:Math.max(0,from-out[0])+Math.max(0,back[1]-to)})
 }
 alternative=pairs.sort((a,b)=>a.shift-b.shift)[0]||null
 }
 return send({route,alternative,ai,program,outUrl:data.outUrl,day:demo===true?'2026-12-26':day})
 }catch(e){if(real)mark(id,'failed');throw e}
 }
 check(typeof token==='string'&&/^[a-f0-9-]{36}$/.test(token))
 const me=createHash('sha256').update(token).digest('hex')
 const key=op==='create'?randomUUID():id
 check(typeof key==='string'&&key.length===36)
 const row=db.prepare('SELECT body FROM rooms WHERE id=? AND expires>?').get(key,Date.now())
 if(!row&&op!=='create')return send({error:'Ссылка устарела. Создай новую поездку.'},404)
 const room=row?JSON.parse(row.body):{day,people:[],walk,ideas:[],revision:0}
 if(op==='copied'&&room.people.some(p=>p.key===me))mark(key,'copied')
 if(['create','join','leave','edit','remove','pin'].includes(op)){
 if(['edit','remove','pin'].includes(op)){
 if(!room.people.some(p=>p.key===me))throw Error('Сначала добавь себя в поездку.')
 if(revision!==room.revision)throw Error('План изменился. Обнови страницу перед правкой.')
 if(op==='pin'){
 check(valid(city,cities.length-1)&&valid(from,1439)&&valid(to,43199)&&from<to)
 const hit=cache.get(city+room.day)
 if(!hit||Date.now()-hit.at>900000)throw Error('Сначала обнови поезда.')
 check(to===Math.min(...room.people.map(p=>p.to))&&from===Math.max(...room.people.map(p=>p.from)))
 const data=await tripData(city,room.day,to,false)
 const route=itinerary(data,city,from,to,Math.max(...room.people.map(p=>p.walk??room.walk)),room.ideas,Math.min(...room.people.map(p=>p.limit??43200)))
 check(route.main&&room.people.every(p=>p.from<=from&&p.to>=to))
 const preview=previews.get([id,room.revision,city,from,to].join(':'))
 const program=preview?.program||await assemble(route,city,room.day,room.people,room.ideas)
 if(db.prepare('SELECT body FROM rooms WHERE id=?').get(key)?.body!==row.body)throw Error('План изменился. Повтори поиск.')
 room.pin={ai:preview?.ai,savedRevision:room.revision+1,program,route,city,from,to,day:room.day,outUrl:data.outUrl,stamp:Date.now()}
 }else{
 const existing=room.ideas.find(x=>x.id===idea)
 if(idea&&!existing)throw Error('Идея уже удалена.')
 if(op==='remove')room.ideas=room.ideas.filter(x=>x!==existing)
 else{
 check(typeof note==='string'&&note.trim()&&note.length<=100&&valid(at,1439)&&duration>0&&valid(duration,720)&&at+duration<=1440&&valid(city,cities.length-1))
 if(!existing&&room.ideas.length>=40)throw Error('В плане уже 40 идей.')
 const link=JSON.parse(raw).link
 const item={id:idea||randomUUID(),city,at,duration,note:note.trim(),link:city===2&&typeof link==='string'&&/^https:\/\/quicktickets\.ru\/tver-teatr-dramy\/s\d+$/.test(link)?link:null}
 if(existing)Object.assign(existing,item);else room.ideas.push(item)
 }
 }
 }else{
 const others=room.people.filter(p=>p.key!==me)
 if(op!=='leave'){
 check(validDay(room.day)&&typeof name==='string'&&/^[\p{L}\d ._-]{1,24}$/u.test(name)&&name.trim()&&valid(from,1439)&&valid(to,43199)&&from<to&&valid(vote,cities.length-1)&&valid(walk??room.walk,43200)&&(walk??room.walk)>=1&&valid(limit,43200)&&limit>=(walk??room.walk)&&validDay(shiftDay(room.day,Math.floor(to/1440)))&&valid(tickets,12))
 if(others.length>=12)throw Error('Все 12 мест в группе заняты.')
 if(others.some(p=>p.name.toLowerCase()===name.trim().toLowerCase()))throw Error('Это имя уже занято. Добавь инициал.')
 const selected=[...new Set(votes??[vote])]
 check(selected.length>0&&selected.length<=cities.length&&selected.every(i=>valid(i,cities.length-1))&&selected.includes(vote))
 others.push({walk:walk??room.walk,limit,votes:selected,interests:prefs(interests),key:me,name:name.trim(),vote,from,to,tickets})
 }
 room.people=others
 }
 room.revision++
 db.prepare('INSERT INTO rooms VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET body=excluded.body').run(key,JSON.stringify(room),Date.now()+30*86400000)
 if(op==='create'&&test===true)db.prepare('INSERT INTO checks(k) VALUES(?)').run(key)
 if(room.people.length>=2)db.prepare('UPDATE checks SET joined=1 WHERE k=?').run(key)
 if(op==='pin'&&room.people.length>=2&&room.pin.program.length)db.prepare('UPDATE checks SET pinned=1 WHERE k=? AND built=1').run(key)
 if(op==='create'&&test!==true)db.prepare('INSERT INTO funnel(k,created) VALUES(?,?)').run(key,Date.now())
 if(room.people.length>=2)mark(key,'joined')
 if(room.people.some(p=>p.interests?.length))mark(key,'preferences')
 if(op==='edit')mark(key,'edited')
 if(op==='pin'&&room.people.length>=2&&room.pin.program.length)db.prepare('UPDATE funnel SET pinned=1,backup=max(backup,?) WHERE k=? AND built=1').run(+!!room.pin.route.alt,key)
 }
 send({id:key,day:room.day,walk:room.walk,revision:room.revision,pin:room.pin,ideas:room.ideas,people:room.people.map(({key,...p})=>({...p,mine:key===me}))})
 }catch(e){send({error:/^[А-ЯЁ]/.test(e.message)?e.message:'Не получилось сохранить. Проверь поля.'},400)}
}).listen(4265,'127.0.0.1')
