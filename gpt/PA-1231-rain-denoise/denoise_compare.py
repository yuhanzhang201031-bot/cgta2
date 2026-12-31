from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
from scipy.ndimage import gaussian_filter
import numpy as np,time,json,hashlib
P=Path(__file__).resolve().parent
A=np.asarray(Image.open(P/'A-20spp-baseline.png').convert('RGB'),dtype=np.float32)/255
B=np.asarray(Image.open(P/'B-32spp-light.png').convert('RGB'),dtype=np.float32)/255
assert A.shape==B.shape==(760,1120,3)
def luma(a):return a@np.array([.2126,.7152,.0722],dtype=np.float32)
def filtered(a):
 # A small deterministic spatial denoiser; no generative edits or external model.
 # Smooth guide only for cross-edge weight estimation, then average original samples.
 Y=luma(a);guide=gaussian_filter(Y,.72,mode='reflect')
 guide_rgb=gaussian_filter(a,(.66,.66,0),mode='reflect')
 gy,gx=np.gradient(guide);edge=np.hypot(gx,gy)
 h,w=Y.shape;R=3;ap=np.pad(a,((R,R),(R,R),(0,0)),mode='reflect');gp=np.pad(guide,R,mode='reflect');cp=np.pad(guide_rgb,((R,R),(R,R),(0,0)),mode='reflect')
 acc=np.zeros_like(a);ws=np.zeros_like(Y)
 sigS=1.22;sigY=.055;sigRGB=.10
 for dy in range(-R,R+1):
  for dx in range(-R,R+1):
   g=gp[R+dy:R+dy+h,R+dx:R+dx+w]
   cr=cp[R+dy:R+dy+h,R+dx:R+dx+w]
   sample=ap[R+dy:R+dy+h,R+dx:R+dx+w]
   ww=np.exp(-(dx*dx+dy*dy)/(2*sigS**2)-(g-guide)**2/(2*sigY**2)-np.sum((cr-guide_rgb)**2,axis=2)/(2*sigRGB**2))
   acc+=sample*ww[:,:,None];ws+=ww
 smooth=acc/ws[:,:,None]
 # Preserve strong seam and grate edges by retaining much more of the untouched source at detected edges.
 alpha=.84-.65*np.clip(edge/.042,0,1)
 out=a*(1-alpha[:,:,None])+smooth*alpha[:,:,None]
 return np.clip(out,0,1)
def save(img,n):
 Image.fromarray(np.clip(np.rint(img*255),0,255).astype(np.uint8)).save(P/n)
out={};timing={}
for key,arr in [('A',A),('B',B)]:
 t=time.perf_counter();F=filtered(arr);timing[key]=time.perf_counter()-t
 # Evaluate the exact encoded delivered output, not unquantized floating approximation.
 n=key+'-edge-preserving-CPU.png';save(F,n);out[key]=np.asarray(Image.open(P/n),dtype=np.float32)/255
settings=json.loads((P/'settings.json').read_text())
allimgs={'A20':A,'B32':B,'A20+filter':out['A'],'B32+filter':out['B']}
# Visually selected ordinary art regions of original actual same camera, not real physical measurements.
rois={'dark_asphalt':(887,437,1090,574),'curb_face':(30,480,155,510),'upper_paving':(470,159,565,180)}
edge_rois={'grate_bars':(350,347,782,563),'curb_joint':(230,246,606,430)}
def crop(a,q):
 x0,y0,x1,y1=q;return a[y0:y1,x0:x1]
def hf_metric(a,roi):
 y=crop(luma(a),roi);d=y-gaussian_filter(y,1.0,mode='reflect')
 return {'hf_median_abs_deviation_encoded_0_255':float(np.median(np.abs(d-np.median(d)))*255),'hf_rms_encoded_0_255':float(np.sqrt(np.mean(d*d))*255)}
