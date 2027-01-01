import assert from 'node:assert/strict'
import {lookup,localStop} from './catalog.mjs'
import {fillWalk} from './offline-walk.mjs'
import {readFileSync} from 'node:fs'
const {credits,extra}=JSON.parse(readFileSync(new URL('./poi/credits.json',import.meta.url)))
for(const v of Object.values(credits)){
 assert.match(v.thumb,/^https:\/\/(thumb|upload)\.wikimedia\.org\//)
 assert.ok(v.author&&v.license)
}
for(const [k,file] of Object.entries(extra)){
 const [city,note]=k.split('|')
 assert.ok(credits[file],note)
 assert.equal(localStop({x:{note,tag:'Фото'}},+city,'2027-01-09',600,900,null).x.photoFile,file)
}
for(const [i,a,b] of [[13,'Можайский кремль','Никольский собор'],[8,'Москворецкая набережная','Городок'],[17,'Озеро Сенеж','Набережная Сенежа']]){
 const p=[a,b].map(name=>lookup(i,name)?.point)
 assert.ok(p.every(Boolean))
 const seconds=fillWalk(i,p,null)[0][1]
 assert.ok(seconds>0&&seconds<7200)
}
