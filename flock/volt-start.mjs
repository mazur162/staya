import {randomUUID,randomBytes} from 'node:crypto'
import {profiles} from './volt-session.mjs'
import {routeChoices,finishRoute} from './volt-routes.mjs'
import {clock,summary,stops,fail} from './volt-changes.mjs'
import {shiftDay} from './window.mjs'
import {weekends} from './weekend.mjs'
import {atlas,tags} from './guide.mjs'
import {midnight} from './volt-advice.mjs'

const bot='StayaVoltTripBot',mini='https://51-250-4-63.sslip.io/go/mini.html'
const windowOptions=[[480,1260],[600,1320],[480,1080]]
const code=()=>randomBytes(6).toString('base64url')
const showDay=d=>d.slice(5).split('-').reverse().join('.')
const btn=(text,callback_data)=>({text,callback_data})
const row=(text,url)=>[{text,url}]
const minutes=(h,m)=>Number(h)*60+Number(m)
const error=e=>e.public?e.message:'Не удалось проверить поезда. Попробуйте ещё раз.'
const privateHome=()=>[
 [{text:'⚡ Открыть «Стаю»',web_app:{url:mini}}],
 [btn('Собрать маршрут в чате','home:solo')],
 row('Спланировать с друзьями','https://t.me/'+bot+'?startgroup=trip'),
 [btn('Мои поездки','home:list'),btn('Как спросить','home:guide')]
]
export function groupStart(deps){
 const {db,now,moscow,call}=deps,sql=q=>db.prepare(q)
 const profile=profiles(db,now)
 db.exec('CREATE TABLE IF NOT EXISTS volt_setup(chat TEXT PRIMARY KEY,code TEXT,rev INTEGER,expires INTEGER,data TEXT)')
 const versions=new WeakMap()
 const read=chat=>{
  const row=sql('SELECT data FROM volt_setup WHERE chat=? AND expires>?').get(chat,now())
  if(!row)return null
  const s=JSON.parse(row.data)
  versions.set(s,s.code)
  return s
 }
 const linked=chat=>sql('SELECT room FROM volt_group WHERE chat=?').get(chat)?.room
 const running=new Set()
 const save=s=>{
  const rev=s.rev
  s.rev++
  const data=JSON.stringify(s),expires=Math.min(now()+86400000,s.day?midnight(s.day)+86400000:Infinity)
  if(!rev)sql('INSERT OR REPLACE INTO volt_setup VALUES(?,?,?,?,?)').run(s.chat,s.code,s.rev,expires,data)
  else if(!sql('UPDATE volt_setup SET data=?,rev=?,expires=?,code=? WHERE chat=? AND code=? AND rev=?').run(data,s.rev,expires,s.code,s.chat,versions.get(s),rev).changes)fail('Ответы изменились. Откройте /trip.')
  versions.set(s,s.code)
 }
 const send=(chat,text,keys=[])=>call('sendMessage',{chat_id:chat,text,link_preview_options:{is_disabled:true},...(keys.length?{reply_markup:{inline_keyboard:keys}}:{})})
 const remove=chat=>sql('DELETE FROM volt_setup WHERE chat=?').run(chat)
 function view(s){
  const b=(label,op)=>btn(label,'new:'+s.code+':'+op)
  const keys=[],text=[]
  const n=s.people.length
  if(!s.day){
   text.push(s.solo?'🚆  Когда поедем из Москвы?':'🚆  Организатор, выбери дату поездки из Москвы','Другой день в ближайшие 29 дней · /date '+showDay(shiftDay(moscow(now()),3)))
   const today=moscow(now())
   const days=[...new Set([shiftDay(today,1),shiftDay(today,2),...weekends(today)])].slice(0,6)
   for(let i=0;i<days.length;i+=3)keys.push(days.slice(i,i+3).map(d=>b(['Вс','Пн','Вт','Ср','Чт','Пт','Сб'][new Date(d).getUTCDay()]+' '+showDay(d),'d'+d)))
  }else if(s.solo&&!s.options){
   const p=s.people[0]
   text.push('Москва  ·  '+showDay(s.day)+'  ·  На один день',
    p?.to?'От выезда до возвращения · '+clock(p.from)+'–'+clock(p.to):'Выбери время от выезда до возвращения.',
    'Свои часы · /time 09:15 20:40',
    (p?.cities.length?'В приоритете · '+p.cities.map(i=>atlas[i][0]).join(', ')+'\n':'')+'Свой город · /wish Коломна',
    'Что интересно? Можно выбрать несколько.')
   const interest=(i,txt)=>b((p?.interests.includes(i)?'✓ ':'')+txt,'i'+i)
   keys.push(windowOptions.map(([a,c],i)=>b((p?.from===a&&p?.to===c?'✓ ':'')+clock(a).slice(0,2)+'–'+clock(c).slice(0,2),'t'+i)),
    [interest(2,'Музеи'),interest(1,'Природа'),interest(3,'Еда')],
    [interest(4,'Фото'),interest(0,'История'),b('Сбросить','any')])
   if(p?.to)keys.push([b('Найти маршруты →','build')])
   keys.push([b('Изменить дату','date')])
  }else if(!s.options){
   const ready=s.people.filter(p=>p.done).length
   text.push('Москва  ·  '+showDay(s.day)+'  ·  Готовы · '+ready+'  /  Участвуют · '+n,
    '1. Выбери время от выезда до возвращения. Для своих часов напиши /time 09:15 20:40',
    '2. Отметь интересы. Можно несколько. Хочешь конкретный город? Напиши /wish Тверь, музеи',
    ready===0?'3. Нажми «Готово». Свой выбор можно проверить кнопкой «Мой ответ».':n<2?'Жду остальных. Для голосования нужны хотя бы двое.':n>ready?'Когда все нажмут «Готово», организатор сможет собрать маршруты.':!s.people.some(x=>x.id===s.owner)?'Осталось ответить организатору.':'Все ответили. Организатор, нажми «Собрать маршруты».',
    'В поездке будут видны ваши часы и интересы. Бот не читает обычную переписку.')
   keys.push(windowOptions.map(([a,c],i)=>b(clock(a).slice(0,2)+'–'+clock(c).slice(0,2),'t'+i)),
    [b('🏛 Музеи','i2'),b('🌿 Природа','i1'),b('🍴 Еда','i3')],
    [b('📷 Фото','i4'),b('История','i0'),b('Любое','any')],
    [b('Мой ответ','info'),b('Готово ✓','done'),b('Не еду','leave')],
    [b('Изменить дату','date')])
   if(n>=2&&n===ready&&s.people.some(x=>x.id===s.owner))keys.splice(-1,0,[b('Собрать маршруты →','build')])
   if(n===1&&ready===1&&s.people[0].id===s.owner)keys.push([b('Проверить без друзей','preview')])
  }else{
   const answered=s.people.filter(p=>p.votes.length).length
   const single=s.people.length===1
   if(single)text.push('На '+showDay(s.day)+' · Из Москвы и обратно','Выбери маршрут. Перед сохранением проверю поезда и время на переходы.')
   else text.push('Куда едем '+showDay(s.day)+'?   ·   '+answered+' из '+n+' проголосовали','Отметьте все подходящие варианты. Повторное нажатие снимает голос. Программа предварительная.')
   for(const [i,o] of s.options.entries()){
    const yes=s.people.filter(p=>p.votes.includes(i)).length
    const fare=[o.route.out[3],o.route.main[3]].every(Number.isFinite)?' · ≈ '+(o.route.out[3]+o.route.main[3])+' ₽ на поезда':''
    const weather=o.weather?' · '+o.weather.low+'…'+o.weather.high+' °C':''
    const span='В городе с '+clock(o.route.out[1])+' до '+clock(o.route.main[0])
    text.push((i+1)+'. '+atlas[o.city][0]+' · '+clock(o.route.out[0])+' → '+clock(o.route.main[1])+weather+'\n'+span+fare+'\n'+stops(o).slice(0,5).join(' → '))
    if(single){keys.push([b('Сохранить · '+atlas[o.city][0],'pick'+s.round+i)]);continue}
    keys.push([b((i+1)+' · '+atlas[o.city][0]+'   '+yes+'/'+n,'v'+s.round+i)])
    if(yes===n)keys.push([b('Выбрать · '+atlas[o.city][0],'pick'+s.round+i)])
   }
   if(!single)text.push('Организатор выбирает из вариантов, которые подходят всем.')
   keys.push(single?[b('Изменить пожелания','back')]:[b('Мои голоса','info'),b('Изменить ответы','back')])
  }
  keys.push([b(s.solo?'Отменить подбор':'Отменить опрос','cancel')])
  return {text:text.join('\n\n'),reply_markup:{inline_keyboard:keys}}
 }
 async function paint(s,fresh=false){
  if(!fresh&&s.msg){
   try{await call('editMessageText',{chat_id:s.chat,message_id:s.msg,...view(s)});return}
   catch(e){if(e.code!==400)throw e}
  }
  const m=await call('sendMessage',{chat_id:s.chat,...view(s)})
  const latest=read(s.chat)
  if(latest?.code===s.code&&m?.message_id){latest.msg=m.message_id;save(latest)}
 }
 function owner(s,user){
  if(s.owner!==user)fail('Это действие доступно организатору.')
 }
 function person(s,user){
  let p=s.people.find(p=>p.id===user)
  if(!p){
   if(s.people.length>=12)fail('В группе уже 12 участников.')
   p={id:user,interests:[],cities:[],votes:[],done:false}
   s.people.push(p)
  }
  return p
 }
 function answer(p){
  if(!p)return 'Выбери часы и интересы, затем нажми «Готово».'
  const result=[p.to?clock(p.from)+'–'+clock(p.to):'Выбери часы',p.interests.map(i=>tags[i]).join(', ')||'Любые интересы',p.cities.map(i=>atlas[i][0]).join(', ')||'Любой город']
  return result.join(' · ')+(p.done?' ✓':'')
 }
 function setDay(s,day){
  const today=moscow(now())
  if(!/^\d{4}-\d\d-\d\d$/.test(day)||!Number.isFinite(Date.parse(day))||shiftDay(day,0)!==day||day<=today||day>shiftDay(today,29))fail('Выбери дату от завтра до 29 дней вперёд.')
  s.day=day;s.people=[];s.code=code()
 }
 const welcome=chat=>send(chat,'Я Вольт, ИИ-агент «Стаи» 🐺\n\nКуда рванём из Москвы на день? Открой «Стаю» и напиши «Хочу к воде, домой до 20:00». Подберу поезда и места. План можно уточнить и сохранить прямо в Telegram.\n\nЕдете компанией? Выбери «С друзьями» в мини-приложении или добавь меня в общий чат.',privateHome())
 async function message(m){
  const shared=['supergroup','group'].includes(m.chat.type)
  const user=String(m.from.id),chat=String(m.chat.id)
  const cmd=m.text.trim().match(/^\/(\w+)(?:@(\w+))?(?:\s+(.+))?$/i)
  if(!cmd||cmd[2]&&cmd[2].toLowerCase()!==bot.toLowerCase())return false
  const op=cmd[1].toLowerCase(),arg=cmd[3]?.trim()||''
  if(!shared){
   if(user!==chat||m.chat.type!=='private')return false
   if(op==='start'&&/^join_[A-Za-z0-9_-]{24}$/.test(arg)){
    await send(chat,'Тебя зовут в поездку из Москвы. Посмотри дату, выбери свои часы и интересы. Другие участники увидят ответ после твоего подтверждения.',[[{text:'Открыть приглашение',web_app:{url:mini+'?join='+arg.slice(5)}}]])
    return true
   }
   if(op==='start'&&!arg||op==='help'){
    await welcome(chat)
    return true
   }
  }
  if(!['trip','time','wish','date'].includes(op)&&!(op==='start'&&arg==='trip'))return false
  if(linked(chat)){
   await send(chat,'У чата уже есть план. Открой /plan. Для новой поездки организатор может отвязать старую через /unbind.')
   return true
  }
  try{
   let s=read(chat)
   if(op==='trip'||op==='start'){
    if(running.has(chat))fail('Поиск уже идёт. Покажу результат в карточке.')
    if(!s){s={code:code(),chat,owner:user,people:[],rev:0,solo:!shared};save(s)}
    await paint(s,true);return true
   }
   if(!s)fail('Начни подбор командой /trip.')
   if(s.options||running.has(chat))fail('Сначала вернитесь к ответам.')
   const before=JSON.stringify(view(s))
   if(op==='date'){
    owner(s,user)
    if(s.day)fail('Нажми «Изменить дату» в опросе.')
    const match=arg.match(/^(\d\d?)\.(\d\d?)(?:\.(\d{4}))?$/)
    if(!match)fail('Пример даты · /date 25.01')
    const md=match[2].padStart(2,'0')+'-'+match[1].padStart(2,'0')
    const today=moscow(now())
    setDay(s,(match[3]||(+today.slice(0,4)+(md<today.slice(5)?1:0)))+'-'+md)
   }else{
    if(!s.day)fail('Сначала выберите дату.')
    const p=person(s,user)
    if(op==='time'){
     const mm=arg.match(/^([01]?\d|2[0-3]):([0-5]\d)[ –—-]+([01]?\d|2[0-3]):([0-5]\d)$/)
     if(!mm||minutes(mm[1],mm[2])>=minutes(mm[3],mm[4]))fail('Пример · /time 09:15 20:40. Вернуться нужно в тот же день.')
     p.from=minutes(mm[1],mm[2]);p.to=minutes(mm[3],mm[4])
    }else{
     const words=arg.toLowerCase().replaceAll('ё','е')
     const cities=atlas.flatMap(([name],i)=>words.includes(name.toLowerCase().replaceAll('ё','е').replace(/[аяь]$/,''))?[i]:[])
     const interests=[/истори|кремл|архитект/,/природ|парк|набереж|вод[аыу]/,/музе|выстав/,/обед|кофе|кафе|еда|поест/,/фото/].flatMap((re,i)=>re.test(words)?[i]:[])
     if(!cities.length&&!interests.length)fail('Пример · /wish Тверь, музеи и кафе. Можно указать несколько городов.')
     if(cities.length)p.cities=cities
     if(interests.length)p.interests=interests
    }
    p.done=false
   }
   save(s)
   if(before!==JSON.stringify(view(s)))await paint(s)
   if(!s.solo&&op!=='date'){
    const p=s.people.find(x=>x.id===user)
    const tip=p.to?'Нажми «Готово» в опросе.':'Укажи часы в опросе.'
    await call('sendMessage',{chat_id:chat,text:answer(p)+'\n'+tip,reply_parameters:{message_id:m.message_id,allow_sending_without_reply:true}})
   }
  }catch(e){await send(chat,error(e))}
  return true
 }
 function publish(s,pin){
  const people=s.people.map((p,i)=>({key:profile.member(p.id),name:'Участник '+(i+1),from:p.from,to:p.to,walk:90,limit:720,interests:p.interests,
   votes:[pin.city],vote:pin.city,tickets:0,days:[]}))
  const room={day:s.day,owner:profile.member(s.owner),people,walk:90,ideas:[],revision:1,destination:pin.city,pin}
  const id=randomUUID()
  db.exec('BEGIN IMMEDIATE')
  try{
   if(!sql('DELETE FROM volt_setup WHERE chat=? AND code=? AND rev=? AND expires>?').run(s.chat,s.code,s.rev,now()).changes||linked(s.chat))fail('Опрос изменился. Откройте /trip.')
   sql('INSERT INTO rooms VALUES(?,?,?)').run(id,JSON.stringify(room),now()+30*86400000)
   for(const p of s.people)sql('INSERT INTO volt_person VALUES(?,?,?)').run(id,p.id,profile.member(p.id))
   if(!s.solo)sql('INSERT INTO volt_group VALUES(?,?,?)').run(id,s.chat,room.owner)
   db.exec('COMMIT')
  }catch(e){db.exec('ROLLBACK');throw e}
  return id
 }
 async function processChoice(s,index){
  const chat=s.chat
  try{
   if(s.msg)await call('editMessageText',{chat_id:chat,message_id:s.msg,reply_markup:{inline_keyboard:[[btn('Вернуться к подбору','new:'+s.code+':resume')]]},text:index==null?'Сравниваю электрички и прогноз на '+showDay(s.day)+'…':'Сверяю обратный поезд и время на переходы…'}).catch(()=>{})
   if(index==null){
    const options=await routeChoices(s,deps)
    if(read(chat)?.rev!==s.rev||linked(chat))return
    s.options=options;s.round=code()
    save(s);await paint(s)
   }else{
    const pin=await finishRoute(s.options[index],deps)
    const id=publish(s,pin)
    if(s.solo){
     const data={chat_id:chat,text:['Сохранено в «Мои поездки» ✓',summary(pin),'',...stops(pin)].join('\n'),
      reply_markup:{inline_keyboard:[[{text:'Открыть программу',web_app:{url:mini+'?trip='+id}}],[btn('Мои поездки','home:list'),btn('Новая поездка','home:solo')]]}}
     if(s.msg)await call('editMessageText',{...data,message_id:s.msg}).catch(async()=>{
      await call('editMessageText',{chat_id:chat,message_id:s.msg,text:'Маршрут готов · '+summary(pin)}).catch(()=>{})
      await call('sendMessage',data)
     })
     else await call('sendMessage',data)
     return
    }
    const data={chat_id:chat,text:'Поездка сохранена ✓  '+summary(pin),reply_markup:{inline_keyboard:[row('Мои поездки у Вольта','https://t.me/'+bot+'?start=mine')]}}
    if(s.msg)await call('editMessageText',{...data,message_id:s.msg}).catch(()=>call('sendMessage',data))
    else await call('sendMessage',data)
    await deps.render(id,chat,'card',true)
   }
  }catch(e){
   const active=read(chat)
   if(active?.code===s.code){
    await paint(active).catch(()=>{})
    await send(chat,error(e)).catch(()=>{})
   }
  }finally{running.delete(chat)}
 }
 async function callback(c){
  const m=c.message,user=String(c.from.id),chat=String(m.chat.id)
  const ack=(text,alert=false)=>call('answerCallbackQuery',{callback_query_id:c.id,...(text?{text:text.slice(0,195),show_alert:alert}:{})}).catch(()=>{})
  if(c.data?.startsWith('home:')&&user===chat){
   await ack()
   if(c.data==='home:solo')await message({chat:m.chat,from:c.from,text:'/trip'})
   else if(c.data==='home:list')await deps.list(chat)
   else await send(chat,'Попробуй в чате друзей\n\n/trip — начать опрос\n/time 09:15 20:40 — указать свои часы\n/wish Коломна, музеи — выбрать интересы\n\nДля готовой поездки ответь на карточку «Хочу выехать на час позже» или «Что изменится?»')
   return true
  }
  if(!c.data?.startsWith('new:'))return false
  if(!['group','supergroup'].includes(m.chat.type)&&!(m.chat.type==='private'&&chat===user)){await ack();return true}
  const [,k,op]=c.data.split(':')
  const s=read(chat)
  if(k==='open'&&linked(chat)){
   await ack();await deps.render(linked(chat),chat,'card',true);return true
  }
  if(!s||!!s.solo!==(m.chat.type==='private')||k!==s.code||linked(chat)||s.msg&&s.msg!==m.message_id){
   await ack('Открой актуальный опрос через /trip или план через /plan.',true);return true
  }
  try{
   if(running.has(chat))fail('Проверяю маршруты. Подождите немного.')
   if(op==='resume'){await ack();await paint(s);return true}
   const p=s.people.find(p=>p.id===user)
   if(op==='info'){
    await ack(s.options?(p?.votes.length?p.votes.map(i=>atlas[s.options[i].city][0]).join(', '):'Пока нет голосов'):answer(p),true)
    return true
   }
   if(op==='cancel'){
    owner(s,user);remove(chat);await ack()
    await call('editMessageText',{chat_id:chat,message_id:m.message_id,text:'Подбор отменён. Начать заново · /trip'})
    return true
   }
   if(op==='build'||op==='preview'||op?.startsWith('pick')){
    owner(s,user)
    const single=s.people.length===1&&s.people[0].id===user
    if(s.solo&&single&&s.people[0].to)s.people[0].done=true
    if(op==='preview'&&!single)fail('Дождитесь остальных участников.')
    if((s.people.length<2&&!s.solo&&op==='build')||!s.people.every(x=>x.done)||!s.people.some(x=>x.id===user))fail('Нужно минимум двое, включая организатора. Каждый выбирает часы и нажимает «Готово».')
    let index
    if(op==='build'||op==='preview'){
     if(s.options||s.retry>now())fail('Подожди несколько секунд и повтори поиск.')
     s.retry=now()+15000;save(s)
    }else{
     index=Number(op.slice(-1))
     if(!s.options?.[index]||op!=='pick'+s.round+index||!single&&!s.people.every(x=>x.votes.includes(index)))fail('Этот вариант должны выбрать все.')
    }
    running.add(chat)
    await ack(index==null?'Ищу электрички и сравниваю маршруты…':'Проверяю переходы и сохраняю план…')
    void processChoice(s,index)
    return true
   }
   if(!s.day){
    owner(s,user)
    if(!op?.startsWith('d'))fail('Дата не выбрана.')
    setDay(s,op.slice(1))
   }else if(op==='date'&&!s.options){
    owner(s,user);s.people=[];s.day=null;s.code=code()
   }else if(op==='back'&&s.options){
    owner(s,user);delete s.options;s.code=code()
    for(const person of s.people)person.votes=[]
   }else if(s.options){
    const i=Number(op.slice(-1))
    if(!p||!s.options[i]||op!=='v'+s.round+i)fail('Голосуют только участники опроса.')
    p.votes=p.votes.includes(i)?p.votes.filter(x=>x!==i):p.votes.concat(i)
   }else if(op==='leave'){
    s.people=s.people.filter(x=>x.id!==user)
   }else{
    const x=person(s,user)
    if(op==='done'){
     if(x.to==null)fail('Сначала укажи часы.')
     x.done=true
    }else{
     x.done=false
     if(op==='any'){x.interests=[];x.cities=[]}
     else if(/^i[0-4]$/.test(op)){
      const i=+op[1]
      x.interests=x.interests.includes(i)?x.interests.filter(v=>v!==i):x.interests.concat(i)
     }else if(/^t[0-2]$/.test(op))[x.from,x.to]=windowOptions[+op[1]]
     else fail('Открой актуальный опрос.')
    }
   }
   const old=read(chat)
   save(s)
   const item=s.people.find(x=>x.id===user)
   const tip=s.options?'Мои голоса · '+(item?.votes.map(i=>atlas[s.options[i].city][0]).join(', ')||'нет'):op==='leave'?'Ответ удалён':item?answer(item):'Готово'
   await ack(tip)
   if(JSON.stringify(view(s))!==JSON.stringify(view(old)))await paint(s)
  }catch(e){await ack(error(e),true)}
  return true
 }
 function clean(){
  sql('DELETE FROM volt_setup WHERE expires<=?').run(now())
  sql('DELETE FROM volt_person WHERE room NOT IN (SELECT id FROM rooms WHERE expires>?)').run(now())
 }
 return {callback,message,welcome,clean,remove,session:profile.session}
}
