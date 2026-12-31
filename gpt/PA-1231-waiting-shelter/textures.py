"""Original small seamless decorative material textures and fictional sign art."""
from pathlib import Path
import numpy as np
from scipy.ndimage import gaussian_filter
from PIL import Image,ImageDraw,ImageFont
R=Path(__file__).resolve().parent;T=R/'texture';T.mkdir(exist_ok=True)
rng=np.random.default_rng(851);N=512
def noise(s):
 x=gaussian_filter(rng.normal(0,1,(N,N)),s,mode='wrap');return x/(x.std()+.0001)
def col(n,base,a):
 x=np.clip(np.array(base)[None,None,:]+a[:,:,None],0,255).astype('uint8');Image.fromarray(x,'RGB').save(T/n,quality=93,subsampling=0)
fine=noise(.6);coarse=noise(6);slow=noise(30)
col('porcelain-stone.jpg',[184,181,165],fine*2.8+coarse*4+slow*2)
col('charcoal-powdercoat.jpg',[46,67,71],fine*1.7+coarse*2.2+slow*1.3)
Y,X=np.mgrid[0:N,0:N]
wood=noise((1,16));grain=5*np.sin(Y*.24+wood*1.7)+noise((.55,22))*5.0+coarse*1.8
col('warm-timber.jpg',[159,112,69],grain)
# Pavement tile paint is a low-cost static decorative image. Seam geometry
# is visible in the near model independently; no real navigation markings.
height=fine*.12+coarse*.06
line=(np.minimum(X,N-X)<4)|(np.minimum(Y,N-Y)<4);height[line]-=.65
col('paver.jpg',[142,145,140],fine*3+coarse*4+slow*2-line*18)
dy,dx=np.gradient(height);nm=np.stack([-dx*.34,-dy*.34,np.ones_like(dx)],axis=2);nm/=np.linalg.norm(nm,axis=2)[:,:,None]
Image.fromarray(np.clip((nm*.5+.5)*255,0,255).astype('uint8'),'RGB').save(T/'paver-normal.png')
# Fictional, generic passenger waiting room signage: no recognizable logo,
# actual transport operator, route number, directions or airport.
im=Image.new('RGB',(2048,128),'#203d44');d=ImageDraw.Draw(im)
reg='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf';bold='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
d.rectangle((22,18,32,110),fill='#d5ad71')
d.text((54,13),'MISTLINE',font=ImageFont.truetype(bold,81),fill='#f1ecdc')
d.line((530,32,530,99),fill='#9ab6b7',width=3)
d.text((575,29),'PASSENGER   WAITING   HALL',font=ImageFont.truetype(reg,57),fill='#dbe5e5')
im.save(T/'mistline-sign.png')
