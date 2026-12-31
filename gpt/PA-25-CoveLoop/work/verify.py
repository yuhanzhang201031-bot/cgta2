import bpy,json,math,hashlib
from pathlib import Path
P=Path(__file__).resolve().parent.parent;root=P.parent
def sha(f):return hashlib.sha256(f.read_bytes()).hexdigest()
src=root/'PA-22-coastlight'/'PA22-Intertidal-Cloudlight.blend'
original=sha(src); ref=json.loads((src.parent/'QA.json').read_text())
assert original==ref['new_sha256']
bpy.ops.wm.open_mainfile(filepath=str(P/'CoveLoop.blend'))
s=bpy.context.scene
ob=next(o for o in s.objects if o.name.startswith('02 | breakers'))
mat=ob.data.materials[0];ns=mat.node_tree.nodes
drivers=[f for f in mat.node_tree.animation_data.drivers]+[f for f in ob.data.shape_keys.animation_data.drivers]
im=[i for i in bpy.data.images if i.type=='IMAGE' and i.name!='Render Result']
assert all(i.packed_file and min(i.size)>0 for i in im)
assert s.frame_end==32 and s.render.fps==12
dg=bpy.context.evaluated_depsgraph_get()
def snapshot(f):
 s.frame_set(f)
 eo=ob.evaluated_get(dg);mesh=eo.to_mesh();v=[tuple(x.co) for x in mesh.vertices];eo.to_mesh_clear()
 keys=ob.data.shape_keys.key_blocks
 mask={n.label:[*n.inputs['Location'].default_value] for n in ns if n.type=='MAPPING' and n.label}
 fade=next(n.inputs[0].default_value for n in ns if n.label=='Crossfade concealed resets')
 return v,mask,fade,[keys['Art sway cosine'].value,keys['Art sway sine'].value]
a=snapshot(1);b=snapshot(9);c=snapshot(17);d=snapshot(33)
assert a==d
assert a[1]!=b[1] and a[2]!=b[2] and a[3]!=c[3]
delta=max(abs(x[2]-y[2]) for x,y in zip(a[0],b[0]))
assert delta>.001
assert all(f.driver.is_valid for f in drivers)
report={'version':bpy.app.version_string,'baseline_sha256':original,'candidate_sha256':sha(P/'CoveLoop.blend'),'reopened':True,'packed_images':len(im),'drivers_valid':len(drivers),'loop_frame_1_33_same_geometry_and_driver_values':True,'frame_1_vs_9_geometry_z_delta_art_units':delta,'frame_1_vs_9_mask_position_changed':True,'source_scope':'independent civilian artistic demonstration; no simulation or gameplay'}
(P/'QA.json').write_text(json.dumps(report,indent=2))
print(report)
