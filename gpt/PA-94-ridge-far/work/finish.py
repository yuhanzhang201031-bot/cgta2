import json,hashlib,struct,os,zipfile
import numpy as np
from PIL import Image,ImageDraw,ImageFont
from scipy.ndimage import binary_erosion,distance_transform_edt,gaussian_filter
from pathlib import Path
w=Path(__file__).resolve().parent;out=w.parent;root=out.parent
qa=json.loads((w/'QA-raw.json').read_text());edit=json.loads((w/'editable-reopen.json').read_text())
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
a=np.array(Image.open(out/'A-full.jpg').convert('RGB'),dtype=np.float32);b=np.array(Image.open(out/'B-full.jpg').convert('RGB'),dtype=np.float32)
ma=np.array(Image.open(out/'A-mask.png').convert('L'))>=128;mb=np.array(Image.open(out/'B-mask.png').convert('L'))>=128
assert ma.shape==mb.shape==a.shape[:2]==b.shape[:2]
inter=ma&mb;union=ma|mb;core=binary_erosion(inter,iterations=5)
# Symmetric mask-boundary displacement measured in original frame pixels.
ba=ma^binary_erosion(ma);bb=mb^binary_erosion(mb)
d1=distance_transform_edt(~ba)[bb];d2=distance_transform_edt(~bb)[ba];d=np.r_[d1,d2]
fl=abs(a-b);ap=gaussian_filter(a,sigma=(2,2,0));bp=gaussian_filter(b,sigma=(2,2,0))
gray=lambda x:x@np.array([.2126,.7152,.0722])
def high(x):
 g=gray(x);return g-gaussian_filter(g,1.8)
high_a=high(a)[core];high_b=high(b)[core]
before=qa['target_before']['triangles'];after=qa['target_actual_reimport']['triangles']
vis={'frame_size_px':[int(a.shape[1]),int(a.shape[0])], 'visible_target_old_fraction':float(ma.mean()),'visible_target_new_fraction':float(mb.mean()),'intersection_over_union':float(inter.sum()/union.sum()),'outline_symmetric_mean_px':float(d.mean()), 'outline_symmetric_p95_px':float(np.quantile(d,.95)), 'outline_symmetric_p99_px':float(np.quantile(d,.99)), 'outline_symmetric_max_px':float(d.max()), 'core_mask_pixels':int(core.sum()),'full_frame_RGB_MAE_0_255':float(fl.mean()), 'target_core_RGB_MAE_0_255':float(fl[core].mean()), 'target_core_lowpass_sigma2_RGB_MAE_0_255':float(abs(ap-bp)[core].mean()),'target_core_local_highpass_luma_std_before':float(high_a.std()),'target_core_local_highpass_luma_std_after':float(high_b.std()), 'target_core_local_highpass_std_ratio':float(high_b.std()/high_a.std()),'note':'Masks are separately actually rendered object-identity artwork output, threshold 128. RGB and texture statistics compare the exact same camera, original photos, lighting and renderer sample settings. Not physical performance or real geography. Per-pixel shading and noise differ.'}
print(json.dumps(vis,indent=2),flush=True)
# Numeric acceptance plus human visual review before package.
gate={'triangle_reduction_at_least_45_percent':(1-after/before)>=.45,'target_visibility_at_least_15_percent':ma.mean()>=.15,'silhouette_iou_at_least_0_98':vis['intersection_over_union']>=.98,'outline_p95_at_most_2_px':vis['outline_symmetric_p95_px']<=2,'target_core_RGB_mae_at_most_7':vis['target_core_RGB_MAE_0_255']<=7,'target_core_lowpass_mae_at_most_4':vis['target_core_lowpass_sigma2_RGB_MAE_0_255']<=4,'texture_local_highpass_ratio_85_to_115_percent':.85<=vis['target_core_local_highpass_std_ratio']<=1.15}
gate={k:bool(v) for k,v in gate.items()}
# GLB self-contained and texture sizes, no geometry compression.
glb=out/'Slate-Needle-ridge-sculpture-medium.glb';data=glb.read_bytes();magic,version,total=struct.unpack_from('<4sII',data,0);assert magic==b'glTF' and version==2 and total==len(data)
length,typ=struct.unpack_from('<I4s',data,12);j=json.loads(data[20:20+length]);assert typ==b'JSON'
assert len(j['nodes'])==1 and len(j['meshes'])==1 and len(j['images'])==3 and all('bufferView' in im and 'uri' not in im for im in j['images']) and all('uri' not in x for x in j['buffers'])
assert not any('draco' in x.lower() for x in j.get('extensionsUsed',[]))
# Count selected-geometry buffer bytes in real old/new files (no texture bytes).
source=root/'PA-61-v2-pbr/Slate-Needle-PBR-art.glb'
with source.open('rb') as f:
 f.seek(12);ln,tag=struct.unpack('<I4s',f.read(8));oldjson=json.loads(f.read(ln))
