import {DatabaseSync} from 'node:sqlite'
import assert from 'node:assert/strict'
import {agreement,participation} from './participation.mjs'
const r={people:[{key:'a'},{key:'b'}],revision:3,pin:{savedRevision:3,version:1,program:[{}]},answers:{version:1,keys:['a','b']}}
assert(agreement(r).complete)
r.revision++
assert(!agreement(r))
r.pin.version=r.pin.savedRevision=r.revision
assert(!agreement(r).complete)
const db=new DatabaseSync(':memory:')
db.exec('CREATE TABLE journey(at,actor,room,step,rev,qa)')
const add=(actor,step,rev=1,qa=1)=>db.prepare('insert into journey values(?,?,?,?,?,?)').run(Date.now()-2000000,actor,'r',step,rev,qa)
for(const step of ['open','create','plan_viewed','confirmed'])add('a',step)
for(const step of ['invite_open','join','group','plan_viewed'])add('b',step)
add('b','confirmed',2)
add('b','unanimous',2)
assert.deepEqual(participation(db,1).all,{entered:2,joined:2,viewed:2,confirmed:1})
assert.equal(participation(db,0).all.entered,0)
assert.equal(participation(db,1).early.won,1)
assert.equal(participation(db,1).day.base,0)
console.log('OK · versions, QA, membership, attribution and windows')
