import sys, json, numpy as np
sys.path.insert(0,'/home/user/mt'); import render
from PIL import Image, ImageDraw
# usage: close.py dir out.jpg id:view:zoom:fx,fy,fz ...   (f = fraction of box)
d=sys.argv[1]; out=sys.argv[2]; specs=sys.argv[3:]; w,h=640,400; cols=3
S=Image.new('RGB',(cols*w,((len(specs)+cols-1)//cols)*h),'white')
dirs={'front34':(1,.45,1.25),'rear34':(-1,.5,-1.2),'side':(1,0.02,0),'top':(0.001,1,0.0005),'front':(0,.12,1),'low34':(1,-.3,1),'rear':(0,.15,-1),'under':(0.3,-1,0.2),'lowside':(1,-.15,.3)}
for i,sp in enumerate(specs):
    id,view,zoom,f=sp.split(':'); s=json.load(open(f'{d}/summary.json'))[id]; mn=np.array(s['box'][0]); mx=np.array(s['box'][1])
    if f.startswith('@'): ctr=np.array([float(x) for x in f[1:].split(',')]); r=float(zoom)/2.25
    else: fr=np.array([float(x) for x in f.split(',')]); ctr=mn+(mx-mn)*fr; r=np.linalg.norm(mx-mn)/2/float(zoom)
    dv=np.array(dirs[view],float); dv/=np.linalg.norm(dv)
    im=render.render(d,id,ctr+dv*r*2.25,ctr,w,h,30); ImageDraw.Draw(im).text((6,4),sp,fill=(0,0,0)); S.paste(im,((i%cols)*w,(i//cols)*h))
S.save(out,quality=88)
