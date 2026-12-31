import sys, math, numpy as np
sys.path.insert(0, '/home/user/w2/tools')
from fgmodel import load_model
from glrender import GL
R='/home/claude/fgmembers/mig-21bis'
props={'instrumentation/airspeed-indicator/indicated-speed-kt':330,'instrumentation/altimeter/indicated-altitude-ft':9800,
 'orientation/pitch-deg':4,'orientation/roll-deg':20,'instrumentation/attitude-indicator/indicated-pitch-deg':4,'instrumentation/attitude-indicator/indicated-roll-deg':20}
meshes=load_model(R+'/Models/Cockpit.xml',R,props,skip=('Pilot',))
print(len(meshes),'meshes',sum(len(m.pos) for m in meshes)//3,'tris')
items=[dict(pos=m.pos,nrm=m.nrm,uv=m.uv,tex=m.tex,col=m.color,emis=m.emis,spec=float(np.mean(m.spec)),shi=m.shi,alpha=1-m.trans,flipV=True) for m in meshes]
g=GL(1280,720)
eye=np.array([-3.30,0,1.08])
for name,pitch in [('front',-14),('down',-30)]:
  p=math.radians(pitch); f=np.array([-math.cos(p),0,math.sin(p)])
  img=g.render(items,eye,f,(0,0,1),62,horizon_pitch=-pitch)
  img.save(f'/home/user/w2/fg-mig21-{name}.png')
