import assert from 'node:assert/strict'
import {choices,poll,vote,rebuildProgram} from './leisure-vote.mjs'
import {test} from 'node:test'
const make=()=>{
 const pin={version:1,savedRevision:1,city:2,day:'2027-01-27',route:{out:[582,687],main:[932,1138]},requested:['Природа','Музеи','Театр'],gaps:[{tag:'Театр',local:{title:'Фабричные'}}],program:[{tag:'Музеи',at:717,duration:75,note:'Музей'},{tag:'Природа',at:809,duration:45,note:'Сад',point:[35.9,56.8],backWalk:20}]}
 pin.leisureOptions=choices(pin)
 return {revision:1,pin,people:['a','b','c'].map(key=>({key}))}
}
test('Все оставили план. Пересборка только после нового единогласия',async()=>{
 const r=make()
 let builds=0
 const send=(me,choice)=>vote(r,me,{version:1,choice},async(p,x)=>{builds++;return rebuildProgram(p,x,r.people)})
 const old=structuredClone(r.pin.program)
 assert.deepEqual(poll(r,'a').options.map(x=>x.id),['scene','sound','keep'])
 for(const k of ['a','b','c'])await send(k,'keep')
 assert.deepEqual(r.pin.program,old)
 assert.equal(builds,0)
 await send('a','sound');await send('b','scene');await send('c','sound')
 assert.equal(builds,0)
 await send('b','sound')
 assert.equal(builds,1)
 const [museum,park,scene]=r.pin.program
 assert.deepEqual(museum,old[0])
 assert.equal(scene.at,park.at+park.duration)
 assert.equal(scene.at+scene.duration,854)
 assert.equal(scene.backWalk,20)
 assert.equal(scene.samePlace,true)
 await assert.rejects(send('b','keep'))
})
test('Старая версия и чужой голос не влияют на выбор',async()=>{
 const r=make()
 for(const [me,version] of [['a',2],['guest',1]])await assert.rejects(vote(r,me,{version,choice:'scene'}))
 assert.equal(poll(r,'a').answered,0)
})
