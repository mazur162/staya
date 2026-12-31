import {createServer} from 'node:http'
function summarize(rows, now) {
  const seen=new Set()
  const first=rows.filter(x=>x.visitor&&!seen.has(x.visitor)&&seen.add(x.visitor))
  const closed=first.filter(x=>now-x.at>=180000)
  const count=fn=>closed.filter(fn).length
  const step=name=>count(x=>x.steps.includes(name))
  const saved=count(x=>x.seconds!==null&&x.seconds<=180&&x.steps.includes('plan_checked'))
  const delays=rows.map(x=>x.delay).filter(Number.isFinite).sort((a,b)=>a-b)
  const mid=Math.floor(delays.length/2)
  return {searches:rows.length,browsers:first.length,open:first.length-closed.length,
    funnel:[closed.length,step('schedule_loaded'),step('results_shown'),step('route_selected'),saved],
    compared:step('comparison_opened'),changed:step('constraint_changed'),
    errors:rows.filter(x=>x.steps.includes('schedule_failed')).length,
    partial:rows.filter(x=>x.missing.length).length,
    cache:rows.filter(x=>x.src==='cache').length,
    median:delays.length?Number(((delays[mid]+delays[Math.floor((delays.length-1)/2)])/2).toFixed(2)):null}
}
let cache,until=0
createServer(async(req,res)=>{
 if(req.url!=='/metrics/summary'||req.method!=='GET')return res.writeHead(404).end()
 try{
  if(Date.now()>until){
   const r=await fetch('http://127.0.0.1:4198/report',{signal:AbortSignal.timeout(5000)})
   if(!r.ok)throw Error()
   const all=(await r.json()).filter(x=>x.src!=='example').sort((a,b)=>a.at-b.at)
   const now=Date.now()
   const flock=await fetch('http://127.0.0.1:4265/internal-flock',{signal:AbortSignal.timeout(2000)}).then(x=>x.ok?x.json():null).catch(()=>null)
   cache=JSON.stringify({flock,updated:new Date(now+10800000).toISOString().slice(0,16).replace('T',' '),
    pilot:summarize(all.filter(x=>x.mode==='pilot'),now),test:summarize(all.filter(x=>x.mode==='test'),now)})
   until=now+15000
  }
  res.writeHead(200,{'Content-Type':'application/json'}).end(cache)
 }catch{res.writeHead(503).end()}
}).listen(4200,'127.0.0.1')
