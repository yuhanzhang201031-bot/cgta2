import hashlib,json
from pathlib import Path
r=Path.cwd();f=r/'pack/source-and-raster-validation.json';m=json.loads(f.read_text());res=[]
for p,x in m['base_and_prior'].items():
 q=r.parent/p
 assert q.stat().st_size==x['bytes'],p
 assert hashlib.sha256(q.read_bytes()).hexdigest()==x['sha256'],p
 res.append({'path':p,'sha256':x['sha256'],'bytes':x['bytes']})
for p,x in m['outputs'].items():
 q=r/'work'/p
 assert q.stat().st_size==x['bytes'] and hashlib.sha256(q.read_bytes()).hexdigest()==x['sha256']
for k in ('color','normal','arm'):
 q=r.parent/'PA64-earth-materials/src/mossy_rock'/m['source']['files'][k]['file']
 assert hashlib.sha256(q.read_bytes()).hexdigest()==m['source']['files'][k]['sha256']
(r/'pack/dependencies-postcheck.json').write_text(json.dumps({'previous_inputs_unchanged':True,'checked':res,'original_CC0_source_color_normal_arm_SHA_unchanged':True},indent=2))
print(len(res),'base/prior dependencies unchanged; original CC0 sources and derivatives exact.')
