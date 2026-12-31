import numpy as np,json,hashlib
from PIL import Image
from scipy.ndimage import gaussian_filter,map_coordinates
from pathlib import Path
w=Path(__file__).resolve().parent;out=w.parent;root=out.parent
r=root/'PA-61-winter-ridge';prev=root/'PA-94-ridge-far'
old=r/'work/baked/principal.jpg'
rock=r/'work/assets/aerial_rocks_02/local-Diffuse.jpg';snow=r/'work/assets/snow_02/local-Diffuse.jpg'
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
q=json.loads((prev/'QA.json').read_text());m=q['target_actual_reimport']['materials'][0]['maps']['Base Color'][0]
assert sha(old)==m['sha256'];der=json.loads((r/'derivatives.json').read_text());lookup={v['local_file']:v['local_sha256'] for v in der}
for p in (rock,snow):assert sha(p)==lookup[str(p.relative_to(r/'work'))]
im=np.asarray(Image.open(old).convert('RGB'));H,W=im.shape[:2];a=im.copy()
# Existing fictional artwork UV is linear XY; only a soft local patch of the central peak is changed.
x_min,x_max=-45,125;y_min,y_max=192,385
u0=max(0,int((x_min+500)/1000*W));u1=min(W,int((x_max+500)/1000*W)+1)
v0=max(0,int((520-y_max)/475*H));v1=min(H,int((520-y_min)/475*H)+1)
X,Y=np.meshgrid(-500+(np.arange(u0,u1)+.5)/W*1000,520-(np.arange(v0,v1)+.5)/H*475)
shape=X.shape
def smooth(a,b,v):
 t=np.clip((v-a)/(b-a),0,1);return t*t*(3-2*t)
win=smooth(x_min,x_min+18,X)*(1-smooth(x_max-18,x_max,X))*smooth(y_min,y_min+19,Y)*(1-smooth(y_max-19,y_max,Y))
rng=np.random.default_rng(100)
def cloud(sig_y,sig_x):
 k=gaussian_filter(rng.normal(size=shape),(sig_y,sig_x),mode='reflect')
 return (k-k.mean())/(k.std()+1e-7)
n=cloud(30,17)*.52+cloud(9,7)*.32+cloud(2.4,1.6)*.16
m2=cloud(19,12)*.67+cloud(4,3)*.33
m3=cloud(13,28)*.63+cloud(3,6)*.37
rows,cols=np.mgrid[v0:v1,u0:u1]
# Irregular patch edge adjustment (artistic only, no weather/physical material inference).
sr=rows+np.clip(6*m2,-11,11)*win;sc=cols+np.clip(4*m3,-8,8)*win
local=np.stack([map_coordinates(im[:,:,k].astype('float32'),[sr,sc],order=1,mode='nearest') for k in range(3)],axis=-1)
l=local@np.array([.2126,.7152,.0722]);white=smooth(104,180,l)
# Protect the high snow cap, using original sculpted art height field only; no real location data.
g=np.load(r/'work/main.npz');x=g['x'];y=g['y'];z=g['Z'];zi=map_coordinates(z,[(Y-y[0])/(y[-1]-y[0])*(len(y)-1),(X-x[0])/(x[-1]-x[0])*(len(x)-1)],order=1,mode='nearest')
bottom=smooth(35,75,zi)*(1-.62*smooth(158,199,zi))
# Non-tiling real photograph portions; tone-match to the old scene baked spectrum.
def sample_tex(path,crop,mean,scale,tint):
 raw=np.asarray(Image.open(path).convert('RGB').crop(crop).resize((shape[1],shape[0]),Image.Resampling.LANCZOS),dtype=np.float32)
 lum=raw@np.array([.2126,.7152,.0722]);v=np.clip(mean+scale*(lum-lum.mean())/(lum.std()+1e-6),0,255)
 return np.clip(v[:,:,None]*np.array(tint),0,255)
rtex=sample_tex(rock,(125,241,1295,1465),92,17,(.955,.985,1.025));stex=sample_tex(snow,(160,140,1380,1440),194,7.7,(.977,.996,1.022))
# Break continuous bright streaks asymmetrically into smaller rocky scabs and patchy irregular snow shoulders.
breakwhite=smooth(-.08,.9,n+.18*m2)*white*bottom*win*.57
clearpockets=smooth(.12,.95,-m3+.28*n)*(1-white)*bottom*win*.21
v=local*(1-breakwhite[:,:,None])+rtex*breakwhite[:,:,None]
v=v*(1-clearpockets[:,:,None])+stex*clearpockets[:,:,None]
# Gentle local variation, retain photographic grain from original color.
v=v*(1+np.clip(m2,-1.5,1.5)[:,:,None]*.022*win[:,:,None])
rec=np.clip(np.round(v),0,255).astype('uint8')
a[v0:v1,u0:u1]=rec
target=out/'principal-local-retouch.jpg'
Image.fromarray(a).save(target,quality=95,subsampling=0)
post=np.asarray(Image.open(target).convert('RGB'))
outside=np.ones((H,W),bool);outside[v0:v1,u0:u1]=False
proof={'baseline_original_baked_sha256':sha(old),'source_verified_CC0_photographs':[{'file':str(p.relative_to(root)),'sha256':sha(p),'license':'CC0-1.0','author':'Rob Tuytel'}for p in (rock,snow)],'new_base_color_sha256':sha(target),'edited_UV_rect_px':[u0,v0,u1,v1],'same_image_dimensions_px':[W,H],'preencode_outside_rectangle_byte_equal':bool(np.array_equal(a[outside],im[outside])),'post_JPEG_outside_rectangle_RGB_MAE':float(abs(post[outside].astype('float32')-im[outside].astype('float32')).mean()),'inside_rectangle_preencode_RGB_MAE':float(abs(a[~outside].astype('float32')-im[~outside].astype('float32')).mean()),'changed_pixels_preencode':int(np.any(a!=im,axis=-1).sum()),'note':'Local retouch of previous original artwork texture; no third-party downloads, no real geographic/physical data. JPEG recompression causes small out-of-zone decoded differences.'}
(w/'texture-proof.json').write_text(json.dumps(proof,indent=2))
print(json.dumps(proof,indent=2))
