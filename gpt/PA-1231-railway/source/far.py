import bpy,hashlib,json
from pathlib import Path
P=Path(__file__).resolve().parent.parent
bpy.ops.wm.open_mainfile(filepath=str(P/'Juniper-Vale.blend'))
def sh(p):return hashlib.sha256(p.read_bytes()).hexdigest()
bpy.ops.object.select_all(action='DESELECT')
cols=[bpy.data.collections[n] for n in ['Licensed Kenney shells and wheels (restyled)','Original trim, both LODs']]
obs=[o for c in cols for o in c.objects if o.type=='MESH' and not o.name.startswith(('Tourist carriage lettering','Fictional locomotive crest'))]
for o in obs:o.select_set(True);o.data.calc_loop_triangles()
fn=P/'Juniper-Train-far.glb'
bpy.ops.export_scene.gltf(filepath=str(fn),use_selection=True,export_format='GLB',export_animations=False,export_extras=True)
j=json.loads((P/'composition.json').read_text())
j['art_exports_train_only'][fn.name]={'objects':len(obs),'triangles':sum(len(o.data.loop_triangles) for o in obs),'bytes':fn.stat().st_size,'sha256':sh(fn),'removed_near_microletter_meshes':True}
(P/'composition.json').write_text(json.dumps(j,indent=2,ensure_ascii=False)+'\n')
print('FAR',j['art_exports_train_only'][fn.name])
