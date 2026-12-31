from pathlib import Path
import json,zipfile,hashlib
from PIL import Image
P=Path(__file__).resolve().parent;R=P.parent
def file_sha(p):
 with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
sha=lambda b:hashlib.sha256(b).hexdigest()
deps=json.loads((P/'dependencies.json').read_text());proof=json.loads((P/'output/assembly-proof.json').read_text());re=json.loads((P/'output/reopened-verification.json').read_text())
assert len(deps)==8 and len({r['archive'] for r in deps})==7
archives={};glbs=[]
for d in deps:
 path=R/d['archive_path'];assert file_sha(path)==d['archive_sha256'] and path.stat().st_size==d['archive_bytes']
 with zipfile.ZipFile(path) as z:
  if d['archive'] not in archives:
   assert z.testzip() is None;archives[d['archive']]={'archive_sha256':d['archive_sha256'],'bytes':path.stat().st_size,'members':len(z.namelist()),'crc':True}
  data=z.read(d['member']);assert sha(data)==d['glb_sha256'] and data==(P/'work'/d['member']).read_bytes()
  for r in d['docs']:assert sha(z.read(r['source_member']))==r['sha256'] and z.read(r['source_member'])==(P/r['local_file']).read_bytes()
 glbs.append({'key':d['key'],'archive':d['archive'],'member':d['member'],'sha256':d['glb_sha256'],'bytes':d['glb_bytes'],'license_docs_exact':len(d['docs'])})
assert proof['new_building_designs']==0 and proof['building_asset_source_groups']==6 and proof['all_original_lot_rectangles_disjoint']
assert all(g['all_geometry_hash_equal'] for g in proof['groups'])
assert re['template']['no_original_asset_meshes'] and len(re['assembled']['packed_images'])==21
renders=[]
for n in ['01-overall-quarter.jpg','02-street-level.jpg']:
 p=P/'output'/n;im=Image.open(p);assert im.size==(1360,820);im.verify()
 renders.append({'path':'output/'+n,'pixels':[1360,820],'sha256':file_sha(p),'bytes':p.stat().st_size,'samples':36,'source':'Blender actual reopen render'})
out={'archives':archives,'source_members':glbs,'all_original_archive_sha_unchanged':True,'renders':renders,'model_source_groups':6,'tree_instances':7,'animation_or_game':'none','notes':'No original geometry packaged; reproducible local template and original-source references only.'}
(P/'output/final-source-proof.json').write_text(json.dumps(out,ensure_ascii=False,indent=2))
print('Source archive CRC/SHA checks',len(archives),'members',len(glbs),'render checks',len(renders))
