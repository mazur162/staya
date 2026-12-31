import {DatabaseSync} from 'node:sqlite'
import assert from 'node:assert/strict'
import {companyPath} from './participation.mjs'
const db=new DatabaseSync(':memory:')
db.exec('CREATE TABLE journey(room,actor,step,rev,qa);CREATE TABLE rooms(id,body,expires);CREATE TABLE checks(k)')
const add=(step,rev=1,actor='b')=>db.prepare('insert into journey values(?,?,?,?,0)').run('room',actor,step,rev)
add('create',1,'a')
for(const step of ['invite_open','invite_open','join','group','agreed','plan_viewed'])add(step)
const data={people:[{key:'a'},{key:'b'}],revision:2,pin:{savedRevision:2,version:2,program:[{}]},answers:{version:2,keys:['a','b']}}
const update=()=>{db.exec('DELETE FROM rooms');db.prepare('INSERT INTO rooms VALUES(?,?,?)').run('room',JSON.stringify(data),100)}
const report=()=>companyPath(db,0,50)
update()
add('confirmed',2)
assert.deepEqual(report().guests,[1,1,1,0])
for(const step of ['plan_viewed','confirmed','unanimous','withdrawn','confirmed','unanimous'])add(step,2)
assert.deepEqual(report().groups,[1,1,1,1,1])
assert.deepEqual(report().guests,[1,1,1,1])
assert.equal(report().active.complete,1)
data.answers.keys.pop();update()
assert.equal(report().active.partial,1)
assert.equal(report().active.complete,0)
assert.equal(report().groups[4],1)
data.revision++;update()
assert.equal(report().active.stale,1)
assert.equal(companyPath(db,0,101).active.groups,0)
assert.deepEqual(companyPath(db,1).groups,[0,0,0,0,0])
