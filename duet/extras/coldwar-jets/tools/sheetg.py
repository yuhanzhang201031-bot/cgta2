import sys,json
from PIL import Image, ImageDraw
d,out,view,ids=sys.argv[1],sys.argv[2],sys.argv[3],sys.argv[4].split(',')
cols=5; tw,th=420,262
o=Image.new('RGB',(tw*cols,th*((len(ids)+cols-1)//cols)),(205,212,220)); dr=ImageDraw.Draw(o)
for i,k in enumerate(ids):
  im=Image.open(f'{d}/{k}-{view}.png').resize((tw,th)); x,y=(i%cols)*tw,(i//cols)*th; o.paste(im,(x,y)); dr.text((x+8,y+6),k,fill=(10,10,10))
o.save(out,quality=84)
