import bpy,sys,hashlib,json,math
import numpy as np
from array import array
from pathlib import Path
w=Path(__file__).resolve().parent;out=w.parent;root=out.parent
oldroot=root/'PA-61-v2-pbr';baseroot=root/'PA-61-winter-ridge';prev=root/'PA-94-ridge-far'
old=oldroot/'Slate-Needle-PBR-art.glb';native=baseroot/'Slate-Needle-final.blend';r94=prev/'Slate-Needle-ridge-sculpture-medium.glb'
oldqa=json.loads((prev/'QA.json').read_text());texq=json.loads((w/'texture-proof.json').read_text())
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
assert sha(old)==oldqa['old_glb_sha256'] and sha(native)==oldqa['old_native_sha256'] and sha(r94)==oldqa['glb_sha256']
assert sha(out/'principal-local-retouch.jpg')==texq['new_base_color_sha256']
bpy.ops.wm.open_mainfile(filepath=str(native));s=bpy.context.scene
for ob in list(s.objects):
 if ob.type=='MESH':bpy.data.objects.remove(ob,do_unlink=True)
bpy.ops.import_scene.gltf(filepath=str(old));bpy.context.view_layer.update()
oldtarget=bpy.data.objects['Slate Needle | principal carved ridge face'];bpy.data.objects.remove(oldtarget,do_unlink=True)
oldnames={ob.name for ob in s.objects};bpy.ops.import_scene.gltf(filepath=str(r94));bpy.context.view_layer.update()
target=next(ob for ob in s.objects if ob.type=='MESH' and ob.name not in oldnames)
main=bpy.data.objects['Camera | mountain scenic frame'];sun=bpy.data.objects['Low winter light artistic'];s.camera=main;s.world=bpy.data.worlds['01-Daybreaks'];sun.data.energy=1.65
s.render.resolution_x=1280;s.render.resolution_y=760;s.render.resolution_percentage=100;s.cycles.samples=46;s.cycles.adaptive_threshold=.085;s.cycles.seed=61;s.cycles.use_animated_seed=False
s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=95
bpy.context.view_layer.update()
# Local art editing infrastructure from our previous actual static comparison.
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
  maps={}
  for role in ('Base Color','Normal','Roughness','Metallic'):
   imgs=[]
   for l in bs.inputs[role].links:imgs+=img_nodes(l.from_node)
   maps[role]=[dict(name=im.name,sha256=hashlib.sha256(im.packed_file.data).hexdigest(),size=list(im.size),colorspace=im.colorspace_settings.name) for im in sorted(set(imgs),key=lambda v:v.name)]
  mats.append({'name':m.name,'maps':maps})
 return mats
def object_proof(ob):
 m=ob.data;m.calc_loop_triangles();v=[ob.matrix_world@c.co for c in m.vertices]
 return {'name':ob.name,'triangles':len(m.loop_triangles),'vertices':len(m.vertices),'loops':len(m.loops),'bounds':[[min(p[k] for p in v) for k in range(3)],[max(p[k] for p in v) for k in range(3)]],'matrix':[list(r) for r in ob.matrix_world],'geometry_sha':hash_data(m,'geometry'),'uv_sha':hash_data(m,'uv'),'materials':material_proof(ob)}
def other_proof():return {ob.name:object_proof(ob) for ob in s.objects if ob.type=='MESH' and ob!=target}
def render_color(path,samples=46,percentage=100):
 s.cycles.samples=samples;s.render.resolution_percentage=percentage;s.render.filepath=str(path)
 bpy.ops.render.render(write_still=True);print('ACTUAL_COLOR',path,flush=True)
def mask_render(filename):
 oldworld=s.world;oldview=s.view_settings.view_transform;oldlook=s.view_settings.look;oldex=s.view_settings.exposure;oldgam=s.view_settings.gamma
 oldformat=s.render.image_settings.file_format;oldsamples=s.cycles.samples;oldpath=s.render.filepath;oldtransparent=s.render.film_transparent
 mats={}
 black=bpy.data.materials.new('PA100_mask_black');white=bpy.data.materials.new('PA100_mask_white')
 for mat,col in [(black,(0,0,0,1)),(white,(1,1,1,1))]:
  mat.use_nodes=True;n=mat.node_tree.nodes;n.clear();em=n.new('ShaderNodeEmission');em.inputs[0].default_value=col;em.inputs[1].default_value=1;o=n.new('ShaderNodeOutputMaterial');mat.node_tree.links.new(em.outputs[0],o.inputs[0])
 for ob in s.objects:
  if ob.type!='MESH' or ob.data in mats:continue
  m=ob.data;mats[m]=[ma for ma in m.materials]
  for i in range(len(m.materials)):m.materials[i]=white if ob==target else black
 bw=bpy.data.worlds.new('PA100_mask_black_world');bw.use_nodes=True;bw.node_tree.nodes.get('Background').inputs['Color'].default_value=(0,0,0,1)
 s.world=bw;s.view_settings.view_transform='Standard';s.view_settings.look='None';s.view_settings.exposure=0;s.view_settings.gamma=1
 s.render.image_settings.file_format='PNG';s.cycles.samples=8;s.render.film_transparent=False;s.render.filepath=str(out/filename);bpy.ops.render.render(write_still=True)
 for m,ma in mats.items():
  for i,a in enumerate(ma):m.materials[i]=a
 s.world=oldworld;s.view_settings.view_transform=oldview;s.view_settings.look=oldlook;s.view_settings.exposure=oldex;s.view_settings.gamma=oldgam
 s.render.image_settings.file_format=oldformat;s.cycles.samples=oldsamples;s.render.filepath=oldpath;s.render.film_transparent=oldtransparent
 print('ACTUAL_MASK',filename,flush=True)
