import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
const day='2027-01-06',p={from:480,to:1260,walk:180,limit:450}
const event=(url,at,remaining)=>({day,title:url,url,at,remaining,available:true,length:60})
const call=(name,args)=>({method:'tools/call',params:{name,arguments:args}})
const messages=[{method:'initialize'},{method:'tools/list'},
 call('group_window',{people:[p,{...p,from:540,to:1320}]}),
 call('group_window',{people:[p,{...p,from:1200}]}),
 call('session_alternatives',{day,n:3,start:540,end:1200,excludedUrl:'sold',events:[
 event('sold',560,0),event('few',710,2),event('fits',910,3),event('busy',800,6),event('late',1170,4),event('unknown',630)],busy:[{at:790,duration:40}]})]
const proc=spawnSync(process.execPath,[fileURLToPath(new URL('./guide.mjs',import.meta.url))],{encoding:'utf8',input:messages.map((m,id)=>JSON.stringify({jsonrpc:'2.0',id,...m})).join('\n')+'\n'})
assert.equal(proc.status,0,proc.stderr)
const replies=proc.stdout.trim().split('\n').map(x=>JSON.parse(x).result)
assert.equal(replies[1].tools.length,3)
const get=i=>JSON.parse(replies[i].content[0].text)
assert.deepEqual(get(2),{start:540,end:1260,low:180,high:450,possible:true})
assert.equal(get(3).possible,false)
assert.deepEqual(get(4).map(e=>e.title),['fits','unknown'])
assert.match(get(4)[1].status,/неизвестно/)
