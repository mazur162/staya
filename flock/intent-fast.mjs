import {interpret} from './agent.mjs'
import {atlas} from './guide.mjs'
// Only standalone requests with an unambiguous vocabulary skip the intent LLM.
// The actual itinerary still goes through enrich and schedule.
export function simpleIntent(q,safe,history){
 if(history.length)return null
 const result=interpret(q,safe),text=q.toLowerCase().replaceAll('ё','е')
 const city=result.explicit?atlas[result.patch.city][0].toLowerCase().replaceAll('ё','е'):''
 const normalized=text.replace(/без (театра|спектакля)(?=$|[ ,.!?])/g,' ')
 const rest=(city?normalized.replace(city,' '):normalized).trim()
 const deadline=rest.match(/(?:^|[ ,])(?:успеть|вернуться|домой|назад|в москве)?\s*(?:к|до)\s+([01]?\d|2[0-3]):([0-5]\d)[.!? ]*$/)
 if(!city&&!/город у воды/.test(text))return null
 if(rest.replace(/\d{1,2}:\d\d/g,' ').split(/[\s,!.?]+/).some(x=>x&&!['подбери','хочу','интересуют','история','историю','истории','фото','фотографии','поесть','успеть','к','назад','домой','москве','город','у','воды','в','на','и','с','выезд','вернуться','до','музеи','музей','обед','кафе','прогулка','погулять','театр','природа','события','мероприятия','афиша'].includes(x)))return null
 if(/\d/.test(text)&&!(deadline&&!/\d/.test(rest.slice(0,deadline.index)))&&!/^\s*выезд в ([01]?\d|2[0-3]):[0-5]\d,? вернуться до ([01]?\d|2[0-3]):[0-5]\d\s*$/.test(rest.replace(',',' ')))return null
 if(deadline)result.patch.to=deadline[1].padStart(2,'0')+':'+deadline[2]
 const ids=[]
 if(/истори/.test(text))ids.push(0)
 if(/фото/.test(text))ids.push(4)
 if(/прогулка|природа|погулять|у воды/.test(text))ids.push(1)
 if(/музе/.test(text))ids.push(2)
 if(/обед|кафе|поесть/.test(text))ids.push(3)
 if(/театр/.test(normalized))ids.push(5)
 if(/события|мероприятия|афиша/.test(text))ids.push(6)
 return {...result,ids}
}
export function failureKind(message=''){
 if(/Не хватает общего|Проверь дату|Нужна дата|Дата возвращения|уже выбрана дата|Проверьте время|общего окна|Выбери дату/.test(message))return 'constraints'
 if(/Друзья изменили|устарела|Идеи друзей/.test(message))return 'group'
 if(/Туту|расписание временно|подтвердить расписание|получить расписание/.test(message))return 'timetable'
 if(/подходящей пары нет|не удалось собрать поездку|Касса не показывает/.test(message))return 'no_match'
 return 'other'
}
