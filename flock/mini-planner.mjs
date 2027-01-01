import {randomBytes,randomUUID,createHash} from 'node:crypto'
import {profiles,tripPreview} from './volt-session.mjs'
import {atlas,tags} from './guide.mjs'
import {routeChoices,finishRoute} from './volt-routes.mjs'
import {shiftDay} from './window.mjs'
import {midnight} from './volt-advice.mjs'
const code=()=>randomBytes(18).toString('base64url')
const dayMs=86400000
const fail=(message,status=400)=>{throw Object.assign(Error(message),{public:true,status})}
const conflict=()=>fail('Друзья уже изменили поездку. Проверь обновлённые ответы.',409)
function answer(input,user,n){
 const {from,to,interests,cities}=input
 const choices=(a,max)=>Array.isArray(a)&&a.length<=max&&a.every(i=>Number.isInteger(i)&&i>=0&&i<max)
 if(!Number.isInteger(from)||!Number.isInteger(to)||from<0||to>=1440||to-from<180)fail('Оставь на поездку хотя бы три часа в пределах одного дня.')
 if(!choices(interests,5)||!choices(cities,atlas.length)||cities.length>3)fail('Проверь интересы и города.')
 const name=typeof input.name==='string'?input.name.trim().replace(/\s+/g,' '):''
 if(name.length>24||/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/.test(name))fail('Укажи короткое имя до 24 символов.')
 return {user,name:name||'Участник '+n,from,to,interests:[...new Set(interests)],cities:[...new Set(cities)],votes:[]}
}
export function miniPlanner(deps){
 const {db,now=Date.now,moscow}=deps
 const auth=profiles(db,now),sql=q=>db.prepare(q)
 const sessions=new Map(),running=new Set(),limits=new Map()
 db.exec(`CREATE TABLE IF NOT EXISTS mini_draft(code TEXT PRIMARY KEY,rev INTEGER,expires INTEGER,body TEXT);
 CREATE INDEX IF NOT EXISTS mini_exp ON mini_draft(expires)`)
 const get=k=>{
  const row=sql('SELECT body FROM mini_draft WHERE code=? AND expires>?').get(k,now())
  if(!row)fail('Ссылка уже не действует. Попроси организатора прислать новую.',404)
  return JSON.parse(row.body)
 }
 function save(d){
  const rev=d.rev++
  const end=d.saved?now()+30*dayMs:midnight(d.day)+dayMs
  const body=JSON.stringify(d)
  if(!rev)sql('INSERT INTO mini_draft VALUES(?,?,?,?)').run(d.code,d.rev,end,body)
  else if(!sql('UPDATE mini_draft SET body=?,rev=?,expires=? WHERE code=? AND rev=? AND expires>?').run(body,d.rev,end,d.code,rev,now()).changes)conflict()
 }
 const logEnabled=sql("SELECT 1 FROM sqlite_master WHERE type='table' AND name='journey'").get()
 function log(d,user,step){
  if(!logEnabled)return
  const actor=createHash('sha256').update('journey:'+auth.credential(user)).digest('hex')
  sql('INSERT INTO journey VALUES(?,?,?,?,?,?,?)').run(now(),d.room,actor,0,step,0,d.rev)
 }
 function loadSaved(d,user){
  const row=sql('SELECT body FROM rooms WHERE id=? AND expires>?').get(d.room,now())
  const r=row&&JSON.parse(row.body)
  if(!r?.pin||r.pin.day!==r.day||!r.people.some(p=>p.key===auth.member(user)))fail('План больше недоступен. Обнови список поездок.',404)
  return {saved:tripPreview(d.room,r)}
 }
 function result(d,user){
  const mine=d.people.find(p=>p.user===user)
  const base={code:d.code,day:d.day,count:d.people.length,rev:d.rev,phase:d.saved?'saved':d.options?'vote':'collect'}
  if(!mine)return {...base,guest:true}
  if(d.saved)return loadSaved(d,user)
  const people=d.people.map(({user:id,name,from,to,interests,cities,votes})=>({me:id===user,name,from,to,interests,cities,voted:votes.length>0}))
  const options=d.options?.map((x,i)=>({
   ...tripPreview(i,{pin:x,people}),votes:d.people.filter(p=>p.votes.includes(i)).length,selected:mine.votes.includes(i),
   temperature:Number.isFinite(x.weather?.low)&&Number.isFinite(x.weather.high)?[x.weather.low,x.weather.high]:null
  }))
  return {...base,owner:d.owner===user,people,round:d.round,options}
 }
 function publish(d,index){
  const pin=d.options[index],people=d.people.map(p=>({key:auth.member(p.user),name:p.name,from:p.from,to:p.to,
   walk:90,limit:720,interests:p.interests,votes:[pin.city],vote:pin.city,tickets:0,days:[]}))
  const room={day:d.day,owner:auth.member(d.owner),people,walk:90,ideas:[],revision:1,destination:pin.city,pin,
   answers:{version:1,keys:people.map(p=>p.key)}}
  db.exec('BEGIN IMMEDIATE')
  try{
   delete d.options
   d.saved=true
   save(d)
   sql('INSERT INTO rooms VALUES(?,?,?)').run(d.room,JSON.stringify(room),now()+30*dayMs)
   for(const [i,p] of d.people.entries())sql('INSERT INTO volt_person VALUES(?,?,?)').run(d.room,p.user,people[i].key)
   log(d,d.owner,'mini_saved')
   if(people.length>1){log(d,d.owner,'agreed');log(d,d.owner,'unanimous')}
   db.exec('COMMIT')
  }catch(e){db.exec('ROLLBACK');throw e}
 }
 function limit(user){
  const t=now()
  const attempts=(limits.get(user)||[]).filter(x=>t-x<3600000)
  if(attempts.length>=15||t-attempts.at(-1)<6000)fail('Слишком частый поиск. Попробуй чуть позже.',429)
  limits.set(user,attempts.concat(t))
 }
 const invalid=()=>fail('Открой «Стаю» заново в Telegram.',401)
 const execute=async input=>{
  if(!input||typeof input!=='object')invalid()
  const {op}=input
  let user
  if(op==='open'){
   user=auth.identify(input.data)
   if(!user)invalid()
   for(const [key,s] of sessions)if(s.until<=now())sessions.delete(key)
   for(const [key,a] of limits)if(now()-a.at(-1)>=3600000)limits.delete(key)
   if(sessions.size>=3000)sessions.delete(sessions.keys().next().value)
   const ticket=code()
   sessions.set(ticket,{user,until:now()+2*3600000})
   sql('DELETE FROM mini_draft WHERE expires<=?').run(now())
   return {ticket,today:moscow(now()),tags:tags.slice(0,5),cities:atlas.map(a=>a[0])}
  }
  const session=sessions.get(input.ticket)
  if(!session||session.until<=now())invalid()
  user=session.user
  if(op==='list'){
   const drafts=[]
   for(const row of sql("SELECT body FROM mini_draft WHERE expires>? AND json_extract(body,'$.saved') IS NULL AND EXISTS (SELECT 1 FROM json_each(body,'$.people') WHERE json_extract(value,'$.user')=?) ORDER BY rowid DESC LIMIT 30").all(now(),user)){
    const d=JSON.parse(row.body)
    drafts.push({code:d.code,day:d.day,count:d.people.length,voting:!!d.options})
   }
   const rooms=[]
   for(const row of sql('SELECT r.id,r.body FROM rooms r JOIN volt_person t ON r.id=t.room WHERE t.user=? AND r.expires>? ORDER BY r.expires DESC LIMIT 30').all(user,now())){
    const r=JSON.parse(row.body)
    if(r.pin?.route?.main&&r.pin.route.out&&r.day===r.pin.day&&r.people.some(p=>p.key===auth.member(user)))rooms.push(tripPreview(row.id,r,auth.member(user)))
   }
   return {rooms,drafts,token:auth.credential(user)}
  }
  if(op==='create'){
   const {day}=input,today=moscow(now())
   if(typeof day!=='string'||!/^\d{4}-\d\d-\d\d$/.test(day)||!Number.isFinite(Date.parse(day))||day!==shiftDay(day,0)||day<=today||day>shiftDay(today,29))fail('Выбери дату от завтра до 29 дней вперёд.')
   const count=sql("SELECT count(*) n FROM mini_draft WHERE expires>? AND json_extract(body,'$.owner')=? AND json_extract(body,'$.saved') IS NULL").get(now(),user).n
   if(count>=12)fail('У тебя уже 12 открытых поездок. Заверши или закрой одну из них.')
   const d={code:code(),room:randomUUID(),rev:0,day,owner:user,people:[answer(input,user,1)]}
   save(d);log(d,user,'create')
   return result(d,user)
  }
  if(typeof input.code!=='string'||!/^[\w-]{24}$/.test(input.code))fail('Проверь ссылку.')
  const d=get(input.code)
  const mine=d.people.find(p=>p.user===user)
  if(op==='read')return result(d,user)
  if(d.saved&&mine&&op==='save')return loadSaved(d,user)
  if(d.saved)conflict()
  if(!mine&&op!=='respond')fail('Сначала присоединись к поездке.',403)
  if(['build','save','reset','cancel'].includes(op)&&user!==d.owner)fail('Это действие доступно организатору.',403)
  if(op==='respond'){
   if(d.options)fail('Голосование уже началось. Попроси организатора вернуться к ответам.',409)
   if(!mine&&d.people.length>=12)fail('В поездке уже 12 человек.')
   const p=answer(input,user,mine?d.people.indexOf(mine)+1:d.people.length+1)
   if(d.people.some(a=>a!==mine&&a.name.toLowerCase()===p.name.toLowerCase()))fail('Такое имя уже есть. Добавь к нему букву.')
   if(mine)Object.assign(mine,p)
   else d.people.push(p)
   save(d);log(d,user,mine?'mini_edit':'join')
   if(!mine&&d.people.length===2)log(d,user,'group')
  }else if(op==='vote'){
   if(!d.options||input.round!==d.round)conflict()
   if(!Number.isInteger(input.index)||!d.options[input.index]||typeof input.yes!=='boolean')fail('Выбери маршрут.')
   mine.votes=mine.votes.filter(i=>i!==input.index)
   if(input.yes)mine.votes.push(input.index)
   save(d);log(d,user,'mini_vote')
  }else{
   if(input.rev!==d.rev)conflict()
   if(op==='cancel'||op==='leave'){
    if(op==='cancel')sql('DELETE FROM mini_draft WHERE code=?').run(d.code)
    else{
     if(user===d.owner)fail('Закрыть поездку может организатор.')
     d.people=d.people.filter(p=>p!==mine)
     save(d)
    }
    log(d,user,op==='leave'?'leave':'mini_cancel')
    return {closed:true}
   }
   if(op==='reset'){
    delete d.options;delete d.round
    for(const p of d.people)p.votes=[]
    save(d)
   }else if(op==='build'||op==='save'){
    if(running.has(d.code))fail('Уже проверяю поезда. Подожди немного.',409)
    running.add(d.code)
    try{
     if(op==='build'){
      if(d.options)conflict()
      limit(user)
      const options=await routeChoices(d,{...deps,now})
      const prepared=await Promise.allSettled(options.map(x=>finishRoute(x,{...deps,now})))
      d.options=prepared.filter(x=>x.status==='fulfilled').map(x=>x.value)
      if(!d.options.length)fail('Не удалось согласовать остановки с поездами. Измени часы и повтори поиск.')
      d.round=code()
      save(d);log(d,user,'mini_routes')
     }else{
      const i=input.index,pin=d.options?.[i]
      if(!Number.isInteger(i)||!pin||input.round!==d.round||!d.people.every(p=>p.votes.includes(i)))fail('Нужно, чтобы этот маршрут выбрали все.')
      const {out,main}=pin.route
      const data=await deps.rail(pin.city,d.day,pin.to)
      const still=(items,x)=>items.some(t=>t[0]===x[0]&&t[1]===x[1]&&t[2]===x[2])
      if(!still(data.out,out)||!still(data.back,main)||midnight(d.day)+out[0]*60000<=now())fail('Расписание изменилось. Вернись к ответам и собери маршруты заново.')
      publish(d,i)
     }
    }finally{running.delete(d.code)}
   }else fail('Неизвестное действие.')
  }
  return result(d,user)
 }

 // Only called when the normal /api accept handler creates a private trip.
 // The anonymous preview owner and the Telegram session must be the same person.
 execute.savePersonal=(ticket,member,key,room)=>{
  const session=sessions.get(ticket)
  if(!session||session.until<=now()||auth.member(session.user)!==member)invalid()
  if(room.owner!==member||room.people.length!==1||room.people[0].key!==member||!room.pin?.route?.main)conflict()
  db.exec('BEGIN IMMEDIATE')
  try{
   sql('INSERT INTO rooms VALUES(?,?,?)').run(key,JSON.stringify(room),now()+30*dayMs)
   sql('INSERT INTO volt_person VALUES(?,?,?)').run(key,session.user,member)
   db.exec('COMMIT')
  }catch(e){db.exec('ROLLBACK');throw e}
 }
 return execute
}
