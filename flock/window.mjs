export function fit(data,from,to,minimum,maximum,ideas=[]){
 const options=[]
 const base={station:data.station,url:data.backUrl,out:null,main:null,alt:null}
 for(const out of data.out){
 if(out[0]<from||ideas.some(x=>x.at<out[1]+30))continue
 const choices=data.back.filter(back=>{
 const span=back[0]-out[1]-60
 return back[1]<=to&&span>=minimum&&span<=maximum&&ideas.every(x=>x.at+x.duration<=back[0]-30)
 })
 const main=choices[0]
 if(!main)continue
 const alt=choices.filter(x=>x[0]-main[0]>=15&&x[2]!==main[2]).at(-1)||null
 options.push({...base,out,main,alt,stay:main[0]-out[1]-60})
 }
 return options.sort((a,b)=>Number(!!b.alt)-Number(!!a.alt)||a.out[1]-b.out[1]||b.out[0]-a.out[0])[0]||base
}
export const shiftDay=(day,n)=>new Date(Date.parse(day)+86400000*n).toISOString().slice(0,10)
export function withReturn(data,second,delta){
 return {...data,backUrl:second.backUrl,back:second.back.map(([a,b,...rest])=>[a+delta*1440,b+delta*1440,...rest])}
}
