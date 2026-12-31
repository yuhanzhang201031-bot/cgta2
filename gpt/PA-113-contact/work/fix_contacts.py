import bpy,numpy as np,hashlib,json,sys,math
from mathutils import Vector,Quaternion
from pathlib import Path
w=Path(__file__).resolve().parent;out=w.parent;root=out.parent;base=root/'PA-105-arid-slope'
qa=json.loads((base/'QA.json').read_text());src=base/'Ochre-Hollow.blend';sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
assert sha(src)==qa['source_blend_sha256']
bpy.ops.wm.open_mainfile(filepath=str(src));s=bpy.context.scene;bpy.context.view_layer.update();deps=bpy.context.evaluated_depsgraph_get()
ground=bpy.data.objects['Ochre hollow | one continuous dry earth surface'];ge=ground.evaluated_get(deps)
# Exactly those visible rocks whose shadings suggested unsupported stone edges.
target_ids=['03','04','08','21','30','56','58','62','63','141']
main=bpy.data.objects['Overview | small arid sculpture'];close=bpy.data.objects['Close | dry clay to grit and stones']
def state(ob):
 return {'location':list(ob.location),'rotation_euler':list(ob.rotation_euler),'scale':list(ob.scale),'rotation_mode':ob.rotation_mode,'matrix_world':[list(r)for r in ob.matrix_world]}
def geometry_sha(mesh):
 h=hashlib.sha256()
 for cls,attr,typ,n in [(mesh.vertices,'co',np.float32,3),(mesh.loops,'vertex_index',np.int32,1),(mesh.polygons,'loop_total',np.int32,1)]:
  a=np.zeros(len(cls)*n,typ);cls.foreach_get(attr,a);h.update(a.tobytes())
 for uv in mesh.uv_layers:
  a=np.zeros(len(uv.data)*2,np.float32);uv.data.foreach_get('uv',a);h.update(a.tobytes())
 return h.hexdigest()
others={o.name:state(o) for o in s.objects if o.name not in ['Stone specimen '+k for k in target_ids]}
allmesh={m.name:geometry_sha(m)for m in {o.data for o in s.objects if o.type=='MESH'}}
allimgs={i.name:hashlib.sha256(i.packed_file.data).hexdigest() for i in bpy.data.images if i.type=='IMAGE' and i.packed_file}
# These rays sample static artistic surfaces for contact appearance only;
# they never predict movement, collisions, mechanical stability or real-world geography.
def raw_samples(ob,n=21):
 vv=np.asarray([ob.matrix_world@v.co for v in ob.data.vertices],dtype=float);mi=vv.min(0);ma=vv.max(0)
 k=max(ma[0]-mi[0],ma[1]-mi[1]);inv=ob.matrix_world.inverted();du=(inv.to_3x3()@Vector((0,0,1))).normalized();dd=-du
 xs=np.linspace(mi[0]+.01*k,ma[0]-.01*k,n);ys=np.linspace(mi[1]+.01*k,ma[1]-.01*k,n);ret=[]
 for x in xs:
  for y in ys:
   hit,co,_,_=ob.ray_cast(inv@Vector((x,y,mi[2]-max(2,k*2))),du)
   if not hit:continue
   h2,gc,_,_=ge.ray_cast(Vector((x,y,20)),Vector((0,0,-1)))
   if not h2:continue
   ht,ct,_,_=ob.ray_cast(inv@Vector((x,y,ma[2]+max(2,k*2))),dd)
   if not ht:continue
   bottom=ob.matrix_world@co;top=ob.matrix_world@ct
   ret.append([x,y,bottom.z,top.z,gc.z])
 return np.asarray(ret),k,ma[2]-mi[2]
def metrics(a,span,h,dz=0.):
 gap=a[:,2]-a[:,4]+dz;top=a[:,3]-a[:,4]+dz;tol=.025*max(.4,span)
 return {'sample_count':len(a),'near_or_embedded_share':float((gap<=tol).mean()),'embedded_share':float((gap<0).mean()),'gap_q10_q50_q90_max':[float(np.quantile(gap,p))for p in [.1,.5,.9,1]],'top_exposed_share':float((top>tol).mean()),'top_exposed_mean_positive_height':float(np.maximum(top,0).mean()),'tolerance':float(tol),'bbox_span':float(span),'object_height':float(h)}
