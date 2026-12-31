"""Compare actual same-camera surface renders and measured real albedo periodicity."""
import json,hashlib
from pathlib import Path
from PIL import Image,ImageFilter
import numpy as np
r=Path.cwd();p=r/'pack';hash=lambda f:hashlib.sha256(f.read_bytes()).hexdigest()
original_files={'01-matched-mid-before.jpg':'ed3ce543c93ce931a84aaccecc049a15a86b7bdc8be3fcf497cf3d8225c31907','03-matched-near-before.jpg':'27c9882a9b2b5ca54902ea69c1d93bd3936dd42cc46ee99e5c4da07d14b0bba6'}
assert all(hash(p/n)==sha for n,sha in original_files.items())
# Standard-view actual albedo pass, 560x560 over 28 original UV periods. 20 px source repeat.
def grayscale(f):
 a=np.asarray(Image.open(p/f).convert('RGB'),dtype=np.float32)/255
 return a@np.array([.2126,.7152,.0722],dtype=np.float32)
def corr(x,y):
 a=x.ravel();b=y.ravel();a=a-a.mean();b=b-b.mean();return float(np.dot(a,b)/np.sqrt(np.dot(a,a)*np.dot(b,b)))
def details(f):
 x=grayscale(f);lo=np.asarray(Image.fromarray(np.uint8(np.clip(x*255,0,255))).filter(ImageFilter.GaussianBlur(4)),dtype=np.float32)/255;hi=x-lo;z=x[40:-40,40:-40];h=hi[40:-40,40:-40]
 C={}
 for k in (20,40,60):
  C[str(k)]={'X_rgb_luminance':corr(z[:,k:],z[:,:-k]),'Y_rgb_luminance':corr(z[k:,:],z[:-k,:]),'X_highpass':corr(h[:,k:],h[:,:-k]),'Y_highpass':corr(h[k:,:],h[:-k,:])}
 # Also inspect nearby offsets around each original period to avoid a simple tiny drift making one lag appear artificially low.
 neighborhood={}
 for k in (20,40,60):
  neighborhood[str(k)]={'X_peak_near_original_repeat':max(corr(h[:,q:],h[:,:-q])for q in range(k-2,k+3)),'Y_peak_near_original_repeat':max(corr(h[q:,:],h[:-q,:])for q in range(k-2,k+3))}
 return {'luminance_mean':float(z.mean()),'luminance_std':float(z.std()),'local_highpass_std':float(h.std()),'repeat_lag_correlation_by_axis':C,'local_repeat_peak_within_two_pixels':neighborhood}
a=details('05-original-material-albedo-actual.png');b=details('06-revised-material-albedo-actual.png')
mean_peak=lambda A:float(np.mean([y for v in A['local_repeat_peak_within_two_pixels'].values()for y in v.values()]))
old=mean_peak(a);new=mean_peak(b)
stats={'source_tile_count':28,'actual_albedo_resolution':[560,560],'original_repeat_pixels':20,'crop_edge_pixels':40,'highpass_gaussian_sigma_px_approx':4,'original':a,'revised':b,'mean_highpass_repeat_peak_old':old,'mean_highpass_repeat_peak_new':new,'periodicity_reduction_pct':100*(1-new/old),'highpass_detail_std_retention_pct':100*b['local_highpass_std']/a['local_highpass_std'],'note':'Actual emission albedo render pixel correlations in art test plane only; cannot infer material runtime, environmental realism worldwide, FPS, physical behavior or real map. Highpass standard deviation is visible texture variation proxy, not native texture resolution.'}
stats['images']={}
for f in sorted(p.glob('*.jpg'))+sorted(p.glob('*.png')):
 q=Image.open(f);stats['images'][f.name]={'sha256':hash(f),'size':list(q.size)}
(p/'actual-texture-periodicity-proof.json').write_text(json.dumps(stats,indent=2))
print(json.dumps({k:v for k,v in stats.items() if k!='images'},indent=2))
# Orientation-independent repeat check, to ensure simply rotating stripes did not hide original axes.
def any_orientation(f):
 x=grayscale(f);low=np.asarray(Image.fromarray(np.uint8(np.clip(x*255,0,255))).filter(ImageFilter.GaussianBlur(4)),dtype=np.float32)/255
 z=(x-low)[40:-40,40:-40];z=z-z.mean();H,W=z.shape
 F=np.fft.rfftn(z,s=(2*H-1,2*W-1),axes=(0,1));c=np.fft.irfftn(F*F.conj(),s=(2*H-1,2*W-1),axes=(0,1)).real
 R=70;ys,xs=np.mgrid[-R:R+1,-R:R+1];norm=(H-abs(ys))*(W-abs(xs));m=c[ys%(2*H-1),xs%(2*W-1)]/norm/np.mean(z*z)
 rr=np.hypot(ys,xs);valid=(rr>=15)&(rr<=70)
 idx=np.unravel_index(np.argmax(np.where(valid,m,-1e9)),m.shape)
 return {'max_2D_highpass_correlation_lag_radius_15_70':float(m[idx]),'lag_dx_dy':[int(xs[idx]),int(ys[idx])]}
aa,bb=[any_orientation(n)for n in ['05-original-material-albedo-actual.png','06-revised-material-albedo-actual.png']]
stats['any_orientation_2D_highpass_peak']={'method':'zero-padded FFT, overlap count normalized by global variance; 15–70px lag radii, central crop','original':aa,'revised':bb,'reduction_percent':100*(1-bb['max_2D_highpass_correlation_lag_radius_15_70']/aa['max_2D_highpass_correlation_lag_radius_15_70'])}
(p/'actual-texture-periodicity-proof.json').write_text(json.dumps(stats,indent=2))
print(stats['any_orientation_2D_highpass_peak'])
