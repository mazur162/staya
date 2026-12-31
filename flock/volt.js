// Articulated Volt. Coordinates are in the 620 x 640 drawing space.
// Artwork and motion are local; no runtime dependencies or network calls.
(() => {
const ink='#131b34', blue='#91aaf7', dark='#506ab4', cream='#fff2db', orange='#ff601b', shadow='#da3b09'
const path=(d,fill,extra='')=>'<path d="'+d+'" fill="'+(fill||'none')+'" '+extra+'/>'
const oval=(x,y,w,h,color,extra='')=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+w+'" ry="'+h+'" fill="'+color+'" '+extra+'/>'
const flat='stroke="none"'
const group=(name,body,extra='')=>'<g data-joint="'+name+'" '+extra+'>'+body+'</g>'
const glint=(x,y)=>oval(x,y,6,4,'#fff',flat)
function eye(x,y,r,side){
 return group('lid'+side,
  oval(x,y,r,31,cream)+group('pupil'+side,oval(x+4,y+3,9,18,ink,flat)+glint(x+6,y-5))+
  path('M'+(x-r-1)+' '+(y-11)+'q12-34 '+(r*2+2)+' -6',null,'stroke-width="6"'))
}
function ear(x,y,angle,name){
 return '<g transform="translate('+x+' '+y+') rotate('+angle+')">'+group(name,
 path('M-36 8Q-53-41-24-114Q-19-124-12-116Q22-80 40-5Z',dark)+
 path('M-34-13Q-39-52-23-83Q3-65 20-10Z','#e1d9ff','stroke-width="3"')+
 path('M-36-58L-30-100L-21-118L-5-101L12-77L-19-87L-18-68L-27-77Z',ink,flat))+'</g>'
}
function lens(x,y){
 return oval(x,y,30,26,ink,'stroke="'+cream+'" stroke-width="3"')+
 path('M'+(x-18)+' '+(y+2)+'l19-16',null,'stroke="#7686af" stroke-width="6"')+glint(x+12,y-7)
}
function head(){
 return group('head',
 ear(317,146,0,'farEar')+
 path('M193 176Q180 93 272 86Q352 77 362 156L390 191L363 190L368 216Q329 252 249 242L212 259L220 236L175 245L196 220L150 204L183 190L161 166Z',blue)+
 ear(228,150,-24,'nearEar')+
 path('M199 130Q229 58 313 78L335 98Q249 90 223 169Z',orange)+
 path('M196 141Q225 84 321 78Q334 85 333 101Q251 107 211 163Z',orange)+
 path('M212 136l7 7m4-19 8 7m5-18 7 8m7-16 5 8m11-16 5 9m10-15 3 9',null,'stroke="#c5370b" stroke-width="3"')+
 group('glasses',path('M203 142L274 112M298 104Q316 86 332 97',null,'stroke-width="8"')+lens(278,115)+lens(338,99))+
 path('M269 183Q297 161 335 175L385 163Q373 220 323 238L247 233L198 252L207 233L173 226L209 217L182 203L220 205L206 192L239 198Z',cream,flat)+
 path('M227 201L193 202L210 193M240 230L211 251L216 235L179 238L195 222',null,'stroke-width="3"')+
 group('brows',path('M254 151q9-15 26-12M316 131q11-11 24-1',null,'stroke-width="6"'))+
 eye(283,177,23,1)+eye(337,164,18,2)+
 group('jaw',path('M282 203Q332 208 367 198Q363 260 329 248Q313 242 282 203Z',ink)+
 path('M312 230Q336 214 352 235Q336 257 312 230Z','#ff8c84',flat)+
 path('M306 207l9 11 6-11',cream,flat))+
 path('M256 199Q271 183 293 195Q344 185 392 151Q415 150 396 180Q362 229 293 208',cream)+
 path('M271 215q9-14 26-7M268 215l-6 5',null,'stroke-width="4"')+
 path('M373 158Q383 135 408 138Q426 142 401 170Q386 185 373 158Z',ink)+glint(399,147)+
 path('M221 210l11-5m0 11 12-5',null,'stroke="#f4a179" stroke-width="4"'))
}
function pack(){
 return group('pack',
 path('M130 246Q138 195 230 218L245 335L211 381L119 372Q91 363 130 246Z','#37a983')+
 path('M110 320Q106 285 126 276L177 285L172 364L105 351Z','#7fd7a8')+
 path('M127 286L107 343M173 300L210 310',null,'stroke-width="9"')+
 oval(155,310,18,18,'#ffc02c')+path('M136 323q-14 8-10-3m3 6q31-6 58-32l-8-1',null,'stroke-width="4"')+
 path('M127 238Q144 201 201 206Q242 207 228 257L160 289Z','#ffaf10')+
 oval(150,255,34,34,'#ffcd32')+
 path('M165 275q-37 14-34-19t33-13q13 22-8 24t-3-19',null,'stroke-width="3"')+
 path('M184 211q28 8 27 50',null,'stroke-width="12"'))
}
function torso(){
 return path('M215 243L296 231Q365 254 347 323L358 353L339 365Q328 384 229 369L192 349L211 307L193 270Z',orange)+
 path('M198 340Q277 374 350 337L339 362L319 377L210 363Z',shadow,flat)+
 path('M219 235L190 221Q167 260 224 280L259 269L294 248L313 265L331 251L310 225Z',orange)+
 path('M286 245Q319 275 307 358M300 267l-8 17M238 306l-8 27',null,'stroke-width="4"')+
 path('M206 246Q284 201 276 312L257 335L239 328L250 297Q255 248 209 263Z','#72ce95')+
 path('M212 314L196 365L178 361L195 308Z','#50af85')+
 path('M207 353Q289 379 344 351L349 365Q290 391 203 368Z',orange)
}
function tail(){
 return group('tail',path('M260 390Q207 416 145 360Q85 315 35 393L52 390Q28 422 50 457Q67 436 94 441L87 456Q108 459 129 450Q212 480 260 390Z',blue)+
 path('M46 388Q88 324 142 363L114 364L145 389L99 381L124 409L80 397L86 413L55 440L55 422L47 439Q39 416 59 383Z',cream,flat)+
 path('M139 445Q208 443 237 396L248 395Q213 461 139 445',dark,flat))
}
// Small section portraits use the same joints but carry their own props.
function held(id){
 const objects={
  crew:path('M441 163Q406 134 405 116Q406 99 427 114L433 120L416 78Q415 56 437 69L454 105L450 54Q459 34 472 57L476 103L492 62Q511 49 512 72L495 116L520 97Q542 95 534 118L477 180Z',blue)+path('M430 122q35-6 34 24',null,'stroke-width="5"'),
  dest:path('M468 147Q419 101 422 74C422 12 513 12 513 74Q518 102 468 147Z',orange)+oval(467,74,19,19,cream),
  result:path('M411 83L538 50L544 81Q521 93 551 103L558 132L430 168L423 139Q442 124 418 115Z','#ffc42f')+path('M501 65l19 73',null,'stroke-dasharray="8 8"')+path('M435 101l47-12m-41 32 23-6'),
  friends:path('M439 135L495 33Q510 23 532 53L477 155L443 175Z','#ffb431')+path('M483 55l34 20 15-22q-4-24-36-21Z','#ff7252')+path('M438 135l1 42 38-22Z',cream)+path('M441 156l14 10-16 11Z',ink),
  fun:path('M419 72H450L457 57H502L513 72H540V150H419Z','#3c5488')+oval(478,111,32,32,cream)+oval(478,111,21,21,'#558fc6')+glint(487,103)+path('M516 84h12',null,'stroke="#ffbb48" stroke-width="9"'),
  invite:path('M469 151C368 92 448 14 470 76C510 15 571 105 469 151Z','#ff5545')
 }
 return objects[id]+(id==='crew'?'':path('M433 150q-3-32 24-27l28 9q19 8 2 29l-23 20Z',blue)+path('M456 142l25 10M452 155l19 9'))
}
function arm(id){
 return group('arm',path('M303 280Q318 217 383 203L406 242Q351 323 303 280Z',orange)+
 group('forearm',path('M374 213L441 162L477 190L398 252Q366 245 374 213Z',orange)+
 path('M421 170L441 153L477 184L456 203Z',shadow)+
 group('paw',id?held(id):
 path('M438 156Q443 130 479 130L545 111Q578 107 558 128L498 151Q502 173 487 173Q476 195 453 178Z',blue)+
 path('M459 146q14-14 29 12M466 155l16 17M503 150l-19 1',null,'stroke-width="4"')+
 group('rays',path('M556 93l4-20m17 30 17-12m-12 29 19 3',null,'stroke="#ff6324" stroke-width="9"')))))
}
function nearArm(){
 return group('nearArm',path('M222 256Q189 231 167 292Q145 346 183 352Q221 362 254 310L229 280L199 298Z',orange)+
 path('M186 315Q167 349 213 335L193 350L171 343L164 325Z',shadow,flat)+
 path('M182 298q9-16 26-9M216 284l30 34',null,'stroke-width="4"')+
 path('M216 275L234 267L263 302L248 317Z',shadow)+
 path('M229 263Q241 233 268 245L292 261Q305 276 288 282Q287 300 259 301L242 290Z',blue)+
 path('M261 264q14-6 29 8M263 279q12-5 22 5',null,'stroke-width="4"'))
}
function leg(side){
 const back=side==='back'
 return group(side+'Thigh',
 path('M-21 9L-16 88Q0 104 15 90L23 6Z',back?dark:blue)+
 group(side+'Knee',path('M-16 84Q-6 68 15 84L13 180L-12 180Z',back?dark:blue)+
 path('M-20 141Q1 149 20 141L19 180H-18Z',cream)+
 path('M-16 149q18 6 32 0M-16 159q18 6 32 0',null,'stroke="'+orange+'" stroke-width="5"')+
 group(side+'Boot',
 path('M-28 174L2 181L19 167Q30 160 37 183L65 194Q103 195 97 225H-42Q-45 183-28 174Z',cream)+
 path('M-39 209Q-28 173 4 199L24 192L55 199L65 217H-39Z','#325bbd')+
 path('M20 183L8 203M35 190L25 205M49 196L40 209',null,'stroke="#fff9eb" stroke-width="6"')+
 path('M-43 216Q21 221 99 213L100 230L81 234L76 229L64 235L46 230L11 234L-14 231L-31 236L-45 228Z',orange)+
 path('M-22 177L4 184L-4 194L-28 187Z','#557fda')))+
 path('M-38-25Q0-44 36-26L38 63L-38 64Z',back?'#242b53':'#344579')+
 path('M-38 56H37M-20 9v22h26V10z',null,'stroke-width="3"'))
}
function puppet(full,id){
 const body=group('upper',pack()+arm(id)+torso()+nearArm()+head())
 const model=full?
  group('shadow',oval(286,602,196,10,'#30241821',flat))+
  group('hip',tail()+path('M220 353L329 350L344 397Q312 437 212 394Z','#243258')+leg('back')+leg('front')+body):body
 return '<svg class="voltRig" viewBox="'+(full?'0 0 620 640':'92 0 486 368')+'" aria-hidden="true" fill="none" stroke="'+ink+'" stroke-width="5.6" stroke-linecap="round" stroke-linejoin="round">'+model+'</svg>'
}
const reduced=matchMedia('(prefers-reduced-motion:reduce)')
const rigs=new Map()
const hero=document.querySelector('.voltButton')
const toggle=document.getElementById('motionSwitch')
let paused=localStorage.voltPaused==='yes'||reduced.matches
let currentFrame=0
function schedule(){
 if(!currentFrame&&!paused&&!document.hidden&&[...rigs.values()].some(r=>r.visible))
  currentFrame=requestAnimationFrame(loop)
}
const observer=new IntersectionObserver(entries=>{
 for(const e of entries)rigs.get(e.target).visible=e.isIntersecting
 schedule()
})
function mount(container,full){
 const host=container.querySelector('span')
 host.className='puppet'
 host.removeAttribute('data-pose')
 const id=full?'':container.closest('[id]').id
 host.innerHTML=puppet(full,id)
 const parts={}
 for(const joint of host.querySelectorAll('[data-joint]'))parts[joint.dataset.joint]=joint
 const r={parts,id,host,full,visible:false,phase:rigs.size*1.23,tx:0,ty:0,x:0,y:0,action:'',start:-5000,blinkAt:performance.now()+1400+rigs.size*190}
 rigs.set(container,r)
 drawRig(r,0,true)
 observer.observe(container)
 container.addEventListener('pointerenter',()=>trigger(r,'hello'))
 if(!full)container.addEventListener('pointerdown',()=>trigger(r,'yes'))
 container.addEventListener('pointerleave',()=>{r.tx=r.ty=0})
 return r
}
function trigger(r,action){
 if(!r||paused)return
 r.action=action
 r.start=performance.now()
 schedule()
}
function drawRig(r,t,still){
 const p=r.parts
 const seconds=still?0:t/1000
 const cycle=still?0:Math.sin(seconds*2.6+r.phase)
 const elapsed=still?5:(t-r.start)/1000
 const burst=elapsed<1.24?Math.sin(Math.PI*elapsed/1.24)**2:0
 const excited=burst*(['cheer','yes','heart','pass'].includes(r.action)?1:0)
 const nod=burst*Math.sin(elapsed*11)
 const curious=r.action==='think'||r.action==='watch'||r.action==='look'
 const look=curious?burst:0
 const point=r.action==='point'||r.action==='map'?burst:0
 const wave=burst-excited-look-point
 const walking=!!(r.full&&r.action==='run'&&elapsed<1.36)
 const step=walking?elapsed/1.36*4*Math.PI:0
 const travel=walking?Math.sin(step/4)**2:0
 const set=(key,val)=>{if(p[key].getAttribute('transform')!==val)p[key].setAttribute('transform',val)}
 const n=x=>Math.round(x*100)/100
 const rot=(a,x,y)=>'rotate('+n(a)+' '+x+' '+y+')'
 const shift=(x,y)=>'translate('+n(x)+' '+n(y)+') '
 if(still)r.x=r.y=0
 r.x+=(r.tx-r.x)*.16
 r.y+=(r.ty-r.y)*.16
 if(t-r.blinkAt>215)r.blinkAt=t+2350+Math.random()*2900
 const closed=still||t<r.blinkAt?0:Math.sin((t-r.blinkAt)*Math.PI/215)
 for(const [i,y] of [[1,177],[2,164]]){
  const blink=Math.max(.095,1-Math.max(closed,i===2?excited:0))
  set('lid'+i,shift(0,y)+'scale(1 '+n(blink)+') '+shift(0,-y))
  set('pupil'+i,shift(r.x*6-2+point*3,r.y*6+look*6))
 }
 set('head',rot(1.4*cycle+4*r.y+6*nod+13*look,273,228))
 set('jaw',rot(2+cycle*1.8+5*burst,299,205))
 set('brows',shift(0,-6*burst))
 set('nearEar',rot(-4*cycle+13*nod,0,0))
 set('farEar',rot(3*cycle-9*nod,0,0))
 set('glasses',shift(0,-4*excited))
 set('arm',rot(3*cycle+4*point-8*excited+5*look+travel*(30-26*Math.cos(step)),321,266))
 set('forearm',rot((r.full?-27:-7)*wave-(r.full?17:7)*excited+4*point+3*cycle,385,225))
 set('paw',rot((wave+(r.id==='crew'?excited:0))*Math.sin(elapsed*22)*19-4*cycle,457,166))
 set('nearArm',rot(2*cycle-5*burst+travel*13*Math.sin(step),217,265))
 set('pack',shift(0,3*cycle+3*nod))
 if(p.rays)p.rays.setAttribute('opacity',String(n(still?.85:Math.max(.25,.6+.35*cycle+burst))))
 if(r.full){
  const leap=excited*28+travel*(5-8*Math.cos(step*2))
  set('hip',shift(0,-leap))
  set('shadow','translate(286 602) scale('+n(1-leap/105)+' 1) translate(-286 -602)')
  set('upper',shift(0,3*cycle-4*burst)+rot(1.1*cycle-2*burst,265,373))
  set('tail',rot(8*Math.sin(seconds*4)+19*burst*Math.sin(elapsed*14),244,391))
  set('backThigh',shift(237,391)+rot(25+travel*(28*Math.cos(step)-36),0,0))
  set('backKnee',rot(17+9*excited+travel*(14+24*Math.sin(step)),0,88))
  set('backBoot',rot(-17+travel*(4-23*Math.cos(step)),0,179))
  set('frontThigh',shift(308,387)+rot(-42-9*burst+travel*(35-30*Math.cos(step)),0,0))
  set('frontKnee',rot(18+10*burst+travel*(5-21*Math.sin(step)),0,88))
  set('frontBoot',rot(5+3*cycle+travel*(-17+24*Math.cos(step)),0,179))
 }else set('upper',shift(0,2*cycle-4*burst))
}
function loop(t){
 currentFrame=0
 if(paused||document.hidden)return
 for(const r of rigs.values())if(r.visible)drawRig(r,t,false)
 schedule()
}
const main=mount(hero,true)
for(const el of document.querySelectorAll('.illustrated'))mount(el,false)
function syncMotion(){
 toggle.setAttribute('aria-pressed',String(paused))
 toggle.textContent=paused?'▶ Оживить':'Ⅱ Пауза'
 if(paused)for(const r of rigs.values())drawRig(r,0,true)
 else schedule()
}
toggle.onclick=()=>{
 paused=!paused
 localStorage.voltPaused=paused?'yes':'no'
 syncMotion()
}
reduced.addEventListener('change',()=>{paused=reduced.matches||localStorage.voltPaused==='yes';syncMotion()})
document.addEventListener('visibilitychange',schedule)
hero.onclick=()=>trigger(main,main.action==='run'?'cheer':'run')
document.addEventListener('pointermove',e=>{
 if(paused||e.pointerType==='touch')return
 for(const r of rigs.values())if(r.visible){
  const box=r.host.getBoundingClientRect()
  const dx=e.clientX-box.x-box.width*.5,dy=e.clientY-box.y-box.height*(r.full?.27:.48)
  const distance=Math.max(65,Math.hypot(dx,dy))
  r.tx=dx/distance;r.ty=dy/distance
 }
},{passive:true})
document.addEventListener('focusin',e=>{
 if(e.target.closest('#tripFields,#chat'))trigger(main,'think')
})
document.addEventListener('change',e=>{
 if(e.target.closest('#tripFields'))trigger(main,e.target.id==='destination'?'point':'yes')
})
document.addEventListener('click',e=>{
 const area=e.target.closest('section,dialog')
 if(!area||!e.target.closest('button,.illustrated'))return
 const reaction=e.target.closest('#toggleVote,#save,#submitIdea,#live,[data-spot],#saveVotes')?'cheer':'hello'
 trigger(rigs.get(area.querySelector('.illustrated')),reaction)
 if(area.id==='assistant')trigger(main,e.target.closest('.quick')?'watch':'point')
})
window.voltReact=(art,name)=>trigger(rigs.get(art.closest('.illustrated'))||main,name)
syncMotion()
})()
