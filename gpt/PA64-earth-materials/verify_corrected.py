import bpy,json,hashlib,os,numpy as np
from pathlib import Path
r=Path.cwd();n=os.environ['EARTH_ASSET'];p=r/'pack'/n;f=r/'corrected'/n/f'{n}.blend';orig=p/f'{n}.blend';src=r/'src'/n
def snapshot(p):
 bpy.ops.wm.open_mainfile(filepath=str(p))
 m=next(o.data for o in bpy.data.objects if o.name.startswith('Earth sample · '));m.calc_loop_triangles()
 vv=np.empty(3*len(m.vertices),np.float32);m.vertices.foreach_get('co',vv)
 uv=np.empty(2*len(m.uv_layers.active.data),np.float32);m.uv_layers.active.data.foreach_get('uv',uv)
 fp=hashlib.sha256(vv.tobytes()+uv.tobytes()).hexdigest()
 c=bpy.context.scene.camera;cam={'location':list(c.location),'rotation_euler':list(c.rotation_euler),'lens':c.data.lens}
 imgs={}
 for i in bpy.data.images:
  if not i.users or i.source!='FILE':continue
  assert i.packed_file
  hh=hashlib.sha256(i.packed_file.data).hexdigest();origfile=src/i.name;assert origfile.is_file() and hashlib.sha256(origfile.read_bytes()).hexdigest()==hh
  imgs[i.name]={'sha256':hh,'source_byte_exact':True,'packed_bytes':i.packed_file.size}
 mat=m.materials[0]
 return {'mesh_vertex_uv_sha256':fp,'camera':cam,'tris':len(m.loop_triangles),'packed_original_images':imgs,'material_signature':[(n.type,n.name)for n in mat.node_tree.nodes]}
a=snapshot(orig);b=snapshot(f);assert a==b
v={'original_and_corrected_mesh_material_camera_same':True,'snapshot':b,'corrected_blend_sha256':hashlib.sha256(f.read_bytes()).hexdigest(),'original_blend_sha256':hashlib.sha256(orig.read_bytes()).hexdigest(),'corrected_blend_bytes':f.stat().st_size,'corrected_preview_lights':{'exposure':bpy.context.scene.view_settings.exposure,'view_transform':bpy.context.scene.view_settings.view_transform,'render_modes':['day','overcast','raking']}}
(f.parent/'verification-corrected.json').write_text(json.dumps(v,indent=2));print(json.dumps(v,indent=2))
