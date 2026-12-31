# 3-view sheet (near-orthographic): rows = ids, cols = side, top, front
import sys, json, numpy as np
sys.path.insert(0,'/home/user/mt'); import render
from PIL import Image, ImageDraw
d=sys.argv[1]; out=sys.argv[2]; ids=sys.argv[3:]; w,h=620,380
S=Image.new('RGB',(3*w,len(ids)*h),'white')
for i,id in enumerate(ids):
    s=json.load(open(f'{d}/summary.json'))[id]; mn=np.array(s['box'][0]); mx=np.array(s['box'][1])
    ctr=np.array([0,(mn[1]+mx[1])/2,(mn[2]+mx[2])/2]); L=max(mx[2]-mn[2],mx[0]-mn[0])
    for j,dv in enumerate([(1,0,0),(0,1,0),(0,0,1)]):
        dv=np.array(dv,float); dist=L*60; fov=np.degrees(2*np.arctan(L*0.53*h/w/dist))
        im=render.render(d,id,ctr+dv*dist,ctr,w,h,fov); ImageDraw.Draw(im).text((5,3),f"{id} {['side','top','front'][j]}",fill=(0,0,0)); S.paste(im,(j*w,i*h))
S.save(out,quality=88)
