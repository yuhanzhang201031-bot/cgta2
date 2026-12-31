import bpy,hashlib,json,zipfile
from pathlib import Path
P=Path(__file__).resolve().parent;S=P.parent/'PA-182-MITSkyscraperRefine/PA182-MIT原塔裙楼外观独立可选精修.zip'
assert hashlib.sha256(S.read_bytes()).hexdigest()=='5c67d0ea9293e32aefd54ea575610314460f1ac22fa0365e957c06648b874e90'
with zipfile.ZipFile(S)as z:
 assert z.testzip()is None
 raw=z.read('MITSkyscraper-Podium-Comparison.blend')
 assert raw==(P.parent/'PA-182-MITSkyscraperRefine/MITSkyscraper-Podium-Comparison.blend').read_bytes()
 tmp=P/'isolated-input.blend';tmp.write_bytes(raw)
bpy.ops.wm.open_mainfile(filepath=str(tmp),load_ui=False,use_scripts=False);tmp.unlink()
o=bpy.data.objects['Candidate source geometry only, material slot repaired'];m=o.data;v=[o.matrix_world@x.co for x in m.vertices]
materials=[x.name if x else None for x in m.materials]
rows=[]
for p in m.polygons:
 xyz=[v[i]for i in p.vertices];bb=[[min(x[d]for x in xyz)for d in range(3)],[max(x[d]for x in xyz)for d in range(3)]]
 if bb[0][2]>110 or (bb[1][2]<6 and bb[1][0]>-4 and bb[0][0]<4 and bb[0][1]<-14):
  rows.append({'i':p.index,'mat':materials[p.material_index],'bounds':bb,'normal':list(o.matrix_world.to_3x3()@p.normal),'area':p.area})
print('mat',materials)
# roof near-horizontal large original surfaces, entrance front original panes/stone thresholds.
print('ROOF',[(x['mat'],x['bounds'],x['normal'],round(x['area'],2))for x in rows if x['bounds'][0][2]>111 and abs(x['normal'][2])>.8 and x['area']>5][:20])
print('ENTRANCE',[(x['mat'],x['bounds'],x['normal'],round(x['area'],2))for x in rows if x['bounds'][1][2]<5 and x['area']>.6][:30])
(P/'original-art-locations.json').write_text(json.dumps({'materials':materials,'rows':rows},indent=2)+'\n')
