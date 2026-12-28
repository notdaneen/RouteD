"""Optional regeneration from an OSM API map response. Run from the project folder."""
import sys
if len(sys.argv)!=2:
    raise SystemExit("Pass a local OSM map JSON file as the only argument. See README.md.")
import json,collections,math,re
es=json.load(open(sys.argv[1]))['elements']
N={e['id']:[round((e['lon']-55.128)*100880,1),round((25.088-e['lat'])*110780,1)] for e in es if e['type']=='node'}
ways=[(e['nodes'],e.get('tags',{})) for e in es if e['type']=='way']
g=collections.defaultdict(set)
for ns,t in ways:
 if t.get('highway')in ('footway','pedestrian','path','steps','residential','unclassified') and t.get('access')not in ('no','private','customers') and t.get('foot')!='no' and not t.get('area'):
  for a,b in zip(ns,ns[1:]):
   if all(0<x<2118 and 0<y<1772 for x,y in (N[a],N[b])): g[a].add(b);g[b].add(a)
left=set(g); cc=[]
while left:
 q=[left.pop()]
 for i in q:
  for j in g[i]&left:left.remove(j);q.append(j)
 cc.append(q)
ids=sorted(max(cc,key=len))
P=[N[i] for i in ids]
idx={i:j for j,i in enumerate(ids)}
E=[[idx[i],idx[j]] for i in ids for j in sorted(g[i]) if i<j]
B=[];R=[];W=[];parks=[];co=[]
for ns,t in ways:
 p=[N[i] for i in ns]
 if 'building'in t and len(p)>3:
  def num(k):
   m=re.match(r'[0-9.]+',t.get(k,''))
   return float(m[0]) if m else 0
  h=num('height');l=num('building:levels')
  B.append([round(h or l*3.2 or 0,1),1 if h else 2 if l else 0,p])
 if t.get('natural')=='coastline':co.append(p)
 if t.get('natural')=='water':W.append(p)
 if t.get('leisure')=='park' or t.get('landuse')=='grass':parks.append(p)
 if t.get('highway') in ('primary','secondary','residential','service','motorway','unclassified','primary_link','secondary_link','motorway_link'):
  R.append([{'primary':12,'secondary':10,'motorway':16,'service':4}.get(t['highway'],6),p])
W.extend([co[0]+co[1]+co[3],co[2]+[[-500,-500]]])
places={'JBR 2 · Tram':[426,1567],'JBR 1 · Tram':[1033,915],'Hilton Jumeirah':[580,990],'The Beach · JBR':[350,1250],'Marina Mall · Promenade':[1194,1135],'Pier 7':[1100,1300],'Dubai Marina · Tram':[1930,780],'Grosvenor House':[1559,288],'Sofitel JBR':[388,1405],'Marina Mall · Tram area':[1417,1296]}
L={k:min(range(len(P)),key=lambda i:math.dist(a,P[i])) for k,a in places.items()}
print(len(E),collections.Counter(b[1] for b in B),max(b[0] for b in B))
open('map.js','w').write('// OpenStreetMap contributors, ODbL 1.0. See README.md\nconst city='+json.dumps(dict(P=P,E=E,B=B,R=R,W=W,parks=parks,L=L),separators=(',',':'))+';')
