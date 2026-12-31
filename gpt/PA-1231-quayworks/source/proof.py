import json,hashlib
from pathlib import Path
P=Path(__file__).resolve().parent.parent;root=P.parent
d={
'NorthFold-LOD0.glb':'PA-1231-warehouse/NorthFold-LOD0.glb',
'Rivet-Works.glb':'PA-1231-industrial/art/Rivet-Works.glb',
'Tideline.glb':'PA-1231-market/Tideline.glb',
'Rill.glb':'PA-1231-wetstreet/source/assets/Rill.glb',
'Loom.glb':'PA-1231-wetstreet/source/assets/Loom.glb',
'poste_luz.glb':'PA-1231-wetstreet/source/assets/poste_luz.glb',
'CreekGarden_LOD1.glb':'PA-1231-greenery/pack/CreekGarden_LOD1.glb',
'CreekGarden_LOD2.glb':'PA-1231-greenery/pack/CreekGarden_LOD2.glb',
'road-albedo.jpg':'PA-1231-road/road-albedo.jpg',
'road-rough.jpg':'PA-1231-road/road-rough.jpg',
'Sea-unique-normal.jpg':'PA-37-v2-water/work/Sea-unique-normal.jpg',
'Sea-unique-rough.jpg':'PA-37-v2-water/work/Sea-unique-rough.jpg'}
def sh(p):return hashlib.sha256(p.read_bytes()).hexdigest()
j={}
for n,path in d.items():
 a=root/path;b=P/'source/assets'/n
 oldsha=sh(a);newsha=sh(b)
 assert oldsha==newsha;assert a.stat().st_size==b.stat().st_size
 j[n]={'existing_asset_relative_path':path,'sha256':oldsha,'bytes':a.stat().st_size,'exact_copy':True}
(P/'original-file-proof.json').write_text(json.dumps(j,indent=2,ensure_ascii=False)+'\n')
