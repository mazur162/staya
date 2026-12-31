import {hedge,parse,codes} from './rasp.mjs'
import assert from 'node:assert/strict'
import {stations} from '../engine.mjs'
assert.deepEqual(Object.keys(codes).sort(),Object.keys(stations).sort())
const fail=async()=>{throw Error('503')}
let calls=0
const reserve=async()=>{calls++;return 'rasp'}
assert.equal(await hedge(async()=>'tutu',reserve,30),'tutu')
assert.equal(calls,0)
assert.equal(await hedge(fail,reserve,10000),'rasp')
assert.equal(await hedge(()=>new Promise(()=>{}),reserve,5),'rasp')
assert.equal(calls,2)
assert.equal(await hedge(()=>new Promise(ok=>setTimeout(()=>ok('late'),15)),fail,2),'late')
await assert.rejects(hedge(fail,fail))
const date='2027-01-21',from={code:'s1'},to={code:'s2'}
const s={from,to,departure:date+'T12:00:00+03:00',arrival:date+'T13:00:00+03:00',thread:{transport_type:'suburban',number:'123'},has_transfers:false}
const read=segments=>parse({search:{from,to},segments,pagination:{total:segments.length}},'s1','s2',date)
assert.deepEqual(read([s,s]),[[720,780,'123']])
for(const patch of [{has_transfers:true},{arrival:'2027-01-22T14:00:00+03:00'},{from:to},{thread:{number:'123',transport_type:'train'}}])assert.throws(()=>read([{...s,...patch}]))
