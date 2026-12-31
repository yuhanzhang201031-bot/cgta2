"""Bake original, blended organic moss and scanned litter in texture space.
All imported data is from the three licensed source maps already recorded.
"""
from pathlib import Path
from PIL import Image,ImageFilter,ImageDraw
import numpy as np, random
p=Path(__file__).resolve().parent/'src'
W,H=2560,1792
rng=np.random.default_rng(88129)
X,Y=np.meshgrid(np.linspace(-2,2,W,dtype=np.float32),np.linspace(1.4,-1.4,H,dtype=np.float32))
def n(nx,ny=None):
 ny=ny or round(nx*H/W)
 return np.asarray(Image.fromarray(rng.integers(0,256,(ny,nx),dtype=np.uint8)).resize((W,H),Image.Resampling.BICUBIC),dtype=np.float32)/255-.5
warpX=n(17)*.22+n(51)*.075;warpY=n(19)*.17+n(47)*.065
field=np.zeros((H,W),dtype=np.float32)
clusters=[(-.93,.50,.28,.18),(-.44,-.21,.22,.17),(-.60,-.33,.20,.12),(.32,.45,.24,.20),(1.13,-.25,.27,.155),(-1.42,-.72,.27,.23),(-.25,-.03,.1,.04)]
for x,y,rx,ry in clusters:
 d=np.sqrt(((X+warpX-x)/rx)**2+((Y+warpY-y)/ry)**2)
 field=np.maximum(field,np.exp(-d*d*.95))
fnoise=n(48)*.16+n(120)*.11+n(310)*.08+n(800)*.06
a=np.clip((field + fnoise - .23)/.4,0,1);a=a*a*(3-2*a);a*=np.clip(.88+n(160)*.34+n(600)*.23,0,1)
mask=(a*255).astype(np.uint8);Image.fromarray(mask).save(p/'moss-mask.png')
def scan(k):
 ar=np.asarray(Image.open(p/(k+'.jpg')).convert('RGB'),dtype=np.float32)/255
 xx=((X*.83+.136)%1*ar.shape[1]).astype(int);yy=((1-(Y*.83+.257)%1)%1*ar.shape[0]).astype(int)
 return ar[yy,xx]
scan_d=scan('Diffuse');scan_n=scan('nor_gl')*2-1;scan_r=scan('Rough')[:,:,0]
noise=n(53)*.41+n(172)*.49+n(597)*.46+n(1305)*.3
# Green and yellow-green glints with dark humic dirt. Retain scan detail within all blends.
origlum=scan_d@np.array([.3,.58,.12]);moss=np.array([.31,.37,.14])[None,None,:]+(noise*.43+(origlum-.46)*.25)[:,:,None]*np.array([.86,1,.60])
# organic broken highlights, with non-uniform dry brown tips
dry=np.clip(n(95)+n(241)*.3-.18,0,1)
moss+=dry[:,:,None]*np.array([.17,.075,-.015])
# Tiny decomposing moss shoots in a dense non-directional mosaic.
gr=random.Random(887);tw=640;tile=Image.new('RGB',(tw,tw),(73,90,34));draw=ImageDraw.Draw(tile)
for i in range(47000):
 xx=gr.randrange(tw);yy=gr.randrange(tw);w=gr.randint(1,5);h=gr.randint(1,5);col=gr.choice([(43,56,25),(66,81,33),(94,103,45),(112,123,53),(83,101,41),(128,133,65),(48,64,25)])
 draw.ellipse((xx,yy,xx+w,yy+h),fill=col)
 if i%3==0:draw.line((xx,yy+1,xx+w,yy),fill=(gr.randrange(100,152),gr.randrange(121,154),gr.randrange(42,71)))
tar=np.asarray(tile,dtype=np.float32)/255.;tx=((X*2.7+warpX*.3)%1*tw).astype(int);ty=((Y*2.7+warpY*.3)%1*tw).astype(int);details=tar[ty,tx]
moss=moss*.73+details*.51-(.09+np.maximum(0,.25-a)*.02)[:,:,None]
soil=scan_d*(.76+n(13)[:,:,None]*.19)+np.array([.025,.006,-.016])
color=soil*(1-a[:,:,None])+moss*a[:,:,None]
# micro slope roughness, visually coherent not circular exposed polka dots
height=n(73)*.14+n(201)*.19+n(809)*.18+n(1500)*.17+(a*.15)+(details.mean(-1)-.3)*.32*a
dy,dx=np.gradient(height);nm=np.stack((-dx*3.9,dy*3.9,np.full_like(a,.92)),axis=-1);nm/=np.linalg.norm(nm,axis=-1,keepdims=True)
bn=scan_n*(1-a[:,:,None])+nm*a[:,:,None];bn/=np.maximum(np.linalg.norm(bn,axis=-1,keepdims=True),.0001)
r=scan_r*(1-a)+(.82+noise*.15)*a
def save(name,ar):
 im=Image.fromarray(np.clip(ar*255,0,255).astype(np.uint8));quality=91 if name=='ground-color' else 86
 if name=='ground-rough':im.thumbnail((900,630),Image.Resampling.LANCZOS)
 if name=='ground-normal':im.thumbnail((1536,1076),Image.Resampling.LANCZOS)
 im.save(p/(name+'.jpg'),quality=quality,subsampling=0)
save('ground-color',color);save('ground-normal',bn*.5+.5);save('ground-rough',r)
# leaf atlas: darken and hue vary all 4 cells, fine vein detail remains from first version
im=np.asarray(Image.open(p/'dead-leaves.jpg').convert('RGB'),dtype=np.float32);im*=np.array([.79,.81,.75]);im=np.clip(im,0,255).astype(np.uint8);Image.fromarray(im).save(p/'fallenLeaf-v2.jpg',quality=94,subsampling=0)
