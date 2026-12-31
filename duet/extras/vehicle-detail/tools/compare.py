import sys, json, numpy as np
sys.path.insert(0,'/home/user/mt'); import render
from PIL import Image, ImageDraw
# usage: compare.py out.jpg spec...   spec as in close.py; left = out-base (修改前), right = out-new (修改后)
dirs={'front34':(1,.45,1.25),'rear34':(-1,.5,-1.2),'side':(1,0.02,0),'top':(0.001,1,0.0005),'front':(0,.12,1),'low34':(1,-.3,1),'rear':(0,.15,-1),'under':(0.3,-1,0.2),'lowside':(1,-.15,.3)}
out=sys.argv[1]; specs=sys.argv[2:]; w,h=640,400
S=Image.new('RGB',(2*w,len(specs)*h),'white')
for i,sp in enumerate(specs):
    id,view,zoom,f=sp.split(':')
    for j,d in enumerate(['out-base','out-new']):
        s=json.load(open(f'{d}/summary.json'))[id]; mn=np.array(s['box'][0]); mx=np.array(s['box'][1])
        if f.startswith('@'): ctr=np.array([float(x) for x in f[1:].split(',')]); r=float(zoom)/2.25
        else:
            fr=np.array([float(x) for x in f.split(',')]); ctr=mn+(mx-mn)*fr; r=np.linalg.norm(mx-mn)/2/float(zoom)
        dv=np.array(dirs[view],float); dv/=np.linalg.norm(dv)
        im=render.render(d,id,ctr+dv*r*2.25,ctr,w,h,30); dr=ImageDraw.Draw(im)
        dr.rectangle((0,0,170,16),fill=(255,255,255)); dr.text((5,3),f"{id} {'before' if j==0 else 'after'} {s['tris']} tris",fill=(0,0,0))
        S.paste(im,(j*w,i*h))
S.save(out,quality=88)
