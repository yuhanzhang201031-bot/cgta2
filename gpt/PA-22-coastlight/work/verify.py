import bpy,json,hashlib,struct
from pathlib import Path
from array import array
w=Path(__file__).resolve().parent;out=w.parent;root=out.parent
src=root/'PA-1231-coast'/'Intertidal.blend';dest=out/'PA22-Intertidal-Cloudlight.blend'
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def snapshot(p):
 bpy.ops.wm.open_mainfile(filepath=str(p))
 s=bpy.context.scene; geometry={}
 for o in sorted(s.objects,key=lambda o:o.name):
  if o.type!='MESH':continue
  m=o.data;coords=array('f',[0])*(3*len(m.vertices));m.vertices.foreach_get('co',coords);loop=array('i',[0])*len(m.loops);m.loops.foreach_get('vertex_index',loop)
  geometry[o.name]=dict(mesh_digest=hashlib.sha256(coords.tobytes()+loop.tobytes()).hexdigest(),transform=[[round(x,7) for x in row] for row in o.matrix_world])
 return geometry,[[round(x,7) for x in row] for row in s.camera.matrix_world],s.camera.data.lens
old=snapshot(src);new=snapshot(dest);assert old==new
meta=json.loads((root/'PA-1231-sky'/'pack'/'SOURCES.json').read_text())
record={}
for name in ('01-Daybreaks','02-Overcast','03-Afterlight'):
 world=bpy.data.worlds[name]
 assert world.use_fake_user
 env=next(n for n in world.node_tree.nodes if n.type=='TEX_ENVIRONMENT')
 im=env.image;assert tuple(im.size)==(2048,1024) and im.packed_file
 h=hashlib.sha256(im.packed_file.data).hexdigest();m=next(a for a in meta['assets'] if h==a['sha256'])
 record[name]={'source':m['source'],'sha256':h,'size':tuple(im.size)}
scene=bpy.context.scene
images=[i for i in bpy.data.images if i.type=='IMAGE' and i.name not in ('Render Result','Viewer Node')]
assert all(i.packed_file and min(i.size)>0 for i in images)
assert not [o for o in scene.objects if o.type=='LIGHT']
assert len(old[0])==88
j={'BLENDER':bpy.app.version_string,'baseline_sha256':digest(src),'new_sha256':digest(dest),'matching_geometry_objects':len(old[0]),'mesh_vertex_and_index_digests_equal':True,'all_world_transforms_equal':True,'matching_camera':True,'world_hdr_sha256s':record,'images_packed':len(images),'local_lights':0,'scene_changes':'only world lighting, refined foam texture, roughness, dielectric reflectance, render samples','map_game_integrated':False}
(out/'QA.json').write_text(json.dumps(j,indent=2,ensure_ascii=False))
print('PASS',j)
