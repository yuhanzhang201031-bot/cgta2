# before/after side + 3/4 views, near-orthographic side
import sys, json, numpy as np
sys.path.insert(0,'/home/user/mt'); import render
from PIL import Image, ImageDraw
out=sys.argv[1]; ids=sys.argv[2:]; w,h=int(__import__('os').environ.get('W','620')),int(__import__('os').environ.get('H','300'))
S=Image.new('RGB',(2*w,len(ids)*2*h),'white')
for i,id in enumerate(ids):
    for j,d in enumerate(['out-base','out-new']):
        s=json.load(open(f'{d}/summary.json'))[id]; mn=np.array(s['box'][0]); mx=np.array(s['box'][1])
        L=mx[2]-mn[2]; ctr=np.array([0,(mn[1]+mx[1])/2,(mn[2]+mx[2])/2])
        for k,dv in enumerate([(1,0.0,0),(1,.35,.9)]):
            dv=np.array(dv,float); dv/=np.linalg.norm(dv); dist=L*(60 if k==0 else 1.25); fov=np.degrees(2*np.arctan(L*0.53*h/w/dist)) if k==0 else 32
            im=render.render(d,id,ctr+dv*dist,ctr,w,h,fov); ImageDraw.Draw(im).text((5,3),f"{id} {'before' if j==0 else 'after'}",fill=(0,0,0)); S.paste(im,(j*w,(2*i+k)*h))
S.save(out,quality=88)