before=object_proof(target);other_before=other_proof()
assert before['triangles']==oldqa['target_actual_reimport']['triangles'] and before['geometry_sha']==oldqa['target_actual_reimport']['geometry_sha']
# All changes below are hand-shaped relief in an isolated static decorative mesh.
m=target.data
world=np.array([target.matrix_world@v.co for v in m.vertices],dtype=np.float64)
x,y,z=world.T;wco=world.copy()
def sm(a,b,v):
 t=np.clip((v-a)/(b-a),0,1);return t*t*(3-2*t)
def g(cx,cy,wx,wy,dx=0):
 return np.exp(-((x-cx+dx*(y-cy))/wx)**2-((y-cy)/wy)**2)
cut=sm(-45,-23,x)*(1-sm(103,125,x))*sm(192,217,y)*(1-sm(360,385,y));height=sm(42,78,z)
# Uneven cap, an offset blunt shoulder and a shorter broken wing; remove the old symmetric taper.
high=sm(121,172,z)
cap=-18*g(35,254,10,19,.16)-8*g(36,260,20,28,0)+11*g(21,246,16,25,.13)+13*g(48,270,20,25,-.14)-4*g(55,282,8,15,.2)-6*g(48,310,22,38,.19)+7*g(10,322,28,29,.20)+5*g(72,324,23,34,-.19)
# A few hand-shaped alternating ledges, not an all-over repeating radial pattern.
def ledge(cx,cy,wide,thin,slope,curve):
 xx=x-cx;yy=y-cy-slope*xx-curve*xx**2
 return np.exp(-(xx/wide)**2-(yy/thin)**2)
face=(6.8*ledge(39,256,39,6.8,.25,.003)-5.2*ledge(35,269,34,7.3,.21,.002)
      +5.8*ledge(49,286,32,5.6,-.14,-.002)-4.9*ledge(22,298,27,6.4,.17,.002)
      +3.5*ledge(71,273,19,6.4,.36,.003))
face*=sm(58,90,z)*(1-sm(164,197,z))
# Non-repeating small relief on the changed ridge only, bounded and faded at the old outline support.
n=(np.sin(.121*x+.073*y+1.2)*np.sin(.057*x-.14*y+.3)+.48*np.sin(.228*x-.087*y+1.9)+.36*np.sin(.056*x+.267*y))
dz=cut*height*(high*cap+face+1.55*n*sm(85,130,z))
wco[:,2]+=dz
# preserve original UV/topology and positions outside local artist mask.
old_norm=np.array([tuple(n.vector) for n in m.corner_normals],dtype=np.float64)
inv=target.matrix_world.inverted()
from mathutils import Vector
active=np.nonzero(abs(dz)>1e-5)[0]
for i in active:m.vertices[i].co=inv@Vector(wco[i])
m.update();bpy.context.view_layer.update()
# Update normals only around modified shape; preserve exact old corner normals outside artist mask.
new_vnorm=np.array([tuple(v.normal) for v in m.vertices],dtype=np.float64)
idx=np.array([lp.vertex_index for lp in m.loops],dtype=np.int64)
nn=old_norm.copy();ratio=sm(.00001,.42,np.abs(dz))[idx,None];nn=nn*(1-ratio)+new_vnorm[idx]*ratio
nn/=np.maximum(1e-9,np.sqrt((nn*nn).sum(axis=1)))[:,None]
m.normals_split_custom_set(nn.tolist());m.update()
# Old normal and metallic/roughness images remain packed; retouch selected existing color only.
mat=m.materials[0];oldcolor=oldqa['target_actual_reimport']['materials'][0]['maps']['Base Color'][0]['sha256']
texnode=next(n for n in mat.node_tree.nodes if n.type=='TEX_IMAGE' and hashlib.sha256(n.image.packed_file.data).hexdigest()==oldcolor)
img=bpy.data.images.load(str(out/'principal-local-retouch.jpg'),check_existing=False);img.colorspace_settings.name='sRGB';img.pack();texnode.image=img
edited=object_proof(target)
assert before['triangles']==edited['triangles'] and before['uv_sha']==edited['uv_sha']
post=np.array([target.matrix_world@v.co for v in m.vertices],dtype=np.float64);untouched=np.abs(dz)<=1e-5
assert np.array_equal(world[untouched],post[untouched])
local_proof={'changed_vertices':int(len(active)),'total_vertices':len(world),'same_vertices_outside_local_mask':int(untouched.sum()),'outside_mask_actual_coordinate_byte_equal':True,'same_uv_sha':True,'same_triangle_count':True,'local_support_art_XY':[-45,125,192,385],'actual_changed_world_bounds':[[float(v) for v in world[~untouched].min(0)],[float(v) for v in world[~untouched].max(0)]],'z_relief_min_max_abstract_art_units':[float(dz.min()),float(dz.max())]}
print('ART_EDIT',local_proof,'bounds',edited['bounds'],flush=True)
# Optional quick preview mode, no delivery.
if '--draft' in sys.argv:
 render_color(out/'draft-view.jpg',16,60);sys.exit(0)
