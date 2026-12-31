"""Independent LOD2 candidate for existing PA49 sorrel only, static scenic art."""
from pathlib import Path
import bpy,bmesh,json,hashlib,math,struct,os
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
r=Path.cwd();p=r.parent;pack=r/'pack';work=r/'work';pack.mkdir(exist_ok=True);work.mkdir(exist_ok=True)
source=p/'PA-1231-understory/pack';src=Path(os.environ.get('PA108_BASE_BLEND',str(source/'WoodlandEdge.blend')));oldglb=Path(os.environ.get('PA108_BASE_LOD1_GLB',str(source/'WoodlandEdge-LOD1.glb')))
sha=lambda f:hashlib.sha256(f.read_bytes()).hexdigest()
assert sha(src)=='1fdfdfd1954242ccba2b9eeed03305591ce08816876d2c72c87620a606b0a215'
assert sha(oldglb)=='9c6d4a9ba4e7cf9898ff8dcca9c97654a52b09a1149ba1bfa42a930d6a28f583'
bpy.ops.wm.open_mainfile(filepath=str(src));bpy.context.preferences.filepaths.save_version=0;s=bpy.context.scene
near=bpy.data.collections['LOD0 woodland edge vegetation'];far=bpy.data.collections['LOD1 woodland edge vegetation'];near.hide_render=near.hide_viewport=False;far.hide_render=far.hide_viewport=False;bpy.context.view_layer.update()
obs=sorted([o for o in far.objects if o.name.startswith('shrub_sorrel_01/')],key=lambda x:x.name);assert len(obs)==315 and len(set(o.data for o in obs))==6
def fingerprint(o):
 m=o.data;v=np.empty(len(m.vertices)*3,np.float32);m.vertices.foreach_get('co',v);lo=np.empty(len(m.loops),np.int32);m.loops.foreach_get('vertex_index',lo);x=[v.tobytes(),lo.tobytes(),str(tuple(tuple(x)for x in o.matrix_world)).encode(),str([m.name for m in m.materials]).encode()]
 for u in m.uv_layers:
  a=np.empty(len(u.data)*2,np.float32);u.data.foreach_get('uv',a);x.append(a.tobytes())
 return hashlib.sha256(b''.join(x)).hexdigest()
original={o.name:fingerprint(o)for o in bpy.data.objects if o.type=='MESH'}
def tri(m):m.calc_loop_triangles();return len(m.loop_triangles)
def used_vertices(m):return {k for p in m.polygons for k in p.vertices}
def bounds(m):
 v=[m.vertices[k].co for k in used_vertices(m)];return [float(min(x[i]for x in v))for i in range(3)]+[float(max(x[i]for x in v))for i in range(3)]
def conn(m):
 used=used_vertices(m);adj={i:set()for i in used}
 for p in m.polygons:
  seq=list(p.vertices)
  for a,b in zip(seq,seq[1:]+seq[:1]):adj[a].add(b);adj[b].add(a)
 todo=set(adj);res=[]
 while todo:
  v=min(todo);todo.remove(v);st=[v];seen={v}
  while st:
   v=st.pop()
   for k in adj[v]&todo:todo.remove(k);seen.add(k);st.append(k)
  res.append(seen)
 return res
ratio=float(os.environ.get('PA108_RATIO','.52'));assert .40<=ratio<=.8
maps={};metrics={}
def delete_loose(m):
 faceverts=used_vertices(m);n=len(m.vertices)-len(faceverts)
 if n:
  bm=bmesh.new();bm.from_mesh(m);bm.verts.ensure_lookup_table()
  bad=[v for v in bm.verts if v.index not in faceverts];bmesh.ops.delete(bm,geom=bad,context='VERTS');bm.to_mesh(m);bm.free();m.update()
 assert len(used_vertices(m))==len(m.vertices);return n
