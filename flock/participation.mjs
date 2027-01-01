// One profile per first registered app entry. Stages are ordered by server rowid.
// A view or confirmation belongs to a specific saved plan in the first room.
export function participation(db,qa){
 const rows=db.prepare("SELECT rowid AS seq,at,actor,room,step,rev FROM journey WHERE qa=? ORDER BY rowid").all(qa)
 const profiles=new Map(),groups=new Map()
 for(const e of rows){
 const {actor,room,step,rev,at}=e
 if(['open','invite_open'].includes(step)&&!profiles.has(actor))profiles.set(actor,{at,origin:room,invited:step==='invite_open'})
 const p=profiles.get(actor)
 if(p){
 if(!p.room&&room&&(!p.origin||p.origin===room)&&['create','join'].includes(step))p.room=room
 if(p.room===room&&!p.left){
 if(step==='leave')p.left=true
 if(step==='plan_viewed'){p.viewed=true;p.version=rev}
 if(step==='confirmed'&&p.viewed&&rev===p.version)p.confirmed=true
 }
 }
 if(step==='group'&&!groups.has(room))groups.set(room,{at})
 const g=groups.get(room)
 if(g&&step==='unanimous'&&!g.ok)g.ok=at
 }
 const count=arr=>({entered:arr.length,joined:arr.filter(p=>p.room).length,viewed:arr.filter(p=>p.viewed).length,confirmed:arr.filter(p=>p.confirmed).length})
 const all=[...profiles.values()],cohort=[...groups.values()],now=Date.now()
 const period=ms=>{
 const eligible=cohort.filter(g=>now-g.at>=ms)
 return {base:eligible.length,won:eligible.filter(g=>g.ok&&g.ok-g.at<=ms).length}
 }
 return {all:count(all),invited:count(all.filter(p=>p.invited)),early:period(1800000),day:period(86400000),groups:cohort.length,unanimous:cohort.filter(g=>g.ok).length}
}
export function agreement(room){
 const valid=room.pin&&room.pin.savedRevision===room.revision&&room.people.length>=2&&room.pin.program?.length
 if(!valid)return null
 const version=room.pin.version??room.pin.savedRevision
 const station=room.pin.route?.kind?room.pin.route.station:null
 const votes=room.answers?.version===version?room.answers:null
 const stationKeys=station&&votes?.station===station?votes.stationKeys||[]:[]
 const keys=(votes?.keys||[]).filter(k=>!station||stationKeys.includes(k))
 const agreed=room.people.filter(p=>keys.includes(p.key))
 return {version,keys,...(station?{station,stationKeys,declined:votes?.station===station?votes.declined||[]:[]}:{}),complete:agreed.length===room.people.length}
}

// Historical attainment and the current agreement are different measures.
// Only rooms with an observed creation belong to this ordered funnel.
export function companyPath(db,qa,now=Date.now()){
 const rooms=new Map(),invitees=new Map()
 const steps=['share_open','copy','native_share','invite_open','join_submit','compare_open','variant_pick','review_open','confirm_attempt','withdrawn','rebuild_start','answer_time','answer_prefs']
 const actors=new Map(steps.map(k=>[k,new Set()]))
 for(const e of db.prepare('SELECT room,actor,step,rev FROM journey WHERE qa=? ORDER BY rowid').iterate(qa)){
  const {room,actor,step,rev}=e
  actors.get(step)?.add(actor)
  if(!room)continue
  if(step==='create'&&!rooms.has(room))rooms.set(room,{stage:0})
  const g=rooms.get(room)
  if(!g)continue
  if(step==='invite_open')g.open=true
  if(step==='group')g.stage=Math.max(1,g.stage)
  if(step==='agreed'&&g.stage>=1)g.stage=Math.max(2,g.stage)
  if(step==='confirmed'&&g.stage>=2)g.stage=Math.max(3,g.stage)
  if(step==='unanimous'&&g.stage>=3)g.stage=4
  const k=room+'|'+actor
  if(step==='invite_open'&&!invitees.has(k))invitees.set(k,{stage:0})
  const p=invitees.get(k)
  if(!p)continue
  if(step==='join')p.stage=Math.max(1,p.stage)
  if(step==='plan_viewed'&&p.stage>=1){p.stage=Math.max(2,p.stage);p.version=rev}
  if(step==='confirmed'&&p.stage>=2&&rev!=null&&rev===p.version)p.stage=3
 }
 const funnel=(set,length)=>Array.from({length},(_,i)=>[...set.values()].filter(g=>g.stage>=i).length)
 const active={groups:0,unplanned:0,stale:0,waiting:0,partial:0,complete:0,untracked:0}
 for(const row of db.prepare('SELECT id,body FROM rooms WHERE expires>? AND (EXISTS (SELECT 1 FROM checks WHERE k=rooms.id))=?').iterate(now,qa)){
  const r=JSON.parse(row.body)
  if(r.people.length<2)continue
  if(!rooms.get(row.id)?.stage){active.untracked++;continue}
  active.groups++
  const a=agreement(r)
  const state=!r.pin?'unplanned':!a?'stale':a.complete?'complete':a.keys.length?'partial':'waiting'
  active[state]++
 }
 return {groups:funnel(rooms,5),guests:funnel(invitees,4),opened:[...rooms.values()].filter(r=>r.open).length,
  actions:Object.fromEntries([...actors].map(([k,v])=>[k,v.size])),active}
}
