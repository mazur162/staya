// Local pilot. Only the participant port is exposed through the tunnel.
import {randomUUID} from 'node:crypto'
import {createServer,request} from 'node:http'
process.env.PORT='4197'
process.env.DB||='external-pilot.sqlite'
process.env.HOST_ADDR='127.0.0.1'
process.env.REVIEW_KEY=randomUUID()
process.env.PILOT='1'
await import('./server.mjs')
const auth='Basic '+Buffer.from('review:'+process.env.REVIEW_KEY).toString('base64')
const local=new Set(['/stats','/report','/study/report','/style.css'])
createServer((req,res)=>{
 if(!['127.0.0.1:4198','127.0.0.1:4199'].includes(req.headers.host)||req.method!=='GET'||!local.has(req.url.split('?')[0])){
   res.writeHead(403).end();return
 }
 const upstream=request({host:'127.0.0.1',port:4197,path:req.url,headers:{authorization:auth}},r=>{
   res.writeHead(r.statusCode,{...r.headers,'X-Frame-Options':'DENY'});r.pipe(res)
 })
 upstream.on('error',()=>res.writeHead(502).end())
 upstream.end()
}).listen(4198,'127.0.0.1')