metrics={'method':'Deterministic CPU guide-aware bilateral display filter (not AI/OIDN or generative synthesis). A/B are separate actual Cycles renders. High frequency residual is an image texture/noise proxy, not ground truth noise. Edge contrast relative to raw B is a proxy, not real game detail certification.','filter_seconds':timing,'filter_parameters':{'radius':3,'sigma_spatial':1.22,'sigma_luma_range':.055,'sigma_RGB_range':.10,'guide_gaussian_sigma':.72,'edge_blend_alpha':'0.84 - 0.65*clamp(guide_gradient/0.042,0,1)'},'flat_roi_xyxy':rois,'edge_roi_xyxy':edge_rois,'flat_proxy':{},'edge_proxy':{}}
for n,im in allimgs.items():metrics['flat_proxy'][n]={k:hf_metric(im,q) for k,q in rois.items()}
ref=luma(B);gy,gx=np.gradient(ref);refGrad=np.hypot(gx,gy)
for name,q in edge_rois.items():
 R=crop(refGrad,q);mask=R>np.percentile(R,86)
 metrics['edge_proxy'][name]={}
 for n,i in allimgs.items():
  Y=luma(i);gy,gx=np.gradient(Y);g=crop(np.hypot(gx,gy),q)
  metrics['edge_proxy'][name][n]={'strong_reference_gradient_retention_percent':float(g[mask].mean()/R[mask].mean()*100),'raw_B_strong_edge_mean_abs_luma_delta_encoded':float(np.abs(crop(Y,q)-crop(ref,q))[mask].mean()*255)}
for n in allimgs:
 metrics.setdefault('flat_roi_rms_change_vs_A_pct',{})[n]={k:100*(metrics['flat_proxy'][n][k]['hf_rms_encoded_0_255']/metrics['flat_proxy']['A20'][k]['hf_rms_encoded_0_255']-1) for k in rois}
(P/'metrics.json').write_text(json.dumps(metrics,indent=2)+'\n');print(json.dumps(metrics,indent=2))
# Visually inspect full-resolution actual frames and a large exact-pixel crop with dark asphalt,
# close grate bars, curb edge, and adjacent pavers. Filter outputs clearly distinguished.
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',22);sm=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',16)
names=['A-20spp-baseline.png','B-32spp-light.png','A-edge-preserving-CPU.png','B-edge-preserving-CPU.png'];labels=['A: ACTUAL 20 SAMPLES, RAW','B: ACTUAL 32 SAMPLES, RAW','A: 20 SAMPLES + CPU FILTER','B: 32 SAMPLES + CPU FILTER']
box=(246,247,1100,681);w=854;h=434;g=12;c=Image.new('RGB',(w*2+g*3,h*2+136),(21,28,37));d=ImageDraw.Draw(c)
for j,n in enumerate(names):
 x=g+(j%2)*(w+g);y=39+(j//2)*(h+48);d.text((x,y-30),labels[j],font=font,fill='white');c.paste(Image.open(P/n).convert('RGB').crop(box),(x,y))
d.text((g,h*2+108),'Same exact camera/light/geometry. Crops are from actual render outputs; filtered panels are explicitly postprocessed.',font=sm,fill=(188,206,220));c.save(P/'03-Exact-pixel-detail-comparison.jpg',quality=94)
w=560;h=380;g=12;c=Image.new('RGB',(2*w+3*g,2*h+115),(21,28,37));d=ImageDraw.Draw(c)
for j,n in enumerate(names):
 x=g+(j%2)*(w+g);y=39+(j//2)*(h+49);d.text((x,y-30),labels[j],font=font,fill='white');c.paste(Image.open(P/n).convert('RGB').resize((w,h),Image.Resampling.LANCZOS),(x,y))
d.text((g,2*h+99),'Whole view comparison. Raw A/B are independent Cycles runs; C/D are deterministic image filtering only.',font=sm,fill=(188,206,220));c.save(P/'04-Whole-render-comparison.jpg',quality=92)
