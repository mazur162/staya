import assert from 'node:assert/strict'
import {inventory,verdict} from './group-seats.mjs'
const p={day:'2027-01-27',route:{name:'Владимир',station:'Восточный',out:[565,679,'715М'],main:[1058,1165,'703Э']}}
const x={summary:{from:{station_code:'2001025'},to:{station_code:'2060340'},departure_at:p.day+'T09:25:00+03:00',arrival_at:p.day+'T11:19:00+03:00',train_number:'715М'},cars:[{car_number:'3',seats_count:4}],presentation:{highlights:['4 свободных места']}}
assert.equal(inventory(x,p,false),4)
assert.equal(inventory(x,p,true),null)
assert.equal(inventory({...x,cars:x.cars.concat(x.cars)},p,false),null)
assert.equal(inventory({...x,cars:[]},p,false),null)
assert.equal(verdict([3,4],3),'enough')
assert.equal(verdict([3,null],3),'unknown')
assert.equal(verdict([1,null],3),'short')
assert.equal(verdict([8,0],3),'short')
