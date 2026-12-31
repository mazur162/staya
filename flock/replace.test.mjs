import assert from 'node:assert/strict'
import {withdrawn,rankOffers} from './replace.mjs'
import {substitute,arrange} from './schedule.mjs'
import {allowedLink} from './listings.mjs'
import {build} from './guide.mjs'
const day='2027-01-27'
const museum={x:{tag:'Музеи',note:'Музей Чайковского',at:700,duration:75}}
const venue=(name,to)=>({name,point:{lon:36,lat:56},schedule:{Wed:{working_hours:[{from:'11:00',to}]}}})
const places=[venue('Кафе','17:00'),venue('Музей Чайковского','17:00'),venue('Музей 1','11:30'),venue('Музей 2','16:00')]
const alt=substitute(museum,places,day,600,930,new Set())
assert.equal(alt.x.note,'Музей 2')
assert.equal(arrange([alt],null,600,930)[0].replaced,museum.x.note)
assert.equal(substitute(museum,places,day,600,710,new Set()),undefined)
const old={link:'a',at:700,note:'Спектакль'},people=[{interests:[5]},{interests:[6]}]
const shows=[{url:'a',at:700,remaining:1},{url:'b',title:'Концерт',at:750,length:50,available:true},{url:'c',title:'Спектакль',venue:'Театр',at:760,length:50,remaining:2,available:true}]
assert.deepEqual(withdrawn([old],shows,2),[old])
assert.deepEqual(withdrawn([old],shows,1),[])
const events=shows.slice(1)
rankOffers(events,[old],people)
assert.equal(build({people,city:2,start:600,end:900,ideas:[],events}).find(x=>x.link).link,'c')
assert(allowedLink('https://quicktickets.ru/vladimir-muzej-staraya-apteka/s5146',5))
assert(!allowedLink('https://quicktickets.ru/vladimir-muzej-staraya-apteka/s5146',2))
