import sys, json, math, numpy as np
sys.path.insert(0,'/home/user/w2/tools')
from glrender import GL
from PIL import Image
D=sys.argv[1]; id_=sys.argv[2]; out=sys.argv[3]
J=json.load(open(f'{D}/{id_}.json')); B=np.fromfile(f'{D}/{id_}.bin','f4').reshape(-1,11)
items=[]
for m in sorted(J['meshes'],key=lambda m:m.get('order',0)):
  a=B[m['off']//44:m['off']//44+m['n']]
  it=dict(pos=a[:,0:3],nrm=a[:,3:6],uv=a[:,6:8],colv=a[:,8:11],col=m['col'],emis=m['emis'],alpha=m['alpha'],additive=m['additive'],blend=m['blend'],unlit=m['unlit'],
     spec=.5*(1-m['rough'])+.05,shi=10+60*(1-m['rough']),flipV=True,cull=None if m.get('name','').startswith('gallery-glass') else {0:'back',1:'front'}.get(m.get('side',0)),emisTex=m.get('emisTex',False),envr=m.get('envr',0))
  if m['tex']: it['tex']=Image.open(f"{D}/{m['tex']}").convert('RGBA')
  items.append(it)
g=GL(1280,720)
eye=np.array(J['eye'])
for name,pitch in [('front',-14),('down',-30)]:
  p=math.radians(pitch); f=np.array([0,math.sin(p),math.cos(p)])
  g.render(items,eye,f,(0,1,0),62,horizon_pitch=-pitch,light=(-.35,.75,-.55)).save(f'{out}-{name}.png')
