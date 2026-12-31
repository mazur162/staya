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
 const keys=room.answers?.version===version?room.answers.keys:[]
 const agreed=room.people.filter(p=>keys.includes(p.key))
 return {version,keys,complete:agreed.length===room.people.length}
}
