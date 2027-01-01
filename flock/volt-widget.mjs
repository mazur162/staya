import {summary,stops} from './volt-changes.mjs'
export const widgetHtml=`<style>
main{padding:14px;color:var(--tg-theme-text-color);font:14px sans-serif}
b{font-size:17px}small{display:block;margin-bottom:8px;color:var(--tg-theme-hint-color)}
button{background:#ffdfc6;color:#632700;border:0;border-radius:12px;padding:9px 12px;margin:8px 4px 0 0}
p{white-space:pre-line;line-height:1.6}#bar{height:6px;border-radius:4px;background:#ff752f}
</style><main><small>СТАЯ  /  ВОЛЬТ</small><b id="title"></b>
<div><button onclick="show(false)">План</button><button onclick="show(true)">Голосование</button></div>
<p id="items"></p><div id="bar"></div><p id="result"></p></main>
<script>
var alt=false;
function show(value){
 alt=value;
 var d=JSON.parse(TelegramWidget.chatData||'{}');
 var p=alt&&d.vote?d.vote:d.plan;
 if(!p)return;
 document.getElementById('title').textContent=p[0];
 document.getElementById('items').textContent=p.slice(1).join('\\n');
 document.getElementById('bar').style.width=(d.vote?100*d.y/d.n:0)+'%';
 document.getElementById('result').textContent=d.vote?'За '+d.y+' из '+d.n+'   ·   Против '+d.no+'   ·   Голосуй в /plan':'Нет открытых голосований';
}
TelegramWidget.onEvent('chatDataChanged',function(){show(alt)});
show(false);
</script>`
export function widgetData(r,v){
 const d={plan:[summary(r.pin),...stops(r.pin)]}
 if(v)Object.assign(d,{vote:[v.title,...v.stops],y:v.yes,n:v.total,no:v.no})
 while(Buffer.byteLength(JSON.stringify(d))>1024){
  const a=d.plan.length>=(d.vote?.length||0)?d.plan:d.vote
  if(a.length<2)break
  a.pop()
 }
 return JSON.stringify(d)
}
