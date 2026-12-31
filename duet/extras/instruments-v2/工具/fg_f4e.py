import sys, math, numpy as np
sys.path.insert(0, '/home/user/w2/tools')
from fgmodel import load_model
from glrender import GL
R='/home/claude/fgmembers/f4e-dl/f4e'
props={}
meshes=load_model(R+'/Models/F4E.xml',R,props,skip=('Pilot','pilot'))
print(len(meshes),'meshes',sum(len(m.pos) for m in meshes)//3,'tris')
items=[dict(pos=m.pos,nrm=m.nrm,uv=m.uv,tex=m.tex,col=m.color,emis=m.emis,spec=float(np.mean(m.spec)),shi=m.shi,alpha=1-m.trans,flipV=True) for m in meshes]
g=GL(1280,720)
eye=np.array([float(sys.argv[1]) if len(sys.argv)>1 else -4.25,0,float(sys.argv[2]) if len(sys.argv)>2 else 0.65])
for name,pitch in [('front',-14),('down',-30)]:
  p=math.radians(pitch); f=np.array([-math.cos(p),0,math.sin(p)])
  img=g.render(items,eye,f,(0,0,1),62,horizon_pitch=-pitch,light=(.55,-.35,.75))
  img.save(f'/home/user/w2/fg-f4e-{name}.png')
