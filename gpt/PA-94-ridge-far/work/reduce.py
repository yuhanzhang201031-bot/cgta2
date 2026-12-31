import bpy,sys,hashlib,json,os,struct
from array import array
from pathlib import Path
import time
w=Path(__file__).resolve().parent;out=w.parent;root=out.parent
oldroot=root/'PA-61-v2-pbr';baseroot=root/'PA-61-winter-ridge'
old=oldroot/'Slate-Needle-PBR-art.glb';native=baseroot/'Slate-Needle-final.blend'
oldqa=json.loads((oldroot/'QA.json').read_text())
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
assert sha(old)==oldqa['new_PBR_glb_sha'] and sha(native)==oldqa['old_native_unchanged_sha']
bpy.ops.wm.open_mainfile(filepath=str(native));s=bpy.context.scene
for ob in list(s.objects):
 if ob.type=='MESH':bpy.data.objects.remove(ob,do_unlink=True)
bpy.ops.import_scene.gltf(filepath=str(old));bpy.context.view_layer.update()
name='Slate Needle | principal carved ridge face'
target=bpy.data.objects[name]
main=bpy.data.objects['Camera | mountain scenic frame'];sun=bpy.data.objects['Low winter light artistic']
s.camera=main;s.world=bpy.data.worlds['01-Daybreaks'];sun.data.energy=1.65
s.render.resolution_x=1280;s.render.resolution_y=760;s.render.resolution_percentage=100;s.cycles.samples=46;s.cycles.adaptive_threshold=.085;s.cycles.seed=61;s.cycles.use_animated_seed=False
s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=95
bpy.context.view_layer.update()
def hash_data(mesh, kind):
 h=hashlib.sha256()
 if kind=='geometry':
  a=array('f',[0])*len(mesh.vertices)*3;mesh.vertices.foreach_get('co',a);h.update(a.tobytes())
  a=array('i',[0])*len(mesh.loops);mesh.loops.foreach_get('vertex_index',a);h.update(a.tobytes())
  a=array('i',[0])*len(mesh.polygons);mesh.polygons.foreach_get('loop_total',a);h.update(a.tobytes())
 else:
  for uv in mesh.uv_layers:
   a=array('f',[0])*len(uv.data)*2;uv.data.foreach_get('uv',a);h.update(a.tobytes())
 return h.hexdigest()
def material_proof(ob):
 mats=[]
 for m in ob.data.materials:
  bs=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
  def img_nodes(node):
   if node.type=='TEX_IMAGE':return [node.image]
   ret=[]
   for i in node.inputs:
    for l in i.links:ret.extend(img_nodes(l.from_node))
   return ret
  roles={}
  for role in ('Base Color','Normal','Roughness','Metallic'):
   imgs=[]
   for l in bs.inputs[role].links:imgs+=img_nodes(l.from_node)
   roles[role]=[dict(name=im.name,sha256=hashlib.sha256(im.packed_file.data).hexdigest(),size=list(im.size),colorspace=im.colorspace_settings.name) for im in sorted(set(imgs),key=lambda v:v.name)]
  mats.append({'name':m.name,'maps':roles})
 return mats
def object_proof(ob):
 m=ob.data;m.calc_loop_triangles();v=[ob.matrix_world@c.co for c in m.vertices]
 return {'name':ob.name,'triangles':len(m.loop_triangles),'vertices':len(m.vertices),'loops':len(m.loops),'bounds':[[min(p[k] for p in v) for k in range(3)],[max(p[k] for p in v) for k in range(3)]],'matrix':[list(r) for r in ob.matrix_world],'geometry_sha':hash_data(m,'geometry'),'uv_sha':hash_data(m,'uv'), 'materials':material_proof(ob)}
def all_other():
 # Cache heavy shared mesh facts but preserve each object's transform.
 out={}
 for ob in s.objects:
  if ob.type=='MESH' and ob!=target:out[ob.name]=object_proof(ob)
 return out
