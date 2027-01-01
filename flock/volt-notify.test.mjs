import {DatabaseSync} from 'node:sqlite'
import assert from 'node:assert/strict'
import test from 'node:test'
import {telegramWatch} from './volt-notify.mjs'
const day='2027-01-02'
function fixture(){
 const db=new DatabaseSync(':memory:')
 db.exec('CREATE TABLE rooms(id TEXT PRIMARY KEY,body TEXT,expires INTEGER);CREATE TABLE checks(k TEXT)')
 let now=Date.parse('2027-01-01T12:00:00Z')
 const sky=wet=>({provider:'OpenWeather',slots:[{from:0,to:1440,wet,risk:wet?91:0}]})
 const f={db,sent:[],calls:[],sky,weather:sky(false),advance:(minutes=31)=>now+=minutes*60000,
 read:()=>JSON.parse(db.prepare('SELECT body FROM rooms').get().body),
 write:r=>db.prepare('INSERT OR REPLACE INTO rooms VALUES(?,?,?)').run('x',JSON.stringify(r),now+5*86400000)}
 const person={key:'m',from:480,to:1200,walk:100,calendarRef:'ref',windows:[[480,1200]],name:'Private'}
 const pin={day,city:1,savedRevision:1,route:{out:[510,600],main:[1010,1130]},program:[{tag:'Фото',at:700,duration:60,note:'Private'}],weather:f.weather}
 f.write({day,people:[person,{...person,key:'other',calendarRef:'other-ref'}],ideas:[],revision:1,pin})
 const config={db,now:()=>now,moscow:()=>new Date(now+10800000).toISOString().slice(0,10),
  forecast:async()=>f.weather,rail:async()=>({out:[[770,860]],back:[[1040,1160]]}),
  calendars:{refresh:async p=>{f.calls.push(p.key);if(f.fail)throw Error();return {windows:f.windows,checked:now,agenda:f.agenda}}},
  call:async(method,v)=>{if(f.block)throw Object.assign(Error(),{code:f.block});f.sent.push(v)}}
 f.restart=()=>f.watch=telegramWatch(config)
 f.restart()
 f.act=(op,enable=true)=>f.watch.action(op,'x','m',f.read(),{enable})
 f.status=()=>f.watch.status('x','m',f.read())
 f.command=(text,type='private')=>f.watch.receive({chat:{type,id:1},from:{id:1},text})
 f.link=()=>'/start '+new URL(f.act('tgLink').url).searchParams.get('start')
 return f
}
test('Одноразовая привязка, только участник и личный чат, срок и отключение',async()=>{
 const f=fixture()
 assert.throws(()=>f.watch.action('tgLink','x','guest',f.read(),{}))
 const old=f.link();f.advance(11);await f.command(old)
 assert(!f.status().subscribed)
 const code=f.link()
 await f.command(code,'group');assert(!f.status().subscribed)
 await f.command(code);assert(f.status().subscribed)
 f.act('tgOff');await f.command(code);assert(!f.status().subscribed)
 await f.command(f.link());await f.command('/stop');assert(!f.status().subscribed)
})
test('Занятость с согласием, повторный запуск, отозванный доступ и сохранность плана',async()=>{
 const f=fixture()
 await f.command(f.link())
 await f.watch.tick();assert.deepEqual(f.calls,[])
 f.act('tgConsent');f.windows=[[740,1200]]
 await f.watch.tick()
 assert.deepEqual(f.calls,['m']);assert.match(f.sent.at(-1).text,/12:50/)
 assert(!JSON.stringify(f.sent).includes('Private'));assert.equal(f.read().pin.route.out[0],510)
 f.restart();f.advance();await f.watch.tick();assert.equal(f.sent.length,2)
 f.act('tgConsent',false);f.advance();await f.watch.tick();assert.equal(f.calls.length,2)
 f.watch.leave('x','m');assert(!f.status().subscribed)
})
test('Альтернативная дата только при общем окне. Ошибка календаря не означает свободное время',async()=>{
 const f=fixture()
 f.act('tgConsent');f.windows=[];f.agenda={'2027-01-03':[[480,1200]]}
 const r=f.read();r.people[1].agenda=f.agenda;f.write(r)
 await f.command(f.link())
 f.fail=true;await f.watch.tick();assert.equal(f.sent.length,1);assert.equal(f.status().issue,'calendar')
 f.fail=false;f.advance();await f.watch.tick();assert.match(f.sent.at(-1).text,/03\.01.*12:50.*голосование/)
})
test('Осадки, временный сбой доставки, отсутствие прогноза, повторов нет, блокировка',async()=>{
 const f=fixture()
 await f.command(f.link())
 f.weather=f.sky(true);f.block=429;await f.watch.tick()
 f.block=null;f.advance();await f.watch.tick();assert.match(f.sent.at(-1).text,/11:40.*осадки/)
 f.weather=null;f.advance();await f.watch.tick();assert.equal(f.sent.length,2)
 f.weather=f.sky(true);f.advance();await f.watch.tick();assert.equal(f.sent.length,2)
 f.weather=f.sky(false);f.advance();await f.watch.tick();assert.match(f.sent.at(-1).text,/снизился/)
 f.block=403;f.weather=f.sky(true);f.advance();await f.watch.tick();assert(!f.status().subscribed)
})
test('Завершение поездки удаляет подписку, поздние уведомления исключены',async()=>{
 const f=fixture()
 await f.command(f.link());f.advance(3000);f.weather=f.sky(true);await f.watch.tick()
 assert(!f.status().subscribed);assert.equal(f.sent.length,1)
})
test('Отзыв разрешения во время запроса отменяет применение результата',async()=>{
 const f=fixture()
 await f.command(f.link());f.act('tgConsent')
 f.windows=[]
 const running=f.watch.tick()
 f.act('tgConsent',false)
 await running
 assert.equal(f.sent.length,1)
 assert.deepEqual(f.read().people[0].windows,[[480,1200]])
 assert.equal(f.status().permitted,false)
})
test('Чужой календарь без согласия не читается, неучтённый день не предлагается',async()=>{
 const f=fixture()
 await f.command(f.link());f.act('tgConsent')
 f.windows=[];f.agenda={'2027-01-03':[[480,1200]]}
 await f.watch.tick()
 assert.deepEqual(f.calls,['m'])
 assert.match(f.sent.at(-1).text,/Сравнить выходные/)
 assert.doesNotMatch(f.sent.at(-1).text,/03\.01/)
})
test('Повтор отправки при сбое связи не требует новой одноразовой ссылки',async()=>{
 const f=fixture()
 f.block=502
 const response=f.command(f.link())
 f.block=null;await response
 assert.equal(f.sent.length,1)
 assert(f.status().subscribed)
})
test('Напоминание после общего согласия, личное время и повторный запуск',async()=>{
 const f=fixture()
 await f.command(f.link())
 await f.command('/road 40')
 const r=f.read()
 Object.assign(r.pin.route,{station:'Казанский',out:[510,600,'10'],main:[1010,1130,'11']})
 r.pin.program[0].backWalk=35
 r.answers={version:1,keys:['m']}
 f.write(r)
 f.advance(540+455)
 const notices=()=>f.sent.filter(x=>x.text?.includes('Пора выходить!'))
 await f.watch.tick()
 assert.equal(notices().length,0)
 r.answers.keys.push('other');f.write(r)
 await f.watch.tick()
 assert.equal(notices().length,1)
 assert.match(notices()[0].text,/40 мин/)
 f.restart();await f.watch.tick()
 assert.equal(notices().length,1)
 f.advance(510)
 await f.watch.tick()
 assert.equal(notices().length,2)
 assert.match(notices()[1].text,/№ 11/)
})
