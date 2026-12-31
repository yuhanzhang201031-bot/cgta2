from PIL import Image,ImageDraw,ImageFilter
import numpy as np,random
R=random.Random(439); rng=np.random.default_rng(911)
def noise(n,s):
 ar=Image.fromarray(rng.integers(0,255,(s,s),dtype=np.uint8)).resize((n,n),Image.Resampling.BICUBIC);return np.array(ar)/255-.5
n=512
moss_noise=noise(n,13)*.45+noise(n,90)*.64+noise(n,340)*.54+noise(n,n)*.23
m=np.uint8(np.clip(np.array([87,99,47])[None,None,:]+moss_noise[:,:,None]*np.array([96,122,57]),0,255));im=Image.fromarray(m);d=ImageDraw.Draw(im,'RGBA')
for i in range(38000):
 x=R.randrange(n);y=R.randrange(n);v=R.choice([(168,169,84,125),(82,99,44,160),(45,53,20,170),(165,158,69,120)]);d.line((x,y,x+R.choice([-1,0,1]),y+R.choice([0,1,2])),v)
im.save('src/moss-detail.jpg',quality=93)
out=Image.new('RGB',(1024,1024));pal=[(123,77,45),(156,99,42),(117,85,47),(141,91,60)]
for q,base in enumerate(pal):
 v=noise(n,8)*.35+noise(n,29)*.23+noise(n,100)*.29+noise(n,n)*.22
 arr=np.uint8(np.clip(np.array(base)[None,None,:]+v[:,:,None]*np.array([94,86,83]),0,255));im=Image.fromarray(arr);d=ImageDraw.Draw(im,'RGBA')
 for t in range(8):
  cy=32+t*54;startX=n*.5
  for side in (-1,1):
   ey=cy+R.randint(43,70);ex=startX+side*R.randint(210,254)
   d.line([(startX,cy),(startX+side*48,cy+16),(startX+side*114,cy+41),(ex,ey)],(213,175,106,125),2)
   for j in range(2,8):
    xx=startX+side*24*j;yy=cy+7*j;d.line((xx,yy,xx+side*34,yy+30),(189,151,90,80),1)
 d.line((256,0,256,n),(208,172,114,170),2)
 for j in range(1300):
  x,y=R.randrange(n),R.randrange(n);rad=R.choices([1,2,3,5],[.5,.3,.14,.06])[0];d.ellipse((x,y,x+rad,y+rad),(70,48,29,R.randint(40,115)))
 out.paste(im,(q%2*n,q//2*n))
out.save('src/dead-leaves.jpg',quality=93)
