import './tickets.js'
import assert from 'node:assert/strict'
const t=globalThis.StayaTickets
const base={day:'2027-01-02',title:'Премьера',at:600,length:90,url:'a'}
const make=(url,at,x={})=>({...base,url,at,...x})
const set=[base,make('sold',700,{available:false}),make('few',720,{remaining:2}),make('late',1070),make('dup',600),make('good',800,{available:true}),make('other',880,{day:'2027-01-03'}),make('unknown',960,{length:null})]
const params={n:3,day:base.day,start:500,end:1080}
assert.deepEqual(t.options(set,[base],params).map(x=>x.url),['good','unknown'])
assert.deepEqual(t.options(set,[base],{...params,busy:[{at:830,duration:50}]}).map(x=>x.url),['unknown'])
assert.equal(t.short(base,6),false)
assert.equal(t.short(set[2],3),true)
assert.match(t.status(set[5],4),/неизвестно/)
assert.equal(t.options(set,[base,set[5]],params).length,1)
console.log('OK · alternatives, group size, unknown supply, busy times, duplicates, dates')
