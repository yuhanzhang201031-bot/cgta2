# Builds the edited frame sequence: original motion 0-5.2 s (125 clean frames),
# rack defocus 4.85-5.2 s, then a held, slowly pushing, defocused end plate.
import sys, numpy as np
from PIL import Image, ImageFilter
src, out, platep = sys.argv[1], sys.argv[2], sys.argv[3]
FPS=24; TOTAL=180; CLEAN=125           # source frames 1..125 carry no burned-in title
def ease(t): t=min(max(t,0),1); return t*t*(3-2*t)
def load(i): return Image.open(f'{src}/{i:04d}.png').convert('RGB')
last=load(CLEAN)
plate=Image.open(platep).convert('RGB')   # frame 125 with the aircraft patched out from an aligned later frame
W,H=last.size
for n in range(TOTAL):
    t=n/FPS
    if n<CLEAN:
        im=load(n+1)
        sigma=10*ease((t-4.85)/0.35)
        zoom=1.0
        dim=0
    else:
        im=Image.blend(last,plate,ease((t-CLEAN/FPS)/0.5))   # the held aircraft dissolves into haze
        k=(t-CLEAN/FPS)/(TOTAL/FPS-CLEAN/FPS)
        sigma=10+6*ease(k)
        zoom=1.0+0.06*(1-(1-k)**2)
        dim=0.14*ease(k*1.6)
    if zoom>1.0001:
        cw,ch=W/zoom,H/zoom
        x0,y0=(W-cw)/2,(H-ch)*0.42          # push toward the sun, slightly above centre
        im=im.resize((W,H),Image.LANCZOS,box=(x0,y0,x0+cw,y0+ch))
    if sigma>0.05:
        im=im.filter(ImageFilter.GaussianBlur(sigma))
    if dim>0:
        a=np.asarray(im,dtype=np.float32)*(1-dim)
        im=Image.fromarray(a.clip(0,255).astype(np.uint8))
    im.save(f'{out}/{n+1:04d}.png',compress_level=1)
print('frames',TOTAL)
