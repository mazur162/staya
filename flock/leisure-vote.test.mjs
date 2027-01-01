import assert from 'node:assert/strict'
import {poll,vote,rebuildProgram} from './leisure-vote.mjs'
const option={id:'video',video:true,title:'Видео',duration:20}
const room={revision:4,people:['a','b','c'].map(key=>({key})),pin:{savedRevision:4,leisureOptions:[option],program:[{tag:'Еда',note:'Обед',point:[1,2]}],requested:['Еда'],route:{out:[480,560]},city:16},answers:{version:4,keys:['a']}}
let n=0
const run=(me,choice='video',blocked=false)=>vote(room,me,{version:4,choice},async p=>{n++;return blocked?null:[...p.program,{note:option.title}]})
await assert.rejects(run('other'))
await assert.rejects(run('a','invalid'))
await run('a')
assert.deepEqual(await run('a'),[])
await run('b','keep')
await run('c')
assert.equal(n,0)
assert.equal(poll(room,'a').answered,3)
assert.equal(poll(room,'a').options[0].count,2)
assert.deepEqual(await run('b','video',true),['leisure_changed','leisure_consensus','leisure_blocked'])
assert.equal(room.pin.program.length,1)
assert.equal(poll(room,'b').blocked,true)
await run('a','keep')
const before=room.pin
assert.equal(await rebuildProgram(before,option,[],async a=>a.slice(0,1)),null)
await run('a')
assert.equal(n,2)
assert.equal(room.answers,undefined)
assert.equal(room.pin.program.length,2)
assert.equal(poll(room,'a'),undefined)
await assert.rejects(run('b'))
