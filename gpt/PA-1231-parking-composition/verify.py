"""Independent Blender reopen: relative base link, art positions, sources unchanged, no hidden external assets."""
from pathlib import Path
import bpy,json,hashlib,numpy as np,collections
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view
R=Path(__file__).resolve().parent;F=R/'PA154-parked-street-art.blend';P=json.loads((R/'placement-and-relative-link.json').read_text());sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
bpy.ops.wm.open_mainfile(filepath=str(F));S=bpy.context.scene;bpy.context.view_layer.update()
assert len(bpy.data.libraries)==1;lib=bpy.data.libraries[0]
assert lib.filepath==P['background_link_in_blend'] and lib.filepath.startswith('//')
resolved=Path(bpy.path.abspath(lib.filepath,library=None)).resolve()
assert sha(resolved)==P['background_sha256']
base=[o for o in S.objects if o.type=='MESH' and o.library];assert len(base)==501
local=[o for o in S.objects if o.type=='MESH' and not o.library];assert len(local)==80
def vertices(o):
 a=np.empty(len(o.data.vertices)*3,dtype=np.float64);o.data.vertices.foreach_get('co',a);a=a.reshape(-1,3);M=np.array(o.matrix_world);return a@M[:3,:3].T+M[:3,3]
res={}
for k,r in P['local_collections'].items():
 assert sha(R.parent/r['source'])==r['sha256']
 c=bpy.data.collections[r['collection']];obs=[o for o in c.objects if o.type=='MESH'];root=bpy.data.objects[r['editable_parent']];assert root in c.objects[:]
 assert len(obs)==r['actual_mesh_objects'] and all(o.parent==root for o in obs)
 for o in obs:o.data.calc_loop_triangles();assert not o.animation_data and not o.rigid_body
 a=np.concatenate([vertices(o) for o in obs]);b=np.array([a.min(0),a.max(0)]);delta=float(np.max(np.abs(b-np.array(r['actual_transformed_bbox']))))
 assert delta<1e-5,(k,delta)
 assert sum(len(o.data.loop_triangles) for o in obs)==r['triangles']
 for w in r['wheel_ground_samples']:
  name=f"PA154 {k} | "+w['source_object'];o=next(o for o in obs if o.name==name)
  actual_z=float(vertices(o)[:,2].min())
  support=w['background_support_z'];assert abs(actual_z-support)<.025,(k,name,actual_z,support)
 res[k]={'source_sha256':r['sha256'],'mesh_objects':len(obs),'triangle_count':r['triangles'],'global_bbox_delta_art_units':delta,'world_bounds':b.tolist(),'separable_collection':c.name,'editable_parent':root.name,'triangles_original_import_preserved':True}
# Packed material image dependencies and relative parent library.
local_mats=set(m for o in local for m in o.data.materials if m);images=set(n.image for m in local_mats if m.use_nodes for n in m.node_tree.nodes if n.type=='TEX_IMAGE' and n.image)
imgrec=[]
for im in sorted(images,key=lambda j:j.name):
 packed=im.packed_file is not None or bool(im.packed_files)
 assert packed or im.source=='GENERATED',(im.name,im.source,im.filepath)
 imgrec.append({'name':im.name,'size':list(im.size),'packed_in_local_blend':bool(packed),'generated':im.source=='GENERATED'})
proj={}
for c in [o for o in S.objects if o.type=='CAMERA' and o.name.startswith('PA154 0')]:
 p={}
 for k,d in res.items():
  lo,hi=d['world_bounds'];pts=[world_to_camera_view(S,c,Vector((x,y,z))) for x in [lo[0],hi[0]] for y in [lo[1],hi[1]] for z in [lo[2],hi[2]]]
  xy=np.array([[q.x,q.y] for q in pts]);p[k]={'conservative_screen_box':[xy.min(0).tolist(),xy.max(0).tolist()],'camera_front':all(q.z>0 for q in pts),'scope':'Projection only; not occlusion visibility.'}
 proj[c.name]=p
rec={'blender':bpy.app.version_string,'scene_file':F.name,'sha256':sha(F),'background_library_path':lib.filepath,'background_sha256':sha(resolved),'linked_background_meshes':len(base),'local_vehicle_and_cycle_meshes':len(local),'all_separable_collections':res,'local_materials':len(local_mats),'local_packed_images':imgrec,'camera_conservative_projection':proj,'static_art_only':True,'no_game_no_deployment':True}
(R/'reopened-art-check.json').write_text(json.dumps(rec,indent=2,ensure_ascii=False));print('REOPEN_PASS',len(images),[(k,v['global_bbox_delta_art_units']) for k,v in res.items()])
