"""Check archived scene measurements against the finished HTML and gallery."""
from pathlib import Path
from collections import Counter
import sys,json,hashlib,math,itertools
import numpy as np
from PIL import Image
from build import assemble,sha
D=Path(sys.argv[1]);A=json.loads((D/'survey.json').read_text());B=A['buildings']
def gap(a,b):
 return math.hypot(max(0,a['l']-b['r'],b['l']-a['r']),max(0,a['t']-b['b'],b['t']-a['b']))
def rect(x,z,w,d):return dict(l=x-w/2,r=x+w/2,t=z-d/2,b=z+d/2)
def report(x):print(x,flush=True)
def H(x):return 4+max(0,218-max(108,x))*.015+max(0,-111-x)*.012+max(0,-210-x)*.034
gaps=[gap(a,b)for a,b in itertools.combinations(B,2)]
tree=[min(gap(a,rect(x,z,0,0))for a in B)-r*1.5 for x,z,r,y in A['plant']]
cars=[rect(x,z,w,d)for name,x,z,w,d in A['vehicles']]
road=[max(a['l']-v,v-a['r'])-r if k=='x'else max(a['t']-v,v-a['b'])-r for k,v,r in A['roads']for a in B]
data=dict(plots=len(A['plots']),main_envelope_sq_m=(626+616)*1100,registered_volumes=len(B),by_zone=Counter(t['zone'] for t in B),by_form=Counter(t['key']for t in B),trees=len(tree),shops=len(A['shops']),vehicles=len(cars),lod_faces=A['layers'],kit_instances={k:d['instances']for k,d in A['kits'].items()},shell_height_m=[min(t['h']for t in B),max(t['h']for t in B)])
dist=data['minimum_gaps_m']=dict(lots=min(gaps),shell_to_road=min(road),tree_to_shell=min(tree),vehicle_to_building=min(gap(a,b)for a in B for b in cars),between_vehicles=min(gap(a,b)for a,b in itertools.combinations(cars,2)))
report((data['by_zone'],dist))
deck=A['deck'];assert len(deck)==212
seams=[max(math.dist(a[0],b[3]),math.dist(a[1],b[2])) for a,b in zip(deck,deck[1:])]
piers=[abs(z-v)-r-1.155 for x,z,y in A['overpass'] for k,v,r in A['roads']if k=='z']
data['viaduct']=dict(piers=len(A['overpass']),joints=len(seams),joint_max_m=max(seams),min_cross_street_gap_m=min(piers),max_endpoint_error_m=max(abs(deck[0][3][1]-4),abs(deck[-1][0][1]-4)))
report(data['viaduct'])
def mesh(key):
 q=np.array(A['paving'][key]);return q.reshape(-1,4,3)[:,[[0,1,2],[0,2,3]]].reshape(-1,3,3)
def heights(f,x,z):
 a,b,c=f.transpose(1,0,2);u=b-a;v=c-a;w=[x,0,z]-a
 def cross(x,y):return x[:,0]*y[:,2]-x[:,2]*y[:,0]
 det=cross(u,v)
 with np.errstate(divide='ignore',invalid='ignore'):
  i=cross(w,v)/det;j=cross(u,w)/det
 ok=(i>=-1.e-6)&(j>=-1.e-6)&(i+j<=1.000001)&(np.abs(det)>1e-9)
 assert ok.any(),(x,z)
 return a[ok,1]+i[ok]*u[ok,1]+j[ok]*v[ok,1]
asphalt=mesh('asphalt_02');walk=mesh('walk')
ds=[]
for x,z,t in A['joints']:
 for dz in np.linspace(-t+.07,t-.07,17):
  h=heights(asphalt,x,z+dz);assert len(h)>=2,(x,z,dz)
  ds.append(max(np.ptp(h),max(abs(h-H(x)))))
curbs=[]
for i,j,l,t,r,b in A['plots']:
 for u in np.linspace(0,1,11):
  x=l+3+u*(r-l-6);z=t+3+u*(b-t-6)
  for p,q in [(l,z),(r,z),(x,t),(x,b)]:
   curb=heights(walk,p,q)[0]-heights(asphalt,p,q)[0]
   curbs.append(abs(curb-.15))
data['surface']=dict(road_points=len(ds),max_seam_m=max(ds),curb_checks=len(curbs),max_deviation_from_15cm_m=max(curbs),wheel_support_max_error_m=max(abs(h-(.165 if h>.1 else 0)) for name,x,z,h,_ in A['support']))
report(data['surface'])
assert max(ds+curbs)<1.e-5 and max(seams)<1.e-6 and min(piers)>4 and min(dist.values())>0
assert min(data['kit_instances'].values())>0
assert all(A['materialFaces'][k]>0 for k in ['PavingStones150','CorrugatedSteel009','Concrete034','Bricks089','asphalt_02','concrete_floor_worn_001'])
assert data['surface']['wheel_support_max_error_m']<1.e-5 and data['viaduct']['max_endpoint_error_m']<1.e-5
data['detailed_stores']=sum(int(q[-1])for q in A['shops'])
assert (D/'entry.json').is_file(),'Expected an entry.json receipt and the associated PNGs'
e=json.loads((D/'entry.json').read_text())
assert e['sha256']==sha(assemble()) and not e['errors']and e['requests']==['local']
images={};rec={}
for q in e['frames']:
 p=D/(q['name']+'.png');assert sha(p.read_bytes())==q['sha256']
 img=np.asarray(Image.open(p).convert('RGB'));assert list(img.shape[:2][::-1])==q['canvas'] and img.std()>18
 images[q['name']]=img;rec[q['name']]=q
assert len(images)==15 and sum(q['clean']for q in rec.values())==13
data['frames']={}
for k in range(7):
 frames=[q for q in rec.values() if q['clean']and q['index']==k]
 ref=frames[0];assert ref['tier']=='rich'and ref['canvas']==[1440,900]and len(frames)==(3 if k<3 else 1)
 T=data['frames'][str(k+1)]={}
 for q in frames:
  assert ref['eye']==q['eye'] and ref['projection']==q['projection']
  T[q['tier']]=dict(draw_calls=q['draws'],triangles=q['faces'])
  if q!=ref:
   err=np.abs(images[q['name']].astype(np.int16)-images[ref['name']]).max(2)
   T[q['tier']]['changed_pixels_12']=int((err>12).sum())
   assert (err>12).sum()>500 and ref['faces']>q['faces']
data['viewer_sha256']=e['sha256'];data['image_count']=len(images)
(D/'audit.json').write_text(json.dumps(data,indent=2,ensure_ascii=False)+'\n')
print('Finished',data['frames'])
