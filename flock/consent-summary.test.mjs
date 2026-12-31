import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

function summary(arrival,slots,limit=1260){
 const make=()=>({children:[],dataset:{},querySelector(){},replaceChildren(){this.children=[]},append(el){this.children.push(el)}})
 const root=make()
 const context={
  document:{addEventListener(){},createElement:make},$:()=>root,id:'example',
  room:{planVersion:7,sharedSlots:slots,people:[{to:limit+45},{to:limit}],ideas:[]},
  time:m=>[Math.floor(m/60),m%60].map(x=>String(x).padStart(2,'0')).join(':'),
  date:d=>d.split('-').reverse().join('.'),rub:v=>v+' ₽',
  estimate:()=>({costs:[1],cost:800,total:1600,unknown:['Билет'],over:0})
 }
 runInNewContext(readFileSync(new URL('./consent.js',import.meta.url),'utf8'),context)
 context.tripSummary({day:'2026-12-31',route:{name:'Тверь',out:[600],main:[arrival-90,arrival]}},[{at:750,note:'Музей'}])
 const text=el=>[el.textContent,...el.children.map(text)].join(' ')
 return text(root)
}

test('Запас считается от прибытия по самому раннему ограничению',()=>{
 const s=summary(1242)
 assert.match(s,/Вокзал в Москве 20:42/)
 assert.match(s,/Запас до 21:00 — 18 мин/)
 assert.match(s,/поезд обратно в 19:12/)
 assert.match(s,/1600 ₽ за всех/)
 assert.match(s,/Цена неизвестна · Билет/)
})
test('Используется только общее окно, в которое попадают оба поезда',()=>{
 assert.match(summary(1242,[[100,300],[540,1250]]),/Запас до 20:50 — 8 мин/)
 assert.match(summary(1260),/Без запаса/)
 assert.match(summary(1270),/Позже нужного времени на 10 мин/)
})
test('После полуночи видна следующая календарная дата',()=>{
 assert.match(summary(1470,null,1500),/Вокзал в Москве 00:30 \(01.01\)/)
})
