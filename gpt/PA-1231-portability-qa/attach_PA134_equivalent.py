# PA134 optional static visual face layer: independently verify the prior art scene and exact supplement.
# This utility ONLY reads original input files, links one static art collection in memory, and optionally renders to a new image.
# It does not save a replacement scene, change game data, geometry, traffic, or physical behavior.
import bpy,hashlib,json,struct,sys,argparse
from pathlib import Path
P=Path(__file__).resolve().parent
ap=argparse.ArgumentParser();ap.add_argument('--base',type=Path,required=True);ap.add_argument('--patch',type=Path,required=True);ap.add_argument('--proof',type=Path);ap.add_argument('--render',type=Path)
a=ap.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
base=a.base.resolve();source=a.patch.resolve()
def sha(p):
 with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
base_sha=sha(base);patch_sha=sha(source)
EXPECTED_FINGERPRINT='391ed7af9ff6ac99bccec076d5a7a852eae8e3a126e4da2960875cdb17213d01'
EXPECTED_OLD_ARCHIVE_CACHE_SHA='02d07097955ac284536a99f6587eff60c9a5b44a6bcb17812b5cf9198f80de87'
EXPECTED_PATCH_SHA='83b786b7ec04e3a0cd66a71bc53d39c34e9adb0c2a440d358b2070e697559e74'
assert patch_sha==EXPECTED_PATCH_SHA, 'Wrong original PA134 art patch file'
bpy.ops.wm.open_mainfile(filepath=str(base));s=bpy.context.scene;cam=s.camera
oldobjects=list(s.objects);oldmats=list(bpy.data.materials);oldimages=list(bpy.data.images)
def norm(v):
 if isinstance(v,(str,int,bool)):return v
 if isinstance(v,float):return round(v,7)
 try:return [norm(a) for a in v]
 except TypeError:return str(v)
def meshhash(m):
 h=hashlib.sha256()
 for v in m.vertices:h.update(struct.pack('3f',*v.co))
 for p in m.polygons:
  h.update(struct.pack('I',len(p.vertices)));h.update(struct.pack('I'*len(p.vertices),*p.vertices));h.update(struct.pack('I',p.material_index))
 for u in m.uv_layers:
  h.update(u.name.encode()+b'\0')
  for v in u.data:h.update(struct.pack('2f',*v.uv))
 return h.hexdigest()
def nodes(nt):
 if nt is None:return None
 rows=[]
 for n in nt.nodes:
  rec={'name':n.name,'type':n.bl_idname,'inputs':{}}
  for sk in n.inputs:
   if hasattr(sk,'default_value'):rec['inputs'][sk.identifier]=norm(sk.default_value)
  if hasattr(n,'image') and n.image:rec['image']=n.image.name
  for k in ['operation','blend_type','interpolation','extension','distribution','sky_type','sun_elevation','sun_rotation','sun_disc','altitude','air_density','dust_density','ozone_density','vector_type','uv_map']:
   if hasattr(n,k):rec[k]=norm(getattr(n,k))
  if hasattr(n,'color_ramp'):rec['ramp']=[(e.position,list(e.color))for e in n.color_ramp.elements]
  rows.append(rec)
 return {'nodes':rows,'links':sorted([l.from_node.name,l.from_socket.identifier,l.to_node.name,l.to_socket.identifier]for l in nt.links)}
def obj_sig(o):
 r={'type':o.type,'matrix':norm(o.matrix_world),'parent':o.parent.name if o.parent else None,'hide_render':o.hide_render}
 if o.type=='MESH':r.update(mesh_sha=meshhash(o.data),mats=[m.name if m else ''for m in o.data.materials])
 if o.type=='CAMERA':r['param']={k:norm(getattr(o.data,k))for k in ['type','lens','sensor_width','sensor_height','sensor_fit','clip_start','clip_end','shift_x','shift_y','ortho_scale']}
 if o.type=='LIGHT':r['param']={k:norm(getattr(o.data,k))for k in ['type','energy','color','angle']}
 if o.instance_collection:r['instance_collection']=o.instance_collection.name
 return r
def snapshot():
 return {'objects':{o.name:obj_sig(o) for o in oldobjects},'materials':{m.name:nodes(m.node_tree) for m in oldmats},'images':{i.name:hashlib.sha256(bytes(i.packed_file.data)).hexdigest() if i.packed_file else None for i in oldimages if i.source=='FILE'},'world':nodes(s.world.node_tree),'render':{'camera':cam.name,'renderer':s.render.engine,'x':s.render.resolution_x,'y':s.render.resolution_y,'samples':s.cycles.samples,'seed':s.cycles.seed,'view':s.view_settings.view_transform,'look':s.view_settings.look,'exposure':s.view_settings.exposure,'percentage':s.render.resolution_percentage}}
def digest(x):return hashlib.sha256(json.dumps(x,sort_keys=True,ensure_ascii=False).encode()).hexdigest()

pre=snapshot();before=digest(pre)
assert before==EXPECTED_FINGERPRINT, 'Source art geometry/UV/material/texture/transform/camera/render setting fingerprint differs from verified PA107; stop'
assert (len(oldobjects),sum(o.type=='MESH' for o in oldobjects),len(oldmats),len([i for i in oldimages if i.source=='FILE']))==(718,692,303,21)
with bpy.data.libraries.load(str(source),link=True,relative=True) as (f,t):
 name='PA134 | original curb visible-face decor only';assert name in f.collections;t.collections=[name]
patch=t.collections[0]
assert patch.library is not None and len([x for x in patch.all_objects if x.type=='MESH'])==23
c=bpy.data.collections.new('PA134 | removable co-planar visual face');s.collection.children.link(c)
o=bpy.data.objects.new('PA134 face-art collection instance',None);c.objects.link(o);o.instance_type='COLLECTION';o.instance_collection=patch
bpy.context.view_layer.update()
assert digest(snapshot())==before, 'Input art changed'
used={n.image for x in patch.all_objects if x.type=='MESH' for m in x.data.materials if m and m.node_tree for n in m.node_tree.nodes if n.type=='TEX_IMAGE' and n.image}
assert len(used)==3 and all(i.packed_file for i in used)
receipt={'original_archive_cache_sha256':EXPECTED_OLD_ARCHIVE_CACHE_SHA,'actual_source_sha256':base_sha,'source_byte_identity':base_sha==EXPECTED_OLD_ARCHIVE_CACHE_SHA,'source_art_exact_fingerprint':before,'exact_original_patch_sha256':patch_sha,'retained_original_objects':len(oldobjects),'original_meshes':692,'original_materials':303,'original_packed_images':21,'linked_patch_meshes':23,'patch_packed_images':3,'linked_patch_relative_path':patch.library.filepath,'camera':cam.name,'input_state_unchanged':True,'blender':bpy.app.version_string}
# Any low-sample proof render happens to the in-memory scene, not any original saved file.
if a.render:
 fp=a.render.resolve();assert not fp.exists() and fp.suffix.lower()=='.jpg';fp.parent.mkdir(parents=True,exist_ok=True)
 s.render.resolution_x=760;s.render.resolution_y=458;s.render.resolution_percentage=100;s.cycles.samples=12;s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=91;s.render.filepath=str(fp)
 bpy.ops.render.render(write_still=True)
 receipt['proof_render_sha256']=sha(fp);receipt['proof_render_samples']=12
assert sha(base)==base_sha and sha(source)==patch_sha
if a.proof:
 fp=a.proof.resolve();assert not fp.exists();fp.write_text(json.dumps(receipt,ensure_ascii=False,indent=2)+'\n')
print(json.dumps(receipt,ensure_ascii=False,indent=2))
