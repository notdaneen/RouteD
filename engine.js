// Local coordinates in metres, east right and south down.
const {P,E,B,R,W,parks,L}=city, speed=75, rad=Math.PI/180
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const graph=P.map(()=>[])
const lengths=E.map(([a,b],e)=>{
  graph[a].push([b,e]);graph[b].push([a,e])
  return distance(P[a],P[b])
})
// Approximate solar vector from fractional year, equation of time and declination.
// Dubai is UTC+4, longitude 55.138 E. No daylight saving.
function sun(date,time){
  const year=+date.slice(0,4), day=(Date.parse(date+'T00:00:00Z')-Date.UTC(year,0,1))/86400000
  const g=2*Math.PI*(day+time/1440-.5)/((Date.UTC(year+1,0,1)-Date.UTC(year,0,1))/86400000)
  const c=Math.cos,s=Math.sin
  const eq=229.18*(.000075+.001868*c(g)-.032077*s(g)-.014615*c(2*g)-.040849*s(2*g))
  const d=.006918-.399912*c(g)+.070257*s(g)-.006758*c(2*g)+.000907*s(2*g)-.002697*c(3*g)+.00148*s(3*g)
  const h=((time+eq+4*55.138-240)/4-180)*rad, lat=25.08*rad
  const up=s(lat)*s(d)+c(lat)*c(d)*c(h)
  return {x:c(d)*s(h)/up,y:(c(lat)*s(d)-s(lat)*c(d)*c(h))/up,alt:Math.asin(up)/rad}
}
function trace(ctx,p,x=0,y=0){
  ctx.moveTo(p[0][0]+x,p[0][1]+y)
  for(let i=1;i<p.length;i++)ctx.lineTo(p[i][0]+x,p[i][1]+y)
}
// Sweep the roof and each wall to form the projected silhouette.
const cache=new Map()
function shade(date,t){
  const m=Math.round(t/5)*5,key=date+'-'+m
  if(cache.has(key))return cache.get(key)
  const canvas=document.createElement('canvas');canvas.width=1060;canvas.height=887
  const ctx=canvas.getContext('2d',{willReadFrequently:true}),v=sun(date,m)
  ctx.scale(.5,.5);ctx.fillStyle='#305067'
  if(v.alt>0)for(const [height,,p] of B){
    if(!height)continue
    const dx=v.x*height,dy=v.y*height
    ctx.beginPath();trace(ctx,p,dx,dy);ctx.fill()
    for(let j=1;j<p.length;j++){
      const [x,y]=p[j-1],[u,w]=p[j]
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,w);ctx.lineTo(u+dx,w+dy);ctx.lineTo(x+dx,y+dy);ctx.fill()
    }
  }
  const pixels=ctx.getImageData(0,0,1060,887).data
  const samples=[]
  const cover=E.map(([a,b],i)=>{
    const n=Math.max(1,Math.ceil(lengths[i]/3))
    let count=0
    const flags=samples[i]=new Uint8Array(n)
    for(let k=0;k<n;k++){
      const f=(k+.5)/n
      const [x,y]=P[a].map((u,j)=>Math.floor((u+(P[b][j]-u)*f)/2))
      if(pixels[4*(1060*y+x)+3]>127){count++;flags[k]=1}
    }
    return count/n
  })
  const result={canvas,cover,samples,day:v.alt>0}
  if(cache.size>=18)cache.delete(cache.keys().next().value)
  cache.set(key,result)
  return result
}
// Dijkstra with a binary min heap. Edge costs are fixed for each pass.
function search(start,cost){
  const dist=P.map(()=>Infinity),prev=[],heap=[[0,start]]
  dist[start]=0
  while(heap.length){
    const [d,i]=heap[0],last=heap.pop()
    if(heap.length){
      let k=0
      while(2*k+1<heap.length){
        let j=2*k+1
        if(heap[j+1]?.[0]<heap[j][0])j++
        if(heap[j][0]>=last[0])break
        heap[k]=heap[j];k=j
      }
      heap[k]=last
    }
    if(d!==dist[i])continue
    for(const [j,e] of graph[i]){
      const value=d+cost[e]
      if(value>=dist[j])continue
      dist[j]=value;prev[j]=[i,e]
      let k=heap.length
      while(k && heap[(k-1)>>1][0]>value){
        heap[k]=heap[(k-1)>>1];k=(k-1)>>1
      }
      heap[k]=[value,j]
    }
  }
  return {dist,prev}
}
function plan(a,b,date,t,extra=5){
  const fast=search(a,lengths)
  const masks=new Map()
  function at(m){
    const k=Math.round(m/5)
    if(!masks.has(k))masks.set(k,shade(date,k*5))
    return masks.get(k)
  }
  function score({prev}){
    const path=[b],edges=[]
    while(path[0]!==a){
      const [j,e]=prev[path[0]]
      edges.unshift(e);path.unshift(j)
    }
    const spans=[]
    let index=0
    let metres=0,exposed=0,shaded=0
    for(const e of edges){
      const mask=at(t+(metres+lengths[e]/2)/speed)
      if(mask.day){
        exposed+=lengths[e]*(1-mask.cover[e]);shaded+=lengths[e]*mask.cover[e]
      }
      // Store exposure intervals in walking order, including reversed segments.
      const flags=mask.samples[e], forward=E[e][0]===path[index++]
      for(let k=0;k<flags.length;k++){
        const kind=!mask.day?'night':flags[forward?k:flags.length-1-k]?'shade':'sun'
        const start=metres+lengths[e]*k/flags.length
        const end=metres+lengths[e]*(k+1)/flags.length
        if(spans.at(-1)?.kind===kind)spans.at(-1).end=end
        else spans.push({kind,start,end})
      }
      metres+=lengths[e]
    }
    return {path,spans,metres,minutes:metres/speed,exposed:exposed/speed,pct:100*shaded/metres}
  }
  const direct=score(fast)
  if(!extra)return [direct,direct]
  let best=direct
  // Approximate arrival times to generate alternatives, then rescore their own timelines.
  const penalty=E.map(([u,v],i)=>{
    const d=Math.min(fast.dist[u],fast.dist[v])+lengths[i]/2
    if(d>direct.metres+extra*speed)return 1
    const mask=at(t+d/speed)
    return mask.day?1-mask.cover[i]:0
  })
  for(const weight of [.1,.25,.6,1,2,4,6,12,24]){
    const route=score(search(a,lengths.map((l,i)=>l*(1+weight*penalty[i]))))
    if(route.minutes<=direct.minutes+extra && route.exposed<best.exposed-.001)best=route
  }
  return [direct,best]
}

// Locate a stretch at its exact distance along the selected polyline.
function stretch(route,span){
  const points=[]
  let m=0
  for(let k=1;k<route.path.length;k++){
    const a=P[route.path[k-1]],b=P[route.path[k]],l=distance(a,b)
    if(l && m+l>span.start && m<span.end){
      for(const f of [Math.max(0,(span.start-m)/l),Math.min(1,(span.end-m)/l)]){
        points.push(a.map((u,j)=>u+(b[j]-u)*f))
      }
    }
    m+=l
  }
  return points
}
