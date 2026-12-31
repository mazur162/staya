const seenPlans=new Set()
function observePlan(){
 const bounds=$('plan').getBoundingClientRect()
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
 open.onclick=()=>{route=null;show();jump('result')}
 if(!version){open.textContent='Условия изменились · обновить план';open.onclick=()=>{jump('assistant');$('question').focus();$('sendQ').scrollIntoView({block:'center'})};return}
 const agreed=room.people.filter(p=>p.confirmed)
 const complete=agreed.length===room.people.length
 const progress=agreed.length+' из '+room.people.length
 open.textContent=complete?'Все согласны · открыть план':'Общий план · '+progress+' согласны →'
 document.querySelector('[data-jump="result"]').textContent=complete?'План ✓':'План · '+agreed.length+'/'+room.people.length
 if(route)return
 status.hidden=false
 status.classList.toggle('done',complete)
 $('decisionTitle').textContent=complete?'Все подтвердили поездку':'Кому подходит план?'
 $('decisionCount').textContent=progress
 $('pending').textContent=complete?'При изменении маршрута нужно будет подтвердить его заново.':'Ждём ответ · '+room.people.filter(p=>!p.confirmed).map(p=>p.name+(p.mine?' (ты)':'')).join(', ')
 const button=$('confirmTrip')
 button.textContent=mine.confirmed?'Отозвать ответ':'Мне подходит'
 button.className=mine.confirmed?'':'primary'
 button.onclick=run(async()=>{
 button.disabled=true
 try{
 const next=await api('confirm',{version,yes:!mine.confirmed})
 sync(next)
 notice(mine.confirmed?'Ответ отозван':next.people.every(p=>p.confirmed)?'Все согласны!':'Ответ сохранён','cheer')
 }finally{button.disabled=false}
 })
 observePlan()
}
document.addEventListener('visibilitychange',observePlan)

// Inline plans count only when their contents enter the viewport.
new IntersectionObserver(observePlan,{rootMargin:'-105px 0px -45px 0px'}).observe(document.getElementById('plan'))
