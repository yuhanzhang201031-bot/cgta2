from pathlib import Path
import json,hashlib,zipfile
import numpy as np
from PIL import Image,ImageDraw
P=Path(__file__).resolve().parent;R=P.parent
def fs(p):
 with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
sha=lambda b:hashlib.sha256(b).hexdigest()
base=json.loads((P/'base-reference.json').read_text())
p=R/base['archive'];assert fs(p)==base['archive_sha256']
before=P/'output/01-before-PA99-original.jpg';after=P/'output/02-after-same-camera.jpg'
with zipfile.ZipFile(p)as z:
 assert z.testzip()is None
 assert z.read(base['original_before_member'])==before.read_bytes() and fs(before)==base['original_before_sha256']
assert fs(R/base['local_assembled_path'])==base['local_assembled_sha256']
allsource={}
for r in base['PA91_source_dependency_records']+base['PA99_older_source_dependency_records']:
 q=R/r['archive_path'];assert fs(q)==r['archive_sha256']
 with zipfile.ZipFile(q)as z:
  if r['archive']not in allsource:
   assert z.testzip()is None;allsource[r['archive']]={'archive_sha256':r['archive_sha256'],'crc':True,'members':[]}
  b=z.read(r['member']);assert sha(b)==r['glb_sha256'];allsource[r['archive']]['members'].append({'member':r['member'],'sha256':sha(b)})
records=json.loads((P/'dependencies.json').read_text())
for r in records:
 q=R/r['archive'];assert fs(q)==r['archive_sha256']
 with zipfile.ZipFile(q)as z:
  assert z.testzip() is None;allsource.setdefault(q.name,{'archive_sha256':r['archive_sha256'],'crc':True,'members':[]})
  for d in r['files']+r['docs']:
   b=z.read(d['member']);assert sha(b)==d['sha256'] and (P/d['file']).read_bytes()==b
   allsource[q.name]['members'].append({'member':d['member'],'sha256':d['sha256']})
near_original=records[0]['files'][1]['sha256'];near_copy=records[1]['files'][0]['sha256'];assert near_original==near_copy
assert records[1]['files'][1]['sha256']=='ccb683ee45ae16dbd67937115e9c6ae48b9103a17f7831215d4929f0f0d4c50a'
oldproof=json.loads((P/'initial-frame-repair-evidence.json').read_text());geom=json.loads((P/'output/patch-geometry-proof.json').read_text())
assert oldproof['welded_nonmanifold_edge_count_across_mesh_objects']==8 and geom['welded_nonmanifold_edge_count_across_mesh_objects']==0
assert fs(P/'output/Rill-Sidewall-Near-Decor.glb')==geom['glb_sha256']
oldscene=json.loads((P/'output/same-scene-proof.json').read_text());assert oldscene['old_state_before']==oldscene['old_state_after']==oldscene['old_state_after_pack'] and oldscene['patch_triangles']==geom['triangles']
assert oldscene['render']['samples']==36 and oldscene['render']['x']==1360 and oldscene['render']['y']==820
a=np.asarray(Image.open(before).convert('RGB'));b=np.asarray(Image.open(after).convert('RGB'));assert a.shape==b.shape==(820,1360,3)
d=np.abs(a.astype('int16')-b.astype('int16'));side=Image.new('1',(1360,820));ImageDraw.Draw(side).polygon([(315,283),(511,237),(511,615),(315,575)],fill=1);sel=np.asarray(side)
def stat(m):
 return {'RGB_mean_abs_difference_0_255':round(float(m.mean()),3),'p95_max_channel_difference':round(float(np.percentile(m.max(axis=-1),95)),3),'pct_positions_over_10_any_channel':round(float((m.max(axis=-1)>10).mean()*100),3)}
metrics={'target_wall_polygon':stat(d[sel])}
for k,(x0,y0,x1,y1)in {'near_front_unchanged_crop':[525,270,705,604],'near_street_unmodified_crop':[500,714,1010,794],'background_existing_crop':[20,220,200,430]}.items():
 metrics[k]=stat(d[y0:y1,x0:x1])
q=Image.new('RGB',(820,530),'#111e29');dr=ImageDraw.Draw(q)
for i,(im,t)in enumerate([(Image.fromarray(a),'PA99 original side'),(Image.fromarray(b),'PA107 physical brick relief and blind recesses')]):
 crop=im.crop((265,195,550,645));crop.thumbnail((380,460));x=12+i*408
 q.paste(crop,(x+50,42));dr.text((x,12),t,fill='#eef2f3')
q.save(P/'output/same-area-crop-comparison.jpg',quality=93,subsampling=0)
r={'source_archives':allsource,'prior_PA99_archive_sha':base['archive_sha256'],'original_before_sha':fs(before),'same_camera_after_sha':fs(after),'dimensions':[1360,820],
 'original_near_glb_source_sha_unchanged':near_original,'original_far_glb_source_sha_unchanged':records[1]['files'][1]['sha256'],'original_editable_near_source_sha_unchanged':records[0]['files'][0]['sha256'],
 'patch_glb_sha':geom['glb_sha256'],'patch_blend_sha':fs(P/'output/Rill-Sidewall-Near-Decor.blend'),'geometry_reimport_verified':True,
 'repair':{'first_overlay_glb_sha_rejected':oldproof['glb_sha256'],'first_overlay_welded_four_face_edges':8,'final_overlay_welded_nonmanifold_edges':0,'note':'Changed two four-bar decorative frame corners to one shared solid ring each. Only final patch files delivered.'},
 'original_scene_fingerprint_equal':True,'rgb_metrics':metrics,'note':'Two actual same-camera Cycles renders, old PA99 copied byte-identically and new actual scene. RGB differences include indirect light/occlusion/sampling; no actual game, navigation, structural or performance claims.'}
(P/'output/verification.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));print('CRC/SHA verified',len(allsource),'unique underlying source ZIPs; original remained unchanged. RGB metrics:',metrics)
