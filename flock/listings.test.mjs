import assert from 'node:assert/strict'
import {listing,parseHall,allowedLink} from './listings.mjs'
import {build} from './guide.mjs'
const day='2027-01-03'
const example={title:'Музыка',city:'Тула',url:'https://spontanno.space/tula/concerts/show--abcd1234?utm_source=mcp',starts_at:day+'T12:30:00+03:00',ends_at:day+'T14:00:00+03:00',sessions:1}
const detail={status:'active',tickets:[{seller:'Касса',available:true}]}
const [e]=listing(example,15,day,detail)
assert.equal(e.at,750);assert.equal(e.length,90);assert(e.offer)
assert.equal(e.available,undefined)
assert(!listing({...example,sessions:3},15,day,detail)[0].offer)
assert.equal(listing(example,0,day,detail).length,0)
assert.equal(listing(example,15,'2027-01-04',detail).length,0)
assert.equal(listing({...example,all_day:true},15,day,detail)[0].at,null)
assert.equal(listing(example,15,day,{...detail,status:'cancelled'}).length,0)
assert(!allowedLink('https://spontanno.space.example.org/event',15))
assert(!allowedLink('https://quicktickets.ru/tula-tyuz/s123',12))
const page='<title>ТЮЗ — Quick Tickets</title><div data-elem-type="event" data-filter-name="Музыка"><span class="event-filter-session" data-session-id="321" data-date="'+day+'" data-has-available-places="0"></span><div data-event-filter-session-id="321"><span class="quick-tickets-session-option__label">03 января (вс) 12:30</span>'
const [closed]=parseHall(page,'tula-tyuz',1)
assert.equal(closed.available,false)
assert.equal(closed.at,750)
assert.equal(parseHall(page.replace('places="0"','places="1"'),'tula-tyuz')[0].available,true)
const args={city:15,people:[{interests:[6]}],start:600,end:900,events:[e],ideas:[]}
assert(build(args).some(x=>x.link===e.url))
assert(!build({...args,end:800}).some(x=>x.link===e.url))
console.log('OK · city, time zone, ticket indicators, sources, duration and programme')
