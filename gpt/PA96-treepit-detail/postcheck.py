from pathlib import Path
import json,hashlib
r=Path.cwd();p=r.parent;out=r/'pack';meta=json.loads((out/'inputs.json').read_text())
for rel,x in meta['previous_sources'].items():
 f=p/rel;assert f.stat().st_size==x['bytes'] and hashlib.sha256(f.read_bytes()).hexdigest()==x['sha256']
for a,src in meta['materials'].items():
 for rel,x in src.get('adapted_files',src.get('files',{})).items():
  f=r/'dependencies'/rel;assert f.stat().st_size==x['bytes'] and hashlib.sha256(f.read_bytes()).hexdigest()==x['sha256']
(out/'original-hash-postcheck.json').write_text(json.dumps({'unchanged_original_sources':meta['previous_sources'],'all_local_dependencies_verified':True},indent=2))
print('Verified all previous original file hashes and all adapted dependency bytes.')
