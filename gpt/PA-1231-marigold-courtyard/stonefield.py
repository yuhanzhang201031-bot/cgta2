from pathlib import Path
import json
import numpy as np
from scipy.spatial import Voronoi
from scipy.ndimage import gaussian_filter as gf
from PIL import Image
P=Path(__file__).resolve().parent;S=P/'sources';S.mkdir(exist_ok=True);rng=np.random.default_rng(106438)
# Original irregular visual flagstone field. Jittered Voronoi seeds produce non-parallel edge paths; polygon clipped to a tiny studio courtyard footprint.
left,right,bottom,top=-13.8,13.8,-12.9,5.1;step=.61
pts=[]
for j,y in enumerate(np.arange(bottom-3,top+3,step)):
 for i,x in enumerate(np.arange(left-3,right+3,step)):
  pts.append((x+(.22 if j%2 else -.11)+rng.uniform(-.245,.245),y+rng.uniform(-.26,.26)))
vor=Voronoi(pts)
def clip(poly,axis,s,b):
 if not poly:return []
 R=[]
 for i,x in enumerate(poly):
  y=poly[(i+1)%len(poly)]
  xi=(x[axis]-b)*s>=-1e-10;yi=(y[axis]-b)*s>=-1e-10
  if xi:R.append(x)
  if xi!=yi:
   t=(b-x[axis])/(y[axis]-x[axis]);R.append(tuple(x[k]+(y[k]-x[k])*t for k in range(2)))
 return R
rows=[]
for i,z in enumerate(vor.point_region):
 region=vor.regions[z]
 if not region or -1 in region:continue
 poly=[tuple(vor.vertices[x]) for x in region]
 for axis,s,b in [(0,1,left),(0,-1,right),(1,1,bottom),(1,-1,top)]:poly=clip(poly,axis,s,b)
 if len(poly)<3:continue
 a=sum(poly[j][0]*poly[(j+1)%len(poly)][1]-poly[(j+1)%len(poly)][0]*poly[j][1] for j in range(len(poly)))*.5
 if abs(a)<.018:continue
 if a<0:poly=poly[::-1]
 center=np.mean(poly,0)
 # narrow recessed mortar, variable edge irregularity and natural minor height change
 scale=rng.uniform(.94,.975);poly=[tuple(center+(np.array(p)-center)*scale) for p in poly]
 tilt=rng.uniform(-.012,.012,2);Z=rng.uniform(.004,.018)
 rows.append({'points':poly,'center':list(center),'z':float(Z),'tilt':list(tilt),'mat':int(rng.choice(5,p=[.28,.24,.22,.15,.11]))})
(P/'stones.json').write_text(json.dumps({'bounds':[left,right,bottom,top],'stones':rows},separators=(',',':')));print('irregular pavers',len(rows))
# Completely original mineral pore color textures; tiny low-contrast mottling/no photo sourcing.
N=768
def noise(s):
 x=gf(rng.normal(0,1,(N,N)),s,mode='wrap');return (x-x.mean())/(x.std()+1e-8)
large=noise(24);med=noise(4);small=noise(.8);grain=noise(.35);y,x=np.mgrid[:N,:N]
g=large*4.0+med*2.2+small*2+grain*2.2
weather=np.clip((large*.9+med*.35-1.12)*3,0,1)
for i,c in enumerate([[156,148,128],[139,130,114],[165,156,137],[132,130,121],[147,139,121]]):
 v=np.array(c)+g[:,:,None]*np.array([1,.92,.80])-weather[:,:,None]*np.array([6,5,3])
 Image.fromarray(np.clip(v,0,255).astype('uint8')).save(S/f'old-flagstone-{i}.jpg',quality=92)
height=med*.07+small*.027+grain*.011;dy,dx=np.gradient(height);n=np.stack([-dx*1.8,dy*1.8,np.ones_like(dx)],-1);n/=np.linalg.norm(n,axis=2,keepdims=True)
Image.fromarray(np.clip((n*.5+.5)*255,0,255).astype('uint8')).save(S/'flagstone-normal.png')
