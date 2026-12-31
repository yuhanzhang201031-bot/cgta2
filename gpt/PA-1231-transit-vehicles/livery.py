"""License-preserving repaint of two CC BY artwork atlases. No actual vehicle design."""
from pathlib import Path
import json,struct,io,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, binary_dilation
R=Path(__file__).resolve().parent; T=R/'texture';rng=np.random.default_rng(60)
def imagefrom(path,name):
 b=path.read_bytes();l=struct.unpack_from('<I',b,12)[0];j=json.loads(b[20:20+l]);bin0=28+l
 for im in j['images']:
  if im.get('name','')==name:
   v=j['bufferViews'][im['bufferView']];return Image.open(io.BytesIO(b[bin0+v.get('byteOffset',0):bin0+v.get('byteOffset',0)+v['byteLength']])).convert('RGB')
 raise KeyError(name)
def fill(a,rect,c,base=640,noise=1.0):
 h,w,_=a.shape;x1,y1,x2,y2=map(int,(rect[0]/base*w,rect[1]/base*h,rect[2]/base*w,rect[3]/base*h))
 sh=a[y1:y2,x1:x2].shape
 if not sh[0]*sh[1]:return
 n=rng.normal(0,noise,sh[:2]);n=gaussian_filter(n,.45)
 a[y1:y2,x1:x2]=np.clip(np.array(c)[None,None,:]+n[:,:,None],0,255)
def erase(a,rect,bg,kind,base=640):
 h,w,_=a.shape;x1,y1,x2,y2=map(int,(rect[0]/base*w,rect[1]/base*h,rect[2]/base*w,rect[3]/base*h))
 p=a[y1:y2,x1:x2].copy();d=p.astype(float);r,g,b=d.transpose(2,0,1)
 if kind=='green':mask=(g-r>7)&(g-b>2)&(r<183)
 elif kind=='dots':mask=(np.max(d,2)-np.min(d,2)>27)&(np.min(d,2)<170)
 elif kind=='ink':mask=(np.mean(d,2)<135)|(r-g>30)&(g<140)
 else:mask=np.ones(d.shape[:2],bool)
 mask=binary_dilation(mask,iterations=max(1,int(w/base*1.2)))
 n=gaussian_filter(rng.normal(0,1.4,mask.shape),.4)
 p[mask]=np.clip(np.array(bg)+n[mask,None],0,255)
 a[y1:y2,x1:x2]=p
def recolor(a,car):
 d=a.astype(float);r,g,b=d.transpose(2,0,1)
 # Keep the original ground and lens materials; repaint only recognizably green
 # and yellow livery areas. Pale neutral primer and black trim are preserved.
 green=(g-r>19)&(g-b>5)&(g<193)&(r<146)
 yellow=(r>135)&(g>97)&(r-b>46)&(g-b>36)&(abs(r-g)<66)
 if car=='city_bus':gref=np.array([34,105,76]);target=np.array([38,82,106])
 else:gref=np.array([31,117,93]);target=np.array([101,121,106])
 d[green]=np.clip((d[green]-gref)*.52+target,0,255)
 yr=np.array([239,194,54]);yt=np.array([176,134,91]) if car=='city_bus' else np.array([226,211,184])
 d[yellow]=np.clip((d[yellow]-yr)*.58+yt,0,255)
 return d.astype(np.uint8)
def main():
 for car,imn in [('city_bus','main_color'),('angkot','outer_color')]:
  f=R/'sources'/f'{car}_hero_1k.glb';im=imagefrom(f,imn);a=np.array(im)
  if car=='city_bus':
   # Erase invented transit operator words / logo dots on both sides and all
   # legible plate/route print, keeping blank physical surfaces.
   fill(a,(220,313,250,414),(230,234,223))
   fill(a,(373,429,398,534),(225,229,219))
   fill(a,(286,342,336,449),(231,234,222))
   fill(a,(503,378,515,439),(141,146,147))
   fill(a,(617,567,630,627),(118,123,124))
  else:
   # Remove the text while keeping underlying paint and edge texture. The
   # coordinates refer only to the license-compatible art atlas (not geometry).
   for rect,c in [
    ((5,92,80,111),(233,185,54)),
    ((111,86,195,103),(230,183,56)),
    ((172,163,492,189),(223,216,190)),
    ((58,212,77,635),(230,184,54)),
    ((254,476,273,634),(230,184,54)),
    ((489,205,507,453),(230,185,55)),
    ((251,211,271,381),(230,184,54)),
   ]:erase(a,rect,c,'ink')
   fill(a,(172,160,495,191),(223,216,190))
   fill(a,(111,86,194,105),(230,183,56))
   for rect in [(5,259,33,322),(111,278,132,353),(207,536,233,596),(509,454,571,477)]:
    fill(a,rect,(146,151,151))
   # Remove tiny decorative printed marks on panels.
   fill(a,(31,397,44,439),(48,122,99))
   fill(a,(232,476,248,505),(49,125,101))
  a=recolor(a,car);Image.fromarray(a).save(T/f'{car}-hero-color.jpg',quality=96,subsampling=0)
  im=imagefrom(R/'sources'/f'{car}_lod1.glb','bus_livery');a=np.array(im)
  # Preserve author UV stripe widths, eliminate all text in the strip.
  h,w,_=a.shape
  if car=='city_bus':
   # White region above original green skirt; replace markings with surrounding row's color.
   for y in range(h):
    if .52*h<y<.77*h:a[y,:,:]=np.median(a[y,:,:],axis=0)
  else:
   for y in range(h):
    if .50*h<y<.75*h:a[y,:,:]=np.median(a[y,:,:],axis=0)
  Image.fromarray(recolor(a,car)).save(T/f'{car}-far-color.jpg',quality=96,subsampling=0)
  for n in ['hero','far']:
   o=Image.open(T/f'{car}-{n}-color.jpg');o.thumbnail((640,640));o.save(R/'render'/f'repaint-{car}-{n}-atlas.jpg',quality=90)
main()
