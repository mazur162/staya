import {randomInt} from 'node:crypto'
import {plan} from './engine.mjs'
const limits=[540,1200,360,20]
export function grade(data,answer){
 const d=data[answer?.city]
 if(!d?.out||!Array.isArray(d.out))return false
 const o=d.out.find(t=>t[2]===answer.out),a=d.back.find(t=>t[2]===answer.main),b=d.back.find(t=>t[2]===answer.alt)
 return Boolean(o&&a&&b&&o[0]>=540&&o[1]+400<=a[0]&&b[0]>=a[0]+15&&a[1]<=1200&&b[1]<=1200)
}
export function createTrial(db,data){
 db.exec(`CREATE TABLE IF NOT EXISTS study(person TEXT PRIMARY KEY,arm TEXT NOT NULL,started INTEGER,finished INTEGER,answer TEXT,ok INTEGER)`)
 const read=key=>db.prepare('SELECT * FROM study WHERE person=?').get(key)
 const hints=Object.entries(data).map(x=>plan(x,...limits))
 return {
  begin(key){
   let r=read(key)
   if(!r){
    const sizes=db.prepare('SELECT arm,COUNT(*) AS n FROM study GROUP BY arm').all()
    if(sizes.length===2&&sizes.every(x=>x.n>=388))return {closed:true,ended:true}
    db.prepare('INSERT INTO study(person,arm,started) VALUES (?,?,?)').run(key,randomInt(2)?'B':'A',Date.now())
    r=read(key)
   }
   const left=180000-(Date.now()-r.started)
   if(r.finished||left<=0)return {ended:true,ok:!!r.ok,expired:!r.finished||r.finished-r.started>180000}
   return {left,arm:r.arm,data,hints:r.arm==='B'?hints:null}
  },
  submit(key,answer){
   const r=read(key)
   if(!r)return {error:'Сначала начните задание.'}
   const at=Date.now()
   const ok=grade(data,answer)&&at-r.started<=180000
   if(!r.finished)db.prepare('UPDATE study SET finished=?,answer=?,ok=? WHERE person=? AND finished IS NULL').run(at,ok?JSON.stringify({city:answer.city,out:answer.out,main:answer.main,alt:answer.alt}):null,+ok,key)
   return this.begin(key)
  },
  report(){
   const now=Date.now()
   const a=db.prepare('SELECT arm,started,finished,ok FROM study').all()
   return ['A','B'].map(arm=>{
    const all=a.filter(r=>r.arm===arm),end=all.filter(r=>r.finished||now-r.started>=180000)
    return {arm,assigned:all.length,ended:end.length,ok:end.filter(r=>r.ok).length,abandoned:end.filter(r=>!r.finished).length,seconds:end.length?end.reduce((v,r)=>v+(r.ok?(r.finished-r.started)/1000:180),0)/end.length:null}
   })
  }
 }
}
