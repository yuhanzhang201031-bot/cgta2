import bpy,hashlib,json
import numpy as np
from pathlib import Path
from mathutils import Vector
w=Path(__file__).resolve().parent;out=w.parent
p=json.loads((out/'patch-transforms.json').read_text());dst=out/'Ochre-Hollow-contact-v2.blend';sha=lambda x:hashlib.sha256(x.read_bytes()).hexdigest()
assert sha(dst)==p['independent_candidate_blend_sha256'];bpy.ops.wm.open_mainfile(filepath=str(dst))
s=bpy.context.scene;bpy.context.view_layer.update();deps=bpy.context.evaluated_depsgraph_get();ge=bpy.data.objects['Ochre hollow | one continuous dry earth surface'].evaluated_get(deps)
def state(ob):
 return {'location':list(ob.location),'rotation_euler':list(ob.rotation_euler),'scale':list(ob.scale),'rotation_mode':ob.rotation_mode,'matrix_world':[list(r)for r in ob.matrix_world]}
def geom(mesh):
 h=hashlib.sha256()
 for cls,attr,typ,n in [(mesh.vertices,'co',np.float32,3),(mesh.loops,'vertex_index',np.int32,1),(mesh.polygons,'loop_total',np.int32,1)]:
  a=np.zeros(len(cls)*n,typ);cls.foreach_get(attr,a);h.update(a.tobytes())
 for uv in mesh.uv_layers:
  a=np.zeros(len(uv.data)*2,np.float32);uv.data.foreach_get('uv',a);h.update(a.tobytes())
 return h.hexdigest()
assert {m.name:geom(m)for m in {o.data for o in s.objects if o.type=='MESH'}}==p['all_mesh_geometry_and_UV_Sha_exact']
assert {i.name:hashlib.sha256(i.packed_file.data).hexdigest()for i in bpy.data.images if i.type=='IMAGE'and i.packed_file}==p['all_packed_images_exact']
targets={r['name']for r in p['changes']}
assert hashlib.sha256(json.dumps({ob.name:state(ob)for ob in s.objects if ob.name not in targets},sort_keys=True).encode()).hexdigest()==p['original_non_target_state_sha256']
# Independently recast actual upper and lower mesh surfaces on the same art contact sample grid.
def inspect(ob,n=21):
 vv=np.asarray([ob.matrix_world@v.co for v in ob.data.vertices],dtype=float);mi=vv.min(0);ma=vv.max(0);k=max(ma[0]-mi[0],ma[1]-mi[1]);inv=ob.matrix_world.inverted();du=(inv.to_3x3()@Vector((0,0,1))).normalized();dd=-du
 xs=np.linspace(mi[0]+.01*k,ma[0]-.01*k,n);ys=np.linspace(mi[1]+.01*k,ma[1]-.01*k,n);ret=[]
 for x in xs:
  for y in ys:
   hit,co,_,_=ob.ray_cast(inv@Vector((x,y,mi[2]-max(2,k*2))),du)
   if not hit:continue
   h2,gc,_,_=ge.ray_cast(Vector((x,y,20)),Vector((0,0,-1)))
   if not h2:continue
   ht,ct,_,_=ob.ray_cast(inv@Vector((x,y,ma[2]+max(2,k*2))),dd)
   if not ht:continue
   bot=ob.matrix_world@co;top=ob.matrix_world@ct
   ret.append([float(bot.z-gc.z),float(top.z-gc.z)])
 a=np.asarray(ret);tol=.025*max(.4,k)
 return {'sample_count':len(a),'near_or_embedded_share':float((a[:,0]<=tol).mean()),'gap_q90':float(np.quantile(a[:,0],.9)),'top_exposed_share':float((a[:,1]>tol).mean())}
result=[]
for row in p['changes']:
 ob=bpy.data.objects[row['name']];assert state(ob)==row['after_transform']
 chk=inspect(ob);previous=row['after_surface_samples']
 assert chk['sample_count']==previous['sample_count']
 assert abs(chk['near_or_embedded_share']-previous['near_or_embedded_share'])<1e-8
 assert abs(chk['gap_q90']-previous['gap_q10_q50_q90_max'][2])<1e-6
 assert abs(chk['top_exposed_share']-previous['top_exposed_share'])<1e-8
 result.append({'name':row['name'],**chk})
proof={'actual_independent_blend_reopened':True,'exact_all_10_new_transforms_and_surface_samples':True,'exact_non_target_state_SHA':p['original_non_target_state_sha256'],'all_original_geometry_UV_image_SHA_exact':True,'actual_post_reopen_surface_checks':result,'original_packed_image_count':len(p['all_packed_images_exact']),'original_distinct_mesh_count':len(p['all_mesh_geometry_and_UV_Sha_exact'])}
(w/'reopen-proof.json').write_text(json.dumps(proof,indent=2));print('ACTUAL REOPEN CONTACT',len(result),proof['original_distinct_mesh_count'],proof['original_packed_image_count'],flush=True)
