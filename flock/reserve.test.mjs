import {DatabaseSync} from 'node:sqlite'
import assert from 'node:assert/strict'
import {reservePair,hedge,retryDirection,scheduleLinks,codes} from './rasp.mjs'
const db=new DatabaseSync(':memory:'),day='2027-01-09'
for(let i=0;i<200;i++)assert.equal(reservePair(db,day,true),true)
assert.equal(reservePair(db,day,true),false)
for(let i=0;i<40;i++)assert.equal(reservePair(db,day,false),true)
assert.equal(reservePair(db,day,false),false)
assert.equal(reservePair(db,'2027-01-10',true),true)
let n=0
assert.equal(await retryDirection(async()=>{if(!n++)throw Error('MCP 503');return 'live'}),'live')
await assert.rejects(retryDirection(async()=>{n++;throw Error('MCP 429')}))
assert.equal(n,3)
for(const city of Object.keys(codes)){
 const {out,back}=scheduleLinks(city,day,'2027-01-10')
 assert.equal(new URL(out).searchParams.get('fromId'),new URL(back).searchParams.get('toId'))
 assert.equal(new URL(back).searchParams.get('when'),'2027-01-10')
}
let calls=0
assert.equal(await hedge(async()=>1,()=>{calls++;return 2},25),1)
assert.equal(calls,0)
import {lookup} from './catalog.mjs'
assert.equal(lookup(13,'Никольский собор')?.point?.[0]===30.3000993,false)
assert.ok(lookup(4,'Городской парк').point[0]>38)
assert.equal(lookup(6,'Воскресенский собор').point[0],35.9577949)