# Retain accurate original geometry outside mask, export only this one candidate.
bpy.ops.object.select_all(action='DESELECT');target.select_set(True);bpy.context.view_layer.objects.active=target
glb=out/'Slate-Needle-broken-ridge-art.glb'
bpy.ops.export_scene.gltf(filepath=str(glb),export_format='GLB',use_selection=True,export_yup=True,export_animations=False,export_extras=False,export_image_format='AUTO')
bpy.data.objects.remove(target,do_unlink=True);oldnames={ob.name for ob in s.objects}
bpy.ops.import_scene.gltf(filepath=str(glb));bpy.context.view_layer.update();newobjs=[ob for ob in s.objects if ob.name not in oldnames and ob.type=='MESH'];assert len(newobjs)==1
target=newobjs[0];reimport=object_proof(target)
assert reimport['triangles']==edited['triangles']
def justmaps(item):return {k:[(v['sha256'],v['size'],v['colorspace']) for v in vv] for k,vv in item['materials'][0]['maps'].items()}
assert justmaps(reimport)==justmaps(edited)
assert justmaps(reimport)['Normal']==justmaps(before)['Normal'] and justmaps(reimport)['Roughness']==justmaps(before)['Roughness']
assert justmaps(reimport)['Base Color'][0][0]==texq['new_base_color_sha256']
assert max(abs(a-b) for rr,ss in zip(edited['bounds'],reimport['bounds']) for a,b in zip(rr,ss))<.001
assert other_before==other_proof()
render_color(out/'B-broken-ridge.jpg');mask_render('B-ridge-mask.png')
# Source PA94 exact existing actual render and mask are the A-side reference.
assert sha(prev/'B-full.jpg')==oldqa['real_actual_previews']['B-full.jpg'] and sha(prev/'B-mask.png')==oldqa['real_actual_previews']['B-mask.png']
import shutil
shutil.copy2(prev/'B-full.jpg',out/'A-PA94-original.jpg');shutil.copy2(prev/'B-mask.png',out/'A-PA94-mask.png')
# Independent local sculpt only. No other scenery geometry, no duplicate lighting HDRs.
for ob in list(s.objects):
 if ob!=target:bpy.data.objects.remove(ob,do_unlink=True)
s.camera=None;s.world=bpy.data.worlds.new('PA100 | neutral editing background');s.world.use_nodes=True
for world in list(bpy.data.worlds):
 if world!=s.world:bpy.data.worlds.remove(world,do_unlink=True)
bpy.ops.outliner.orphans_purge(do_local_ids=True,do_linked_ids=True,do_recursive=True);bpy.ops.file.pack_all()
for im in bpy.data.images:
 if im.type=='IMAGE' and im.packed_file:im.filepath='//packed/'+im.name
bpy.context.preferences.filepaths.save_version=0
target.name='PA100 | broken ridge sculptural study';target.select_set(True);bpy.context.view_layer.objects.active=target
dst=out/'Slate-Needle-broken-ridge-art.blend';bpy.ops.wm.save_as_mainfile(filepath=str(dst),compress=True)
proof={'scope':'one independent fictional decorative winter ridge art sculpt, not real geographic or physical data, no map, navigation, game or military function','PA94_source_glb_sha256':sha(r94),'PA61v2_source_glb_sha256':sha(old),'PA61_native_source_sha256':sha(native),'original_A_actual_RGBA_render_sha256':sha(out/'A-PA94-original.jpg'),'original_A_real_mask_sha256':sha(out/'A-PA94-mask.png'),'B_actual_render_sha256':sha(out/'B-broken-ridge.jpg'),'B_real_mask_sha256':sha(out/'B-ridge-mask.png'),'before':before,'edited':edited,'actual_reimported':reimport,'other_count':len(other_before),'other_objects_geometry_UV_transforms_material_maps_exact':True,'local_geometry':local_proof,'camera_matrix':oldqa['same_original_camera_matrix'],'camera_lens':oldqa['same_original_camera_lens'],'samples':46,'seed':61,'resolution':[1280,760],'texture_proof':texq,'GLB_bytes':glb.stat().st_size,'GLB_sha256':sha(glb),'blend_sha256':sha(dst),'blend_bytes':dst.stat().st_size}
(w/'raw-QA.json').write_text(json.dumps(proof,indent=2))
print('FINISHED',proof['GLB_bytes'],proof['blend_bytes'],flush=True)
