import bpy,numpy as np,json,hashlib,sys,math
from mathutils import Vector
from pathlib import Path
from bpy_extras.object_utils import world_to_camera_view
w=Path(__file__).resolve().parent;out=w.parent;root=out.parent
orig=root/'PA-113-contact/Ochre-Hollow-contact-v2.blend';origp=json.loads((root/'PA-113-contact/patch-transforms.json').read_text())
oldplan=root/'PA-105-arid-slope/Ochre-Hollow.blend';oldq=json.loads((root/'PA-105-arid-slope/QA.json').read_text())
plants=root/'PA-119-dry-plant-selection/Dry-Plant-Selection.blend';plantq=json.loads((root/'PA-119-dry-plant-selection/QA.json').read_text())
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
assert sha(orig)==origp['independent_candidate_blend_sha256'] and sha(oldplan)==oldq['source_blend_sha256'] and sha(plants)==plantq['editable_blend_sha256']
bpy.ops.wm.open_mainfile(filepath=str(orig));s=bpy.context.scene;bpy.context.view_layer.update()
ground=bpy.data.objects['Ochre hollow | one continuous dry earth surface'];ge=ground.evaluated_get(bpy.context.evaluated_depsgraph_get())
main=bpy.data.objects['Overview | small arid sculpture'];close=bpy.data.objects['Close | dry clay to grit and stones']
def hashgeom(mesh):
 h=hashlib.sha256()
 for cls,attr,typ,n in [(mesh.vertices,'co',np.float32,3),(mesh.loops,'vertex_index',np.int32,1),(mesh.polygons,'loop_total',np.int32,1)]:
  a=np.zeros(len(cls)*n,typ);cls.foreach_get(attr,a);h.update(a.tobytes())
 for uv in mesh.uv_layers:
  a=np.zeros(len(uv.data)*2,np.float32);uv.data.foreach_get('uv',a);h.update(a.tobytes())
 return h.hexdigest()
def st(o):
 return {'loc':list(o.location),'rot':list(o.rotation_euler),'scale':list(o.scale),'matrix':[list(r)for r in o.matrix_world]}
def nodehash(nt):
 if nt is None:return None
 def val(v):
  if isinstance(v,(int,float,str,bool)) or v is None:return v
  try:return [float(x)for x in v]
  except Exception:return getattr(v,'name',type(v).__name__)
 nodes=[]
 for n in sorted(nt.nodes,key=lambda n:n.name):
  d={'name':n.name,'type':n.type,'bl_idname':n.bl_idname,'inputs':[(i.identifier,i.name,val(i.default_value)if hasattr(i,'default_value')else None)for i in n.inputs],'props':{}}
  for prop in ('operation','blend_type','projection','projection_blend','extension','interpolation','space','layer_name','noise_dimensions','clamp','distribution'):
   if hasattr(n,prop):d['props'][prop]=val(getattr(n,prop))
  if n.type=='TEX_IMAGE':d['iv']=hashlib.sha256(n.image.packed_file.data).hexdigest()if n.image and n.image.packed_file else None
  nodes.append(d)
 links=sorted((l.from_node.name,l.from_socket.identifier,l.to_node.name,l.to_socket.identifier)for l in nt.links)
 return hashlib.sha256(json.dumps({'n':nodes,'l':links},sort_keys=True).encode()).hexdigest()
basemesh={o.data.name:hashgeom(o.data)for o in s.objects if o.type=='MESH'}
baseobs={o.name:st(o)for o in s.objects}
baseimgs={i.name:hashlib.sha256(i.packed_file.data).hexdigest()for i in bpy.data.images if i.type=='IMAGE'and i.packed_file}
basemat={m.name:nodehash(m.node_tree)for m in {m for ob in s.objects if ob.type=='MESH'for m in ob.data.materials if m}}
baseworld=nodehash(s.world.node_tree);camproof={o.name:{'matrix':[list(r)for r in o.matrix_world],'lens':float(o.data.lens)}for o in (main,close)}
# Only choose two already legal PA119 art specimens; no new identities, no green leaf alternative.
records={v['key']:v for v in plantq['specimens']}
selected=[records[k]for k in ('A','C')]
with bpy.data.libraries.load(str(plants),link=False)as (a,b):b.meshes=[r['near'] for r in selected]
mesh={r['key']:m for r,m in zip(selected,b.meshes)}
for r in selected:
 m=mesh[r['key']];m.calc_loop_triangles();assert hashgeom(m)==r['near_mesh_geometry_UV_SHA'] and len(m.loop_triangles)==r['near_triangles']
