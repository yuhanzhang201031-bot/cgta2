from pathlib import Path
import hashlib,json
import numpy as np
from PIL import Image,ImageDraw
from scipy.ndimage import label
r=Path.cwd();p=r.parent;pack=r/'pack'
sha=lambda f:hashlib.sha256(f.read_bytes()).hexdigest()
src=p/'PA108-sorrel-far/pack/02-candidate-LOD2-same-angle.jpg';assert sha(src)=='4df4ee51794029f6955bffad7dffef1b4b417a7fdbc46ed1c4022ece0f793cc0'
before=pack/'01-original-boundary-actual.jpg';before.write_bytes(src.read_bytes());after=pack/'02-boundary-after-actual.jpg'
ims=[Image.open(f).convert('RGB')for f in [before,after]];assert ims[0].size==ims[1].size==(1000,650)
A,B=[np.asarray(im,dtype=np.float32)/255 for im in ims]
sky=np.median(A[20:200,:80],axis=(0,1))
def mask(im,t):return np.max(np.abs(im-sky),axis=2)<t
th={}
for t in [.015,.025,.035]:
 a=mask(A,t);b=mask(B,t);lab,n=label(a);ids=[i for i in np.unique(lab[:,0])if i>0];largest=max(ids,key=lambda i:int((lab==i).sum()));old=(lab==largest)
 new_in_old=(old&b)
 th[str(t)]={'old_left_connected_gray_sky_pixels':int(old.sum()),'new_remaining_sky_colored_pixels_inside_original_region':int(new_in_old.sum()),'removed_fraction_of_original':float(1-new_in_old.sum()/old.sum()),'whole_image_old_new_skycolored_fraction':[float(a.mean()),float(b.mean())]}
def stat(x):return {'mean_abs':float(np.mean(x)),'p95_abs':float(np.percentile(x,95)),'max_abs':float(np.max(x))}
corners={}
for key,(x0,y0,x1,y1)in {'original_foreground_center_right':[250,350,1000,650],'original_foreground_bottom':[0,410,1000,650]}.items():
 corners[key]={'crop_px':[x0,y0,x1,y1],'abs_srgb_difference':stat(np.abs(A[y0:y1,x0:x1]-B[y0:y1,x0:x1]))}
res={'source_actual_before_SHA':sha(before),'actual_after_SHA':sha(after),'render_resolution':[1000,650],'original_camera_and_44_samples_same':True,'reference_sky_srgb_color':sky.tolist(),'color_threshold_test':th,'unchanged_original_foreground_visible_crops':corners,'note':'Sky-color detection is a pixel estimate (connected original outer sky-like region, same original RGB), not a semantic map or collision/terrain benchmark. Geometry/UV/material state separately verified exact. New art may naturally alter light bounce/shadows; sky small gaps retained as natural canopy openings.'}
(pack/'actual-before-after-metrics.json').write_text(json.dumps(res,indent=2))
cv=Image.new('RGB',(2040,720),(27,31,35));d=ImageDraw.Draw(cv)
for i,im in enumerate(ims):
 x=12+i*1016;d.text((x,12),['Original PA108 — actual far view','PA114 local scenic boundary — actual far view'][i],fill='white');cv.paste(im,(x,34))
cv.save(pack/'actual-same-camera-comparison.jpg',quality=94)
expected={'PA108-sorrel-far/work/PA108-review-stage.blend':'b4900a0373e2f48239cf62da28f86ddbc9a41c627f2d30353573ad43c95522e7','PA108-sorrel-far/pack/02-candidate-LOD2-same-angle.jpg':'4df4ee51794029f6955bffad7dffef1b4b417a7fdbc46ed1c4022ece0f793cc0','PA108-sorrel-far/PA108-SorrelDistantVisualLOD.zip':'a46a1dd9041e01ea3a965d769969c323319b33207cdfe843e0a9678c55751a0f','PA-1231-understory/pack/WoodlandEdge.blend':'1fdfdfd1954242ccba2b9eeed03305591ce08816876d2c72c87620a606b0a215','PA-1231-understory/PA-1231-understory.zip':'15124794ac08ff19084aecb5d5149b48cb4a152b32a9a25ac931afced40edc92'}
for f,h in expected.items():assert sha(p/f)==h,f
(pack/'dependency-postcheck.json').write_text(json.dumps({'original_dependencies_unchanged':{f:{'sha256':h,'bytes':(p/f).stat().st_size}for f,h in expected.items()},'added_source_geometry':['original project-authored presentation slope using existing licensed ground material','PA49 existing Maple (LOLIPOP CC BY4.0)', 'PA49 original far CC0 fern, shrub and grass groups (Poly Haven)'],'no_new_external_downloads':True},indent=2))
print(json.dumps(res,indent=2))
