import assert from 'node:assert/strict'
import {build,atlas} from './guide.mjs'
import {stations} from '../engine.mjs'
for(const [city,[name]] of atlas.entries()){
 assert(stations[name])
 for(const end of [605,720,840,1020,1200]){
 const ideas=[{city,note:'Обед',at:740,duration:60}]
 const result=build({city,start:600,end,ideas,people:[{interests:[1,2]},{interests:[3,4]}]})
 for(const [i,x] of result.entries()){
 assert(x.at>=600&&x.at+x.duration<=end)
 assert(x.at>=815||x.at+x.duration<=725)
 assert.notEqual(x.tag,'Еда')
 if(i)assert(result[i-1].at+result[i-1].duration+15<=x.at)
 }
 }
}
const args={city:2,start:600,end:900,people:[{interests:[5]}],ideas:[],events:[{title:'Спектакль',at:660,length:90}]}
assert(build(args).some(x=>x.note==='Спектакль'))
assert(!build({...args,end:735}).some(x=>x.note==='Спектакль'))
console.log('OK · 18 cities, 90 windows and 2 show cases')
