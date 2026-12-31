import json,hashlib
from pathlib import Path
r=Path.cwd();p77=r.parent/'PA77-creekside-path';p49=r.parent/'PA-1231-understory';orig=p77/'delivery'
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
v=json.loads((orig/'verification.json').read_text());base=orig/'CreeksidePathEdge-editable.blend';glb=orig/'CreeksidePathEdge.glb';assert sha(base)==v['editable']['sha256'];assert sha(glb)==v['glb_sha256']
m=json.load(open(p49/'pack/sources.json'));a=json.load(open(p49/'pack/alpha-conversion.json'));res={'PA77_original':{'base_blend_sha256':sha(base),'base_glb_sha256':sha(glb),'archive_sha256':sha(p77/'PA77-CreeksidePathEdge.zip'),'actual_before_images':{n:sha(orig/n)for n in ['01-near-path-edge.jpg','02-medium-path-edge.jpg']},'sources_and_dependencies_sha256':sha(orig/'sources-and-dependencies.json')},'PA49_archive':{'sha256':sha(p49/'PA-1231-understory.zip')},'used_author_assets':{},'adapted_source_files':{}}
for n in ['fern_02','grass_medium_01']:
 j=m[n];res['used_author_assets'][n]=j
 for fn,v in j['files'].items():assert sha(p49/'src'/n/fn)==v['sha256']
 for f in (p49/'adapted'/n).rglob('*'):
  if not f.is_file():continue
  k=str(f.relative_to(p49/'adapted'))
  h=sha(f)
  if k in a:assert h==a[k]['sha256']
  res['adapted_source_files'][k]={'sha256':h,'bytes':f.stat().st_size}
(r/'pack'/'sources-and-dependencies.json').write_text(json.dumps(res,indent=2))
print('verified base, original plants and adapted source maps:',len(res['adapted_source_files']))
