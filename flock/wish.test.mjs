import {explain} from './wish.mjs'
import assert from 'node:assert/strict'
const draft=()=>({city:12,day:'2027-01-27',route:{out:[480,590],main:[900,1020]},program:[]})
const check=(tag,patch={},raw=[],shows=[])=>explain({...draft(),...patch},[tag],[],raw,shows,3).gaps[0]?.code
assert.equal(check('Музеи'),'closed')
assert.equal(check('Музеи',{day:'2027-01-28'}),'selection')
assert.equal(check('Музеи',{day:'2027-01-28',program:[{tag:'Музеи'}]}),undefined)
assert.equal(check('Театр',{},[],[{title:'Спектакль',remaining:2}]),'seats')
assert.equal(check('События',{},[],[{available:true,at:880,length:90}]),'session_time')
assert.equal(check('Музеи',{city:16}),'catalog')
assert.equal(check('Музеи',{city:1}, {checks:[{tag:'Музеи',windows:[[900,1080]],duration:75}],find:()=>null}),'hours')
