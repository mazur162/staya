import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {fillWalk,offlinePoint} from './offline-walk.mjs'
import {explain} from './wish.mjs'
for(let i=0;i<18;i++){
 const [pts,ways]=JSON.parse(gunzipSync(readFileSync(new URL('./footpaths/'+i+'.gz',import.meta.url))))
 const [a,b]=ways.find(([,path])=>path.length>=2&&path[0]!==path[1])[1]
 const v=fillWalk(i,[pts[a],pts[b]],null)
 assert.ok(Number.isFinite(v[0][1]),String(i))
}
const p=['Троицкий собор','Берег канала имени Москвы','Мост через канал'].map(name=>offlinePoint(16,name))
const r=fillWalk(16,[...p,[0,0]],[[0,99]])
assert.equal(r[0][1],99)
assert.equal(r[3][0],null)
assert.ok(r[1][2]>0&&r.local.has('1,2'))
assert.equal(r.local.has('0,1'),false)
const base={day:'2027-01-27',route:{out:[582,687],main:[932,1138]},program:[]}
const show={title:'Сыновья',at:1110,venue:'Театр драмы'}
const gap=explain({...base,city:2},['Театр'],[],[],[show],3).gaps[0]
assert.match(gap.why,/18:30.*15:32/)
const museum=explain({...base,city:16},['Музеи'],[],[],[],3).gaps[0]
assert.equal(museum.code,'catalog')
assert.match(museum.local.note,/11:57–15:02/)
// A repeated route must never reuse an online override, even with reversed inputs.
const second=fillWalk(16,p,null)
const reverse=fillWalk(16,[...p].reverse(),null)
for(let i=0;i<3;i++)for(let j=0;j<3;j++)assert.equal(second[i][j],reverse[2-i][2-j])
assert.equal(fillWalk(16,p,[[0,7]])[0][1],7)
assert.equal(fillWalk(16,p,null)[0][1],second[0][1])