def color_render(filename):
 s.render.filepath=str(out/filename);bpy.ops.render.render(write_still=True);print('REAL_RENDER',filename,flush=True)
def mask_render(filename):
 oldworld=s.world;oldview=s.view_settings.view_transform;oldlook=s.view_settings.look;oldex=s.view_settings.exposure;oldgam=s.view_settings.gamma
 oldformat=s.render.image_settings.file_format;oldsamples=s.cycles.samples;oldpath=s.render.filepath;oldtransparent=s.render.film_transparent
 # One object, one material; linked meshes share the same old material. Restore once per unique mesh.
 mats={}
 black=bpy.data.materials.get('PA94_mask_black') or bpy.data.materials.new('PA94_mask_black')
 white=bpy.data.materials.get('PA94_mask_white') or bpy.data.materials.new('PA94_mask_white')
 for mat,col in [(black,(0,0,0,1)),(white,(1,1,1,1))]:
  mat.use_nodes=True;n=mat.node_tree.nodes;n.clear()
  em=n.new('ShaderNodeEmission');em.inputs[0].default_value=col;em.inputs[1].default_value=1
  o=n.new('ShaderNodeOutputMaterial');mat.node_tree.links.new(em.outputs[0],o.inputs[0])
 for ob in s.objects:
  if ob.type!='MESH' or ob.data in mats:continue
  m=ob.data;mats[m]=[ma for ma in m.materials]
  for i in range(len(m.materials)):m.materials[i]=white if ob==target else black
 bw=bpy.data.worlds.get('PA94_mask_black_world') or bpy.data.worlds.new('PA94_mask_black_world')
 bw.use_nodes=True;bw.node_tree.nodes.get('Background').inputs['Color'].default_value=(0,0,0,1)
 s.world=bw;s.view_settings.view_transform='Standard';s.view_settings.look='None';s.view_settings.exposure=0;s.view_settings.gamma=1
 s.render.image_settings.file_format='PNG';s.cycles.samples=8;s.render.film_transparent=False;s.render.filepath=str(out/filename);bpy.ops.render.render(write_still=True)
 for m,ma in mats.items():
  for i,a in enumerate(ma):m.materials[i]=a
 s.world=oldworld;s.view_settings.view_transform=oldview;s.view_settings.look=oldlook;s.view_settings.exposure=oldex;s.view_settings.gamma=oldgam
 s.render.image_settings.file_format=oldformat;s.cycles.samples=oldsamples;s.render.filepath=oldpath;s.render.film_transparent=oldtransparent
 print('REAL_MASK',filename,flush=True)
orig={}
orig['target']=object_proof(target);orig['other']=all_other();orig['camera']=[list(r) for r in main.matrix_world];orig['camera_lens']=float(main.data.lens)
orig['source_GLHash']=sha(old);orig['native_source_sha']=sha(native)
orig['world']=s.world.name;orig['samples']=s.cycles.samples
print('BEFORE',orig['target']['triangles'],flush=True)
# Existing PA61-v2 baseline image is same settings; regenerate for this specific comparison.
color_render('A-full.jpg');mask_render('A-mask.png')
# Reduce triangles as isolated art, not a navigable mesh: collapse based on visual geometry.
bpy.ops.object.select_all(action='DESELECT');target.select_set(True);bpy.context.view_layer.objects.active=target
ratio=.48
mod=target.modifiers.new('PA94 | moderate scenic silhouette reduction','DECIMATE')
mod.decimate_type='COLLAPSE';mod.ratio=ratio;mod.use_collapse_triangulate=True
bpy.ops.object.modifier_apply(modifier=mod.name)
after=object_proof(target);print('AFTER',after['triangles'],flush=True)
assert after['triangles']<orig['target']['triangles']*.55
assert after['materials']==orig['target']['materials']
# Save strictly the one target, then reinsert the real exported GLB in the old scenic comparison.
glb=out/'Slate-Needle-ridge-sculpture-medium.glb'
bpy.ops.export_scene.gltf(filepath=str(glb),export_format='GLB',use_selection=True,export_yup=True,export_animations=False,export_extras=False,export_image_format='AUTO')
bpy.data.objects.remove(target,do_unlink=True)
old_names={ob.name for ob in s.objects};bpy.ops.import_scene.gltf(filepath=str(glb));bpy.context.view_layer.update()
newobs=[ob for ob in s.objects if ob.name not in old_names and ob.type=='MESH'];assert len(newobs)==1
target=newobs[0];reimport=object_proof(target)
assert reimport['triangles']==after['triangles']
assert max(abs(a-b) for rr,ss in zip(reimport['bounds'],after['bounds']) for a,b in zip(rr,ss))<.001
print('REIMPORT',reimport['triangles'],flush=True)
other_new=all_other();assert other_new==orig['other']
def just_maps(item):
 return {k:[(v['sha256'],v['size'],v['colorspace']) for v in vv] for k,vv in item['materials'][0]['maps'].items()}
