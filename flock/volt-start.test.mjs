import {DatabaseSync} from 'node:sqlite'
import {createHmac} from 'node:crypto'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {telegramWatch} from './volt-notify.mjs'
import {telegramUser} from './volt-session.mjs'
const next=()=>new Promise(ok=>setImmediate(ok))
function setup(){
 const db=new DatabaseSync(':memory:')
 db.exec('CREATE TABLE rooms(id TEXT PRIMARY KEY,body TEXT,expires INTEGER); CREATE TABLE checks(k TEXT)')
 const log=[],chat={id:-777,type:'supergroup'}
 const f={db,log,walks:0,rails:0}
 const config={db,now:()=>Date.parse('2027-01-01T08:00:00Z'),moscow:()=> '2027-01-01',calendars:{},
  rail:async()=>{f.rails++;return {out:f.none?[]:[[620,700,'1',260]],back:[[1050,1140,'2',300]]}},
  forecast:async()=>null,arrange:async({program})=>{f.walks++;return {program}},
  call:async(method,value)=>{log.push({method,...value});return {message_id:log.length}}}
 f.restart=()=>{f.bot=telegramWatch(config)};f.restart()
 f.room=()=>JSON.parse(db.prepare('SELECT body FROM rooms').get()?.body||'null')
 f.s=()=>JSON.parse(db.prepare('SELECT data FROM volt_setup').get()?.data||'null')
 f.say=async(id,text,c=chat)=>{await f.bot.receive({text,chat:c,from:{id}});await next()}
 f.click=async(id,op,extra={})=>{
  const s=f.s()||{}
  const data='new:'+s.code+':'+op
  await f.bot.chat.callback({id:'cb',data,from:{id},message:{chat,message_id:s.msg},...extra})
  await next()
 }
 f.collect=async()=>{
  await f.say(11,'/trip@StayaVoltTripBot')
  await f.click(11,'d2027-01-02')
  await f.click(11,'t0');await f.click(11,'i2');await f.click(11,'done')
  await f.say(22,'/time 09:15 20:40')
  await f.say(22,'/wish Тверь, музеи и кафе')
  await f.click(22,'done')
 }
 return f
}
test('Группа с нуля · личные ответы, несколько маршрутов, голоса и сохранение только организатором',async()=>{
 const f=setup()
 await f.collect()
 assert.equal(f.s().people[1].from,555)
 assert.deepEqual(f.s().people[1].interests,[2,3])
 await f.click(22,'build');assert.equal(f.rails,0)
 await f.click(11,'build')
 const {options,round}=f.s()
 assert.equal(options.length,3)
 assert.equal(options[0].city,2)
 assert.equal(f.walks,0)
 const vote='v'+round,pick='pick'+round
 await f.click(11,vote+0);await f.click(11,vote+1)
 await f.click(33,vote+0);await f.click(11,pick+0);assert.equal(f.room(),null)
 f.restart();await f.click(22,vote+0);await f.click(22,pick+0);assert.equal(f.room(),null)
 await f.click(11,pick+0)
 assert.equal(f.walks,1)
 assert.equal(f.room().people.length,2);assert.equal(f.room().pin.city,2)
 assert.equal(f.db.prepare('SELECT count(*) n FROM volt_watch').get().n,0)
 assert.equal(f.s(),null)
 await f.say(22,'/plan')
 assert.match(f.log.at(-1).text,/Тверь/)
 assert(!f.log.some(x=>x.chat_id==='11'||x.chat_id==='22'))
 assert(f.log.every(x=>x.reply_markup?.inline_keyboard.flat().every(b=>!b.callback_data||Buffer.byteLength(b.callback_data)<=64)??true))
})
test('Опрос не собирает посторонние сообщения, запрещает чужие кнопки и не подменяет недоступные поезда',async()=>{
 const f=setup()
 await f.say(11,'Привет');assert.equal(f.s(),null)
 await f.say(11,'/start@StayaVoltTripBot trip')
 await f.click(22,'d2027-01-02');assert(!f.s().day)
 await f.click(11,'cancel',{message:{chat:{type:'group',id:-3},message_id:f.s().msg}})
 assert(f.s());await f.click(11,'cancel')
 await f.collect();f.none=true
 await f.click(11,'build');assert.equal(f.room(),null)
 assert(!f.s().options);assert.match(f.log.at(-1).text,/два|две/)
})
test('Пересечение времени обязательно, голос можно снять, старые кнопки недействительны',async()=>{
 const f=setup();await f.collect()
 await f.say(22,'/time 03:00 06:00');await f.click(22,'done')
 await f.click(11,'build');assert.equal(f.rails,0)
 const g=setup();await g.collect();await g.click(11,'build')
 const key='v'+g.s().round+'0'
 await g.click(11,key);await g.click(11,key)
 assert.deepEqual(g.s().people[0].votes,[])
 await g.click(11,'back');await g.click(22,key)
 assert(!g.s().options);assert.equal(g.room(),null)
})
test('Стартовое меню и кнопка Mini App только в личном чате',async()=>{
 const f=setup();await f.say(11,'/start',{type:'private',id:11})
 const greeting=f.log.at(-1)
 assert.match(greeting.text,/Вольт, ИИ-агент/)
 assert.match(greeting.text,/Открой «Стаю» и напиши/)
 assert.match(greeting.reply_markup.inline_keyboard[0][0].web_app.url,/mini.html/)
 assert.equal(greeting.reply_markup.inline_keyboard[1][0].callback_data,'home:solo')
})
test('Mini App принимает только свежие данные, подписанные Telegram',()=>{
 const now=1800000000000
 const a=new URLSearchParams({auth_date:String(now/1000),user:JSON.stringify({id:55})})
 const secret=createHmac('sha256','WebAppData').update('TEST').digest()
 a.set('hash',createHmac('sha256',secret).update('auth_date=1800000000\nuser={"id":55}').digest('hex'))
 assert.equal(telegramUser(String(a),'TEST',now),'55')
 assert.equal(telegramUser(String(a),'TEST',now+610000),undefined)
 a.set('user','{"id":56}')
 assert.equal(telegramUser(String(a),'TEST',now),undefined)
})
test('Новому пользователю показываем кнопки, а в группе обновляем одну карточку',async()=>{
 const f=setup()
 await f.say(11,'Куда можно съездить?',{id:11,type:'private'})
 assert.match(f.log.at(-1).reply_markup.inline_keyboard.flat().find(x=>x.url).url,/startgroup=trip/)
 await f.collect()
 assert.equal(f.log.filter(x=>x.chat_id==='-777'&&x.method==='sendMessage'&&x.reply_markup).length,1)
})
test('Личный подбор с сохранением и повторным открытием без привязки группы',async()=>{
 const f=setup(),chat={id:11,type:'private'}
 await f.bot.chat.callback({from:{id:11},message:{chat},id:'open',data:'home:solo'})
 const press=op=>f.click(11,op,{message:{chat,message_id:f.s().msg}})
 await press('d2027-01-02');await press('t0');await press('i3')
 await f.say(11,'/wish Тверь, музеи',chat)
 await press('build')
 assert.equal(f.s().options[0].city,2)
 const key='pick'+f.s().round+'0'
 await f.click(22,key,{message:{chat,message_id:f.s().msg}})
 assert.equal(f.room(),null)
 await press(key)
 assert.equal(f.room().people.length,1)
 assert.equal(f.db.prepare('select count(*) n from volt_group').get().n,0)
 assert.equal(f.db.prepare('select count(*) n from volt_watch').get().n,0)
 assert.match(f.log.at(-1).reply_markup.inline_keyboard[0][0].web_app.url,/mini.html\?trip=/)
 f.restart();await f.say(11,'/plan',chat)
 assert.match(f.log.at(-1).text,/Тверь/)
})
test('Проверить без друзей может только один организатор, при втором участнике нужен общий голос',async()=>{
 const f=setup();await f.collect()
 await f.click(11,'preview');assert.equal(f.rails,0)
 await f.click(22,'leave');await f.click(11,'preview')
 assert.equal(f.s().options.length,3)
 await f.click(11,'pick'+f.s().round+'0')
 assert.equal(f.room().people.length,1)
 assert.equal(f.db.prepare('select count(*) n from volt_group').get().n,1)
})
test('Мини-приложение показывает время и название кафе из каталога без личных заметок',async()=>{
 const {tripPreview}=await import('./volt-session.mjs')
 const {suggestions}=await import('./catalog.mjs')
 const day='2027-01-02',c=suggestions(1,'Еда',day,620,1200,45,null,1)[0]
 const r=tripPreview('trip',{people:[{key:'secret'}],pin:{day,city:1,route:{out:[500,620,'x',100],main:[890,995,'y',200]},program:[{at:710,tag:'Еда',poi:c.id,note:'private'},{at:815,note:'private'}]}})
 assert.equal(r.stops[0].name,'Обед · '+c.name)
 assert.equal(r.legs[0][0],'08:20')
 assert.equal(r.fare,300)
 assert.doesNotMatch(JSON.stringify(r),/private|secret/)
})
test('После перезапуска можно вернуть карточку с ответами без нового запроса',async()=>{
 const f=setup();await f.collect()
 const before=f.s()
 f.restart()
 await f.click(11,'resume')
 assert.deepEqual(f.s(),before)
 assert.equal(f.rails,0)
 assert.ok(f.log.at(-1).reply_markup.inline_keyboard.flat().some(x=>x.text.includes('Собрать маршруты')))
})
test('Ссылка приглашения открывает мини-приложение в личном чате',async()=>{
 const f=setup(),code='ab_123456789012345678901'
 await f.say(11,'/start join_'+code,{id:11,type:'private'})
 assert.ok(f.log.at(-1).reply_markup.inline_keyboard[0][0].web_app.url.endsWith('?join='+code))
})
