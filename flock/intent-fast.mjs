import {interpret} from './agent.mjs'
import {atlas} from './guide.mjs'
// Only standalone requests with an unambiguous vocabulary skip the intent LLM.
// The actual itinerary still goes through enrich and schedule.
export function simpleIntent(q,safe,history){
 if(history.length)return null
 const result=interpret(q,safe),text=q.toLowerCase().replaceAll('ё','е')
 const city=result.explicit?atlas[result.patch.city][0].toLowerCase().replaceAll('ё','е'):''
 const rest=city?text.replace(city,' '):text
 if(!city&&!/город у воды/.test(text))return null
 if(rest.replace(/\d{1,2}:\d\d/g,' ').split(/[\s,!.?]+/).some(x=>x&&!['подбери','город','у','воды','в','на','и','с','выезд','вернуться','до','музеи','музей','обед','кафе','прогулка','погулять','театр','природа'].includes(x)))return null
 if(/\d/.test(text)&&!/^\s*выезд в ([01]?\d|2[0-3]):[0-5]\d,? вернуться до ([01]?\d|2[0-3]):[0-5]\d\s*$/.test(rest.replace(',',' ')))return null
 const ids=[]
 if(/прогулка|природа|погулять|у воды/.test(text))ids.push(1)
 if(/музе/.test(text))ids.push(2)
 if(/обед|кафе/.test(text))ids.push(3)
 if(/театр/.test(text))ids.push(5)
 return {...result,ids}
}
export function failureKind(message=''){
 if(/Не хватает общего|Проверь дату|Нужна дата|Дата возвращения|уже выбрана дата|Проверьте время|общего окна|Выбери дату/.test(message))return 'constraints'
 if(/Друзья изменили|устарела|Идеи друзей/.test(message))return 'group'
 if(/Туту|расписание временно/.test(message))return 'timetable'
 if(/подходящей пары нет|не удалось собрать поездку|Касса не показывает/.test(message))return 'no_match'
 return 'other'
}
