import assert from 'node:assert/strict'
import {mergeWalking} from './travel.mjs'
const points=[[37,56],[38,56]]
const ok={status:'OK',duration_seconds:687}
const both=[[null,ok],[{...ok,duration_seconds:683},null]]
assert.deepEqual(mergeWalking(points,null,both),[[0,687],[683,0]])
assert.deepEqual(mergeWalking(points,[[0,200],[null,0]],both),[[0,200],[683,0]])
for(const bad of [null,{...ok,status:'FAILED'},{...ok,duration_seconds:-1},{...ok,duration_seconds:'10'}]){
 assert.equal(mergeWalking(points,null,[[null,bad]])[0][1],null)
}
const original=global.fetch
let calls=0
process.env.GIS_KEY='test'
global.fetch=async()=>{
 calls++
 const result=calls===1?{structuredContent:{route_type:'pedestrian',matrix:both}}:{isError:true,content:[{text:'429 Too Many Requests'}]}
 return new Response(JSON.stringify({result}))
}
try{
 const travel=await import('./travel.mjs?mock')
 assert.deepEqual(await travel.matrix(points),[[0,687],[683,0]])
 assert.deepEqual(await travel.matrix([...points].reverse()),[[0,683],[687,0]])
 assert.equal(calls,1)
 await travel.matrix([[39,56],[40,56]])
 await travel.matrix([[41,56],[42,56]])
 assert.equal(calls,2)
}finally{global.fetch=original}