def solve_plane(a,c):
 p=a[:,:2];center=p.mean(0);A=np.c_[p-center,np.ones(len(p))];coef=np.linalg.lstsq(A,a[:,c],rcond=None)[0]
 # trim narrow irregular edges to find robust primary contact plane.
 r=a[:,c]-A@coef;keep=abs(r)<max(.005,float(np.quantile(abs(r),.75)))
 if keep.sum()>5:coef=np.linalg.lstsq(A[keep],a[keep,c],rcond=None)[0]
 return Vector((-coef[0],-coef[1],1)).normalized()
reports=[]
for id in target_ids:
 ob=bpy.data.objects['Stone specimen '+id];old=state(ob);oldmat=geometry_sha(ob.data);baseq=ob.rotation_euler.to_quaternion();loc0=ob.location.copy()
 a0,k0,h0=raw_samples(ob);before=metrics(a0,k0,h0)
 # Align the broad underside of the rock to the actual sculpted visual shelf plane.
 rot=solve_plane(a0,2).rotation_difference(solve_plane(a0,4));axis=rot.axis;maxangle=min(rot.angle,math.radians(44 if id=='30' else 36 if id in ('03','56','62','63') else 28))
 chosen=None
 # Trial several small local tilts and offsets. Do not simply sink a rock until disappearance.
 for frac in [.45,.73,1.0,0.0]:
  ob.rotation_euler=(Quaternion(axis,maxangle*frac)@baseq).to_euler(ob.rotation_mode);ob.location=loc0;bpy.context.view_layer.update()
  a,k,h=raw_samples(ob)
  gg=a[:,2]-a[:,4];tol=.025*max(.4,k)
  for target in ([.65,.72,.78,.84,.90,.95] if id=='30' else [.77,.82,.88,.93] if id in ('04','08') else [.76,.82,.88,.93,.95]):
   dz=min(0.,float(tol*.45-np.quantile(gg,target)))
   tryy=metrics(a,k,h,dz)
   expos=tryy['top_exposed_share']/max(.01,before['top_exposed_share'])
   high=tryy['top_exposed_mean_positive_height']/max(.0001,before['top_exposed_mean_positive_height'])
   # Preserve visible material area and crest at the same approximate size. Positive gap high-quantile is what visually causes a false floating shadow.
   if expos<.76 or high<(.44 if id=='30' else .55):continue
   gap90=tryy['gap_q10_q50_q90_max'][2]/max(.05,k)
   maxgap=tryy['gap_q10_q50_q90_max'][3]/max(.05,k)
   # enough broad contact, then preserve thickness and avoid an obvious over-deep placement.
   merit=(tryy['near_or_embedded_share']-.30*max(0,gap90)-.06*max(0,maxgap)
          +.23*min(1.,expos)+.075*min(1.,high)
          -.043*abs(dz)/max(.06,k)-.025*frac)
   if chosen is None or merit>chosen['merit']:chosen={'merit':merit,'frac':frac,'shift_z':dz,'metrics':tryy,'upper_exposure_ratio':expos,'mean_visible_height_ratio':high,'angle_deg':math.degrees(maxangle*frac)}
 if chosen is None:
  raise RuntimeError('No acceptable visual contact option, retain '+id)
 ob.rotation_euler=(Quaternion(axis,maxangle*chosen['frac'])@baseq).to_euler(ob.rotation_mode);ob.location=loc0;ob.location.z+=chosen['shift_z'];bpy.context.view_layer.update()
 a,k,h=raw_samples(ob);after=metrics(a,k,h)
 assert geometry_sha(ob.data)==oldmat
 assert list(ob.scale)==old['scale'] and list(ob.location)[:2]==old['location'][:2]
 assert after['near_or_embedded_share']>=before['near_or_embedded_share']+.05
 assert after['top_exposed_share']>=.75*before['top_exposed_share']
 rec={'name':ob.name,'object_mesh_sha':oldmat,'before_transform':old,'after_transform':state(ob),'before_surface_samples':before,'after_surface_samples':after,'selected_tilt_deg':chosen['angle_deg'],'selected_shift_z':chosen['shift_z'],'top_exposure_ratio':after['top_exposed_share']/before['top_exposed_share'],'exposed_mean_height_ratio':after['top_exposed_mean_positive_height']/before['top_exposed_mean_positive_height']}
 reports.append(rec)
 print(id,'SUPPORT',round(before['near_or_embedded_share'],3),round(after['near_or_embedded_share'],3),'Q90',round(before['gap_q10_q50_q90_max'][2],3),round(after['gap_q10_q50_q90_max'][2],3),'VISIBLE',round(rec['top_exposure_ratio'],2),'MAXGAP',round(before['gap_q10_q50_q90_max'][3],3),round(after['gap_q10_q50_q90_max'][3],3),'TILT',round(chosen['angle_deg'],2),'SHIFT',round(chosen['shift_z'],3),flush=True)