def geom_bytes(doc):
 m=next(m for m in doc['meshes'] if 'principal carved ridge face' in m['name'])
 ids=set()
 for prim in m['primitives']:
  ids.update(prim['attributes'].values());ids.add(prim['indices'])
 views={doc['accessors'][i]['bufferView'] for i in ids}
 return sum(doc['bufferViews'][i]['byteLength'] for i in views)
old_geom=geom_bytes(oldjson);new_geom=geom_bytes(j)
# Old and new were actually reimported and exact image SHA checked; estimate only texture RGBA8 base levels, unchanged.
original_maps=qa['target_before']['materials'][0]['maps'];unique={v['sha256']:v['size'] for vals in original_maps.values() for v in vals}
image_bytes=sum(s[0]*s[1]*4 for s in unique.values())
# Actual side-by-side overview and detail crops. These are layout images, not generated scenery.
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',21)
small=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',16)
def pair(filename,box=None):
 x=[Image.open(out/p).convert('RGB') for p in ['A-full.jpg','B-full.jpg']]
 if box:x=[q.crop(box) for q in x]
 scale=min(1.,700/x[0].width)
 x=[q.resize((round(q.width*scale),round(q.height*scale)),Image.Resampling.LANCZOS) for q in x]
 ww=x[0].width*2+24;hh=x[0].height+75;c=Image.new('RGB',(ww,hh),(24,31,39));dr=ImageDraw.Draw(c)
 dr.text((12,9),f'A  original: {before:,} triangles',font=font,fill=(240,245,250))
 dr.text((12+x[0].width,9),f'B  medium art: {after:,} triangles',font=font,fill=(240,245,250))
 c.paste(x[0],(6,38));c.paste(x[1],(18+x[0].width,38))
 dr.text((12,hh-28),'Same Blender camera, same lighting and textures. Scene is a fictional decorative artwork.',font=small,fill=(180,200,214));c.save(out/filename,quality=94)
pair('same-camera-overview.jpg');pair('same-camera-ridge-detail.jpg',(350,65,980,530))
overlay=np.zeros((*ma.shape,3),dtype=np.uint8);overlay[:]=[22,27,44];overlay[inter]=[220,222,225];overlay[ma&~mb]=[236,76,98];overlay[mb&~ma]=[62,224,190];Image.fromarray(overlay).save(out/'outline-mask-difference.png')
finalqa={k:v for k,v in qa.items() if k not in ('before_other_meshes','after_other_meshes')}
finalqa.update({'expanded_scene_triangle_reduction_absolute':qa['source_total_triangles']-qa['comparison_total_triangles'],'expanded_scene_triangle_reduction_pct':100*(1-qa['comparison_total_triangles']/qa['source_total_triangles']), 'target_triangle_reduction_pct':100*(1-after/before),'material_texture_RGBA8_estimated_uncompressed_base_level_bytes_before':image_bytes, 'material_texture_RGBA8_estimated_uncompressed_base_level_bytes_after':image_bytes,'old_selected_geometry_GLTF_bufferview_bytes':old_geom,'new_selected_geometry_GLTF_bufferview_bytes':new_geom,'geometry_buffer_reduction_pct':100*(1-new_geom/old_geom),'texture_memory_note':'No texture downsizing; theoretical decoded base-level RGBA8 estimate unchanged, not measured GPU memory.', 'old_rebuilt_vs_previous_PA61v2_RGB_MAE':float(abs(a-np.array(Image.open(root/'PA-61-v2-pbr/pbr-overview.jpg').convert('RGB'),dtype=np.float32)).mean()),'visual_metrics':vis,'numeric_quality_gates':gate,'real_actual_previews':{p:sha(out/p) for p in qa['preview_paths']},'editor_real_reopen':edit,'glb_validation':{'embedded_images':len(j['images']),'external_uris':0,'nodes':len(j['nodes']),'meshes':len(j['meshes']),'draco':False},'static_scope':'One independent fictional scenic carved mountain sculpture only, no navigable geography, military, actual map, gameplay, or physics.'})
(out/'QA.json').write_text(json.dumps(finalqa,indent=2))
print('QUALITY_GATES',gate,'SIZE',glb.stat().st_size,flush=True)
