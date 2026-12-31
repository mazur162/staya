// Volt's original 627px illustration. Each layer is cut once at the original
// resolution. Joint coordinates, masks and overlaps use source pixels.
(() => {
 const hero=document.querySelector('.voltButton'),stage=hero.querySelector('span')
 const toggle=document.getElementById('motionSwitch')
 const image=new Image(),reduced=matchMedia('(prefers-reduced-motion: reduce)')
 let paused=reduced.matches||localStorage.voltPaused==='yes'
 let frame=0,visible=false,started=-3000,kind='idle'
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=627
 const ctx=canvas.getContext('2d')
 const layers={}
 function cut(name,d){
  const layer=document.createElement('canvas')
  layer.width=layer.height=627
  const c=layer.getContext('2d')
  c.clip(new Path2D(d))
  c.drawImage(image,0,0,627,627,0,0,627,627)
  layers[name]=layer
 }
 function slice(){
  cut('tail','M5 313 L109 308 Q144 353 227 345 L242 384 208 440 8 454Z')
  cut('back','M84 595V456L245 398L292 424L249 473L272 619Z')
  cut('front','M308 398Q316 378 354 373L596 425V619H339Z')
  cut('body','M80 253L108 140 217 181 286 166 341 217 354 262 395 311 376 387 349 378 320 400 331 425 292 438 234 401 234 376 218 369 226 342 Q182 355 91 317Z')
  cut('arm','M325 212L388 133 430 131 450 164 471 230 342 258Z')
  cut('hand','M427 149L445 167 515 187 543 141 557 60 467 89Z')
  cut('marks','M505 28H599V111L535 119 525 84 495 81Z')
  cut('ear','M166 18L238 68Q232 103 216 131L173 117Z')
  cut('head','M155 107L219 132Q235 94 232 72L241 0H377L418 110 386 151 353 174 327 194 258 185 222 196 166 163Z')
  // Recover the original cap edge over the back of the ear.
  cut('cap','M211 132Q218 82 255 61L277 62 267 93 230 137Z')
  cut('forearm','M396 160L430 132 451 170 424 193Z')
 }
 const rad=Math.PI/180
 function joint(px,py,deg,render){
  ctx.save();ctx.translate(px,py);ctx.rotate(deg*rad);ctx.translate(-px,-py);render();ctx.restore()
 }
 function paint(layer){ctx.drawImage(layers[layer],0,0)}
 function patch(path,color){ctx.fillStyle=color;ctx.fill(new Path2D(path))}
 function render(t){
  ctx.clearRect(0,0,627,627)
  ctx.imageSmoothingQuality='high'
  if(paused){ctx.drawImage(image,0,0,627,627,0,0,627,627);return}
  const phase=Math.min(1,(t-started)/1100)
  const hit=Math.sin(phase*Math.PI)**2
  const swing=hit*Math.sin(phase*Math.PI*4)
  const breathe=Math.sin(t*.00245)
  const joy=kind==='yes'?hit:0
  const watch=kind==='think'?hit:0
  const point=kind==='point'?hit:0
  ctx.save()
  ctx.translate(0,-joy*9)
  joint(258,416,2*breathe+4*swing,()=>paint('back'))
  joint(342,387,-2*breathe-6*joy,()=>paint('front'))
  joint(214,370,5*Math.sin(t*.004)+11*swing,()=>paint('tail'))
  joint(284,357,1.1*breathe+1.5*swing,()=>{
   // Underpaint hidden joint surfaces before rotating the overlapping pieces.
   patch('M299 217L356 198 353 247 325 263Z','#ff570f')
   joint(342,229,-2*breathe-9*point-5*swing+5*watch,()=>{
    paint('arm')
    joint(414,171,-4*point+4*swing,()=>{
     paint('forearm')
     joint(439,158,3*breathe+8*swing,()=>{
      paint('hand')
      ctx.globalAlpha=point+joy>.12?1:.6+.25*breathe
      paint('marks')
     })
    })
   })
   paint('body')
   patch('M234 183L312 177 316 193 274 190 247 188Z','#12162c')
   joint(274,184,1.1*breathe+2*swing+3*watch,()=>{
    joint(219,112,-2*breathe-8*swing,()=>paint('ear'))
    paint('head');paint('cap')
   })
  })
  ctx.restore()
 }
 function loop(t){
  frame=0
  if(!visible||document.hidden||paused)return
  render(t);start()
 }
 function start(){if(!frame&&visible&&!document.hidden&&!paused)frame=requestAnimationFrame(loop)}
 function play(action){kind=action;started=performance.now();start()}
 function motion(){
  toggle.textContent=paused?'▶':'Ⅱ'
  toggle.setAttribute('aria-label',paused?'Включить движение Вольта':'Остановить движение Вольта')
  toggle.title=toggle.getAttribute('aria-label')
  if(paused)portraits.forEach(p=>p.stop())
  if(layers.head){render(performance.now());start()}
 }
 image.onload=()=>{
  slice();stage.replaceChildren(canvas);stage.className='artLayer'
  motion()
  new IntersectionObserver(([e])=>{visible=e.isIntersecting;start()}).observe(hero)
 }
 image.src='volt.webp'
 document.addEventListener('visibilitychange',start)
 toggle.onclick=()=>{paused=!paused;localStorage.voltPaused=paused?'yes':'no';motion()}
 reduced.addEventListener('change',()=>{paused=reduced.matches||localStorage.voltPaused==='yes';motion()})
 hero.onclick=()=>play('yes')
 hero.onpointerenter=()=>play('point')
 document.addEventListener('focusin',e=>{if(e.target.closest('#tripFields,#question'))play('think')})
 document.addEventListener('change',e=>{if(e.target.closest('#tripFields'))play(e.target.id==='destination'?'point':'yes')})
 document.getElementById('chat').addEventListener('submit',()=>play('point'))
 // Portraits share the original 3×3 artwork. Clip only moving parts in
 // sheet coordinates, leaving the entire face unchanged on the base.
 const sheet=new Image()
 const portraits=new Map()
 const cuts={
  crew:[0,'M304 197L316 154L418 143V261L379 274L325 260L305 225Z',352,254,'M304 52H393V146H313Z'],
  dest:[2,'M1141 210L1155 175H1244V313H1165L1141 276Z',1161,277,'M1138 65H1244V170H1158Z'],
  friends:[6,'M271 1044L314 979H405V1119L344 1160L311 1145L272 1118Z',315,1120,'M286 889H390V976H318Z'],
  result:[8,'M1103 986L1153 958L1248 936V1043L1202 1052L1148 1040L1127 1048Z',1166,1030,'M1071 868H1152V959H1106Z'],
  fun:[3,'M66 511L70 431L173 479Q124 527 114 585L74 566Z',126,545,'M283 464H384V539L300 540Z'],
  invite:[5,'M840 448H929L933 512L923 539L871 556L838 522Z',899,542,'M1072 423H1132V520H1100Z']
 }
 function portrait(key,info){
  const host=document.querySelector('#'+key+' .illustrated span')
  if(!host)return
  const [cell,mask,px,py,accent]=info
  const sx=cell%3*418,sy=Math.floor(cell/3)*418
  const panel=document.createElement('canvas')
  panel.width=panel.height=464
  const c=panel.getContext('2d',{willReadFrequently:true})
  c.translate(23-sx,23-sy)
  const original=()=>c.drawImage(sheet,sx,sy,418,418,sx,sy,418,418)
  const arm=new Path2D(mask),spark=new Path2D(accent)
  const base=new Path2D()
  base.rect(sx-2,sy-2,422,422)
  base.addPath(arm);base.addPath(spark)
  // Never clear or resample the original eyes, even at clip boundaries.
  const fixed={crew:[203,140,90,64],dest:[1010,123,100,52],friends:[160,933,110,81],result:[977,945,100,63],invite:[997,532,110,70],fun:[209,555,164,78]}
  const moving=new Path2D()
  moving.rect(sx-23,sy-23,464,464)
  moving.rect(...fixed[key])
  function paintAt(t){
   c.clearRect(sx-23,sy-23,464,464)
   if(!t||t>=1||paused){original();return}
   const strength=Math.sin(Math.PI*t)**2
   const wave=strength*Math.sin(t*Math.PI*5)
   c.save();c.clip(base,'evenodd');original();c.restore()
   // Fill behind the hinge, never over the face.
   if(key!=='fun'){
    c.fillStyle=key==='friends'?'#f3b642':key==='result'?'#ffce31':'#738be0'
    c.beginPath();c.arc(px,py,key==='friends'?16:13,0,Math.PI*2);c.fill()
   }
   const turn={crew:14*wave,dest:-9*strength+4*wave,friends:4*wave,result:7*wave,fun:6*wave,invite:11*wave}
   c.save()
   c.translate(px,py);c.rotate(turn[key]*rad);c.translate(-px,-py)
   c.clip(arm);original();c.restore()
   c.save();c.translate(4*strength,-10*strength+wave*5)
   c.globalAlpha=.96-.45*wave;c.clip(spark);original();c.restore()
  }
  let raf=0,last=-2000
  function animate(force=false){
   const now=performance.now()
   if(paused||document.hidden||(!force&&now-last<550))return
   last=now
   cancelAnimationFrame(raf)
   const tick=t=>{
    const progress=Math.max(0,(t-now)/1060)
    paintAt(progress)
    if(progress<1&&!paused&&!document.hidden)raf=requestAnimationFrame(tick)
   }
   raf=requestAnimationFrame(tick)
  }
  original()
  c.clip(moving,'evenodd')
  host.className='livePortrait'
  host.replaceChildren(panel)
  portraits.set(key,{animate,stop:()=>{cancelAnimationFrame(raf);paintAt(0)}})
  host.onpointerenter=()=>animate()
  host.onpointerdown=()=>animate(true)
  const observer=new IntersectionObserver(entries=>{
   if(entries[0].isIntersecting)animate()
   else portraits.get(key).stop()
  },{threshold:.55})
  observer.observe(host)
 }
 sheet.onload=()=>{for(const [key,info] of Object.entries(cuts))portrait(key,info)}
 sheet.src='faces.webp'
 window.voltReact=(section,force=false)=>portraits.get(section)?.animate(force)
 function react(e){
  const target=e.target
  if(!target.closest('input,select,button,summary,textarea'))return
  const id=target.closest('#crew,#result,#friends,#fun,#dest,#invite')?.id||target.closest('[data-jump]')?.dataset.jump
  if(id)window.voltReact(id,e.type==='click')
 }
 for(const type of ['click','change','input'])document.addEventListener(type,react)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)portraits.forEach(p=>p.stop())})
 motion()
})()
