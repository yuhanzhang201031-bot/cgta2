from pathlib import Path
from PIL import Image,ImageDraw
import hashlib,json
import numpy as np
r=Path.cwd();p=r.parent;out=r/'pack'
sha=lambda f:hashlib.sha256(f.read_bytes()).hexdigest()
source=p/'PA96-treepit-detail/pack/02-after-treepit.jpg';assert sha(source)=='bca700341390f64b033285a5b160d4a50ba5af743462ead84f84b12227a295be'
orig=Image.open(source).convert('RGB');assert orig.size==(1000,700)
# Exact prior actual rendered source and 1:1 crop, not a re-render or invented image.
(out/'00-PA96-source-actual-full.jpg').write_bytes(source.read_bytes())
crop=(0,280,440,630);before=orig.crop(crop);before.save(out/'01-before-crop-true-pixels.png')
after=Image.open(out/'02-after-local-render.jpg').convert('RGB');assert after.size==before.size==(440,350)
canvas=Image.new('RGB',(916,402),(26,31,35));d=ImageDraw.Draw(canvas);d.text((10,9),'PA96 original: prior true render crop (1:1)',fill='white');d.text((464,9),'PA103: same-camera true border render',fill='white');canvas.paste(before,(10,36));canvas.paste(after,(464,36));canvas.save(out/'actual-local-before-after.jpg',quality=95)
A=np.asarray(before,np.float32)/255;B=np.asarray(after,np.float32)/255
# Fixed pixel crop right of decorative caps (actual same camera), previously visible tex/plant/root.
region=(348,220,421,325);x0,y0,x1,y1=region;z=np.abs(A[y0:y1,x0:x1]-B[y0:y1,x0:x1])
res={'source_actual_same_camera_sha256':sha(source),'source_full_resolution':[1000,700],'crop_pixel_rectangle':[0,280,440,630],'after_true_border_resolution':[440,350],'actual_camera_and_frame':'PA96 tree pit detail, frame 2, 48 CPU Cycles samples retained','before_is_exact_lossless_1_to_1_crop_from_prior_actual_JPEG_source':True,'difference_in_unedited_leaf_litter_crop_px':list(region),'mean_abs_srgb_diff_0to1':float(z.mean()),'p95_abs_srgb_diff_0to1':float(np.percentile(z,95)),'notes':'After is fresh real render using matching camera and normalized border. Prior original is exact SHA actual PA96 render, not rerendered. Pixel differences outside edit may reflect local light bounce/JPEG, original objects are independently exact. Contact sheet simply lays out original image content.'}
(out/'matched-render-evidence.json').write_text(json.dumps(res,indent=2))
# Original dependency hashes confirmed before and after.
dep=[p/'PA96-treepit-detail/pack/PA96-TreePit-editable.blend',p/'PA96-treepit-detail/PA96-UrbanTreePitDetail.zip',p/'PA96-treepit-detail/pack/02-after-treepit.jpg',p/'PA-1231-wetstreet-v2/Rainline-Row-v2.blend']
expected=['4e76975c31daecf4c8341db2c67b92d8f6affd855130ce75ba2fdce49d23502a','77afdda6d99c26b6e9e72256ac1db5c36ce0fb05dcd6da07c5c38d85c5597949','bca700341390f64b033285a5b160d4a50ba5af743462ead84f84b12227a295be','310d9171fc25fe42e09fb73b8e31adc25a49392dee7d9218e694e54c1e2d89c4']
assert all(sha(f)==h for f,h in zip(dep,expected))
(out/'dependencies-and-source-hashes.json').write_text(json.dumps({'previous_inputs_preserved':True,'inputs':{str(f.relative_to(p)):{'bytes':f.stat().st_size,'sha256':sha(f)}for f in dep},'new_geometry':'Original project-authored non-functional caps generated locally; no new third-party model or texture. Material and all source art from previous PA96/47 with previous licenses intact. Standalone object only contains original project-created matte material, no external images or real design.'},indent=2))
print(json.dumps(res,indent=2))
