import {createHash,randomBytes} from 'node:crypto'
import {ballots} from './volt-ballot.mjs'
import {active,finished} from './volt-advice.mjs'
import {summary,stops,requested,fail} from './volt-changes.mjs'
import {widgetHtml,widgetData} from './volt-widget.mjs'
import {groupStart} from './volt-start.mjs'
import {makeGate} from './allowance.mjs'
const hash=s=>createHash('sha256').update(s).digest('base64url')
const ref=id=>hash(id).slice(0,12)
const bot='StayaVoltTripBot'
const group=t=>t==='group'||t==='supergroup'
const button=(text,callback_data)=>({text,callback_data})
const join='Сначала открой свою поездку на сайте, сохрани ответ и подключи Telegram в разделе «План».'
const prompt='Напиши «выезд после 10:00», «домой к 18:00», «в воскресенье» или «давай без прогулок». В группе ответь на сообщение Вольта или напиши /ask@'+bot+' и вопрос.'
const safe=e=>e.public?e.message:'Пока не удалось проверить маршрут. Повтори чуть позже.'
const dateLabel=ms=>new Date(ms+10800000).toISOString().slice(11,16)+' мск'
export function planner(deps){
 const {db,call,now,load,subscribers,moscow,understand}=deps
 const sql=q=>db.prepare(q),vote=ballots(deps),gate=makeGate()
 db.exec(`
 CREATE TABLE IF NOT EXISTS volt_group(room TEXT PRIMARY KEY,chat TEXT UNIQUE,owner TEXT);
 CREATE TABLE IF NOT EXISTS volt_invite(room TEXT PRIMARY KEY,owner TEXT,code TEXT UNIQUE,expires INTEGER);
 CREATE TABLE IF NOT EXISTS volt_card(room TEXT,chat TEXT,kind TEXT,msg INTEGER,digest TEXT,PRIMARY KEY(room,chat,kind));
 CREATE TABLE IF NOT EXISTS volt_focus(chat TEXT PRIMARY KEY,room TEXT);
 `)
 const starter=groupStart({...deps,render,list:chat=>{
  const ids=choices(chat)
  return ids.length?options(chat,ids):send(chat,'Пока нет поездок. Выбери чат, чтобы начать опрос.',[[{text:'Выбрать чат',url:'https://t.me/'+bot+'?startgroup=trip'}]])
 }})
 const get=id=>JSON.parse(load(id)||'null')
 const hub=id=>sql('SELECT * FROM volt_group WHERE room=?').get(id)
 const mine=(id,chat)=>sql('SELECT member FROM volt_person WHERE room=? AND user=?').get(id,chat)?.member??sql('SELECT member FROM volt_watch WHERE room=? AND chat=?').get(id,chat)?.member
 const valid=(id,r=get(id))=>r&&active(r)&&!finished(r,now())
 function unlink(id){
  sql("DELETE FROM volt_card WHERE room=? AND chat IN (SELECT chat FROM volt_group WHERE room=?)").run(id,id)
  sql('DELETE FROM volt_group WHERE room=?').run(id)
  sql('DELETE FROM volt_invite WHERE room=?').run(id)
 }
 function forget(id,me){
  if(hub(id)?.owner===me||get(id)?.owner===me)unlink(id)
  const chat=subscribers(id).find(s=>s.member===me)?.chat
  if(chat){
   sql('DELETE FROM volt_card WHERE room=? AND chat=?').run(id,chat)
   sql('DELETE FROM volt_focus WHERE room=? AND chat=?').run(id,chat)
  }
 }
 const tables=['volt_group','volt_invite','volt_card','volt_focus']
 function rotate(id,next){
  vote.drop(id)
  sql('DELETE FROM volt_invite WHERE room=?').run(id)
  for(const t of ['volt_group','volt_card','volt_focus','volt_person'])sql('UPDATE '+t+' SET room=? WHERE room=?').run(next,id)
 }
 function status(id,r,me){
  return {group:!!hub(id),ballot:vote.view(vote.find(id,r),r,me)}
 }
 function invite(id,me){
  const r=vote.member(id,me)
  if(!valid(id,r)||me!==r.owner||!subscribers(id).some(s=>s.member===me)&&!sql('SELECT 1 FROM volt_person WHERE room=? AND member=?').get(id,me))fail('Открой поездку в аккаунте организатора.')
  if(hub(id))fail('Сначала отключи прежний чат.')
  const code=randomBytes(18).toString('base64url')
  sql('INSERT OR REPLACE INTO volt_invite VALUES(?,?,?,?)').run(id,me,hash(code),now()+600000)
  return 'https://t.me/'+bot+'?startgroup='+code
 }
 function remove(id,me){
  if(me!==vote.member(id,me).owner)fail('Отключить группу может организатор.')
  unlink(id)
 }
 const send=(chat,text,keys=[])=>call('sendMessage',{chat_id:chat,text,link_preview_options:{is_disabled:true},
  ...(keys.length?{reply_markup:{inline_keyboard:keys}}:{})})
 function card(id,r,me){
  const v=vote.view(vote.find(id,r),r,me),k=ref(id)
  const keys=[],lines=[summary(r.pin)]
  if(v){
   lines.push('↓ Новый вариант',v.title,'',...v.stops,'','За '+v.yes+' из '+v.total+'   ·   Против '+v.no+'   ·   Ждём '+(v.total-v.yes-v.no))
   if(me&&v.mine!=null)lines.push(v.mine?'Твой голос · за':'Твой голос · против')
   lines.push(v.complete?'Все за. Организатор может обновить сайт.':'Голосование до '+dateLabel(v.expires))
   keys.push([button('👍 За · '+v.yes,'yes:'+k+':'+v.id),button('👎 Против · '+v.no,'no:'+k+':'+v.id)])
   if(v.complete&&(!me||v.canApply))keys.push([button('Обновить план на сайте','apply:'+k+':'+v.id)])
   if(!me||v.canClose)keys.push([button('Закрыть без изменений','close:'+k+':'+v.id)])
  }else{
   lines.push('',...stops(r.pin),'','Выезд и возвращение по Москве. Что изменить?')
   keys.push([button('Позже на 30 мин','later:'+k),button('Под крышу','indoor:'+k)],[button('Другие выходные','weekend:'+k),button('Задать вопрос','ask:'+k)])
   if(me&&sql('SELECT 1 FROM volt_person WHERE room=? AND member=?').get(id,me))keys.push([{text:'Открыть программу',web_app:{url:'https://51-250-4-63.sslip.io/go/mini.html?trip='+id}}])
   if(me===r.owner&&!hub(id))keys.push([button('Добавить в чат друзей','group:'+k)])
  }
  keys.push([button('Обновить карточку','refresh:'+k)])
  return {text:lines.join('\n'),reply_markup:{inline_keyboard:keys}}
 }
 const serial=new Map()
 async function render(id,chat,kind='card',fresh=false){
  const slot=[id,chat,kind].join('/')
  const job=(serial.get(slot)||Promise.resolve()).catch(()=>{}).then(async()=>{
   const r=get(id),me=mine(id,chat),shared=hub(id)?.chat===chat
   if(!valid(id,r)||(!me&&!shared))return
   const html=kind==='widget'
   if(html&&!me)return
   const data=html?{chat_data:widgetData(r,vote.view(vote.find(id,r),r,me))}:card(id,r,me)
   const digest=hash(JSON.stringify(data))
   const old=sql('SELECT * FROM volt_card WHERE room=? AND chat=? AND kind=?').get(id,chat,kind)
   if(!fresh&&old?.digest===digest)return
   let msg=old?.msg
   if(!fresh&&msg){
    try{await call(html?'editMessageWidgetData':'editMessageText',{chat_id:chat,message_id:msg,...data})}
    catch(e){if(e.code===400)sql('DELETE FROM volt_card WHERE room=? AND chat=? AND kind=?').run(id,chat,kind);return}
   }else{
    const res=await call(html?'sendWidget':'sendMessage',{chat_id:chat,...data,...(html?{html:widgetHtml,caption:'Стая · /plan для голосования'}:{})})
    msg=res.message_id
   }
   if(msg)sql('INSERT OR REPLACE INTO volt_card VALUES(?,?,?,?,?)').run(id,chat,kind,msg,digest)
  })
  serial.set(slot,job)
  try{await job}finally{if(serial.get(slot)===job)serial.delete(slot)}
 }
 async function sync(id,announce=false){
  const list=sql('SELECT chat,kind FROM volt_card WHERE room=?').all(id)
  const chats=new Set(list.filter(x=>x.kind==='card').map(x=>x.chat))
  if(announce){
   for(const s of subscribers(id))chats.add(s.chat)
   if(hub(id))chats.add(hub(id).chat)
  }
  await Promise.allSettled([...Array.from(chats,c=>render(id,c,'card',announce)),...list.filter(x=>x.kind==='widget').map(x=>render(id,x.chat,'widget'))])
 }
 async function ballot(id,me,key,op,authorized){
  if(op==='apply')await vote.apply(id,me,key,authorized)
  else vote.change(id,me,key,op)
  void sync(id,op==='publish')
 }
 function focus(chat,id){
  sql('INSERT OR REPLACE INTO volt_focus VALUES(?,?)').run(chat,id)
 }
 function choices(chat){
  return sql('SELECT room FROM volt_watch WHERE chat=? UNION SELECT room FROM volt_person WHERE user=?').all(chat,chat).map(s=>s.room).filter(id=>valid(id))
 }
 function options(chat,ids){
  return send(chat,'Выбери поездку для обсуждения.',ids.slice(0,12).map((id,i)=>[button((i+1)+'. '+summary(get(id).pin),'select:'+ref(id))]))
 }
 async function bind(chat,user,code){
  const row=sql('SELECT * FROM volt_invite WHERE code=? AND expires>?').get(hash(code),now())
  if(!row||mine(row.room,user)!==row.owner||!valid(row.room)||get(row.room).owner!==row.owner)return
  if(sql('SELECT 1 FROM volt_group WHERE chat=?').get(chat))return send(chat,'Этот чат уже связан с поездкой. Открой /plan.')
  sql('DELETE FROM volt_invite WHERE room=?').run(row.room)
  starter.remove(chat)
  sql('INSERT INTO volt_group VALUES(?,?,?)').run(row.room,chat,row.owner)
  return render(row.room,chat,'card',true)
 }
 async function groupLink(chat,id,me){
  const url=invite(id,me)
  return send(chat,'Выбери чат друзей в течение 10 минут. Все в этом чате увидят город, даты, программу и итоги голосования. Для участия каждый подключает свой Telegram на сайте.',[[{text:'Выбрать чат',url}]])
 }
 async function discuss(id,user,chat,q,base){
  const me=mine(id,user)
  if(!me)return send(chat,join)
  const r=vote.member(id,me)
  if(!valid(id,r))return
  if(!q||q.length>450)return send(chat,prompt)
  const wait=gate(user,now())
  if(wait)return send(chat,'Подожди '+wait+' сек. перед следующим запросом.')
  const live=vote.find(id,r)
  if(/что измен|чем отлич|сравни|почему|какой план|что в плане/i.test(q)){
   const alt=live?.pin
   return send(chat,['Сейчас · '+summary(r.pin),...stops(r.pin),...(alt?['','Предложение · '+summary(alt),...stops(alt),'Проверил поезда и общее свободное время. Билеты не бронировал.']:['',prompt])].join('\n'))
  }
  const previous=base||sql('SELECT spec FROM volt_choices WHERE room=? AND author=? AND rev=? AND live=0 AND expires>?').get(id,me,r.revision,now())?.spec
  const prior=previous?JSON.parse(previous):{}
  const today=moscow(now())
  let spec=requested(q,r,today,prior)
  if(JSON.stringify(spec)===JSON.stringify(prior)&&understand){
   const result=await understand(me,q,{city:r.pin.city,day:r.day,today,interests:[],proposal:prior,plan:stops(r.pin)}).catch(()=>null)
   if(result?.patch)spec=requested(q,r,today,prior,result.patch)
   if(JSON.stringify(spec)===JSON.stringify(prior)&&result?.answer){
    if(mine(id,user)===me&&(chat===user||hub(id)?.chat===chat))return send(chat,result.answer)
    return
   }
  }
  if(!Object.keys(spec).length)return send(chat,prompt)
  if(live)return send(chat,'Сейчас идёт голосование. Сравни варианты через /plan или попроси автора закрыть голосование.')
  const x=await vote.draft(id,me,spec)
  if(!x||mine(id,user)!==me||chat!==user&&hub(id)?.chat!==chat)return
  const k=ref(id)+':'+x.id
  return send(chat,['Вариант · '+summary(x.pin),...stops(x.pin),'','Все участники увидят вариант после запуска голосования. До этого можешь уточнить пожелания.'].join('\n'),[
   [button('Предложить друзьям','publish:'+k)],[button('Сбросить вариант','discard:'+k)]])
 }
 async function message(m){
  if(!m?.text||m.from?.is_bot||!m.from?.id)return false
  const user=String(m.from.id),chat=String(m.chat.id),shared=group(m.chat.type)
  if(!shared&&(m.chat.type!=='private'||chat!==user))return false
  if(await starter.message(m))return true
  const raw=!shared&&['/start plan','/start mine'].includes(m.text.trim())?'/plan':m.text.trim()
  const cmd=raw.match(/^\/(\w+)(?:@(\w+))?(?:\s+([\s\S]+))?$/)
  if(cmd?.[2]&&cmd[2].toLowerCase()!==bot.toLowerCase())return true
  const op=cmd?.[1]?.toLowerCase(),arg=cmd?.[3]||''
  if(!shared&&['start','help','status','stop'].includes(op))return false
  if(shared){
   if(op==='start'&&arg){await bind(chat,user,arg);return true}
   if(!cmd&&!raw.toLowerCase().startsWith('@'+bot.toLowerCase()+' ')&&m.reply_to_message?.from?.username?.toLowerCase()!==bot.toLowerCase())return true
   if(cmd&&!['plan','ask','widget','vote','help','unbind'].includes(op))return true
  }
  const ids=shared?sql('SELECT room FROM volt_group WHERE chat=?').all(chat).map(x=>x.room):choices(user)
  if(!ids.length){
   if(shared){if(op==='plan'||op==='help')await send(chat,'Новая поездка · /trip. Чтобы привязать готовый план, отправь /group Вольту в личном чате.');return true}
   await starter.welcome(chat)
   return true
  }
  const selected=sql('SELECT room FROM volt_focus WHERE chat=?').get(user)?.room
  if(ids.length>1&&(op==='trips'||op==='plan'||!ids.includes(selected))){await options(chat,ids);return true}
  const id=ids.length===1?ids[0]:selected,me=mine(id,user)
  if(!me){await send(chat,join);return true}
  try{
   if(!valid(id))fail('Сохраните актуальный план на сайте.')
   if(op==='unbind'){remove(id,me);await send(chat,'Чат отключён от поездки.')}
   else if(op==='group')await groupLink(chat,id,me)
   else if(op==='widget'&&!shared)await render(id,chat,'widget',true).catch(()=>render(id,chat,'card',true))
   else if(['plan','vote','trips','widget'].includes(op))await render(id,chat,'card',true)
   else if(op&&op!=='ask')await send(chat,prompt)
   else await discuss(id,user,chat,cmd?arg:raw.replace(/^@StayaVoltTripBot\s+/i,''))
  }catch(e){await send(chat,safe(e))}
  return true
 }
 async function callback(c){
  const m=c?.message
  if(!m||!c.from?.id||c.from.is_bot)return
  const user=String(c.from.id),chat=String(m.chat.id),shared=group(m.chat.type)
  if(await starter.callback(c))return
  const [op,k,key]=String(c.data).split(':')
  const answer=text=>call('answerCallbackQuery',{callback_query_id:c.id,...(text?{text,show_alert:true}:{})}).catch(()=>{})
  if(!shared&&(m.chat.type!=='private'||chat!==user))return answer(join)
  const id=choices(user).find(i=>ref(i)===k)
  if(!id||shared&&hub(id)?.chat!==chat)return answer(join)
  const me=mine(id,user)
  const authorized=()=>mine(id,user)===me&&(!shared||hub(id)?.chat===chat)
  if(!shared)focus(user,id)
  if(op==='ask'){await answer();return send(chat,prompt)}
  if(['yes','no','close','discard','publish'].includes(op)){
   try{
    const r=vote.member(id,me),x=vote.find(id,r,key)
    if(x?.live&&op==='close'&&me!==x.author&&me!==r.owner)fail('Только автор или организатор может закрыть голосование.')
    await ballot(id,me,key,op,authorized)
    return answer(op==='yes'?'Твой голос за':op==='no'?'Твой голос против':op==='publish'?'Голосование началось':'Вариант закрыт')
   }catch(e){return answer(safe(e))}
  }
  if(op==='apply'&&get(id).owner!==me)return answer('Обновить сайт может только организатор.')
  await answer()
  try{
   if(!authorized())return
   if(op==='apply'){
    await ballot(id,me,key,op,authorized)
    return send(chat,'Готово! Общий план обновлён на сайте. '+summary(get(id).pin))
   }
   if(op==='select'||op==='refresh')return render(id,chat,'card',true)
   if(op==='group'&&!shared)return groupLink(chat,id,me)
   const q={later:'позже',indoor:'под крышей',weekend:'другие выходные'}[op]
   if(typeof q==='string')await discuss(id,user,chat,q,'{}')
  }catch(e){if(authorized())return send(chat,safe(e))}
 }
 function cleanup(){
  starter.clean()
  vote.clean()
  sql('DELETE FROM volt_invite WHERE expires<=?').run(now())
  for(const t of tables)sql('DELETE FROM '+t+' WHERE room NOT IN (SELECT id FROM rooms WHERE expires>?)').run(now())
  for(const row of sql('SELECT * FROM volt_group').all())if(!subscribers(row.room).some(s=>s.member===row.owner)&&!sql('SELECT 1 FROM volt_person WHERE room=? AND member=?').get(row.room,row.owner))unlink(row.room)
  for(const {room} of sql('SELECT DISTINCT room FROM volt_card').all()){
   if(valid(room))void sync(room)
   else sql('DELETE FROM volt_card WHERE room=?').run(room)
  }
 }
 function membership(m){
  if(m?.chat&&group(m.chat.type)&&['left','kicked'].includes(m.new_chat_member?.status)){
   starter.remove(String(m.chat.id))
   const id=sql('SELECT room FROM volt_group WHERE chat=?').get(String(m.chat.id))?.room
   if(id)unlink(id)
  }
 }
 return {session:starter.session,message,callback,membership,ballot,invite,remove,forget,rotate,cleanup,status,open:id=>button('Обсудить изменения','select:'+ref(id))}
}