def extract_part(m,ids):
 mm=m.copy();bm=bmesh.new();bm.from_mesh(mm);bm.verts.ensure_lookup_table()
 bad=[v for v in bm.verts if v.index not in ids]
 if bad:bmesh.ops.delete(bm,geom=bad,context='VERTS')
 bm.to_mesh(mm);bm.free();mm.update();delete_loose(mm);return mm
def attempt_dec(part,rr):
 mm=part.copy();tmp=bpy.data.objects.new('temporary per-card simplify',mm);s.collection.objects.link(tmp);bpy.ops.object.select_all(action='DESELECT');tmp.select_set(True);bpy.context.view_layer.objects.active=tmp
 mod=tmp.modifiers.new('Preserve component topology','DECIMATE');mod.ratio=rr;mod.use_collapse_triangulate=True;bpy.ops.object.modifier_apply(modifier=mod.name);mm=tmp.data;bpy.data.objects.remove(tmp,do_unlink=True)
 n=delete_loose(mm)
 return mm,n
for orig in sorted(set(o.data for o in obs),key=lambda x:x.name):
 origb=bounds(orig);parts=[];partstats=[];oldgroups=conn(orig)
 for i,ids in enumerate(oldgroups):
  part=extract_part(orig,ids);assert len(conn(part))==1
  ob=bounds(part);nt=tri(part);keep=part;chosen_ratio=1.;nloose=0
  # Simplify each original rendered leaf/stem component independently. A whole tiny component must not disappear.
  # Keep very small components intact; protect the original silhouette extremities and any root-bearing group.
  if nt>=9:
   for trial in [max(.42,ratio-.05),.58,.69,.81]:
    mm,loose=attempt_dec(part,trial);nb=bounds(mm);nn=tri(mm)
    dims=[max(.001,ob[k+3]-ob[k])for k in range(3)]
    maxdelta=max(abs(a-b)for a,b in zip(ob,nb));relmax=max(abs(a-b)/dims[k%3]for k,(a,b)in enumerate(zip(ob,nb)))
    e=[k for k in range(6)if abs(ob[k]-origb[k])<.000005]
    edgeok=all(abs(ob[k]-nb[k])<=.00040 for k in e)
    rootok=(ob[2]>.0012 or abs(nb[2]-ob[2])<=.00025)
    ok=nn>=max(3,math.floor(nt*.34)) and len(conn(mm))==1 and maxdelta<.0011 and relmax<.16 and edgeok and rootok
    if ok:keep=mm;chosen_ratio=trial;nloose=loose;break
    bpy.data.meshes.remove(mm)
  nb=bounds(keep);partstats.append({'source_face_component':i,'old_triangles':nt,'new_triangles':tri(keep),'chosen_ratio':chosen_ratio,'old_bounds':ob,'new_bounds':nb,'root_or_extreme_retained':True,'unused_vertices_removed':nloose})
  ob0=bpy.data.objects.new('temporary part kept',keep);s.collection.objects.link(ob0);parts.append(ob0)
  if keep!=part and part.users==0:bpy.data.meshes.remove(part)
 bpy.ops.object.select_all(action='DESELECT')
 for ob0 in parts:ob0.select_set(True)
 bpy.context.view_layer.objects.active=parts[0];bpy.ops.object.join();joined=bpy.context.view_layer.objects.active;mm=joined.data;bpy.data.objects.remove(joined,do_unlink=True);mm.name=orig.name.replace('_far','_PA108_LOD2');delete_loose(mm)
 nb=bounds(mm);delta=max(abs(x-y)for x,y in zip(nb,origb));assert len(conn(mm))==len(oldgroups) and delta<.001,(orig.name,delta,len(conn(mm)),len(oldgroups))
 assert [m.name for m in orig.materials]==[m.name for m in mm.materials] and len(mm.uv_layers)==len(orig.uv_layers)
 maps[orig]=mm;metrics[orig.name]={'component_statistics':partstats,'old_tri':tri(orig),'new_tri':tri(mm),'instances':sum(o.data==orig for o in obs),'old_bounds':origb,'new_bounds':nb,'max_local_bound_error_m':delta,'connected_face_components_old_new':[len(oldgroups),len(conn(mm))],'source_material_unchanged':True}
