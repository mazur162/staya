export function withdrawn(ideas,events,n){
 return ideas.filter(x=>x.link&&events.some(e=>e.url===x.link&&(e.at==null||x.at===e.at)&&(e.available===false||Number.isInteger(e.remaining)&&e.remaining<n)))
}
export function rankOffers(events,removed,people){
 const theatre=people.filter(p=>p.interests?.includes(5)).length
 const score=e=>Number(Number.isInteger(e.remaining)&&e.remaining>=people.length)*100+Number(removed.some(x=>x.note===e.title))*20+(/театр|спектакл/i.test([e.category,e.venue,e.title].join(' '))?theatre*5:0)-Math.min(1440,...removed.map(x=>Math.abs(x.at-e.at)))/1440
 events.sort((a,b)=>score(b)-score(a))
}
