import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readCalendar,freeIntervals} from './calendar-reader.mjs'
import {commonTime,validSlots} from './availability.mjs'
import {periods,adapt} from './sky.mjs'
const file=events=>['BEGIN:VCALENDAR','VERSION:2.0',...events.map((e,i)=>['BEGIN:VEVENT','UID:'+i,...e,'END:VEVENT'].join('\r\n')),'END:VCALENDAR'].join('\r\n')
test('ICS: UTC, MSK, повторение с исключением, прозрачные и отменённые события',()=>{
 const source=file([
 ['DTSTART:20270101T070000Z','DTEND:20270101T080000Z','RRULE:FREQ=DAILY;COUNT=4','EXDATE:20270103T070000Z'],
 ['DTSTART;TZID=Europe/Moscow:20270102T105000','DTEND;TZID=Europe/Moscow:20270102T114500'],
 ['DTSTART;VALUE=DATE:20270102','DTEND;VALUE=DATE:20270103','TRANSP:TRANSPARENT'],
 ['DTSTART;VALUE=DATE:20270102','DTEND;VALUE=DATE:20270103','STATUS:CANCELLED']])
 assert.deepEqual(readCalendar([source],'2027-01-02',480,1200),[[480,600],[705,1200]])
 assert.deepEqual(readCalendar([source],'2027-01-03',480,1200),[[480,1200]])
 assert.deepEqual(readCalendar([file([['DTSTART;VALUE=DATE:20270102','DTEND;VALUE=DATE:20270103']])],'2027-01-02',480,1200),[])
})
test('Общие интервалы не склеиваются через занятую встречу',()=>{
 const a={from:480,to:1200,windows:[[480,600],[660,1150]]}
 assert.equal(validSlots(a.windows,a.from,a.to),true)
 assert.equal(validSlots([[0,580],[540,600]],480,1200),false)
 assert.deepEqual(commonTime([a,{from:580,to:1190}]),[[660,1150],[580,600]])
 assert.deepEqual(commonTime([a,{...a,windows:[]}]),[])
 assert.deepEqual(freeIntervals([[430,480],[550,650],[590,700]],480,800),[[480,550],[700,800]])
})
test('OpenWeather: время Москвы, снег и защита от отсутствующего прогноза',()=>{
 const day='2027-01-02',data={list:[{dt:Date.parse('2027-01-01T21:00Z')/1000,pop:.7,main:{temp:-3.1}}]}
 assert.deepEqual(periods(data,day,true).slots,[{from:0,to:180,temp:-3,risk:70,wet:true}])
 assert.equal(periods(null,day,true),null)
})
test('Дождь переносит прогулку, сохраняет сеанс и не меняет сухой день',async()=>{
 const original=globalThis.fetch
 globalThis.fetch=async()=>{throw Error('offline')}
 try{
  const stops=[{note:'Парк',tag:'Природа',at:600,duration:50},{note:'Сеанс',link:'https://example.org',tag:'Театр',at:850,duration:60}]
  const run=(from,to)=>adapt(stops,[],{out:[450,570],main:[995,1070]},0,'2027-01-02',[56.3,38.1],{slots:[{from,to,wet:true}]})
  assert.deepEqual((await run(1100,1200)).program,stops)
  const changed=await run(570,750)
  assert.equal(changed.program.find(x=>x.link).at,850)
  assert.equal(changed.program.find(x=>x.tag==='Природа').at,750)
  assert.equal(changed.weatherChange.changes.length,1)
 }finally{globalThis.fetch=original}
})
