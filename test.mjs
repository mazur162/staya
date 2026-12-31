import {readFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import {plan,verify} from './engine.mjs'
const data=JSON.parse(readFileSync(new URL('example.json',import.meta.url)))
const lines=readFileSync(new URL('Сценарии.csv',import.meta.url),'utf8').trim().split(/\r?\n/).slice(1)
const stats=[0,0,0]
for(const line of lines){
 const [city,...values]=line.split(',')
 const [s,e,w,x,y]=values.map(Number)
 for(const [walk,code] of [[w,x],[w+30,y]]){
  const args=[s,e,walk,20],r=plan([city,data[city]],...args)
  assert.equal(r.alt?2:r.main?1:0,code)
  assert.equal(verify(data[city],r,args),code===2)
 }
 stats[0]++;if(x===2)stats[1]++;if(x===2&&y!==2)stats[2]++
}
assert.deepEqual(stats,[192,67,11])
const name='Сергиев Посад',d=data[name]
assert.equal(plan([name,d],540,1200,389,20).alt[0],1101)
assert.equal(plan([name,d],540,1200,390,20).alt,null)
assert.equal(plan([name,d],540,1200,390,20).main[1],1184)
assert.equal(plan([name,d],1300,1370,390,20).maximum,0)
assert.equal(Object.values(data).reduce((n,v)=>n+v.out.length+v.back.length,0),176)
console.log('Проверено 192 сценария до и после задержки, граница резерва и размер снимка.')
import {DatabaseSync} from 'node:sqlite'
import {createTrial,grade} from './trial.mjs'
const db=new DatabaseSync(':memory:'),study=createTrial(db,data)
const good={city:name,out:'6314',main:'6249',alt:'6337'}
assert(grade(data,good))
for(const q of [{...good,city:'Дубна'},{...good,alt:good.main},{...good,main:good.alt,alt:good.main},{}])assert(!grade(data,q))
const r=study.begin('one')
assert.equal(study.begin('one').arm,r.arm)
assert(study.submit('one',good).ok)
assert(study.submit('one',{}).ok)
study.begin('two')
study.begin('three')
db.exec("UPDATE study SET started=started-181000 WHERE person IN ('two','three')")
assert(!study.submit('two',good).ok)
const out=study.report()
for(const [field,value] of [['assigned',3],['ok',1],['ended',3],['abandoned',1]])assert.equal(out[0][field]+out[1][field],value)
console.log('Проверены закрепление группы, повтор ответа, опоздание, уход и независимая оценка задания.')
import {routes} from './engine.mjs'
for(const origin of Object.keys(data)){
 const d=routes(data,origin)['Москва']
 assert.equal(d.outUrl,data[origin].backUrl)
 assert.equal(d.backUrl,data[origin].outUrl)
 const args=[480,1320,120,20],r=plan(['Москва',d],...args)
 assert(verify(d,r,args))
}
console.log('Все три обратных направления работают на учебном снимке.')

for(const item of Object.entries(data)){
 for(let t=1;t<=720;t++){
  const x=plan(item,540,1200,t,20)
  assert.equal(Boolean(x.next),Boolean(x.alt))
  if(!x.next)continue
  assert(x.next[0]>=x.main[0]+15&&x.next[0]<=x.alt[0]&&x.next[1]<=1200)
  assert.equal(x.next,item[1].back.find(r=>r[0]>=x.main[0]+15&&r[1]<=1200))
 }
}
console.log('Проверены интервалы между отправлениями на 2 160 вариантах времени.')

const scenario=plan([name,d],540,1200,360,20)
assert.deepEqual(scenario.choices.map(x=>x[0]),[1043,1052,1064,1101])
assert.equal(scenario.choices[1][1]-scenario.choices[0][1],2)
assert.equal(scenario.next[0],1064)
assert.equal(scenario.alt[0],1101)
assert.equal(plan([name,d],540,1200,390,20).choices.length,1)
console.log('В сравнении четыре варианта. Отправления в 17:23 и 17:32, разница в прибытии две минуты.')

// Учебная выборка из трёх городов выше не меняется при расширении каталога.
import {stations} from './engine.mjs'
const extra=JSON.parse(readFileSync(new URL('destinations.json',import.meta.url)))
assert.equal(extra.day,'2026-12-26')
const all={...data,...extra.data}
assert.ok(Object.keys(all).every(city=>Object.hasOwn(stations,city)))
assert.equal(Object.keys(all).length,16)
for(const [city,pair] of Object.entries(all)){
 assert.equal(pair.station,stations[city][0])
 assert.equal(pair.local,stations[city][3])
 for(const side of ['out','back']){
  assert.match(pair[side+'Url'],/^https:\/\/(www\.)?tutu\.ru\//)
  const list=pair[side]
  assert(list.length>0)
  assert.equal(new Set(list.map(t=>t[2])).size,list.length)
  assert(list.every(([a,b,no],i)=>a>=0&&b>a&&b<1440&&no&&(!i||a>=list[i-1][0])))
 }
 for(const from of ['Москва',city]){
  const [entry]=Object.entries(routes({[city]:pair},from))
  assert.equal(entry[0],from==='Москва'?city:'Москва')
  for(const args of [[360,1439,60,10],[540,1200,240,20],[540,1200,360,20]]){
   const p=plan(entry,...args)
   assert.equal(verify(entry[1],p,args),Boolean(p.alt))
   if(args[0]===360)assert(p.out)
  }
 }
}
const serp=plan(['Серпухов',all.Серпухов],540,1200,240,20)
assert.deepEqual([serp.out[0],serp.main[0],serp.alt[0]],[561,1003,1053])
console.log('Проверены 16 пар станций, 32 направления, 96 наборов условий и пример для Серпухова.')