# Exporter may normalize metadata/names, but the actual packed image bytes must be unchanged.
assert just_maps(after)==just_maps(reimport),(just_maps(after),just_maps(reimport))
color_render('B-full.jpg');mask_render('B-mask.png')
# Standalone editable local art sculpture only: keep no other scenery geometry.
origsha=orig['source_GLHash'];assert sha(old)==origsha and sha(native)==orig['native_source_sha']
qa={'scope':'one fictional winter mountain art sculpture; static visual mesh only, no real landscape/terrain map, navigation, physics or game, military or deployment',
 'old_glb_sha256':origsha,'old_native_sha256':orig['native_source_sha'],
 'target_before':orig['target'],'target_after_modifier':after,'target_actual_reimport':reimport,
 'non_target_objects_byte_equal_geometry_and_UV_sha_material_maps_matrices':True,
 'count_other_mesh_objects':len(other_new),'source_total_triangles':sum(v['triangles'] for v in orig['other'].values())+orig['target']['triangles'],
 'comparison_total_triangles':sum(v['triangles'] for v in orig['other'].values())+reimport['triangles'],
 'reduction_ratio_requested':ratio,'same_original_camera_matrix':orig['camera'],'same_original_camera_lens':orig['camera_lens'],'same_world':orig['world'],'samples':orig['samples'],'same_seed':61,
 'preview_paths':['A-full.jpg','B-full.jpg','A-mask.png','B-mask.png'],'before_other_meshes':orig['other'],'after_other_meshes':other_new,
 'glb_bytes':glb.stat().st_size,'glb_sha256':sha(glb)}
# Keep only one mesh, no camera/world from full scene needed for editing.
for ob in list(s.objects):
 if ob!=target:bpy.data.objects.remove(ob,do_unlink=True)
s.camera=None
world=bpy.data.worlds.new('PA94 | neutral editing background');world.use_nodes=True;s.world=world
bpy.ops.outliner.orphans_purge(do_local_ids=True,do_linked_ids=True,do_recursive=True)
bpy.ops.file.pack_all()
for im in bpy.data.images:
 if im.type=='IMAGE' and im.packed_file:im.filepath='//packed/'+im.name
target.name='PA94 | scenic carved snow ridge medium detail'
for o in s.objects:o.select_set(o==target)
bpy.context.view_layer.objects.active=target
bpy.context.preferences.filepaths.save_version=0
blend=out/'Slate-Needle-ridge-sculpture-medium.blend';bpy.ops.wm.save_as_mainfile(filepath=str(blend),compress=True)
qa['editable_blend_sha256']=sha(blend);qa['editable_blend_bytes']=blend.stat().st_size
(out/'work/QA-raw.json').write_text(json.dumps(qa,indent=2))
print('DONE',glb.stat().st_size,blend.stat().st_size,flush=True)
