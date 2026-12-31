import {createServer} from 'node:http'
import {spawn} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {createInterface} from 'node:readline'
let feed,until=0
async function agenda(){
 if(Date.now()<until)return feed
 until=Date.now()+600000
 feed=new Promise((resolve,reject)=>{
 const proc=spawn(process.execPath,[fileURLToPath(new URL('afisha.mjs',import.meta.url))],{timeout:12000})
 const call=(id,method,params={})=>proc.stdin.write(JSON.stringify({jsonrpc:'2.0',id,method,params})+'\n')
 proc.on('error',reject);proc.on('close',()=>reject(Error('Нет ответа')))
 proc.stdin.on('error',reject)
 createInterface({input:proc.stdout}).on('line',line=>{
 try{
 const {id,result}=JSON.parse(line)
 if(id===1){call(undefined,'notifications/initialized');call(2,'tools/call',{name:'tver_events',arguments:{}});proc.stdin.end()}
 if(id===2)resolve(JSON.parse(result.content[0].text))
 }catch(e){reject(e)}
 })
 call(1,'initialize',{protocolVersion:'2025-06-18',clientInfo:{name:'staya',version:'1'},capabilities:{}})
 }).catch(()=>{until=Date.now()+30000;throw Error('Афиша временно недоступна')})
 return feed
}
import {DatabaseSync} from 'node:sqlite'
import {randomUUID,createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {loadCity,initialize,plan,moscow} from '../engine.mjs'
const read=f=>readFileSync(new URL(f,import.meta.url))
const snapshot={...JSON.parse(read('../example.json')),...JSON.parse(read('../destinations.json')).data}
const cities=['Сергиев Посад','Коломна','Тверь']
function itinerary(data,city,from,to,walk,ideas=[]){
 const args=[cities[city],data]
 const basic=plan(args,from,to,walk,30)
 if(!basic.out)return basic
 const finish=Math.max(0,...ideas.filter(x=>x.city===city).map(x=>x.at+x.duration))
 const adjusted=plan(args,from,to,Math.max(walk,finish-basic.out[1]-30),30)
 return adjusted.main?adjusted:basic
}
const db=new DatabaseSync(process.env.FLOCK_DB||':memory:')
db.exec('CREATE TABLE IF NOT EXISTS rooms(id TEXT PRIMARY KEY,body TEXT,expires INTEGER)')
const files={'/go/':['index.html','text/html'],'/go/app.js':['app.js','text/javascript'],'/go/app.css':['app.css','text/css'],'/go/bird.svg':['bird.svg','image/svg+xml'],'/go/sky.svg':['sky.svg','image/svg+xml'],'/go/ru.woff2':['ru.woff2','font/woff2'],'/go/en.woff2':['en.woff2','font/woff2']}
const cache=new Map(),rates=new Map()
let active=0
setInterval(()=>{rates.clear();db.prepare('DELETE FROM rooms WHERE expires<?').run(Date.now());for(const [k,v] of cache)if(Date.now()-v.at>900000)cache.delete(k)},60000)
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
 if(req.url==='/go')return res.writeHead(302,{Location:'/go/'}).end()
 const file=files[req.url]
 if(Array.isArray(file)){res.setHeader('Content-Type',file[1]);return res.end(read(file[0]))}
 if(req.url!=='/go/api'||req.method!=='POST'||req.headers['content-type']!=='application/json')return send({},404)
 let raw=''
 for await(const b of req){raw+=b;if(raw.length>4096)return send({},413)}
 const {op,id,token,name,vote,from,to,day,city,demo,walk,tickets,idea,revision,at,duration,note}=JSON.parse(raw)
 const ip=req.headers['x-real-ip']||req.socket.remoteAddress
 rates.set(ip,(rates.get(ip)||0)+1)
 if(rates.get(ip)>140)return send({error:'Слишком много запросов. Подожди минуту.'},429)
 const today=moscow(),max=moscow(Date.now()+29*86400000)
 const validDay=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&d>=today&&d<=max&&new Date(d).toISOString().slice(0,10)===d
 if(op==='options')return send({today,max,cities,day:moscow(Date.now()+86400000)})
 if(op==='events')return send({events:(await agenda()).filter(e=>e.day===day)})
 if(op==='route'){
 check(valid(city,2)&&valid(from,1439)&&valid(to,1439)&&from<to&&valid(walk,720)&&walk>=60&&(demo===true||validDay(day)))
 const data=demo===true?snapshot[cities[city]]:await trains(city,day)
 const shared=typeof id==='string'&&id.length===36?db.prepare('SELECT body FROM rooms WHERE id=?').get(id):null
 return send({route:itinerary(data,city,from,to,walk,shared?JSON.parse(shared.body).ideas:[]),outUrl:data.outUrl,day:demo===true?'2026-12-26':day})
 }
 check(typeof token==='string'&&/^[a-f0-9-]{36}$/.test(token))
 const me=createHash('sha256').update(token).digest('hex')
 const key=op==='create'?randomUUID():id
 check(typeof key==='string'&&key.length===36)
 const row=db.prepare('SELECT body FROM rooms WHERE id=? AND expires>?').get(key,Date.now())
 if(!row&&op!=='create')return send({error:'Ссылка устарела. Создай новую поездку.'},404)
 const room=row?JSON.parse(row.body):{day,people:[],walk,ideas:[],revision:0}
 if(['create','join','leave','edit','remove','pin'].includes(op)){
 if(['edit','remove','pin'].includes(op)){
 if(!room.people.some(p=>p.key===me))throw Error('Сначала добавь себя в поездку.')
 if(revision!==room.revision)throw Error('План изменился. Обнови страницу перед правкой.')
 if(op==='pin'){
 check(valid(city,2)&&valid(from,1439)&&valid(to,1439)&&from<to)
 const hit=cache.get(city+room.day)
 if(!hit||Date.now()-hit.at>900000)throw Error('Сначала обнови поезда.')
 const data=await hit.data
 const route=itinerary(data,city,from,to,room.walk,room.ideas)
 check(route.main&&room.people.every(p=>p.from<=from&&p.to>=to))
 if(db.prepare('SELECT body FROM rooms WHERE id=?').get(key)?.body!==row.body)throw Error('План изменился. Повтори поиск.')
 room.pin={route,city,from,to,day:room.day,outUrl:data.outUrl,stamp:Date.now()}
 }else{
 const existing=room.ideas.find(x=>x.id===idea)
 if(idea&&!existing)throw Error('Идея уже удалена.')
 if(op==='remove')room.ideas=room.ideas.filter(x=>x!==existing)
 else{
 check(typeof note==='string'&&note.trim()&&note.length<=100&&valid(at,1439)&&duration>0&&valid(duration,720)&&at+duration<=1440&&valid(city,2))
 if(!existing&&room.ideas.length>=40)throw Error('В плане уже 40 идей.')
 const link=JSON.parse(raw).link
 const item={id:idea||randomUUID(),city,at,duration,note:note.trim(),link:city===2&&typeof link==='string'&&/^https:\/\/quicktickets\.ru\/tver-teatr-dramy\/s\d+$/.test(link)?link:null}
 if(existing)Object.assign(existing,item);else room.ideas.push(item)
 }
 }
 }else{
 const others=room.people.filter(p=>p.key!==me)
 if(op!=='leave'){
 check(validDay(room.day)&&typeof name==='string'&&/^[\p{L}\d ._-]{1,24}$/u.test(name)&&name.trim()&&valid(from,1439)&&valid(to,1439)&&from<to&&valid(vote,2)&&valid(room.walk,720)&&room.walk>=60&&valid(tickets,12))
 if(others.length>=12)throw Error('Все 12 мест в группе заняты.')
 if(others.some(p=>p.name.toLowerCase()===name.trim().toLowerCase()))throw Error('Это имя уже занято. Добавь инициал.')
 others.push({key:me,name:name.trim(),vote,from,to,tickets})
 }
 room.people=others
 }
 room.revision++
 db.prepare('INSERT INTO rooms VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET body=excluded.body').run(key,JSON.stringify(room),Date.now()+30*86400000)
 }
 send({id:key,day:room.day,walk:room.walk,revision:room.revision,pin:room.pin,ideas:room.ideas,people:room.people.map(({key,...p})=>({...p,mine:key===me}))})
 }catch(e){send({error:/^[А-ЯЁ]/.test(e.message)?e.message:'Не получилось сохранить. Проверь поля.'},400)}
}).listen(4265,'127.0.0.1')
