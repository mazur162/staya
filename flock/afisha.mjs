import {createInterface} from 'node:readline'
async function events(){
 const r=await fetch('https://tverdrama.ru/afisha/',{signal:AbortSignal.timeout(7500)})
 if(!r.ok)throw Error()
 const list=[]
 for(const s of (await r.text()).split('<!--TYU').slice(1)){
 const m=s.match(/^(\d\d)\.(\d\d)\.(\d{4}) (\d\d):(\d\d)/)
 const title=s.match(/href="\/repertoire\/[^"]+">([^<]+)/)?.[1]
 const url=s.match(/href="(https:\/\/quicktickets.ru\/tver-teatr-dramy\/s\d+)"/)?.[1]
 const dur=s.match(/Продолжительность[^<]+/)?.[0]||''
 const length=60*Number(dur.match(/(\d+) час/)?.[1]||0)+Number(dur.match(/(\d+) мин/)?.[1]||0)
 if(m&&title&&url)list.push({day:m[3]+'-'+m[2]+'-'+m[1],at:+m[4]*60 + +m[5],title:title.trim().replaceAll('&quot;','"'),length,url})
 }
 if(!list.length)throw Error()
 return list
}
for await(const line of createInterface({input:process.stdin})){
 const {method,id,params}=JSON.parse(line)
 if(id===undefined)continue
 let result
 if(method==='initialize')result={protocolVersion:'2025-06-18',capabilities:{tools:{}},serverInfo:{name:'staya-afisha',version:'1.0.0'}}
 else if(method==='tools/list')result={tools:[{name:'tver_events',description:'Афиша Тверского театра драмы',inputSchema:{type:'object',properties:{}}}]}
 else if(method==='tools/call'&&params?.name==='tver_events'){
 try{result={content:[{type:'text',text:JSON.stringify(await events())}]}}catch{result={isError:true,content:[{type:'text',text:'Афиша недоступна'}]}}
 }else{console.log(JSON.stringify({jsonrpc:'2.0',id,error:{code:-32601,message:'Unknown method'}}));continue}
 console.log(JSON.stringify({jsonrpc:'2.0',id,result}))
}
