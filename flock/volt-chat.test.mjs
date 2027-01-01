import assert from 'node:assert/strict'
import test from 'node:test'
import {DatabaseSync} from 'node:sqlite'
import {telegramWatch} from './volt-notify.mjs'
import {requested} from './volt-changes.mjs'
import {agreement} from './participation.mjs'
const day='2027-01-02'
const settle=()=>new Promise(resolve=>setImmediate(resolve))
function fixture(){
 const db=new DatabaseSync(':memory:')
 db.exec('CREATE TABLE rooms(id TEXT PRIMARY KEY,body TEXT,expires INTEGER);CREATE TABLE checks(k TEXT)')
 let t=Date.parse('2027-01-01T08:00:00Z')
 const sent=[],f={db,sent,advance:()=>t+=3*3600000}
 const person=key=>({key,name:'Private Name',walk:60,from:480,to:1260,days:['2027-01-03'],interests:[2]})
 const room={day,revision:3,owner:'a',people:[person('a'),person('b')],ideas:[],
  pin:{day,city:1,savedRevision:3,version:3,route:{out:[490,570,'a'],main:[1080,1170,'c']},program:[{note:'Private Note',at:660,duration:40,tag:'Природа'}]}}
 f.write=r=>db.prepare('INSERT OR REPLACE INTO rooms VALUES(?,?,?)').run('r',JSON.stringify(r),t+86400000*4)
 f.write(room)
 f.read=()=>JSON.parse(db.prepare('SELECT body FROM rooms').get().body)
 const config={db,moscow:()=> '2027-01-01',now:()=>t,calendars:{},forecast:async()=>null,
  rail:async()=>({out:f.broken?[]:[[490,570,'a'],[605,690,'b'],[695,780,'x']],back:[[1080,1170,'c']]}),
  arrange:async({program})=>({program}),
  call:async(method,v)=>{sent.push({method,...v});return {message_id:sent.length}}}
 f.restart=()=>f.bot=telegramWatch(config);f.restart()
 f.msg=async(id,text,c=id,more={})=>{await f.bot.receive({chat:{id:c,type:c<0?'supergroup':'private'},from:{id},text,...more});await settle()}
 f.act=async(id,data,c=id)=>{await f.bot.chat.callback({id:'id',from:{id},message:{chat:{id:c,type:c<0?'group':'private'}},data});await settle()}
 f.bind=async(id,me)=>{
  const link=f.bot.action('tgLink','r',me,f.read(),{}).url
  await f.msg(id,'/start '+new URL(link).searchParams.get('start'))
 }
 f.btn=(op,chat)=>sent.toReversed().filter(v=>!chat||v.chat_id===String(chat)).flatMap(v=>v.reply_markup?.inline_keyboard.flat()||[]).find(v=>v.callback_data?.startsWith(op+':'))?.callback_data
 f.state=me=>f.bot.status('r',me,f.read())
 f.group=async()=>{
  await f.bind(11,'a');await f.bind(22,'b')
  const code=new URL(f.bot.chat.invite('r','a')).searchParams.get('startgroup')
  await f.msg(11,'/start@StayaVoltTripBot '+code,-1)
 }
 f.poll=async()=>{
  await f.group()
  await f.msg(11,'/ask@StayaVoltTripBot выезд после 10:00',-1)
  assert(f.btn('publish',-1),JSON.stringify(sent.at(-1)))
  await f.act(11,f.btn('publish',-1),-1)
  assert(f.state('a').ballot)
 }
 return f
}
test('Только связанный организатор добавляет чат. Лишние сообщения и посторонние участники игнорируются',async()=>{
 const f=fixture();await f.bind(11,'a');await f.bind(22,'b')
 assert.throws(()=>f.bot.chat.invite('r','b'))
 const cmd='/start@StayaVoltTripBot '+new URL(f.bot.chat.invite('r','a')).searchParams.get('startgroup')
 await f.msg(22,cmd,-1);assert(!f.state('a').group)
 await f.msg(11,cmd,-1);assert(f.state('a').group)
 const n=f.sent.length
 await f.msg(11,cmd,-2);await f.msg(11,'Просто разговор',-1);await f.msg(11,'/ask@anotherbot что нового',-1)
 assert.equal(n,f.sent.length)
 await f.act(99,f.btn('later'),-1)
 assert.match(f.sent.at(-1).text,/подключи/)
 await f.msg(11,'/stop');assert(!f.state('b').group)
})
test('Общее голосование, изменение голоса, перезапуск, применение только владельцем и защита повтора',async()=>{
 const f=fixture();await f.poll()
 const yes=f.btn('yes'),no=f.btn('no')
 await f.act(11,yes,-1);await f.act(11,yes,-1);await f.act(22,no)
 assert.equal(f.state('a').ballot.yes,1);assert.equal(f.state('b').ballot.no,1)
 const apply=yes.replace('yes:','apply:')
 await f.act(11,apply);assert.equal(f.read().revision,3)
 f.restart();await f.act(22,yes,-1)
 assert(f.state('a').ballot.canApply)
 await f.act(22,apply,-1);assert.equal(f.read().revision,3)
 await f.act(11,apply,-1);await f.act(11,apply,-1)
 const r=f.read()
 assert.equal(r.revision,4);assert.equal(r.pin.route.out[0],605);assert(agreement(r).complete)
 assert.equal(f.state('a').ballot,null)
 assert(!JSON.stringify(f.sent).includes('Private'))
 assert(f.sent.some(x=>x.method==='editMessageText'&&x.chat_id==='-1'))
})
test('Ответ на сообщение Вольта, голосование с сайта и новая дата',async()=>{
 const f=fixture();await f.group()
 await f.msg(22,'давай в воскресенье',-1,{reply_to_message:{from:{username:'StayaVoltTripBot'}}})
 await f.act(22,f.btn('publish'),-1)
 const id=f.state('b').ballot.id
 await f.bot.chat.ballot('r','a',id,'yes')
 await f.act(22,f.btn('yes'),-1)
 await f.bot.chat.ballot('r','a',id,'apply')
 assert.equal(f.read().day,'2027-01-03')
 assert.equal(f.read().day,f.read().pin.day)
})
test('Любое изменение поездки, истечение срока и пропавший поезд блокируют старую карточку',async()=>{
 const f=fixture();await f.poll()
 const yes=f.btn('yes'),apply=yes.replace('yes:','apply:')
 await f.act(11,yes);await f.act(22,yes)
 f.broken=true;await f.act(11,apply);assert.equal(f.read().revision,3)
 f.broken=false;f.write({...f.read(),revision:4});await f.act(11,apply)
 assert.equal(f.read().pin.savedRevision,3)
 f.advance();f.bot.chat.cleanup()
 assert.equal(f.db.prepare('SELECT count(*) n FROM volt_votes').get().n,0)
})
test('Личный HTML-виджет обновляется, в группе используется карточка. Билеты защищены',async()=>{
 const f=fixture();await f.group()
 await f.msg(11,'/widget');await f.msg(11,'/widget',-1)
 assert.equal(f.sent.filter(x=>x.method==='sendWidget').length,1)
 await f.act(11,f.btn('later'),-1);await f.act(11,f.btn('publish'),-1)
 assert(f.sent.some(x=>x.method==='editMessageWidgetData'&&Buffer.byteLength(x.chat_data)<=1024))
 const r=f.read();r.people[0].tickets=1;r.revision++;f.write(r)
 await f.msg(11,'выезд после 10:00')
 assert.match(f.sent.at(-1).text,/билет/)
})
test('Последующее уточнение учитывает прежний запрос',()=>{
 const r=fixture().read()
 const x=requested('выезд после 10:00',r,day)
 const y=requested('а домой к 18:00',r,day,x)
 assert.deepEqual(y,{from:600,to:1080})
})
