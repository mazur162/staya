import {randomBytes} from 'node:crypto'
import {initial,midnight} from './volt-advice.mjs'
import {summary,stops,propose,verify,fail,editable,matches} from './volt-changes.mjs'
const nonce=()=>randomBytes(9).toString('base64url')
export function ballots(deps){
 const {db,load,now,wake}=deps,sql=q=>db.prepare(q)
 db.exec(`
 CREATE TABLE IF NOT EXISTS volt_choices(id TEXT PRIMARY KEY,room TEXT,author TEXT,rev INTEGER,expires INTEGER,live INTEGER,spec TEXT,pin TEXT);
 CREATE UNIQUE INDEX IF NOT EXISTS volt_one_live ON volt_choices(room) WHERE live=1;
 CREATE INDEX IF NOT EXISTS volt_choices_by_room ON volt_choices(room);
 CREATE TABLE IF NOT EXISTS volt_votes(choice TEXT,member TEXT,yes INTEGER,PRIMARY KEY(choice,member));
 `)
 function clean(){
  sql('DELETE FROM volt_choices WHERE expires<=? OR room NOT IN (SELECT id FROM rooms)').run(now())
  sql('DELETE FROM volt_votes WHERE choice NOT IN (SELECT id FROM volt_choices)').run()
 }
 function drop(id){
  sql('DELETE FROM volt_votes WHERE choice IN (SELECT id FROM volt_choices WHERE room=?)').run(id)
  sql('DELETE FROM volt_choices WHERE room=?').run(id)
 }
 function member(id,me){
  const r=JSON.parse(load(id)||'null')
  if(!r?.people.some(p=>p.key===me))fail('Сначала присоединись к поездке на сайте.')
  return r
 }
 function find(id,r,key){
  const x=key?sql('SELECT * FROM volt_choices WHERE room=? AND id=?').get(id,key):sql('SELECT * FROM volt_choices WHERE room=? AND live=1').get(id)
  if(!x||x.rev!==r.revision||x.expires<=now())return null
  return {...x,pin:JSON.parse(x.pin),spec:JSON.parse(x.spec)}
 }
 function view(x,r,me){
  if(!x)return null
  const votes=sql('SELECT member,yes FROM volt_votes WHERE choice=?').all(x.id)
  const n=r.people.length,yes=votes.filter(v=>v.yes).length,no=votes.length-yes
  return {id:x.id,title:summary(x.pin),stops:stops(x.pin),yes,no,total:n,mine:votes.find(v=>v.member===me)?.yes??null,
    complete:yes===n,canApply:yes===n&&r.owner===me,canClose:me===x.author||me===r.owner,expires:x.expires}
 }
 async function draft(id,me,spec){
  const r=member(id,me)
  const pin=await propose(r,spec,deps)
  if(member(id,me).revision!==r.revision)fail('Пока я искал, план изменился. Повтори запрос.')
  const key=nonce()
  sql('DELETE FROM volt_choices WHERE room=? AND author=? AND live=0').run(id,me)
  const expiry=Math.min(now()+7200000,midnight(pin.day)+pin.route.out[0]*60000,midnight(r.day)+r.pin.route.out[0]*60000)
  sql('INSERT INTO volt_choices VALUES(?,?,?,?,?,0,?,?)').run(key,id,me,r.revision,expiry,JSON.stringify(spec),JSON.stringify(pin))
  return find(id,r,key)
 }
 function checked(id,me,key){
  const r=member(id,me)
  editable(r,now())
  const x=find(id,r,key)
  if(!key||!x)fail('Этот вариант уже не действует. Открой /plan.')
  return {x,r}
 }
 function change(id,me,key,op){
  const {r,x}=checked(id,me,key)
  if(op==='publish'){
   if(x.author!==me)fail('Только автор может начать это голосование.')
   if(find(id,r))fail('Уже идёт голосование. Завершите его перед новым.')
   if(!matches(r,x.pin,now()))fail('Время изменилось. Собери вариант заново.')
   sql('DELETE FROM volt_choices WHERE room=? AND live=1').run(id)
   sql('UPDATE volt_choices SET live=1 WHERE id=?').run(key)
  }else if(op==='close'||op==='discard'){
   if(!!x.live!==(op==='close'))fail('Статус изменился. Открой /plan.')
   if(!view(x,r,me).canClose)fail('Закрыть голосование может организатор или автор.')
   sql('DELETE FROM volt_choices WHERE id=?').run(key)
   sql('DELETE FROM volt_votes WHERE choice=?').run(key)
  }else{
   if(!x.live||!['yes','no'].includes(op))fail('Сначала открой голосование.')
   sql('INSERT OR REPLACE INTO volt_votes VALUES(?,?,?)').run(key,me,+(op==='yes'))
  }
  return view(find(id,r),r,me)
 }
 async function apply(id,me,key,authorized=()=>true){
  const current=()=>{
   const {r,x}=checked(id,me,key)
   if(!authorized()||!x.live||!view(x,r,me).canApply)fail('Нужны все голоса «за» и подтверждение организатора.')
   return {r,x}
  }
  const {r,x}=current()
  await verify(r,x.pin,deps)
  const body=load(id)
  const {r:room}=current()
  if(!matches(room,x.pin,now()))fail('Время группы изменилось. Собери новый вариант.')
  const day=x.pin.day
  if(day!==room.day){
   for(const p of room.people){
    p.windows=p.agenda?.[day]
    p.days=(p.days||[]).filter(d=>d!==day)
   }
   room.day=day
  }
  const version=++room.revision
  room.pin={...x.pin,version,savedRevision:version,stamp:now()}
  room.answers={version,keys:room.pin.route.kind?[]:room.people.map(p=>p.key)}
  db.exec('BEGIN IMMEDIATE')
  try{
   if(!sql('UPDATE rooms SET body=? WHERE id=? AND body=? AND expires>?').run(JSON.stringify(room),id,body,now()).changes)fail('План обновился. Повтори проверку.')
   drop(id)
   sql('UPDATE volt_watch SET last=? WHERE room=?').run(JSON.stringify(initial(room,now())),id)
   wake(id)
   db.exec('COMMIT')
  }catch(e){db.exec('ROLLBACK');throw e}
  return room
 }
 return {member,find,view,draft,change,apply,clean,drop}
}
