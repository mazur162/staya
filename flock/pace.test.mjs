import assert from 'node:assert/strict'
import {byDeadline,alternativesForTime} from './pace.mjs'
import {matchPoint} from './travel.mjs'
const pair=(from,to,delta)=>({from,to,delta,city:1})
const near=alternativesForTime([pair(80,200,20),pair(100,230,30),pair(95,200,5)],100,200,[{from:100,to:200},{from:90,to:230}])
assert.deepEqual(near.map(p=>[p.earlier,p.later,p.affected]),[[5,0,1],[0,30,1]])
assert.deepEqual(alternativesForTime([],0,200,[]),[])
assert.equal(await byDeadline(new Promise(()=>{}),Date.now()+5,null),null)
assert.equal(await byDeadline(Promise.resolve(1),Date.now()+50,null),1)
const a={note:'Музей ёлки',point:[1,2]}
assert.deepEqual(matchPoint('музей елки',[a]),a.point)
assert.equal(matchPoint('музей елки',[a,a]),null)
assert.equal(matchPoint('музей',[a]),null)
