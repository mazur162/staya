import {modes,fetchAlternatives} from './alternate-rail.mjs'
import {DatabaseSync} from 'node:sqlite'
import {loadCity,initialize,moscow,stations} from '../engine.mjs'
import {pathToFileURL} from 'node:url'
export function book(file){
 const db=new DatabaseSync(file)
 db.exec('PRAGMA busy_timeout=3000;CREATE TABLE IF NOT EXISTS timetable(city TEXT,day TEXT,stamp INTEGER,body TEXT,PRIMARY KEY(city,day))')
 db.exec('CREATE TABLE IF NOT EXISTS demand(city TEXT,day TEXT,at INTEGER,PRIMARY KEY(city,day))')
 return {
  alternatives(city,day){
   return this.get('alt:'+city,day)?.rows||[]
  },
  saveOptions(city,day,rows,stamp=Date.now()){
   if(rows.length)db.prepare('INSERT OR REPLACE INTO timetable VALUES(?,?,?,?)').run('alt:'+city,day,stamp,JSON.stringify({rows:rows.map(r=>({...r,asOf:stamp}))}))
  },
  request(city,day){db.prepare('INSERT OR REPLACE INTO demand VALUES(?,?,?)').run(city,day,Date.now())},
  queue(){
   db.prepare('DELETE FROM demand WHERE day<? OR at<?').run(moscow(),Date.now()-86400000)
   return db.prepare('SELECT city,day FROM demand ORDER BY at DESC LIMIT 72').all().map(x=>[x.city,x.day])
  },
  get(city,day,now=Date.now()){
   const r=db.prepare('SELECT * FROM timetable WHERE city=? AND day=?').get(city,day)
   if(!r||r.stamp>now||now-r.stamp>=((day===moscow(now)?2:12)*3600000))return
   return {...JSON.parse(r.body),provider:'offline',asOf:r.stamp}
  },
  put(city,day,data,stamp=Date.now()){
   if(!stations[city]||data.provider||data.station!==stations[city][0]||!['out','back'].every(k=>data[k]?.length&&data[k].every(([a,b,n])=>a>=0&&a<b&&b<1440&&n)))throw Error('Invalid timetable')
   db.prepare('INSERT OR REPLACE INTO timetable VALUES(?,?,?,?)').run(city,day,stamp,JSON.stringify(data))
  },
  prune(){db.prepare('DELETE FROM timetable WHERE day<? OR stamp<?').run(moscow(),Date.now()-43200000)}
 }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const b=book(process.env.RAIL_BOOK)
 b.prune()
 await initialize()
 let jobs=process.argv.slice(2).flatMap(day=>Object.keys(stations).map(city=>[city,day]))
 if(!jobs.length){
  const wanted=b.queue().concat([0,1].flatMap(i=>Object.keys(stations).map(city=>[city,moscow(Date.now()+86400000*i)])))
  jobs=wanted.filter(([city,day],i)=>wanted.findIndex(([c,d])=>city===c&&day===d)===i&&!b.get(city,day,Date.now()+3600000))
 }
 const extra=b.queue().filter(([city,day])=>modes[city]&&!b.get('alt:'+city,day,Date.now()+3600000)).slice(0,12)
 async function worker(){
  while(jobs.length){
   const [city,day]=jobs.shift()
   try{b.put(city,day,await loadCity(city,day));console.log(city,day,'ok')}
   catch(e){console.log(city,day,'failed');if(/429/.test(e.message))jobs.length=0}
   await new Promise(r=>setTimeout(r,650))
  }
 }
 await Promise.all([worker(),worker()])
 for(const [city,day] of extra){
  try{b.saveOptions(city,day,await fetchAlternatives(city,day))}catch(e){if(/429|503/.test(e.message))break}
 }
}
