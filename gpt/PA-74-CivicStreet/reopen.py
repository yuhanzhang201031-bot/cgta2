import bpy,json
from pathlib import Path
p=Path(__file__).resolve().parent;out=p/'output'
def counts(o):
 obs=[q for q in o.children_recursive if q.type=='MESH'];tri=0
 for q in obs:q.data.calc_loop_triangles();tri+=len(q.data.loop_triangles)
 return {'meshes':len(obs),'triangles':tri,'translation':list(o.matrix_world.translation)}
bpy.ops.wm.open_mainfile(filepath=str(p/'work/PA74-assembled-local.blend'),use_scripts=False)
r={'Blender':bpy.app.version_string,'assembled_asset_roots':{},'images_packed':[]}
for k,t in [('sora',68678),('juniper',48876),('arcstep',13564)]:
 o=bpy.data.objects['Source placement | '+k];r['assembled_asset_roots'][k]=counts(o);assert r['assembled_asset_roots'][k]['triangles']==t
for im in bpy.data.images:
 if im.users and im.source=='FILE':
  r['images_packed'].append({'name':im.name,'packed':bool(im.packed_file)})
assert all(q['packed']for q in r['images_packed'])
r['stage_mesh_count']=sum(o.type=='MESH' for o in bpy.context.scene.objects)-sum(q['meshes']for q in r['assembled_asset_roots'].values())
bpy.ops.wm.open_mainfile(filepath=str(out/'PA74-street-stage-template.blend'),use_scripts=False)
r['template_roots']={}
for k in ('sora','juniper','arcstep'):
 o=bpy.data.objects['Source placement | '+k]
 r['template_roots'][k]={'mesh_children':counts(o)['meshes'],'source_member':o['source_member'],'source_sha256':o['source_sha256'],'translation':list(o.matrix_world.translation)}
 assert counts(o)['meshes']==0
r['note']='Local assembled large file reopened and checked, not packaged; template intentionally has empty source placements. Assembly script restores known GLBs from original ZIPs.'
(out/'reopen-check.json').write_text(json.dumps(r,indent=2));print(json.dumps(r,indent=2))
