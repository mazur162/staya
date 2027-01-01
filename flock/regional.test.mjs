import assert from 'node:assert/strict'
import {timepadEvent,exhibition,extraLink} from './regional.mjs'
import {build} from './guide.mjs'
import './tickets.js'
const day='2027-01-28',city='Тверь'
const ticket={name:'Стандарт',remaining:5,buy_amount_max:2,buy_amount_min:1,is_active:true,status:'ok'}
const raw={location:{city},name:'Лекция',url:'https://example.timepad.ru/event/12/',starts_at:day+'T12:00:00+0300',ends_at:day+'T13:00:00+0300',registration_data:{is_registration_open:true},ticket_types:[ticket,ticket,{...ticket,name:'Студенческий билет',buy_amount_max:12},{...ticket,name:'Парный',remaining:99,buy_amount_max:99}]}
const event=x=>timepadEvent({...raw,...x},city,day,Date.parse('2027-01-02'))
const e=event({})
assert.equal(e.at,720)
assert.equal(e.length,60)
assert.equal(e.remaining,2)
assert.equal(globalThis.StayaTickets.short(e,3),true)
assert.equal(globalThis.StayaTickets.short(e,2),false)
assert.equal(event({ticket_types:[{...ticket,is_promocode_locked:true}]}).available,undefined)
assert.equal(event({registration_data:{is_registration_open:false}}).available,false)
assert.equal(event({location:{city:'Москва'}}),undefined)
assert(!extraLink('https://evil.timepad.ru.other.ru/event/12/',2))
assert.match(exhibition(5,'2027-01-27').note,/Торжество русского реализма/)
assert(!exhibition(5,'2027-02-03'))
assert(!exhibition(11,'2027-03-18'))
for(const city of [5,11,17]){
 const trip=build({city,day,start:650,end:960,people:[{interests:[6]}],ideas:[]})
 assert(trip.some(x=>x.tag==='События'&&x.info&&!x.link&&x.at>=600&&x.at+60<=1080))
 assert(!build({city,day,start:650,end:960,people:[{interests:[5]}],ideas:[]}).some(x=>x.info))
}
