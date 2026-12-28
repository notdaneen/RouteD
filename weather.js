// One forecast point for the whole Marina. No user location or route is sent.
const forecastURL='https://api.open-meteo.com/v1/forecast?latitude=25.08&longitude=55.138&hourly=uv_index,temperature_2m,apparent_temperature,relative_humidity_2m&timezone=Asia%2FDubai&forecast_days=7'
const cacheName='routeD.weather.v3'
let forecastData,loadingWeather=false,offlineWeather=false
function dubaiNow(ms=Date.now()){
  const d=new Date(ms+14400000)
  return {day:d.toISOString().slice(0,10),minute:d.getUTCHours()*60+d.getUTCMinutes()}
}
function interpolate(day,m,key='uv_index'){
  if(!forecastData)return null
  const h=forecastData.hourly
  const k=h.time.indexOf(day+'T00:00')
  if(k<0)return null
  const i=k+Math.floor(m/60),a=h[key][i],b=h[key][i+1],f=(m%60)/60
  if(!Number.isFinite(a)|| (f && !Number.isFinite(b)))return null
  return f?a+(b-a)*f:a
}
function weatherAt(day,m){
  const uv=interpolate(day,m)
  const fmt=(key,unit)=>{
    const value=interpolate(day,m,key)
    return value===null?'—':Math.round(value)+unit
  }
  return {uv, index:uv===null?'—':uv.toFixed(1),temp:fmt('temperature_2m','°C'),
    feels:fmt('apparent_temperature','°C'),rh:fmt('relative_humidity_2m','%')}
}
function details(v){
  return v.temp+'  ·  Feels like '+v.feels+'  ·  '+v.rh+' humidity'
}
// A constant scale makes it possible to compare forecast hours at a glance.
const uvColors=['#289f71','#50b773','#91c659','#e5cd39','#f6bd28','#ff9f20',
  '#ff812c','#f4603d','#e83e57','#d83272','#b53598','#8838c7']
function uvDots(value){
  if(!Number.isFinite(value))return ''
  const selected=Math.max(0,Math.min(11,Math.round(value)))
  return uvColors.map((color,i)=>
    '<span class="uv-dot'+(i===selected?' selected':'')+'" style="--tone:'+color+'"></span>'
  ).join('')
}
function showWeather(){
  const now=dubaiNow(),current=weatherAt(now.day,now.minute)
  const day=date.value||dubaiNow().day,m=+time.value,v=weatherAt(day,m)
  const absent=loadingWeather?'Loading forecast…':!forecastData?'Forecast unavailable · open to retry':'No forecast for this date or hour'
  const cached=offlineWeather&&forecastData
  $('uvNow').textContent='☀ UV '+(cached?'saved ': 'now ')+current.index
  $('when').textContent=clock(m)
  $('uv').textContent='UV index '+v.index
  $('scale').innerHTML=uvDots(v.uv)
  $('conditions').textContent=v.uv===null?absent:details(v)
  $('notice').textContent=cached?'Saved forecast · Open-Meteo':v.uv!==null?'Open-Meteo · Dubai Marina':''
  document.querySelectorAll('.routeUV').forEach((line,i)=>{
    const end=weatherAt(day,m+routes[i].minutes)
    line.textContent=v.uv===null||end.uv===null?'':'UV index   '+v.index+' → '+end.index+'  ·  arrive '+clock(Math.round(m+routes[i].minutes))+(Math.round(m+routes[i].minutes)>=1440?' (+1 day)':'')
  })
  $('current').textContent='Now · '+clock(now.minute)+' Dubai'+(cached?' (saved forecast)':'')+' — '+(current.uv===null?absent:'UV '+current.index+' · '+details(current))
  $('dayLabel').textContent=new Date(day+'T00:00Z').toLocaleDateString('en-GB',{timeZone:'UTC',weekday:'short',day:'numeric',month:'short',year:'numeric'})
  const hours=$('hours')
  hours.replaceChildren()
  for(let hour=0;hour<24;hour++){
    const a=weatherAt(day,hour*60)
    if(a.uv===null)continue
    const btn=document.createElement('button')
    btn.innerHTML='<span>'+clock(hour*60)+'</span><span class="mini-scale" aria-hidden="true">'+uvDots(a.uv)+'</span><b>UV '+a.index+'</b><span>'+a.temp+'</span>'
    btn.setAttribute('aria-pressed',m===hour*60)
    btn.onclick=()=>{chooseDeparture(hour*60);$('forecast').close()}
    hours.append(btn)
  }
  $('dayNote').textContent=hours.childElementCount?'Pick an hour to change your departure.':absent
  $('retry').disabled=loadingWeather
  const last=forecastData&&dubaiNow(forecastData.at)
  $('stamp').textContent=last?(cached?'Offline copy':'Downloaded')+' · '+last.day+' '+clock(last.minute)+' Dubai time':''
}
function validData(h){
  return ['time','temperature_2m','apparent_temperature','relative_humidity_2m','uv_index'].every(k=>Array.isArray(h?.[k])&&h[k].length===h.time.length)&&h.time.length>0&&h.uv_index.some(Number.isFinite)
}
async function refreshWeather(){
  if(loadingWeather)return
  loadingWeather=true
  showWeather()
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000)
  try{
    const res=await fetch(forecastURL,{signal:controller.signal,cache:'no-store'})
    if(!res.ok)throw Error('Forecast unavailable')
    const {hourly}=await res.json()
    if(!validData(hourly))throw Error('Missing forecast data')
    forecastData={hourly,at:Date.now()};offlineWeather=false
    try{localStorage.setItem(cacheName,JSON.stringify(forecastData))}catch{}
  }catch{
    offlineWeather=true
    if(forecastData&&Date.now()-forecastData.at>21600000)forecastData=null
  }finally{
    clearTimeout(timer);loadingWeather=false;showWeather()
  }
}
function startWeather(){
  try{
    const saved=JSON.parse(localStorage.getItem(cacheName))
    if(validData(saved?.hourly)&&Date.now()-saved.at<21600000){forecastData=saved;offlineWeather=true}
  }catch{}
  $('weather').onclick=$('uvNow').onclick=()=>$('forecast').showModal()
  $('retry').onclick=refreshWeather
  $('today').onclick=()=>{chooseDeparture(+time.value,dubaiNow().day)}
  refreshWeather()
  setInterval(()=>{if(!document.hidden&&!$('forecast').open)showWeather()},60000)
  setInterval(()=>{if(!document.hidden)refreshWeather()},900000)
  window.addEventListener('online',refreshWeather)
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden&&(!forecastData||Date.now()-forecastData.at>900000))refreshWeather()
  })
}
