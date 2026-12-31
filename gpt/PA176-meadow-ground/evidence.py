from PIL import Image,ImageDraw
from pathlib import Path
import numpy as np,hashlib,json
T=Path('PA176-meadow-ground');P=T/'pack'
sha=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
src=Path('PA165-alpine-meadow/pack/01-day-meadow.jpg');expected='76583b476af13f80870cce62f3f70431ca86fe23fe141a189ead21a168076f86';assert sha(src)==expected
before=P/'before.jpg';before.write_bytes(src.read_bytes());after=P/'after.jpg'
a=Image.open(before).convert('RGB');b=Image.open(after).convert('RGB');assert a.size==b.size==(960,690)
A=np.asarray(a,dtype=np.float32)/255;B=np.asarray(b,dtype=np.float32)/255
# crop is selected same exact lower portion of real matched images, no synthetic image
roi=(0,410,960,690);ca=a.crop(roi);cb=b.crop(roi)
out=Image.new('RGB',(960,606),(23,25,28));d=ImageDraw.Draw(out);d.text((10,6),'A — PA165 original actual C1 foreground',fill=(220,225,232));out.paste(ca,(0,22));d.text((10,308),'B — PA176 optional surface layer actual C1 foreground',fill=(220,225,232));out.paste(cb,(0,324));out.save(P/'actual-foreground-compare.jpg',quality=92)
j={'before_actual_SHA':sha(before),'after_actual_SHA':sha(after),'image_dimensions':[960,690],'same_source_camera':'C1 | layered meadow from grass','same_cycles_CPU_samples':48,'same_seed':654,'same_day_world':'01-Daybreaks','same_lens':31.0,'crop_pixels':list(roi),'crop_contact_sheet_SHA':sha(P/'actual-foreground-compare.jpg'),'foreground_mean_abs_RGB_normalized':float(np.abs(A[410:]-B[410:]).mean()),'top_ridge_mean_abs_RGB_normalized':float(np.abs(A[:300]-B[:300]).mean()),'foreground_pixels_with_RGB_mean_abs_gt_0_05_fraction':float((np.abs(A[410:]-B[410:]).mean(2)>.05).mean()),'scope':'Only matched rendered image change statistics; not quality/FPS/geography, no claims of improved simulation.'}
(P/'actual-image-comparison.json').write_text(json.dumps(j,ensure_ascii=False,indent=2));print(json.dumps(j,ensure_ascii=False,indent=2))