# Original close camera pixel projection, used only to place ornaments in this fictional artwork; no real world.
s.camera=close;s.render.resolution_x=1100;s.render.resolution_y=740;s.render.resolution_percentage=100
frame=close.data.view_frame(scene=s)
# frame elements are local camera corner coordinates, interpolate from min/max x/y.
lx=min(v.x for v in frame);rx=max(v.x for v in frame);by=min(v.y for v in frame);ty=max(v.y for v in frame);z0=frame[0].z
def ray_at(px,py):
 q=Vector((lx+(px/1100)*(rx-lx),ty-(py/740)*(ty-by),z0))
 dire=(close.matrix_world.to_3x3()@q).normalized()
 hit,loc,n,index,ob,m=s.ray_cast(bpy.context.evaluated_depsgraph_get(),close.matrix_world.translation,dire)
 return (loc,n,index,ob)if hit else None
# Hand-selected local visible coarse-grit side, not an artificial uniform row or planted panorama.
# px,py refer to the original close art frame, selected by actual manual view inspection.
plan=[('C',262,360,.57,-.72),('A',292,424,.79,1.78),('A',316,446,.60,2.30),('A',456,390,.82,.52),('A',523,433,.55,-1.07),('A',566,352,.74,2.66),('A',402,457,.59,.82)]
# Optional more restrained draft, no large center shrub if it looks too dominant.
if '--restrain' in sys.argv:
 plan=[('C',355,384,.38,-.72),('A',292,424,.68,1.78),('A',318,446,.48,2.30),('A',456,397,.74,.52),('A',510,426,.52,-1.07),('A',558,359,.62,2.66)]
co=bpy.data.collections.new('PA127 | seven local dry ornamental specimen placements');s.collection.children.link(co)
def visible_grit_point(px,py):
 for rad in (0,5,12,18,24):
  for dx,dy in [(0,0),(-rad,0),(rad,0),(0,-rad),(0,rad),(-rad,-rad),(rad,-rad),(-rad,rad),(rad,rad)]:
   pos=ray_at(px+dx,py+dy)
   if not pos:continue
   loc,normal,index,ob=pos
   if ob!=ground or normal.z<.49:continue
   # Existing authored clay mask is read only, for visual distinction; no physical sampling of geography.
   poly=ground.data.polygons[index];a=ground.data.color_attributes['Original clay pocket paint mask']
   clay=float(np.mean([a.data[v].color[0]for v in poly.vertices]))
   if clay>.68:continue
   return loc.copy(),normal.copy(),clay,(px+dx,py+dy)
 return None
placements=[];occupied=[]
for i,(key,px,py,scale,yaw)in enumerate(plan):
 hit=visible_grit_point(px,py)
 if hit is None:print('SKIPPED due no natural art pocket',key,px,py,flush=True);continue
 loc,normal,clay,used=hit
 if any((loc-p0).length<.13 for p0 in occupied):print('SKIPPED overlap',key,px,py,flush=True);continue
 ob=bpy.data.objects.new('PA127 | '+key+' dry local specimen %02d'%(i+1),mesh[key]);co.objects.link(ob)
 ob.location=loc;ob.rotation_euler.z=yaw;ob.scale=(scale,scale,scale)
 # Base roots slightly embedded at actual art-surface, keep sparse branches readable.
 ob.location.z-=.012*max(.5,scale);bpy.context.view_layer.update()
 root_samples=[]
 m=ob.data;zmi=min(v.co.z for v in m.vertices);zma=max(v.co.z for v in m.vertices)
 for v in m.vertices:
  if v.co.z>zmi+.10*(zma-zmi):continue
  vv=ob.matrix_world@v.co;hh,gc,_,_=ge.ray_cast(Vector((vv.x,vv.y,20)),Vector((0,0,-1)))
  if hh:root_samples.append(vv.z-gc.z)
 if root_samples:
  # Ensure multiple lowest visible root points meet the existing earth surface, without over-burying.
  adjust=max(0.,min(.036*scale,float(np.quantile(root_samples,.25))))
  ob.location.z-=adjust;bpy.context.view_layer.update()
  root_samples=[]
  for v in m.vertices:
   if v.co.z>zmi+.10*(zma-zmi):continue
   vv=ob.matrix_world@v.co;hh,gc,_,_=ge.ray_cast(Vector((vv.x,vv.y,20)),Vector((0,0,-1)))
   if hh:root_samples.append(float(vv.z-gc.z))
 occupied.append(loc)
 uv=world_to_camera_view(s,close,ob.location)
 placements.append({'name':ob.name,'source_key':key,'source_family':records[key]['family'],'triangles_per_existing_mesh':len(m.loop_triangles),'position':list(ob.location),'scale':list(ob.scale),'rotation':list(ob.rotation_euler),'original_reference_art_pixel':[px,py],'actual_art_pixel':[float(uv.x*1100),float((1-uv.y)*740)], 'ground_art_clay_mask':clay,'ground_normal_z_appearance':float(normal.z),'actual_root_surface_samples':len(root_samples),'root_sample_min_gap':float(min(root_samples))if root_samples else None,'root_sample_q25_gap':float(np.quantile(root_samples,.25))if root_samples else None})
 print('PLACED',key,px,py,'at',np.round(ob.location,2),'scale',scale,'clay',round(clay,2),'root min',round(min(root_samples),4)if root_samples else None,flush=True)
