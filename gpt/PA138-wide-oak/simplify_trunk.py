"""Create a static distant-only derivative of the licensed oak. No changes to source leaf geometry."""
import bpy,hashlib,json,math
from pathlib import Path
r=Path.cwd();src=r/'raw/author-oak-tree.glb'
assert hashlib.sha256(src.read_bytes()).hexdigest()=='bb1280e5d6fcbb8f77cb9ca437c4b5ca1443b39395129e3b41255eea34952adc'
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(src));bpy.context.view_layer.update()
trunk=bpy.data.objects['Trunk'];leaves=bpy.data.objects['Leaves']
def st(o):
 o.data.calc_loop_triangles();v=[o.matrix_world@q.co for q in o.data.vertices]
 return {'vertices':len(o.data.vertices),'tris':len(o.data.loop_triangles),'bounds_min':[min(q[i]for q in v)for i in range(3)],'bounds_max':[max(q[i]for q in v)for i in range(3)],'uvs':len(o.data.uv_layers),'base_vertex_count':sum(q.z<.03 for q in v)}
old={'source_trunk':st(trunk),'source_leaves':st(leaves)}
bpy.ops.object.select_all(action='DESELECT');trunk.select_set(True);bpy.context.view_layer.objects.active=trunk
# Decimate the source branches/trunk conservatively. A low root group is marked as important.
# Keep leaf planes completely untouched, and original root anchor/bounds will be independently tested.
vg=trunk.vertex_groups.new(name='Protect lower root silhouette')
for v in trunk.data.vertices:
 z=(trunk.matrix_world@v.co).z
 # Give low flared roots extra weight; actual bounds and visual check are still required.
 if z<.40:vg.add([v.index],1.0,'REPLACE')
d=trunk.modifiers.new('Distant branch and trunk visual simplification','DECIMATE');d.decimate_type='COLLAPSE';d.ratio=.40;d.use_collapse_triangulate=True;d.vertex_group=vg.name;d.invert_vertex_group=True;d.vertex_group_factor=2
bpy.ops.object.modifier_apply(modifier=d.name);bpy.context.view_layer.update();old['candidate_trunk']=st(trunk)
assert old['candidate_trunk']['tris']<old['source_trunk']['tris'] and old['candidate_trunk']['uvs']==1
print(old)
(r/'trunk-geometry-preview.json').write_text(json.dumps(old,indent=2))
# Temporary derivative trunk export supplies only the new position/normal/UV/tangent/index buffers.
# Original leaves, materials, and original encoded texture bytes will remain in the exact source GLB.
bpy.ops.export_scene.gltf(filepath=str(r/'raw/temp-simplified-trunk.glb'),export_format='GLB',use_selection=True,export_apply=True,export_animations=False,export_tangents=True,export_normals=True,export_texcoords=True,export_extras=False)