assert others=={o.name:state(o) for o in s.objects if o.name not in ['Stone specimen '+k for k in target_ids]}
assert allmesh=={m.name:geometry_sha(m)for m in {o.data for o in s.objects if o.type=='MESH'}}
assert allimgs=={i.name:hashlib.sha256(i.packed_file.data).hexdigest()for i in bpy.data.images if i.type=='IMAGE' and i.packed_file}
# preserve all original visual materials/world/lights/cameras and sample settings.
p={'scope':'only ten specific fictional static decorative rocks; no real terrain, navigation, physics, mechanics, military, game or deployment','base_source_sha256':qa['source_blend_sha256'],'changes':reports,'non_target_object_transforms_exact':True,'all_mesh_geometry_and_UV_Sha_exact':allmesh,'all_packed_images_exact':allimgs,'original_total_expanded_triangles':qa['expanded_scene_triangles'],'original_camera_matrices':qa['camera_matrices'],'original_ground_SHA':geometry_sha(ground.data),'actual_original_render_sha':{'overview':qa['actual_render_overview_sha'],'close':qa['actual_render_close_sha']},'source_license_unchanged':'PA105 already verified CC0 scanned shapes and images; no new references or downloads'}
(out/'patch-transforms.json').write_text(json.dumps(p,indent=2))
def render(name,cam,x,y,samples,pct):
 s.camera=cam;s.render.resolution_x=x;s.render.resolution_y=y;s.cycles.samples=samples;s.render.resolution_percentage=pct;s.render.filepath=str(out/name);bpy.ops.render.render(write_still=True);print('ACTUAL_RENDER',name,flush=True)
if '--draft' in sys.argv:
 render('draft-overview.jpg',main,1200,760,16,60);render('draft-close.jpg',close,1100,740,16,60);sys.exit(0)
s.camera=main;s.render.resolution_x=1200;s.render.resolution_y=760;s.render.resolution_percentage=100;s.cycles.samples=56;s.render.filepath='//overview.jpg';bpy.context.preferences.filepaths.save_version=0
dst=out/'Ochre-Hollow-contact-v2.blend';bpy.ops.wm.save_as_mainfile(filepath=str(dst),compress=True)
render('overview-after.jpg',main,1200,760,56,100);render('close-after.jpg',close,1100,740,60,100)
assert sha(src)==qa['source_blend_sha256'] and sha(base/'overview.jpg')==qa['actual_render_overview_sha'] and sha(base/'close.jpg')==qa['actual_render_close_sha']
p['independent_candidate_blend_sha256']=sha(dst);p['independent_candidate_blend_bytes']=dst.stat().st_size
p['new_real_actual_render_shas']={'overview':sha(out/'overview-after.jpg'),'close':sha(out/'close-after.jpg')}
(out/'patch-transforms.json').write_text(json.dumps(p,indent=2))
print('DONE',dst.stat().st_size,flush=True)
