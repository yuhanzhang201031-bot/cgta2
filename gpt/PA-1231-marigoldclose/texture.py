from pathlib import Path
from PIL import Image
import numpy as np
from scipy.ndimage import gaussian_filter as gf
P=Path(__file__).parent/'sources';N=1024;rng=np.random.default_rng(97039);y,x=np.mgrid[:N,:N]
def noise(s):
 a=gf(rng.normal(0,1,(N,N)),s,mode='wrap');return (a-a.mean())/(a.std()+1e-8)
broad=noise(26);medium=noise(7);small=noise(1.1);grain=noise(.36)
def save(a,name):
 Image.fromarray(np.clip(a,0,255).astype('uint8')).save(P/name,quality=94)
def normal(h,name):
 dy,dx=np.gradient(h);n=np.stack([-dx*1.6,dy*1.6,np.ones_like(dx)],-1);n/=np.linalg.norm(n,axis=2,keepdims=True);Image.fromarray(np.clip((n*.5+.5)*255,0,255).astype('uint8')).save(P/name)
# Sparse irregular paint wear reveals brown/lime underlying plaster, some tiny brick courses.
mx=(x+(y//57%2)*54)%110;my=y%57;brick=(mx>3)&(mx<107)&(my>2)&(my<55)
patch=gf(np.clip((broad*.82+medium*.36-1.24)*4,0,1),.8,mode='wrap')
t=broad*3+medium*2.0+small*1.5+grain*1.9
for name,base,under in [('ochre-plaster.jpg',[196,157,107],[160,129,96]),('ivory-plaster.jpg',[217,203,178],[165,146,118]),('sage-plaster.jpg',[159,181,161],[146,146,122])]:
 substrate=np.array(under)+np.where(brick,8.,-5.)[:,:,None]+t[:,:,None]*.65
 save((1-patch[:,:,None])*(np.array(base)+t[:,:,None])+patch[:,:,None]*substrate,name)
normal((1-patch)*(.5+small*.035)+patch*(.19+gf(brick.astype(float),.65)*.12), 'plaster-normal.png')
# Weathered limestone plinth, regular staggered joint with slightly chipped edge and mineral change.
xx=(x+(y//128%2)*128)%256;yy=y%128;cat=(xx>2)&(xx<253)&(yy>2)&(yy<125);tone=rng.normal(0,6,(8,4))[y//128,((x+y//128%2*128)//256)%4]+t
save(np.where(cat[:,:,None],np.array([173,159,137])+tone[:,:,None],np.array([125,119,105])+t[:,:,None]*.4),'limestone.jpg')
# Traditional warm timber slight vertical grain not a photo window.
wood=noise(8)+np.sin(x*.095+medium*.25)*.4;save(np.array([112,89,66])+(wood*10+small*2+grain*3)[:,:,None]*[1,.86,.64],'worn-wood.jpg')
# Tileable narrow mineral streak weathering across terracotta tiles.
save(np.array([144,87,63])+(broad*8+medium*4+grain*1.8)[:,:,None]*[1,.83,.68],'roof-clay.jpg')
