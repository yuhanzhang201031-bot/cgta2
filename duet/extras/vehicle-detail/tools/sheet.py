import sys, json
from PIL import Image, ImageDraw
sys.path.insert(0,'/home/user/mt'); import render
d=sys.argv[1]; view=sys.argv[2]; out=sys.argv[3]; ids=sys.argv[4:]; cols=4; w,h=480,300
S=Image.new('RGB',(cols*w,((len(ids)+cols-1)//cols)*h),'white')
for i,id in enumerate(ids):
    im=render.autoview(d,id,view,w,h); dr=ImageDraw.Draw(im); dr.text((6,4),id,fill=(0,0,0)); S.paste(im,((i%cols)*w,(i//cols)*h))
S.save(out,quality=88)
