const seenPlans=new Set()
function observePlan(){
 const bounds=($('decision').hidden?$('plan'):$('decision')).getBoundingClientRect()
 if(bounds.top>innerHeight-45||bounds.bottom<document.querySelector('main>nav').offsetHeight+45||!bounds.height)return
 const key=id+'/'+room.planVersion
 if(!id||!room.planVersion||route||!room.people.some(p=>p.mine)||document.hidden||$('result').hidden||$('result').closest('[hidden]')||seenPlans.has(key))return
 seenPlans.add(key)
 api('viewPlan',{version:room.planVersion}).catch(()=>seenPlans.delete(key))
}
function agreementPanel(){
 const mine=room.people.find(p=>p.mine),version=room.planVersion
 const status=$('decision')
 status.hidden=true
 const open=$('reviewPlan')
 open.hidden=true
 document.querySelector('[data-jump="result"]').textContent='План'
 if(!mine||!room.pin||room.people.length<2)return
 open.hidden=false
 open.onclick=()=>{track('review_open');route=null;show();jump('result')}
 if(!version){
 open.textContent='Ответы изменились · пересобрать план →'
 open.onclick=()=>{track('rebuild_start');jump('assistant');pick(room.pin.city);$('chat').requestSubmit()}
 return
 }
 const agreed=room.people.filter(p=>p.confirmed)
 const complete=agreed.length===room.people.length
 const progress=agreed.length+' из '+room.people.length
 open.textContent=complete?'Все согласны · открыть план →':mine.confirmed?'Твой ответ принят · '+progress+' →':'Проверь и подтверди план →'
 document.querySelector('[data-jump="result"]').textContent=complete?'План ✓':'План · '+agreed.length+'/'+room.people.length
 if(route)return
 const pin=room.pin,{out,main,name}=pin.route
 const stops=[...(pin.snapshot||room.ideas).filter(x=>x.city===pin.city),...pin.program].sort((a,b)=>a.at-b.at)
 const heading=document.createElement('strong'),times=document.createElement('p'),stopsText=document.createElement('p')
 heading.textContent=name+' · '+date(pin.day)
 times.textContent='Из Москвы в '+time(out[0])+' · обратно в '+time(main[1])
 stopsText.textContent=stops.map(x=>x.note).join(' → ')
 const cost=document.createElement('p')
 const calc=estimate(pin,pin.snapshot||room.ideas,room.people.length,pin.budget||{meal:700,museum:450,event:1500})
 cost.textContent=(calc.costs.length?'≈ '+rub(calc.cost)+' на человека':'Смета пока неизвестна')+(calc.unknown.length?' · уточнить: '+[...new Set(calc.unknown)].join(', '):'')
 $('approvalSummary').replaceChildren(heading,times,stopsText,cost)
 status.hidden=false
 status.classList.toggle('done',complete)
 $('decisionTitle').textContent=complete?'Все согласны':mine.confirmed?'Твой ответ принят':'Подходит поездка?'
 $('decisionCount').textContent=progress
 $('pending').textContent=complete?'При изменении маршрута нужно будет подтвердить его заново.':'Ждём ответ · '+room.people.filter(p=>!p.confirmed).map(p=>p.name+(p.mine?' (ты)':'')).join(', ')
 const button=$('confirmTrip')
 button.textContent=mine.confirmed?'Отозвать согласие':'Подтвердить поездку'
 button.className=mine.confirmed?'':'primary'
 button.onclick=run(async()=>{
 button.disabled=true
 try{
 if(!mine.confirmed)track('confirm_attempt')
 const next=await api('confirm',{version,yes:!mine.confirmed})
 sync(next)
 $('notice').hidden=true
 }finally{button.disabled=false}
 })
 observePlan()
}
document.addEventListener('DOMContentLoaded',()=>{
 if(typeof $!=='function')return
 document.addEventListener('visibilitychange',observePlan)

// Inline plans count only when their contents enter the viewport.
const observer=new IntersectionObserver(observePlan,{rootMargin:'-105px 0px -45px 0px'})
 for(const key of ['plan','decision'])observer.observe(document.getElementById(key))
},{once:true})
