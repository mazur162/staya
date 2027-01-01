import assert from 'node:assert/strict'
import {parseAlternative,combine} from './alternate-rail.mjs'
import {book} from './rail-book.mjs'
const day='2027-01-27'
const o={segments_count:1,legs:[{segments:[{from:'Москва (2001025)',to:'Владимир (2060340)',voyage_no:'711М'}]}],search_results_url:'https://www.tutu.ru/poezda/',departure_at:day+'T09:25:00+03:00',arrival_at:day+'T11:19:00+03:00'}
const body={meta:{from:{name:'Москва'},to:{name:'Владимир'}},offers:[o]}
const read=()=>parseAlternative('Владимир',day,false,body)
const a=read()
assert.deepEqual(a[0].train,[565,679,'711М',null])
assert.equal(a[0].station,'Восточный')
assert.deepEqual(combine('Владимир',a,[{...a[0],station:'Курский'}]),[])
assert.deepEqual(parseAlternative('Владимир','2027-01-28',false,body),[])
o.legs[0].segments[0].from='Нижний Новгород (2060001)'
assert.deepEqual(read(),[])
o.legs[0].segments[0].from='Москва (2001025)'
o.segments_count=2
assert.deepEqual(read(),[])
const b=book(':memory:')
b.saveOptions('Владимир',day,[{station:'Восточный'}])
assert.equal(b.alternatives('Владимир',day)[0].station,'Восточный')
assert.equal(b.alternatives('Владимир','2027-01-28').length,0)
b.saveOptions('Владимир',day,[{station:'Восточный'}],Date.now()-13*3600000)
assert.equal(b.alternatives('Владимир',day).length,0)
