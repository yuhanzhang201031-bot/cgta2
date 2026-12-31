from pathlib import Path
import zipfile,hashlib,json
P=Path(__file__).resolve().parent;R=P.parent
def fsha(p):
 with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
assets=[
('NorthFold','PA-1231-warehouse/PA-1231-warehouse-NorthFold.zip','NorthFold-LOD0.glb','PA-1231-warehouse/NorthFold-LOD0.glb'),
('RivetWorks','PA-1231-industrial/PA-1231-industrial-RivetWorks.zip','art/Rivet-Works.glb','PA-1231-industrial/art/Rivet-Works.glb'),
('SlateParcel','PA-1231-cargo-van/PA-1231-PA116-Slate-Parcel-民用厢式车.zip','Slate-Parcel-LOD0.glb','PA-1231-cargo-van/Slate-Parcel-LOD0.glb'),
('lamp','PA-1231-wetstreet/PA-47-雨线街-干湿民用街景.zip','source/assets/poste_luz.glb','PA-1231-wetstreet/source/assets/poste_luz.glb'),
('road albedo','PA-1231-wetstreet/PA-47-雨线街-干湿民用街景.zip','source/assets/road-albedo.jpg','PA-1231-wetstreet/source/assets/road-albedo.jpg'),
('road roughness','PA-1231-wetstreet/PA-47-雨线街-干湿民用街景.zip','source/assets/road-rough.jpg','PA-1231-wetstreet/source/assets/road-rough.jpg'),
('CreekGarden','PA-1231-greenery/PA-1231-Greenery-CreekGarden.zip','CreekGarden_LOD1.glb','PA-1231-greenery/pack/CreekGarden_LOD1.glb'),
('NorthFold review only','PA-1231-warehouse/PA-1231-warehouse-NorthFold.zip','NorthFold-LOD1.glb','PA-1231-warehouse/NorthFold-LOD1.glb'),
('RivetWorks review only','PA-1231-rivetworks-lod/PA-1231-PA98-RivetWorks-远景LOD1补件.zip','Rivet-Works-LOD1.glb','PA-1231-rivetworks-lod/Rivet-Works-LOD1.glb')]
rows=[];zcache={}
for label,z,member,local in assets:
 a=R/z
 if z not in zcache:
  with zipfile.ZipFile(a) as f:assert f.testzip() is None
  zcache[z]=fsha(a)
 with zipfile.ZipFile(a) as f:b=f.read(member)
 hs=hashlib.sha256(b).hexdigest();assert hs==fsha(R/local)
 rows.append(dict(label=label,archive=z,archive_sha=zcache[z],member=member,member_sha=hs,file=local,bytes=len(b),used=not label.endswith('review only')))
(P/'dependencies.json').write_text(json.dumps(rows,indent=2,ensure_ascii=False)+'\n')
