from pathlib import Path
import numpy as np,json,hashlib,math,os
from PIL import Image
from scipy.ndimage import map_coordinates
r=Path.cwd();out=r/'textures';dep=Path(os.environ.get('PA77_DEPENDENCY_ROOT',str(r.parent)));p64=dep/'PA64-earth-materials';p70=dep/'PA70-tile-visual';p51=dep/'PA-51-autumn-slope';wet=p64/'src/brown_mud_03';moss=p70/'textures';rock=p51/'work/assets/rock_moss_set_01'
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
wm=json.load(open(wet/'sources.json'));mm=json.load(open(p70/'pack/sources-and-derivatives.json'));rm=[x for x in json.load(open(p51/'sources.json'))if x['asset']=='rock_moss_set_01']
for k in ['color','normal','arm','height']:
 v=wm['files'][k];f=wet/v['file'];assert sha(f)==v['sha256']
for k in ['color','normal','arm']:
 f=moss/f'moss-blend-{k}-2048.jpg';assert sha(f)==mm['derivatives'][f.name]['sha256']
for v in rm:assert sha(rock/v['file'])==v['sha256']
W,H=2560,2133;width,length=3.6,3.
# Separate natural edge from foreground wet path with a broad, organic, nonsymmetric border.
rocks=[
 {'x':-.92,'y':-1.05,'length':.53,'shape':1,'angle':.40},
 {'x':-1.10,'y':.15,'length':.66,'shape':3,'angle':2.25},
 {'x':-.72,'y':1.10,'length':.48,'shape':0,'angle':-.70},
 {'x':-.47,'y':-.67,'length':.27,'shape':2,'angle':1.05},
 {'x':-.57,'y':-.28,'length':.20,'shape':4,'angle':-.55},
 {'x':-.42,'y':.28,'length':.34,'shape':5,'angle':2.55},
 {'x':-.24,'y':.66,'length':.23,'shape':2,'angle':.80},
 {'x':-.62,'y':1.36,'length':.23,'shape':4,'angle':3.0},
 {'x':-.33,'y':-1.32,'length':.19,'shape':5,'angle':1.2},
 {'x':-.06,'y':-.88,'length':.12,'shape':0,'angle':.22},
 {'x':.00,'y':-.03,'length':.11,'shape':1,'angle':-.81},
 {'x':-.01,'y':.92,'length':.13,'shape':3,'angle':1.72},
 {'x':.23,'y':1.08,'length':.09,'shape':4,'angle':.31},
 {'x':-.18,'y':-.52,'length':.08,'shape':2,'angle':-2.16},
 {'x':-.42,'y':.11,'length':.13,'shape':5,'angle':1.56},
 {'x':.12,'y':.17,'length':.065,'shape':4,'angle':-.33},
 {'x':-.16,'y':1.26,'length':.075,'shape':0,'angle':.45}
]
def edge(y):return -.25+.23*np.sin(1.36*y+.7)+.09*np.sin(4.0*y-.35)+.045*np.sin(8.2*y+.48)
def smooth(x):
 x=np.clip(x,0,1);return x*x*(3-2*x)
def maskfield(X,Y):
 # Wet mud interior remains unblended; moss feathering localized around real placed stone roots.
 wd=.24+.055*np.sin(2.8*Y+1.)
 d=X-edge(Y)+.043*np.sin(X*7.2+Y*3.5)
 wetw=smooth((d+.12)/wd)
 for c in rocks:
  if c['length']<.19:continue
  f=np.exp(-((X-c['x'])/(c['length']*.63))**2-((Y-c['y'])/(c['length']*.53))**2)
  wetw*=1-.42*f
 return wetw
def srgb_lin(v):return np.where(v<=.04045,v/12.92,((v+.055)/1.055)**2.4)
def lin_srgb(v):return np.where(v<=.0031308,12.92*v,1.055*np.maximum(v,0)**(1/2.4)-.055)
def unit(v):return v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),.00001)
def read(p,k):
 a=np.asarray(Image.open(p).convert('RGB'),dtype=np.float32)/255
 return srgb_lin(a)if k=='color' else a*2-1 if k=='normal' else a
def sample(a,u,v):
 hh,ww=a.shape[:2];c=[((1-v)%1)*hh-.5,(u%1)*ww-.5]
 return np.stack([map_coordinates(a[:,:,i],c,order=1,mode='grid-wrap',prefilter=False)for i in range(3)],axis=-1)
