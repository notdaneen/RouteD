const $=id=>document.getElementById(id),map=$('map'),ctx=map.getContext('2d')
const inputs=[$('from'),$('to')],date=$('date'),time=$('time')
const colors=['#bd501e','#00765e'], clock=m=>String(Math.floor(m/60)%24).padStart(2,'0')+':'+String(m%60).padStart(2,'0')
let endpoints=[Object.values(L)[3],Object.values(L)[9]],routes,chosen=1,next=0
let longest=null,highlight=false
let w,h,z,cx,cy,drag,job=0
let watch=null, session=0, fix=null, originalStart=null, expiry=null
function frame(){
  const pts=routes.flatMap(r=>r.path.map(i=>P[i]))
  if(fix)pts.push(fix.point)
  const bounds=[0,1].map(k=>[Math.min(...pts.map(a=>a[k])),Math.max(...pts.map(a=>a[k]))])
  const [[x,X],[y,Y]]=bounds
  z=Math.min(3,(w-105)/(X-x+30),(h-225)/(Y-y+30))
  cx=(x+X)/2;cy=(y+Y)/2+34/z
  render()
}
function resize(){
  w=map.clientWidth;h=map.clientHeight
  map.width=w*devicePixelRatio;map.height=h*devicePixelRatio
  frame()
}
function render(){
  const c=ctx
  c.setTransform(devicePixelRatio,0,0,devicePixelRatio,0,0)
  c.clearRect(0,0,w,h);c.save()
  c.translate(w/2,h/2);c.scale(z,z);c.translate(-cx,-cy)
  c.lineJoin=c.lineCap='round'
  function poly(p,color){
    c.beginPath();trace(c,p);c.fillStyle=color;c.fill()
  }
  function line(p,color,width){
    c.beginPath();trace(c,p);c.strokeStyle=color;c.lineWidth=width;c.stroke()
  }
  c.fillStyle='#e6e6dc';c.fillRect(0,0,2120,1774)
  for(const p of W)poly(p,'#a6d9de')
  for(const p of parks)poly(p,'#bad9b0')
  for(const [s,p] of R)line(p,'#fffdf6',s+2)
  for(const [a,b] of E)line([P[a],P[b]],'#fffcf6',3)
  if($('layer').checked){
    c.globalAlpha=.33;c.drawImage(shade(date.value,+time.value).canvas,0,0,2120,1774);c.globalAlpha=1
  }
  for(const [,source,p] of B){
    poly(p,source?'#fdfbf3':'#deded6');c.strokeStyle='#aeb9b6';c.lineWidth=.85/z;c.stroke()
    if(!source && z>.4){
      c.save();c.clip()
      const xs=p.map(a=>a[0]),ys=p.map(a=>a[1]),y=Math.min(...ys),d=Math.max(...ys)-y
      c.beginPath()
      for(let x=Math.min(...xs)-d;x<Math.max(...xs);x+=6/z){c.moveTo(x,y);c.lineTo(x+d,y+d)}
      c.stroke();c.restore()
    }
  }
  for(const [label,x,y,angle] of [['D U B A I   M A R I N A',1040,1180,-.84],['J U M E I R A H   B E A C H',260,910,-.96],['J B R',740,810,0],['MARINA MALL',1290,1200,0],['THE WALK',545,1220,-.87]]){
    c.save();c.translate(x,y);c.rotate(angle);c.scale(1/z,1/z);c.textAlign='center';c.font='bold 11px Arial'
    c.fillStyle='#416269';c.strokeStyle='#ffffffc9';c.lineWidth=3;c.strokeText(label,0,0);c.fillText(label,0,0);c.restore()
  }
  for(const i of [1-chosen,chosen]){
    const p=routes[i].path.map(j=>P[j])
    line(p,'white',(i===chosen?10:7)/z)
    if(i!==chosen)c.setLineDash([7/z,6/z])
    line(p,colors[i],(i===chosen?6:4)/z);c.setLineDash([])
  }
  if(highlight && longest){
    const path=stretch(routes[chosen],longest)
    if(path.length){
      line(path,'#654510',13/z)
      line(path,'#ffca4c',9/z)
    }
  }
  endpoints.forEach((i,j)=>{
    if(!j && fix && distance(fix.point,P[i])*z<25)return
    c.save();c.translate(...P[i]);c.scale(1/z,1/z)
    c.fillStyle='#133933';c.strokeStyle='white';c.lineWidth=3;c.beginPath();c.arc(0,0,15,0,Math.PI*2);c.fill();c.stroke()
    c.fillStyle='white';c.font='bold 14px Arial';c.textAlign='center';c.fillText('AB'[j],0,5);c.restore()
  })
  if(fix){
    c.save();c.translate(...fix.point);c.scale(1/z,1/z)
    c.beginPath();c.arc(0,0,Math.max(14,fix.accuracy*z),0,Math.PI*2)
    c.fillStyle='rgba(39,119,241,.16)';c.fill()
    c.beginPath();c.arc(0,0,9,0,Math.PI*2)
    c.fillStyle='#196fe4';c.fill();c.strokeStyle='white';c.lineWidth=3;c.stroke()
    c.restore()
  }
  c.restore()
  c.fillStyle='#15413c' ;const size=z>.8?50:100;c.fillRect(15,h-7,size*z,2);c.font='12px Arial';c.fillText(size+' m',15,h-11)
}
function compare(refit=true){
  job++;$('slot').textContent='';$('opt').disabled=false
  if(!date.value || !date.validity.valid)date.value=dubaiNow().day
  inputs.forEach((el,j)=>{
    el.replaceChildren()
    for(const [name,i] of Object.entries(L))el.add(new Option('AB'[j]+'   '+name,i))
    if(!Object.values(L).includes(endpoints[j]))el.add(new Option('AB'[j]+'   Map point',endpoints[j]))
    el.value=endpoints[j]
    if(!j && fix)el.selectedOptions[0].textContent='A   My live location'
  })
  $('hour').textContent=clock(+time.value)
  time.setAttribute('aria-valuetext',clock(+time.value)+' Dubai time')
  $('now').setAttribute('aria-pressed',String(live))
  $('now').textContent=live?'● Now':'Now'
  highlight=false
  const budget=+$('budget').value
  $('allow').textContent=budget?'Up to '+budget+' min':'No detour'
  routes=plan(...endpoints,date.value,+time.value,budget)
  longest=routes[chosen].spans.filter(s=>s.kind==='sun').sort((a,b)=>(b.end-b.start)-(a.end-a.start))[0]
  updateSpot()
  $('results').replaceChildren()
  routes.forEach((r,i)=>{
    const btn=document.createElement('button')
    btn.style.cssText='--ink:'+colors[i]+';--bg:'+(i?'#e8f6ed':'#fff1e7')
    btn.innerHTML='<strong>'+r.minutes.toFixed(1)+' min</strong><b>'+['Fastest','Shade priority'][i]+'</b><span>'+Math.round(r.metres)+' m &nbsp; · &nbsp; '+r.exposed.toFixed(1)+' min in sun &nbsp; · &nbsp; '+(r.spans.every(s=>s.kind==='night')?'Night':Math.round(r.pct)+'% shade')+'</span>'
    const uvLine=document.createElement('span')
    uvLine.className='routeUV';btn.append(uvLine)
    const bar=document.createElement('div')
    bar.className='strip'
    const palette={sun:'#f4ad36',shade:'#475477',night:'#475477'}
    bar.style.background='linear-gradient(to right,'+r.spans.map(s=>palette[s.kind]+' '+s.start/r.metres*100+'% '+s.end/r.metres*100+'%').join(',')+')'
    btn.append(bar)
    btn.classList.toggle('active',i===chosen);btn.setAttribute('aria-pressed',i===chosen)
    btn.onclick=()=>{chosen=i;compare(false)}
    $('results').append(btn)
  })
  const delta=routes[0].exposed-routes[1].exposed
  $('saving').textContent=!budget?'Raise the time limit to explore shaded detours.':delta<.05?'The fastest walk also has the least sun among the routes checked.':delta.toFixed(1)+' fewer minutes in direct sun for '+(routes[1].minutes-routes[0].minutes).toFixed(1)+' extra minutes of walking.'
  const night=routes.every(r=>r.spans.every(s=>s.kind==='night'))
  const crossesNight=routes.some(r=>r.spans.some(s=>s.kind==='night'))
  $('darkLabel').textContent=night?'Night':crossesNight?'Shade / night':'Shade'
  if(night){
    $('saving').textContent='After dark, both walks have zero direct sun. Move the time slider to daylight to compare shade.'
    $('spot').hidden=true
    $('opt').textContent='Preview a 15:00 walk →'
  }else{
    $('spot').hidden=false
    $('opt').textContent='Find best time in the next hour →'
  }
  $('hint').textContent=fix?'Tap the map to change your destination.':next?'Tap the map to set your destination.':'Tap the map to set a new start point.'
  showWeather()
  if(w)refit?frame():render()
}
function updateSpot(){
  const el=$('spot')
  el.disabled=!longest
  el.setAttribute('aria-pressed',highlight)
  const duration=longest?(longest.end-longest.start)/speed:0
  el.innerHTML=longest?'<em>'+(highlight?'Hide':'Show')+'</em>Longest sunny stretch · '+(duration<.1?'&lt;0.1':duration.toFixed(1))+' min':'No direct sun estimated on this walk'
}
$('spot').onclick=()=>{
  highlight=!highlight
  updateSpot()
  frame()
  if(w<800)map.scrollIntoView({block:'center'})
}
$('budget').oninput=()=>compare()
function choose(j,id,tap=false){
  if(distance(P[id],P[endpoints[1-j]])<12){
    inputs[j].value=endpoints[j];$('hint').textContent='Pick a point farther from the other pin.';return
  }
  if(!j && watch!==null)stopGPS('',false)
  endpoints[j]=id;next=fix?1:tap?1-j:0;compare(!tap||j===1)
}
inputs.forEach((el,j)=>el.onchange=()=>choose(j,+el.value))
$('swap').onclick=()=>{if(watch!==null)stopGPS('',false);endpoints.reverse();next=0;compare()}
$('layer').onchange=render
// A deliberate time or date selection pauses automatic departures.
let live=true
function chooseDeparture(minutes,day=date.value){
  live=false
  date.value=day
  time.value=minutes
  compare()
}
function syncClock(force=false){
  if(!live && !force)return
  const now=dubaiNow()
  if(!force && date.value===now.day && +time.value===now.minute)return
  live=true
  date.value=now.day
  time.value=now.minute
  compare(force)
}
function scheduleTick(){
  setTimeout(()=>{
    if(!document.hidden)syncClock()
    scheduleTick()
  },60000-Date.now()%60000+30)
}
$('now').onclick=()=>syncClock(true)
date.onchange=()=>chooseDeparture(+time.value)
time.oninput=()=>chooseDeparture(+time.value)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncClock()})
window.addEventListener('pageshow',()=>syncClock())
$('fit').onclick=frame
function zoom(f){z=Math.max(.13,Math.min(6,z*f));render()}
$('more').onclick=()=>zoom(1.3)
$('less').onclick=()=>zoom(1/1.3)
map.onwheel=e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.002))}
map.onpointerdown=e=>{map.setPointerCapture(e.pointerId);drag=[e.offsetX,e.offsetY,cx,cy]}
map.onpointermove=e=>{
  if(!drag)return
  cx=drag[2]+(drag[0]-e.offsetX)/z;cy=drag[3]+(drag[1]-e.offsetY)/z;render()
}
map.onpointercancel=()=>drag=null
map.onpointerup=e=>{
  if(!drag)return
  const click=Math.hypot(drag[0]-e.offsetX,drag[1]-e.offsetY)<6
  drag=null;if(!click)return
  const pt=[cx+(e.offsetX-w/2)/z,cy+(e.offsetY-h/2)/z]
  let id=-1,min=85
  P.forEach((p,i)=>{const d=distance(pt,p);if(d<min){min=d;id=i}})
  if(id<0){$('hint').textContent='Outside the walking network. Try a nearby street.';return}
  choose(next,id,true)
}
$('opt').onclick=async()=>{
  if($('spot').hidden){chooseDeparture(900);return}
  const token=++job,t=+time.value,limit=t+60
  const out=$('slot');$('opt').disabled=true
  let best=t,low=routes[1].exposed
  for(let m=t+10;m<=limit;m+=10){
    out.textContent='Checking '+clock(m)+'…'
    await new Promise(resolve=>setTimeout(resolve,15))
    if(token!==job)return
    const r=plan(...endpoints,date.value,m,+$('budget').value)[1]
    if(r.exposed<low){low=r.exposed;best=m}
  }
  $('opt').disabled=false
  out.textContent=limit-t<10?'Choose an earlier departure to compare times.':'Least direct sun through '+clock(t+10*Math.floor((limit-t)/10))+' (10 min steps) · '+clock(best)+' with '+low.toFixed(1)+' min in sun. '
  if(best!==t){
    const apply=document.createElement('button');apply.textContent='Use '+clock(best)
    apply.onclick=()=>{
      chosen=1
      const day=new Date(Date.parse(date.value+'T00:00Z')+Math.floor(best/1440)*86400000).toISOString().slice(0,10)
      chooseDeparture(best%1440,day)
    };out.append(apply)
  }
}
// The browser's coordinates are used only in memory, in the same local
// metre grid as build_map.py. The weather request stays fixed to the area.
function stopGPS(message='',restore=true){
  session++
  clearTimeout(expiry)
  if(watch!==null)navigator.geolocation.clearWatch(watch)
  watch=null
  if(restore && originalStart!==null && distance(P[originalStart],P[endpoints[1]])>=12)
    endpoints[0]=originalStart
  originalStart=null;fix=null;next=0
  $('locateLabel').textContent='Use my live location'
  $('locate').setAttribute('aria-pressed','false')
  $('locationStatus').textContent=message
  if(restore)compare()
}
function followGPS(position){
  const {latitude,longitude,accuracy}=position.coords
  const point=[(longitude-55.128)*100880,(25.088-latitude)*110780]
  if(!point.every(Number.isFinite)||!Number.isFinite(accuracy)||accuracy>85){
    $('locationStatus').textContent='Waiting for a more precise location. The current route is unchanged.'
    return
  }
  if(point[0]<0||point[0]>2118||point[1]<0||point[1]>1772)
    return stopGPS('Outside the Dubai Marina and JBR demo area. Choose a starting point below.')
  let id=-1, gap=85
  P.forEach((p,i)=>{const d=distance(point,p);if(d<gap){id=i;gap=d}})
  if(id<0)return stopGPS('No mapped path nearby. Pick a starting point below.')
  if(distance(P[id],P[endpoints[1]])<12)
    return stopGPS('You’re near the destination pin. Tracking stopped.',true)
  const changed=!fix || (id!==endpoints[0] && distance(point,P[endpoints[0]])>gap+5)
  fix={point,accuracy}
  clearTimeout(expiry)
  expiry=setTimeout(()=>stopGPS('Location updates stopped. Tap to try again.'),60000)
  if(changed)endpoints[0]=id
  next=1
  $('locateLabel').textContent='Stop live location'
  $('locationStatus').textContent='Blue dot · ±'+Math.ceil(accuracy)+' m. Route starts at a mapped point '+Math.round(distance(point,P[endpoints[0]]))+' m away.'
  if(changed)compare()
  else render()
}
$('locate').onclick=()=>{
  if(watch!==null)return stopGPS()
  if(!navigator.geolocation || window.isSecureContext===false)
    return stopGPS('Open this page over HTTPS or localhost in a browser with location access.')
  const token=++session
  originalStart=endpoints[0]
  $('locateLabel').textContent='Cancel location search'
  $('locate').setAttribute('aria-pressed','true')
  $('locationStatus').textContent='Allow location access to set your start. Your position stays on this device.'
  expiry=setTimeout(()=>stopGPS('Could not get a precise location. Try again or choose a start below.'),30000)
  try{
    watch=navigator.geolocation.watchPosition(
      position=>{if(token===session)followGPS(position)},
      error=>{
        if(token!==session)return
        stopGPS(error.code===1?'Location blocked. Allow location in browser settings or pick a start below.':
          'Location unavailable. Retry or choose a starting point below.')
      },
      {enableHighAccuracy:true,maximumAge:5000,timeout:20000})
  }catch{stopGPS('Location access is unavailable. Select a starting point below.')}
}
window.addEventListener('pagehide',()=>{if(watch!==null)stopGPS()})
syncClock(true);resize();window.onresize=resize
scheduleTick()
startWeather()
