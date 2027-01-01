import {agreement} from './participation.mjs'
import {midnight} from './volt-advice.mjs'
import {planner} from './volt-chat.mjs'
import {readFileSync} from 'node:fs'
import {randomBytes,createHash} from 'node:crypto'
import {active,finished,initial,title,conflict,advice} from './volt-advice.mjs'

const minute=60000
const bot='StayaVoltTripBot'
const digest=value=>createHash('sha256').update(value).digest('hex')
const help='Я Вольт. Открой сохранённый план в «Стае», нажми «Подключить Telegram» и запусти меня по личной ссылке. /plan · план и голосование\n/group · добавить в чат друзей\n/ask · обсудить изменения\n/widget · программа дня\n/road 30 · минуты до вокзала\n/status · подписки\n/stop · отключить уведомления'
function telegram(){
 const dir=process.env.CREDENTIALS_DIRECTORY
 const token=dir&&JSON.parse(readFileSync(dir+'/travel','utf8')).voltTelegram
 if(!token)return null
 return async(method,data)=>{
  const response=await fetch('https://api.telegram.org/bot'+token+'/'+method,{
   method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),
   redirect:'error',signal:AbortSignal.timeout(method==='getUpdates'?30000:10000)
  })
  const result=await response.json()
  if(!result.ok)throw Object.assign(Error('Telegram unavailable'),{code:result.error_code,retry:result.parameters?.retry_after})
  return result.result
 }
}
export function telegramWatch({db,calendars,forecast,rail,moscow,arrange,understand,call=telegram(),now=Date.now}){
 const sql=q=>db.prepare(q)
 db.exec(`
 CREATE TABLE IF NOT EXISTS volt_watch(room TEXT,member TEXT,chat TEXT,last TEXT,PRIMARY KEY(room,member),UNIQUE(room,chat));
 CREATE TABLE IF NOT EXISTS volt_link(room TEXT,member TEXT,code TEXT UNIQUE,expires INTEGER,PRIMARY KEY(room,member));
 CREATE TABLE IF NOT EXISTS volt_grant(room TEXT,member TEXT,ref TEXT,PRIMARY KEY(room,member));
 CREATE TABLE IF NOT EXISTS volt_work(room TEXT PRIMARY KEY,due INTEGER,checked INTEGER,issue TEXT);
 CREATE TABLE IF NOT EXISTS volt_depart(room TEXT,member TEXT,leg TEXT,PRIMARY KEY(room,member,leg));
 CREATE TABLE IF NOT EXISTS volt_road(chat TEXT PRIMARY KEY,minutes INTEGER);
 CREATE TABLE IF NOT EXISTS volt_control(k TEXT PRIMARY KEY,v INTEGER);`)
 const tables=['volt_depart','volt_watch','volt_link','volt_grant','volt_work']
 const load=id=>sql('SELECT body FROM rooms WHERE id=? AND expires>?').get(id,now())?.body
 const subscribers=id=>sql('SELECT * FROM volt_watch WHERE room=?').all(id)
 const allowed=(id,p)=>!!p.calendarRef&&!!sql('SELECT 1 FROM volt_grant WHERE room=? AND member=? AND ref=?').get(id,p.key,p.calendarRef)
 const wake=id=>subscribers(id).length&&sql("INSERT INTO volt_work VALUES(?,0,0,'') ON CONFLICT(room) DO UPDATE SET due=0").run(id)
 const chat=planner({db,call,load,subscribers,wake,now,moscow,forecast,rail,arrange,understand})
 function revoke(id,member){
  chat.forget(id,member)
  for(const table of ['volt_watch','volt_link'])sql('DELETE FROM '+table+' WHERE room=? AND member=?').run(id,member)
 }
 function leave(id,member){
  sql('DELETE FROM volt_person WHERE room=? AND member=?').run(id,member)
  revoke(id,member)
  withdraw(id,member)
 }
 function withdraw(id,member){
  sql('DELETE FROM volt_grant WHERE room=? AND member=?').run(id,member)
 }
 function rotate(id,next){
  chat.rotate(id,next)
  sql('DELETE FROM volt_link WHERE room=?').run(id)
  for(const table of ['volt_watch','volt_grant','volt_work'])sql('UPDATE '+table+' SET room=? WHERE room=?').run(next,id)
 }
 function status(id,me,room){
  const p=room.people.find(x=>x.key===me)
  if(!p||!call)return
  const w=sql('SELECT * FROM volt_work WHERE room=?').get(id)
  return {...chat.status(id,room,me),subscribed:subscribers(id).some(s=>s.member===me),permitted:allowed(id,p),count:room.people.filter(x=>allowed(id,x)).length,
   ready:active(room)&&!finished(room,now()),checked:w?.checked||0,issue:w?.issue||''}
 }
 function action(op,id,me,room,input){
  const p=room.people.find(x=>x.key===me)
  if(!p||!call)throw Error('Сначала присоединись к поездке.')
  if(op==='tgOff')revoke(id,me)
  if(op==='tgConsent'){
   if(!p.calendarRef||typeof input.enable!=='boolean')throw Error('Подключи Google Календарь и сохрани ответ.')
   if(input.enable)sql('INSERT OR REPLACE INTO volt_grant VALUES(?,?,?)').run(id,me,p.calendarRef)
   else sql('DELETE FROM volt_grant WHERE room=? AND member=?').run(id,me)
   wake(id)
  }
  if(op==='tgLink'){
   if(!active(room)||finished(room,now()))throw Error('Сначала сохрани маршрут на актуальную дату.')
   const code=randomBytes(24).toString('base64url')
   sql('INSERT OR REPLACE INTO volt_link VALUES(?,?,?,?)').run(id,me,digest(code),now()+10*minute)
   return {url:'https://t.me/'+bot+'?start='+code}
  }
  return {alerts:status(id,me,room)}
 }
 const stop=user=>{
  for(const {room,member} of sql('SELECT room,member FROM volt_watch WHERE chat=?').all(user))revoke(room,member)
 }
 const send=(user,text,trip)=>call('sendMessage',{chat_id:user,text,link_preview_options:{is_disabled:true},
  reply_markup:{inline_keyboard:[...(trip?[[chat.open(trip)]]:[]),[{text:'Открыть Стаю',url:'https://51-250-4-63.sslip.io/go/'}]]}})
 // Retry a transient command response without replaying /start or consuming the link twice.
 async function reply(chat,text){
  try{return await send(chat,text)}catch(e){
   if(e.code&&e.code<500)throw e
   await new Promise(resolve=>setTimeout(resolve,1200))
   return send(chat,text)
  }
 }
 async function receive(m){
  if(m?.chat?.type==='private'&&m.chat.id===m.from?.id&&!m.from.is_bot&&/^\/road(?:\s|$)/.test(m.text)){
   const chat=String(m.chat.id),n=Number(m.text.trim().split(/\s+/)[1])
   if(!Number.isInteger(n)||n<1||n>300)return reply(chat,'Укажи от 1 до 300 минут. Например /road 40')
   sql('INSERT OR REPLACE INTO volt_road VALUES(?,?)').run(chat,n)
   return reply(chat,'До вокзала '+n+' мин. Добавлю 15 минут на посадку для всех твоих поездок.')
  }
  if(await handleMessage(m))return
  if(m?.chat?.type!=='private'||m.chat.id!==m.from?.id||m.from.is_bot||!m.text)return
  const chat=String(m.chat.id),cmd=m.text.trim()
  if(cmd==='/stop'){
   stop(chat)
   sql('DELETE FROM volt_road WHERE chat=?').run(chat)
   return reply(chat,'Уведомления отключены для всех поездок. Доступ к занятости можно отключить в «Компании».')
  }
  if(cmd==='/status'){
   const list=[]
   for(const s of sql('SELECT * FROM volt_watch WHERE chat=?').all(chat)){
    const r=JSON.parse(load(s.room)||'null')
    if(r?.people.some(p=>p.key===s.member)&&!finished(r,now()))list.push(active(r)?title(r.pin):'Жду новый маршрут')
   }
   return reply(chat,list.length?'Слежу за поездками\n'+list.slice(0,30).join('\n')+'\n/stop · отключить все':'Подписок нет. '+help)
  }
  const code=cmd.match(/^\/start ([\w-]{32})$/)?.[1]
  if(!code)return reply(chat,help)
  const link=sql('DELETE FROM volt_link WHERE code=? AND expires>? RETURNING room,member').get(digest(code),now())
  const room=link&&JSON.parse(load(link.room)||'null')
  if(!room?.people.some(p=>p.key===link.member)||!active(room)||finished(room,now()))
   return reply(chat,'Эта ссылка уже не действует. Нажми «Подключить Telegram» в актуальном плане.')
  const {member,room:id}=link
  const identity=sql('SELECT member,user FROM volt_person WHERE room=? AND (member=? OR user=?)').get(id,member,chat)
  if(identity&&(identity.member!==member||identity.user!==chat))return reply(chat,'Для этой поездки уже есть профиль Telegram. Открой «Стаю» через кнопку меню.')
  sql('INSERT OR REPLACE INTO volt_watch VALUES(?,?,?,?)').run(id,member,chat,JSON.stringify(initial(room,now())))
  wake(id)
  const qa=sql('SELECT 1 FROM checks WHERE k=?').get(id)
  return reply(chat,(qa?'Тест · ':'')+title(room.pin)+'\n\nУведомления включены. Сообщу, если изменится риск осадков на прогулке или перестанет подходить время поездки. В фоне сверяю только календари с разрешением.\n\n/plan · обсудить и проголосовать\n/group · пригласить в чат друзей\n/widget · программа дня\n/status · мои поездки\n/stop · отключить все')
 }
 const handleMessage=chat.message
 const control=k=>sql('SELECT v FROM volt_control WHERE k=?').get(k)?.v||0
 const save=(k,v)=>sql('INSERT OR REPLACE INTO volt_control VALUES(?,?)').run(k,v)
 let polling=false,working=false
 async function poll(){
  let wait=100
  try{
   const updates=await call('getUpdates',{offset:control('offset'),timeout:20,allowed_updates:['message','callback_query','my_chat_member']})
   for(const u of updates){
    try{
     if(u.callback_query)await chat.callback(u.callback_query)
     else if(u.my_chat_member)chat.membership(u.my_chat_member)
     else await receive(u.message)
    }catch(e){
     if(e.code===403&&u.message?.chat.type==='private')stop(String(u.message.chat.id))
     else console.warn('Volt command failed')
    }
    save('offset',u.update_id+1)
   }
  }catch(e){wait=Math.max(5000,(e.retry||0)*1000)}
  if(polling)setTimeout(poll,wait).unref()
 }
 function quota(){
  const day=Number(moscow(now()).replaceAll('-',''))
  if(control('day')!==day){save('day',day);save('used',0)}
  if(control('used')>=480)return false
  save('used',control('used')+1)
  return true
 }
 async function inspect(id){
  let body=load(id)
  if(!body)return
  const room=JSON.parse(body)
  if(finished(room,now())){
   for(const t of tables)sql('DELETE FROM '+t+' WHERE room=?').run(id)
   return
  }
  if(!active(room))return
  const watchers=subscribers(id)
  if(!watchers.length)return
  const due=room.people.filter(p=>allowed(id,p)&&(!p.checked||now()-p.checked>=29*minute))
  let stale=false,changed=false
  await Promise.all(due.map(async p=>{
   try{
    if(!quota())throw Error()
    const data=await calendars.refresh(p,room.day,moscow(now()))
    if(!Array.isArray(data.windows))throw Error()
    if(JSON.stringify(p.windows)!==JSON.stringify(data.windows))changed=true
    Object.assign(p,data)
   }catch{stale=true}
  }))
  if(due.some(p=>!allowed(id,p))||!subscribers(id).length)return
  if(changed){
   if(room.pin.savedRevision===room.revision&&!conflict(room))room.pin.savedRevision++
   room.revision++
  }
  if(due.length){
   const next=JSON.stringify(room)
   if(!sql('UPDATE rooms SET body=? WHERE id=? AND body=? AND expires>?').run(next,id,body,now()).changes)return
   body=next
  }
  let issue=stale?'calendar':'',retry=0
  const shared=new Map()
  for(const s of watchers){
   if(!room.people.some(p=>p.key===s.member)){leave(id,s.member);continue}
   if(!shared.has(s.last))shared.set(s.last,await advice(room,JSON.parse(s.last),forecast,rail,moscow(now()),now(),stale))
   const {next,text,weatherMissing}=shared.get(s.last)
   if(weatherMissing&&!issue)issue='weather'
   if(load(id)!==body||finished(room,now())||!subscribers(id).some(x=>x.member===s.member&&x.chat===s.chat&&x.last===s.last))continue
   if(text){
    const qa=sql('SELECT 1 FROM checks WHERE k=?').get(id)
    try{await send(s.chat,(qa?'Тест · ':'')+text+'\n\nПлан не менял. Открой /plan или напиши, что изменить.',id)}
    catch(e){
     if(e.code===403)stop(s.chat)
     else{issue='telegram';retry=Math.max(retry,(e.retry||0)*1000)}
     continue
    }
   }
   sql('UPDATE volt_watch SET last=? WHERE room=? AND member=? AND chat=? AND last=?').run(JSON.stringify(next),id,s.member,s.chat,s.last)
  }
  sql('UPDATE volt_work SET checked=?,due=?,issue=? WHERE room=? AND due<>0').run(now(),now()+Math.max(retry,(issue?10:30)*minute),issue,id)
 }
 async function departures(){
  for(const sub of sql('SELECT w.*,coalesce(r.minutes,30) AS road FROM volt_watch w LEFT JOIN volt_road r USING(chat)').all()){
   const {room:id,member,chat:user,road}=sub
   const room=JSON.parse(load(id)||'null')
   if(!room||!active(room)||!agreement(room)?.complete||!room.people.some(p=>p.key===member)||conflict(room))continue
   if(!sql('SELECT 1 FROM volt_watch WHERE room=? AND member=? AND chat=?').get(id,member,user))continue
   const {route,program,day}=room.pin
   const elapsed=(now()-midnight(day))/minute
   for(const [dir,train,lead,where] of [
    ['out',route.out,road+15,route.kind==='outside'?'станция '+route.station:route.station+' вокзал'],
    ['back',route.main,Math.max(30,(program.at(-1)?.backWalk??0)+10),route.local||title(room.pin).split(' · ')[0]]
   ]){
    if(!train?.[2]||elapsed<train[0]-lead||elapsed>=train[0])continue
    const leg=[day,dir,train[2],train[0]].join('/')
    if(!sql('INSERT OR IGNORE INTO volt_depart VALUES(?,?,?)').run(id,member,leg).changes)continue
    const time=new Date(midnight(day)+train[0]*minute).toLocaleTimeString('ru-RU',{timeZone:'Europe/Moscow',hour:'2-digit',minute:'2-digit'})
    const text=title(room.pin)+' · Пора выходить! '+where+' · № '+train[2]+' в '+time+' МСК. До отправления '+Math.ceil(train[0]-elapsed)+' мин. '+(dir==='out'?'На дорогу заложено '+road+' мин и 15 мин на посадку. ':'На дорогу с запасом заложено '+lead+' мин. ')+'Проверь путь и время на табло.'
    try{await send(user,text,id)}catch(e){
     if(e.code===403)stop(user)
     else sql('DELETE FROM volt_depart WHERE room=? AND member=? AND leg=?').run(id,member,leg)
    }
   }
  }
 }
 async function tick(){
  if(working||!call)return
  working=true
  try{
   await departures()
   chat.cleanup()
   sql('DELETE FROM volt_link WHERE expires<=?').run(now())
   for(const t of tables)sql('DELETE FROM '+t+' WHERE room NOT IN (SELECT id FROM rooms WHERE expires>?)').run(now())
   sql('DELETE FROM volt_grant WHERE NOT EXISTS (SELECT 1 FROM rooms WHERE id=volt_grant.room AND instr(body,volt_grant.ref)>0)').run()
   sql('DELETE FROM volt_work WHERE room NOT IN (SELECT room FROM volt_watch)').run()
   for(const w of sql('SELECT room FROM volt_work WHERE due<=? ORDER BY due LIMIT 12').all(now())){
    sql('UPDATE volt_work SET due=? WHERE room=?').run(now()+minute,w.room)
    try{await inspect(w.room)}catch{
     sql("UPDATE volt_work SET issue='retry',due=? WHERE room=?").run(now()+10*minute,w.room)
     console.warn('Volt trip check failed')
    }
   }
  }finally{working=false}
 }
 function start(){
  if(!call||polling)return
  polling=true
  void poll()
  const run=()=>tick().catch(()=>console.warn('Volt scheduler failed'))
  void run()
  setInterval(run,15000).unref()
 }
 return {chat,action,status,leave,withdraw,rotate,wake,receive,tick,start}
}