def encode(a,p,k):
 a=lin_srgb(a)if k=='color' else unit(a)*.5+.5 if k=='normal' else a
 Image.fromarray(np.uint8(np.rint(np.clip(a,0,1)*255))).save(p,quality=90 if k=='normal' else 89,subsampling=0 if k=='normal' else 2)
theta=math.radians(23);c=math.cos(theta);s=math.sin(theta)
xs=np.linspace(-width/2,width/2,W,dtype=np.float32);ys=np.linspace(length/2,-length/2,H,dtype=np.float32)
mask=np.empty((H,W),np.float32)
for q in ['color','normal','arm']:
 A=read(wet/f'{q}.jpg',q);B=read(moss/f'moss-blend-{q}-2048.jpg',q);dst=np.empty((H,W,3),np.float32)
 for y0 in range(0,H,160):
  y1=min(H,y0+160);X,Y=np.meshgrid(xs,ys[y0:y1]);wetw=maskfield(X,Y);mask[y0:y1]=wetw
  # Foreground wet path exact phase, alternate orientation introduced only in back third.
  u=X/1.3+.33;v=Y/1.3+.43
  WA=sample(A,u,v);V2=sample(A,c*u-s*v+.31,s*u+c*v+.57)
  if q=='normal':
   x=V2[:,:,0].copy();y=V2[:,:,1].copy();V2[:,:,0]=c*x+s*y;V2[:,:,1]=-s*x+c*y
  alt=smooth((Y-.23)/1.1)*(.36+.13*np.sin(X*1.9+Y*.8))
  wet_tex=WA*(1-alt[...,None])+V2*alt[...,None]
  # Moss PA70 medium 6m atlas, crop a continuous portion at original physical resolution.
  moss_tex=sample(B,X/6+.43,Y/6+.61)
  val=moss_tex*(1-wetw[...,None])+wet_tex*wetw[...,None]
  if q=='normal':val=unit(val)
  dst[y0:y1]=val
 encode(dst,out/f'creek-edge-{q}.jpg',q)
Image.fromarray(np.uint8(np.rint(np.clip(mask,0,1)*255))).save(out/'transition-mask.png')
params={'width_m':width,'length_m':length,'atlas_px':[W,H],'mask':{'center_edge_x':'-.25+.23sin(1.36y+.7)+.09sin(4y-.35)+.045sin(8.2y+.48)','wet_transition_width_m':'.24+.055sin(2.8y+1)','localized_moss_under_larger_stones':True},'rock_placements':rocks,'foreground_wet_original_phase_unchanged_below_y_m':.23,'moss_sample_atlas_span_m':6,'wet_sample_source_span_m':1.3,'wet_secondary_rotation_deg':23,'fraction_mask_fully_wet_over_98pct':float((mask>.98).mean()),'fraction_mask_fully_moss_below_2pct':float((mask<.02).mean()),'fraction_blended':float(((mask>=.02)&(mask<=.98)).mean())}
(r/'pack'/'composition-parameters.json').write_text(json.dumps(params,indent=2))
man={'sources':{'wet':wm,'moss':mm['original_sources'][1] if mm['original_sources'][1]['asset']=='mossy_rock' else mm['original_sources'][0],'moss_PA70_derivatives':{f.name:sha(f)for f in moss.glob('moss-blend-*.jpg')},'rocks':{'asset':'rock_moss_set_01','author':'Kless Gyzen','license':'CC0-1.0','url':'https://polyhaven.com/a/rock_moss_set_01','files':rm}},'prior_archives':[],'composite':{f.name:{'sha256':sha(f),'bytes':f.stat().st_size,'dimensions':Image.open(f).size}for f in out.glob('*')if f.is_file()}}
if (dep/'prior_archives.json').is_file():man['prior_archives']=json.loads((dep/'prior_archives.json').read_text())
else:
 for q in [p64/'archives/PA64-02-brown_mud_03-A-source-textures.zip',p70/'PA70-TileVisual-UV-Study.zip',p51/'PA-51-Amber-Path.zip']:
  man['prior_archives'].append({'filename':q.name,'sha256':sha(q),'bytes':q.stat().st_size})
(r/'pack'/'sources-and-dependencies.json').write_text(json.dumps(man,indent=2))
print(json.dumps(params,indent=2))
