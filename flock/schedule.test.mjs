import assert from 'node:assert/strict'
import {arrange,hours,schedule} from './schedule.mjs'
const day='2027-01-02'
assert.deepEqual(hours({Sat:{working_hours:[{from:'10:00',to:'02:00'}]}},day),[[600,1440]])
assert.deepEqual(hours({Mon:{working_hours:[{from:'10:00',to:'12:00'}]}},day),[])
const a={x:{note:'A',at:620,duration:45},index:0,windows:[[660,720]]}
const b={x:{note:'B',at:730,duration:45},index:1,fixed:true}
const m=[[0,1500],[1500,0]]
assert.equal(arrange([a,b],m,600,800).length,1)
assert.equal(arrange([a,b],m,600,800)[0].note,'B')
b.x.at=735
const p=arrange([a,b],m,600,800)
assert.deepEqual(p.map(x=>x.at),[660,735])
assert.equal(p[1].walkMinutes,25)
const palace={note:'Тверской императорский дворец',tag:'Музеи',at:600,duration:75}
assert.deepEqual(await schedule([palace],[],{out:[0,550],main:[1200]},2,'2027-01-12',[56.86,35.91]),[])
console.log('OK · hours, closures, walks, fixed sessions')
// Two short activities for one person must not crowd out a friend's only interest.
const pool=['Фото','История','Природа'].map((tag,i)=>({x:{tag,note:tag,at:600+45*i,duration:30,wanted:true}}))
const balanced=arrange(pool,null,600,675,null,null,null,[{interests:[4,0]},{interests:[1]}])
assert.equal(balanced.length,2)
assert(balanced.some(x=>x.tag==='Природа'))
assert(balanced.some(x=>x.tag==='Фото'||x.tag==='История'))
