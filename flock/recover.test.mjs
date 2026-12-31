import assert from 'node:assert/strict'
import {recover} from './recover.mjs'
import {arrange} from './schedule.mjs'
import {explain} from './wish.mjs'
const x={note:'Идея',at:600,duration:30},manual={x,manual:true,fixed:true,index:1}
assert.deepEqual(arrange([manual],[[0,600],[600,0]],600,780,null,0),[])
assert.throws(()=>arrange([manual,{...manual,x:{...x,at:635}}],null,600,780),{code:'FIXED_CONFLICT'})
const route={out:[480,570],main:[780,900]}
const ideas=[x],program=[{link:'show',at:680,duration:60}]
const options={route,ideas,program,pairs:[{out:[470,520],main:[830,950]}],events:[{url:'show'},{url:'other'}],
build:(r,events)=>events.length?[{...program[0],link:events[0].url}]:[{note:'Музей'}],
check:async(p,i)=>{assert.equal(i,ideas);return p}}
assert.equal((await recover(options)).route.main[0],830)
assert.equal((await recover({...options,pairs:[]})).program[0].link,'other')
assert.equal((await recover({...options,pairs:[],events:[]})).program[0].note,'Музей')
for(const [city,tag] of [[2,'Театр'],[16,'Музеи']]){
 const r=explain({city,day:'2027-01-28',route,program:[]},[tag],[],[],[],3)
 assert(r.gaps[0].local.url.startsWith('https://'))
 assert.deepEqual(r.missing,[tag])
}