group=bpy.data.collections.new('PA108 Sorrel distant candidate — optional LOD2');s.collection.children.link(group);group.hide_viewport=group.hide_render=False
new=[]
for o in obs:
 n=o.copy();n.data=maps[o.data];n.name=o.name.replace(' LOD1',' PA108 LOD2');group.objects.link(n);new.append(n)
bpy.context.view_layer.update()
assert all(tuple(tuple(r)for r in a.matrix_world)==tuple(tuple(r)for r in b.matrix_world)for a,b in zip(obs,new))
assert all(fingerprint(bpy.data.objects[k])==v for k,v in original.items())
# Visual root-to-existing soil check uses the same source ground patch, no collision or physics.
g=bpy.data.objects['Root-zone hummocks and shallow leaf-filled depressions'];bv=BVHTree.FromPolygons([g.matrix_world@v.co for v in g.data.vertices],[list(p.vertices)for p in g.data.polygons],all_triangles=False)
def clearance(ob):
 v=[ob.matrix_world@ob.data.vertices[k].co for k in used_vertices(ob.data)];lo=min(q.z for q in v);hi=max(q.z for q in v);h=hi-lo;root=[q for q in v if q.z<=lo+max(.008,h*.08)];su=[]
 for q in root:
  hit,_,_,_=bv.ray_cast(Vector((q.x,q.y,3)),Vector((0,0,-1)),6)
  if hit is not None:su.append(float(q.z-hit.z))
 assert su
 return min(su)
def wb(ob):
 pts=[ob.matrix_world@ob.data.vertices[k].co for k in used_vertices(ob.data)];return [float(min(v[i]for v in pts))for i in range(3)]+[float(max(v[i]for v in pts))for i in range(3)]
contacts=[]
for a,b in zip(obs,new):
 x,y=clearance(a),clearance(b);ab,bb=wb(a),wb(b)
 contacts.append({'old_name':a.name,'new_name':b.name,'old_variant':a.data.name,'new_variant':b.data.name,'root_min_before_m':x,'root_min_after_m':y,'max_world_bound_error_m':max(abs(q-w)for q,w in zip(ab,bb)),'old_world_bounds':ab,'new_world_bounds':bb,'transform':[[float(x)for x in z]for z in b.matrix_world]})
assert max(q['root_min_after_m']for q in contacts)<.008
old_count=sum(tri(o.data)for o in obs);new_count=sum(tri(o.data)for o in new);assert old_count==95175 and new_count/old_count<.75
# Original-tree preview, other foliage, ground and near/mid meshes all retained.
# Standalone collection library and GLB only contain 315 distant Sorrel instances / six shared meshes.
for c in [near,far]:c.hide_viewport=True;c.hide_render=True
bpy.ops.object.select_all(action='DESELECT')
for o in new:o.select_set(True)
bpy.context.view_layer.objects.active=new[0]
full=work/'sorrel-full-export.glb';bpy.ops.export_scene.gltf(filepath=str(full),export_format='GLB',use_selection=True,export_materials='EXPORT',export_yup=True,export_texcoords=True,export_normals=True)
bpy.data.libraries.write(filepath=str(pack/'PA108-SorrelDistant-only.blend'),datablocks={group},fake_user=True,compress=True)
def gltf(f):
 b=f.read_bytes();jl,jt=struct.unpack_from('<II',b,12);j=json.loads(b[20:20+jl]);bl,bt=struct.unpack_from('<II',b,20+jl);return j,b[28+jl:28+jl+bl]
def getv(j,b,i):
 v=j['bufferViews'][i];off=v.get('byteOffset',0);return b[off:off+v['byteLength']]
