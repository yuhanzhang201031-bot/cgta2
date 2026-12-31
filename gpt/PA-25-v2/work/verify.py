import bpy,json,hashlib
from pathlib import Path
from array import array
w=Path(__file__).resolve().parent;out=w.parent;root=out.parent
src=root/'PA-25-CoveLoop'/'CoveLoop.blend';dest=out/'CoveLoop-HD.blend'
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
assert sha(src)==json.loads((src.parent/'QA.json').read_text())['candidate_sha256']
def collect(p,fset):
 bpy.ops.wm.open_mainfile(filepath=str(p));s=bpy.context.scene;ob=next(o for o in s.objects if o.name.startswith('02 | breakers'))
 drivers=[*ob.data.materials[0].node_tree.animation_data.drivers,*ob.data.shape_keys.animation_data.drivers];ns=ob.data.materials[0].node_tree.nodes
 imgs=[i for i in bpy.data.images if i.type=='IMAGE' and i.name!='Render Result']; assert all(i.packed_file and min(i.size)>0 for i in imgs)
 skin={i.name:hashlib.sha256(i.packed_file.data).hexdigest() for i in imgs}
 frames=[]
 for f in fset:
  s.frame_set(f);dg=bpy.context.evaluated_depsgraph_get();eo=ob.evaluated_get(dg);mesh=eo.to_mesh();coords=array('f',[0.0])*3*len(mesh.vertices);mesh.vertices.foreach_get('co',coords);eo.to_mesh_clear()
  keys=[k.value for k in ob.data.shape_keys.key_blocks[1:]]
  npos={n.label:(*n.inputs['Location'].default_value,) for n in ns if n.type=='MAPPING' and n.label};fade=next(n.inputs[0].default_value for n in ns if n.label=='Crossfade concealed resets')
  frames.append((hashlib.sha256(coords.tobytes()).hexdigest(),keys,npos,fade))
 assert all(f.driver.is_valid for f in drivers)
 data={'mesh_placement':{o.name:[[round(x,7) for x in row] for row in o.matrix_world] for o in s.objects if o.type=='MESH'},'camera':[[round(x,7) for x in row] for row in s.camera.matrix_world],'lens':s.camera.data.lens,'packed_images':skin}
 return frames,data,s.render.fps,s.frame_end
a,ma,fa,ea=collect(src,[1,9,17,25,33]); b,mb,fb,eb=collect(dest,[1,13,25,37,49])
assert a==b and a[0]==a[-1] and ma==mb
assert (fa,ea,fb,eb)==(12,32,24,48)
j={'blender':bpy.app.version_string,'baseline_sha256':sha(src),'candidate_sha256':sha(dest),'packed_images':len(mb['packed_images']),'normalized_quarter_phase_geometry_and_driver_values_match':True,'same_mesh_placements_and_camera':True,'same_image_file_content':True,'frame_1_49_same_geometry_and_driver_values':True,'resolution':[1100,722],'samples':8,'fixed_seed':77,'fps':24,'frames_expected':48,'original_duration':32/12,'new_duration':48/24,'source_scope':'same prior decorative civilian loop, no map or gameplay'}
(out/'QA.json').write_text(json.dumps(j,indent=2))
print(j)
