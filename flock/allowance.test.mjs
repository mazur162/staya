import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {ceiling,hold,makeGate,generation} from './allowance.mjs'
const gate=makeGate()
for(let i=0;i<12;i++)assert.equal(gate('a',0),0)
assert.equal(gate('a',0),10)
for(let i=0;i<50;i++)assert.equal(gate('peer'+i,0),0)
for(let i=1;i<=100;i++)assert.equal(gate('a',i*10000),0)
const db=new DatabaseSync(':memory:')
db.exec('CREATE TABLE ai_cost(month TEXT PRIMARY KEY,units INTEGER)')
const total=()=>db.prepare('SELECT sum(units) n FROM ai_cost').get().n
await generation(db,async()=>({usage:{prompt_tokens:1000,completion_tokens:500}}))
assert.equal(total(),25)
await assert.rejects(generation(db,async()=>{throw Error('network')}))
await generation(db,async()=>({}))
assert.equal(total(),355)
hold(db,ceiling-total())
await assert.rejects(generation(db,async()=>assert.fail()),/limit/)
assert.equal(total(),ceiling)
console.log('OK · 50 peers, 100 requests, replenishment, tokens, errors, ceiling')