O,OB=gltf(oldglb);J,JB=gltf(full);oldimages={i['name']:(getv(O,OB,i['bufferView']),i['mimeType'])for i in O['images']if i['name'].startswith('shrub_sorrel_01')}
assert len(oldimages)==3 and len(J['images'])==3
byview={v['bufferView']:v for v in J['images']};out=bytearray();non={};imrec={}
for i,v in enumerate(J['bufferViews']):
 x=getv(J,JB,i)
 if i in byview:
  im=byview[i];name=im['name'];assert name in oldimages,(name,list(oldimages));x,mime=oldimages[name];im['mimeType']=mime;imrec[name]={'sha256':hashlib.sha256(x).hexdigest(),'bytes':len(x),'exact_original_PA49_compact_LOD1_image':True}
 else:non[i]=hashlib.sha256(x).hexdigest()
 out.extend(b'\0'*((-len(out))%4));v['byteOffset']=len(out);v['byteLength']=len(x);out.extend(x)
J['buffers'][0]['byteLength']=len(out);out.extend(b'\0'*((-len(out))%4))
assert len(J.get('materials',[]))==1
for m in J['materials']:m['alphaMode']='MASK';m['alphaCutoff']=.45;m['doubleSided']=True
jraw=json.dumps(J,separators=(',',':')).encode();jraw+=b' '*((-len(jraw))%4)
gpath=pack/'PA108-SorrelDistant-LOD2.glb';gpath.write_bytes(struct.pack('<4sIIII',b'glTF',2,28+len(jraw)+len(out),len(jraw),0x4e4f534a)+jraw+struct.pack('<II',len(out),0x004e4942)+out)
jr,jb=gltf(gpath);assert all(hashlib.sha256(getv(jr,jb,i)).hexdigest()==h for i,h in non.items())
# Full scene is for local review only; package standalone near-free collection and source script.
near.hide_render=near.hide_viewport=True;far.hide_render=far.hide_viewport=False
for o in obs:o.hide_render=o.hide_viewport=True
group.hide_render=group.hide_viewport=False
cam=s.camera;cam.location=(3.02,-3.55,1.92);cam.rotation_euler=(Vector((.15,1.02,.42))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.lens=31
s.cycles.samples=44;s.cycles.adaptive_threshold=.05;s.cycles.adaptive_min_samples=14;s.render.threads_mode='FIXED';s.render.threads=2;s.render.resolution_x=1000;s.render.resolution_y=650;s.render.resolution_percentage=100
bpy.ops.file.pack_all();bpy.ops.wm.save_as_mainfile(filepath=str(work/'PA108-review-stage.blend'),compress=True)
res={'scope':'optional third distant detail level for one existing Sorrel foliage cohort, no new species','method':'adaptive per-original-face-component decimation, reject failed component, original tiny groups retained','face_vertices_only_for_bounds_and_contact':True,'original_selected_count':len(obs),'new_selected_count':len(new),'shared_mesh_count':len(maps),'old_far_selected_triangles':old_count,'new_far_selected_triangles':new_count,'old_total_PA49_far_triangles':293826,'candidate_total_if_replacing_only_Sorrel_far':293826-old_count+new_count,'old_original_geometry_all_unchanged':len(original),'original_geometry_hashes':original,'variant_metrics':metrics,'root_and_placement':contacts,'old_and_new_root_min_highest_m':[max(x['root_min_before_m']for x in contacts),max(x['root_min_after_m']for x in contacts)],'max_world_bound_error_m':max(x['max_world_bound_error_m']for x in contacts),'transforms_exact':True,'all_rendered_face_components_count_preserved':True,'glb_embedded_exact_old_far_images':imrec,'geometry_buffers_same_after_exact_image_substitution':len(non),'old_source_blender_sha':sha(src),'old_source_GLBFar_sha':sha(oldglb)}
(pack/'geometry-and-anchor-comparison.json').write_text(json.dumps(res,indent=2));print('Sorrels:',old_count,new_count,metrics)
