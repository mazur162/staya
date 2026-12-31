function mountTripMap(el,draftId,replace,undo){
 const make=(tag,text,cls)=>{
 const n=document.createElement(tag)
 if(text)n.textContent=text
 if(cls)n.className=cls
 return n
 }
 const btn=(text,fn)=>{const b=make('button',text);b.type='button';b.onclick=fn;return b}
 const box=make('section',null,'tripMap')
 const header=make('div',null,'mapTop'),title=make('strong',undo?'Маршрут пересчитан':'На карте')
 header.append(title)
 if(undo)header.append(btn('Отменить замену',undo))
 const status=make('small','Загружаю остановки…','mapStatus')
 status.setAttribute('role','status')
 box.append(header,status)
 const anchor=el.querySelector('.step,.line')
 if(anchor?.parentNode===el)anchor.before(box);else el.append(box)
 let map
 const load=async()=>{
 const {station,places,path,canEdit}=await api('map',{draftId})
 if(!box.isConnected)return
 const pane=make('div',null,'geo'),panel=make('div',null,'swapPanel'),rows=make('div',null,'geoRows')
 pane.setAttribute('aria-label','Карта пешего маршрута')
 const pins=[],bounds=[],markers=[]
 const active=make('div',null,'mapTop activePlace')
 const description=make('strong')
 active.append(description)
 let selected=0
 if(canEdit)active.append(btn('Заменить',()=>openSearch(selected)))
 const points=places.filter(x=>x.point)
 if(points.length&&window.L){
 box.append(pane)
 map=L.map(pane,{scrollWheelZoom:false,attributionControl:true,zoomControl:true})
 map.attributionControl.setPrefix(false)
 const tiles=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a>'}).addTo(map)
 const info=make('small',null,'mapNetwork')
 info.setAttribute('role','status')
 pane.after(info)
 let timer
 function report(state){
 clearTimeout(timer)
 box.dataset.tiles=state
 info.replaceChildren()
 if(state==='ready')return
 if(state==='loading'){
 info.textContent='Загружаю карту…'
 timer=setTimeout(()=>report('slow'),9000)
 return
 }
 const retry=btn('Повторить загрузку',()=>{report('loading');tiles.redraw()})
 info.append(state==='slow'?'Карта загружается дольше обычного. ':'Не все части карты загрузились. Остановки доступны в списке. ',retry)
 }
 tiles.on('loading',()=>report('loading'))
 tiles.on('load',()=>{
 const images=[...pane.querySelectorAll('.leaflet-tile-pane img')].filter(i=>i.src.startsWith('https://tile.openstreetmap.org/'))
 report(images.length&&images.every(i=>i.complete&&i.naturalWidth)?'ready':'error')
 })
 if(path?.length){
 L.polyline(path,{color:'#fff',weight:6,opacity:.95}).addTo(map)
 L.polyline(path,{color:'#dd5529',weight:3.4}).addTo(map)
 bounds.push(...path)
 }
 function mark(p,label,name,fn){
 const latlng=[p[1],p[0]]
 bounds.push(latlng)
 const pin=L.marker(latlng,{title:name,icon:L.divIcon({className:'geoPin'+(fn?'':' stationMark'),html:label,iconSize:[30,30]})}).addTo(map)
 markers.push({pin,latlng})
 if(fn)pin.on('click',fn)
 else pin.bindTooltip('Вокзал')
 return pin
 }
 if(station)mark(station,'В','Вокзал')
 places.forEach((x,i)=>{if(x.point)pins[i]=mark(x.point,String(i+1),x.note,()=>focus(i,true))})
 const fit=()=>map.fitBounds(bounds,{padding:[26,26],maxZoom:16,animate:false})
 fit()
 const leaders=L.layerGroup().addTo(map)
 function separate(){
 leaders.clearLayers()
 const occupied=[]
 for(const {pin,latlng} of markers){
 const start=map.latLngToLayerPoint(latlng)
 let at=start
 for(let k=0;k<48&&occupied.some(p=>p.distanceTo(at)<35);k++){
 const a=k*2.4,r=36+Math.floor(k/8)*14
 at=start.add([r*Math.cos(a),r*Math.sin(a)])
 }
 occupied.push(at)
 pin.setLatLng(map.layerPointToLatLng(at))
 if(at!==start){
 L.polyline([latlng,pin.getLatLng()],{weight:1.8,color:'#253249',interactive:false}).addTo(leaders)
 L.circleMarker(latlng,{radius:2,fillOpacity:1,color:'#253249',interactive:false}).addTo(leaders)
 }
 }
 }
 separate();map.on('zoomend',separate)
 header.append(btn('Весь путь',fit))
 track('map_ready')
 const observer=new ResizeObserver(()=>{if(!box.isConnected){observer.disconnect();return}map.invalidateSize()})
 observer.observe(pane)
 box.dispose=()=>{clearTimeout(timer);observer.disconnect();map.remove()}
 }
 status.textContent=(path?.length?'Пешком · '+places.length+' остановок':points.length?'Только метки · полный путь не найден':'Координаты не найдены')+(station?' · В — вокзал':'')+(canEdit?'':' · Для изменений войди в группу и обнови план')
 const list=make('details',null,'mapList')
 const summary=make('summary','Все остановки ('+places.length+')')
 list.append(summary,rows)
 if(!points.length||points.length<places.length)list.open=true
 if(path?.length&&canEdit)status.textContent=''
 box.append(status,active,panel,list,make('small',(station?'В — вокзал · ':'')+'© OpenRouteService · 2ГИС','mapCredit'))
 if(undo)box.append(make('small','Изменения видны только тебе до сохранения.'))
 function focus(i,pan){
 if(pan){track('map_select');list.open=false}
 selected=i;panel.replaceChildren()
 const x=places[i]
 description.textContent=time(x.at)+'  ·  '+x.note
 ;[...rows.children].forEach((b,j)=>b.setAttribute('aria-pressed',String(j===i)))
 pins.forEach((p,j)=>{p.getElement()?.classList.toggle('current',j===i);p.setZIndexOffset(j===i?900:0)})
 if(pan&&pins[i])map.setView([...x.point].reverse(),Math.max(map.getZoom(),15),{animate:false})
 }
 places.forEach((x,i)=>{
 const b=btn('',()=>focus(i,true))
 b.append(make('b',String(i+1)),make('time',time(x.at)),make('span',x.note+(x.point?'':' · без метки')))
 rows.append(b)
 })
 if(places.length)focus(0,false);else active.hidden=true
 function openSearch(index){
 panel.replaceChildren()
 track('map_replace')
 const input=make('input'),results=make('div'),form=make('div',null,'mapTop')
 input.placeholder='Кафе, музей или название';input.maxLength=70;input.setAttribute('aria-label','Поиск в 2ГИС и каталоге')
 const search=btn('Найти',async()=>{
 search.disabled=true
 results.textContent='Ищу рядом…'
 try{
 const {list}=await api('places',{draftId,index,q:input.value})
 results.replaceChildren()
 if(!list.length)results.textContent='Нет новых мест. Попробуй другой запрос.'
 for(const x of list){
 const b=btn('',async()=>{
 if(box.dataset.busy)return
 box.dataset.busy='1'
 const msg=make('small','Пересчитываю время и переходы…')
 results.prepend(msg)
 try{
 const next=await api('swap',{draftId,index,choice:x.key})
 if(box.isConnected){box.dispose?.();replace(next);el.querySelector('.tripMap')?.scrollIntoView({block:'nearest'})}
 }catch(e){msg.textContent=e.message}finally{delete box.dataset.busy}
 })
 const windows=x.windows?.map(([a,b])=>time(a)+'–'+time(b)).join(', ')
 b.append(make('strong',x.note),make('small',[x.osmHours?'Каталог OSM':'2ГИС',x.address,windows||(x.windows?'Закрыто':'Часы неизвестны')].filter(Boolean).join(' · ')))
 b.disabled=x.windows?.length===0
 results.append(b)
 }
 }catch(e){results.textContent=e.message}finally{search.disabled=false}
 })
 input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();search.click()}}
 form.append(input,search)
 panel.append(make('small','2ГИС и OpenStreetMap · '+(places[index].manual?'Идея друга сохранит своё время. ':'')+'Длительность останется прежней.'),form,results)
 input.focus()
 }
 }
 load().catch(e=>{status.textContent=e.message})
}