# verify exact old artwork unchanged except local new decorative instance collection.
assert all(st(bpy.data.objects[k])==v for k,v in baseobs.items())
assert all(hashgeom(bpy.data.meshes[k])==v for k,v in basemesh.items())
assert all(hashlib.sha256(bpy.data.images[k].packed_file.data).hexdigest()==v for k,v in baseimgs.items())
assert all(nodehash(bpy.data.materials[k].node_tree)==v for k,v in basemat.items())
assert nodehash(s.world.node_tree)==baseworld and all(st(bpy.data.objects[k])==v for k,v in baseobs.items())
q={'scope':'only small ordinary fictional dry decorative scene edge visual placements; no real geography, navigation or physics, military/game functions or deployment','base_PA113_SHA256':sha(orig),'base_PA105_SHA256':sha(oldplan),'source_PA119_SHA256':sha(plants),'original_near_far_real_frame_SHA':origp['new_real_actual_render_shas'],'old_all_existing_object_transforms_exact':True,'old_all_mesh_geometry_UV_SHA':basemesh,'old_all_material_node_data_SHA':basemat,'old_all_packed_image_SHA':baseimgs,'old_world_graph_same':True,'same_camera':camproof,'new_identities':0,'prior_selected_families':[{k:r[k]for k in ['key','family','near','near_mesh_geometry_UV_SHA','near_triangles','license','url','author']}for r in selected],'selected_placements':placements,'expanded_added_triangle_count':sum(v['triangles_per_existing_mesh']for v in placements),'all_new_roots_art_surface_touch':all(p['root_sample_min_gap'] is not None and p['root_sample_min_gap']<=.005 for p in placements),'no_ground_or_existing_models_edited':True}
(out/'placement-recipe.json').write_text(json.dumps(q,indent=2))
def render(name,cam,x,y,smp,pct):
 s.camera=cam;s.render.resolution_x=x;s.render.resolution_y=y;s.cycles.samples=smp;s.render.resolution_percentage=pct;s.render.filepath=str(out/name)
 bpy.ops.render.render(write_still=True);print('ACTUAL_RENDER',name,flush=True)
if '--draft' in sys.argv:
 render('draft-close.jpg',close,1100,740,18,65);render('draft-overview.jpg',main,1200,760,18,65);sys.exit(0)
# Actual independent editable candidate. Preserve all original assets and source packed texture bytes.
bpy.ops.outliner.orphans_purge(do_local_ids=True,do_linked_ids=True,do_recursive=True);bpy.ops.file.pack_all()
for im in bpy.data.images:
 if im.type=='IMAGE'and im.packed_file:im.filepath='//packed/'+im.name
s.camera=main;s.render.resolution_x=1200;s.render.resolution_y=760;s.render.resolution_percentage=100;s.cycles.samples=56;s.render.filepath='//overview.jpg'
bpy.context.preferences.filepaths.save_version=0;dst=out/'Ochre-Hollow-dry-margin.blend';bpy.ops.wm.save_as_mainfile(filepath=str(dst),compress=True)
render('overview-after.jpg',main,1200,760,56,100);render('close-after.jpg',close,1100,740,60,100)
assert sha(orig)==q['base_PA113_SHA256'] and sha(oldplan)==q['base_PA105_SHA256'] and sha(plants)==q['source_PA119_SHA256']
q['editable_blend_SHA256']=sha(dst);q['editable_blend_bytes']=dst.stat().st_size;q['actual_after_frame_SHA']={'overview':sha(out/'overview-after.jpg'),'close':sha(out/'close-after.jpg')}
q['packed_images_all']={i.name:hashlib.sha256(i.packed_file.data).hexdigest()for i in bpy.data.images if i.type=='IMAGE'and i.packed_file}
assert len(q['packed_images_all'])==len([i for i in bpy.data.images if i.type=='IMAGE'])
q['all_packed_image_SHA_from_old_scene_or_PA119']=set(q['packed_images_all'].values()).issubset(set(baseimgs.values())|{x['sha256']for x in plantq['packed_image_dependencies']})
assert q['all_packed_image_SHA_from_old_scene_or_PA119']
(out/'placement-recipe.json').write_text(json.dumps(q,indent=2));print('DONE',len(placements),q['expanded_added_triangle_count'],dst.stat().st_size,flush=True)
