from pathlib import Path
from collections import Counter
from PIL import Image,ImageDraw
import numpy as np,hashlib,json,zipfile
P=Path(__file__).resolve().parent;R=P.parent
h=lambda b:hashlib.sha256(b).hexdigest()
def fs(p):
 with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
base=json.loads((P/'base-reference.json').read_text());newdep=json.loads((P/'dependencies.json').read_text())
p=R/base['archive_path'];assert fs(p)==base['archive_sha256']
before_path=P/'output/01-before-PA91-original.jpg';after_path=P/'output/02-after-same-camera.jpg'
with zipfile.ZipFile(p) as z:
 assert z.testzip() is None;original=z.read(base['before_member'])
 assert original==before_path.read_bytes() and h(original)==base['before_sha256']
assert fs(R/base['base_local_assembled_path'])==base['base_local_assembled_sha256']
allrecords={}
for r in base['base_prior_dependency_records']+newdep:
 p=R/r['archive_path'];assert fs(p)==r['archive_sha256']
 with zipfile.ZipFile(p) as z:
  if p.name not in allrecords:
   assert z.testzip() is None;allrecords[p.name]={'archive_sha256':r['archive_sha256'],'bytes':p.stat().st_size,'crc':True,'members':[]}
  bb=z.read(r['member']);assert h(bb)==r['glb_sha256']
  allrecords[p.name]['members'].append({'member':r['member'],'sha256':r['glb_sha256'],'bytes':len(bb)})
  if r in newdep:
   assert bb==(P/'work'/r['member']).read_bytes()
   for d in r['docs']:
    b=z.read(d['member']);assert h(b)==d['sha256'] and b==(P/d['path']).read_bytes()
assert len(allrecords)==11
a=np.asarray(Image.open(before_path).convert('RGB'));b=np.asarray(Image.open(after_path).convert('RGB'));assert a.shape==b.shape==(820,1360,3)
# Encoded RGB difference after actual separate, same-setting renders. Not geometry/physics.
boxes={'left_background':[0,340,246,557],'right_background':[935,280,1006,547],'near_shop_facade':[464,275,700,584],'near_street_surface':[420,714,1010,794]}
d=np.abs(a.astype('int16')-b.astype('int16'));metrics={}
for key,(x0,y0,x1,y1) in boxes.items():
 m=d[y0:y1,x0:x1]
 metrics[key]={'box':boxes[key],'mean_abs_RGB_difference_0_255':round(float(m.mean()),3),'p95_max_channel_difference':round(float(np.percentile(m.max(axis=2),95)),3),'positions_changed_over_10_any_channel_percent':round(float((m.max(axis=2)>10).mean()*100),3)}
scene=json.loads((P/'output/scene-proof.json').read_text());assert scene['base_visual_fingerprint']==scene['after_original_state_sha256']==scene['after_pack_old_state_sha256'];assert scene['new_building_designs']==0 and scene['distant_existing_designs']==4
assert scene['settings']['samples']==36 and scene['settings']['x']==1360 and scene['settings']['y']==820
vis=json.loads((P/'output/static-visibility-comparison.json').read_text());assert len(vis['full_frame_after']['new_backdrop_counts'])==4 and all(v>0 for v in vis['full_frame_after']['new_backdrop_counts'].values())
report={'prior_PA91_archive_sha':base['archive_sha256'],'before_sha256':fs(before_path),'after_sha256':fs(after_path),'pixel_dimensions':[1360,820],'source_archive_crcs':allrecords,'prior_original_source_local_unchanged':True,'original_scene_fingerprint_exact':True,'rgb_metrics':metrics,'visible_background_geometry_sample':vis,'notes':'Original PA91 before actual JPEG copied byte-for-byte. After is new actual Cycles render at same saved camera and settings. Pixel difference is affected by changed distant shadows, indirect lighting and sampling; not a claim of pixel-identical near scene despite original geometry identity.'}
(P/'output/verification.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
# two raw true stills delivered plus a small labeled actual comparison montage (merely resized).
canvas=Image.new('RGB',(1392,448),'#13202c');d=ImageDraw.Draw(canvas)
for idx,(im,label)in enumerate([(Image.fromarray(a),'PA91 original / before'),(Image.fromarray(b),'PA99 same camera / after')]):
 im.thumbnail((676,410),Image.Resampling.LANCZOS);x=10+idx*692;canvas.paste(im,(x,32));d.text((x,8),label,fill='#edf1f4')
canvas.save(P/'output/comparison.jpg',quality=92)
print('11 original collections, 4 added visible, original base hash and two real renders verified. RGB metrics:',metrics)
