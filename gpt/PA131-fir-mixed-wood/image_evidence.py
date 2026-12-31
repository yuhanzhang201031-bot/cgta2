"""Visual pixel comparison for actual matched static renders; no fabricated pixels."""
from pathlib import Path
import json,hashlib
from PIL import Image,ImageOps,ImageDraw
import numpy as np
r=Path.cwd();p=r/'pack'
hash=lambda f:hashlib.sha256(f.read_bytes()).hexdigest()
files=[p/'01-original-actual.jpg',p/'02-with-fir-actual.jpg']
orig=r.parent/'PA114-forest-boundary/pack/02-boundary-after-actual.jpg'
assert hash(files[0])==hash(orig)=='737523ba023dd113e2fac870c8761bda4b1d7dd71b76fe176a641d40ffcdda33'
im=[Image.open(f).convert('RGB')for f in files];assert all(a.size==(1000,650)for a in im)
a,b=[np.array(z,dtype=np.float32)/255 for z in im];diff=np.max(abs(a-b),axis=2);reg=np.zeros(diff.shape,bool);reg[:165,:115]=True
outside=(~reg)&(np.indices(diff.shape)[1]>150)
# Compare exact approximate original sky color in crop, not claim actual world coverage.
rr,cc=np.indices(diff.shape);bg=np.median(a[15:45,5:22],axis=(0,1))
sky0=(np.max(abs(a-bg),axis=2)<.075)&reg
sky1=(np.max(abs(b-bg),axis=2)<.075)&sky0
stats={'real_Same_camera_samples':44,'resolution':[1000,650],'left_ROI_xyxy':[0,0,115,165],'prior_original_approx_sky_reference_rgb':bg.tolist(),'prior_original_left_ROI_approx_sky_pixels':int(sky0.sum()),'same_original_sky_pixels_remaining_after':int(sky1.sum()),'left_ROI_sky_pixels_changed_pct':100*(1-float(sky1.sum())/float(sky0.sum())),'left_ROI_pixels_channel_delta_over_0_20':int(((diff>.2)&reg).sum()),'rest_visible_region_mean_abs_rgb_diff':float(abs(a-b)[outside].mean()),'render_sha256':{f.name:hash(f)for f in files},'scope':'Image comparison only, old geometry unchanged. Difference also includes real indirect lighting, sampling noise, JPEG. New tree occupies tiny part of image; no real map coverage claim.'}
(p/'same-camera-evidence.json').write_text(json.dumps(stats,indent=2))
# Actual rendered pixel crops next to each other with small caption. This is a contact sheet of originals, not an actual single camera render.
w=460;h=660;crop=(0,0,120,170)
panel=Image.new('RGB',(w*2+40,h+54),(235,235,235));draw=ImageDraw.Draw(panel)
for i,(name,z)in enumerate(zip(['Original actual / PA114','Original + one fir / PA131'],im)):
 x=12+i*(w+16);draw.text((x,12),name,fill=(0,0,0));panel.paste(z.crop(crop).resize((w,h),Image.Resampling.LANCZOS),(x,40))
panel.save(p/'actual-crop-comparison.jpg',quality=92)
print(json.dumps(stats,indent=2))
