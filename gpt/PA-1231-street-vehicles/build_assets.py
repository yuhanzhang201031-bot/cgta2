"""Pure static civilian external scene art. Do not construct simulation, rig, driving or engineering systems."""
from pathlib import Path
import bpy,bmesh,math,numpy as np,hashlib,json,sys
from mathutils import Vector,Matrix
R=Path(__file__).resolve().parent;SOURCES=R/'sources';MODELS=R/'models'
NAMES={'electric_suv':'Willow-Petrol-SUV','luxury_mpv':'Mica-Silver-MPV','downhill_bike':'Redwood-Parked-Bicycle'}
PAINT={'electric_suv':(.028,.095,.148),'luxury_mpv':(.40,.365,.305)}
def newworld():
 bpy.ops.wm.read_factory_settings(use_empty=True);bpy.context.preferences.filepaths.save_version=0
def link_texture(b,m,path,inp,uv=None,normalstrength=None):
 ns=m.node_tree.nodes;ls=m.node_tree.links;im=bpy.data.images.load(str(R/'texture'/path),check_existing=True);im.colorspace_settings.name='Non-Color';im.pack();t=ns.new('ShaderNodeTexImage');t.image=im;t.interpolation='Linear';t.extension='REPEAT'
 if uv:
  u=ns.new('ShaderNodeUVMap');u.uv_map=uv;ls.new(u.outputs['UV'],t.inputs['Vector'])
 if normalstrength:
  a=ns.new('ShaderNodeNormalMap');a.inputs['Strength'].default_value=normalstrength;a.uv_map=uv or '';ls.new(t.outputs['Color'],a.inputs['Color']);ls.new(a.outputs['Normal'],b.inputs[inp])
 else:ls.new(t.outputs['Color'],b.inputs[inp])
def pbr(m):return next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
def stats(obs):
 P=np.array([tuple(o.matrix_world@Vector(v)) for o in obs for v in o.bound_box]);n=0
 for o in obs:o.data.calc_loop_triangles();n+=len(o.data.loop_triangles)
 return {'min':P.min(0).tolist(),'max':P.max(0).tolist(),'dimensions':(P.max(0)-P.min(0)).tolist(),'mesh_objects':len(obs),'triangles':n}
def export(name,obs):
 for o in bpy.context.scene.objects:o.select_set(o in obs)
 bpy.ops.export_scene.gltf(filepath=str(MODELS/name),export_format='GLB',use_selection=True,export_apply=True,export_lights=False,export_cameras=False,export_animations=False,export_vertex_color='MATERIAL')
def parts(n,path):
 bpy.ops.import_scene.gltf(filepath=str(path));bpy.context.view_layer.update()
 obs=[o for o in bpy.context.scene.objects if o.type=='MESH'];old=stats(obs);lo=np.array(old['min']);hi=np.array(old['max'])
 shift=Matrix.Translation(Vector((-(lo[0]+hi[0])*.5,-(lo[1]+hi[1])*.5,-lo[2])))
 mats=set()
 for o in obs:
  M=o.matrix_world.copy();o.parent=None;o.matrix_world=shift@M;o.animation_data_clear();mats.update(o.data.materials)
  o.name=n+' | '+o.name
 for o in list(bpy.context.scene.objects):
  if o not in obs:bpy.data.objects.remove(o,do_unlink=True)
 bpy.context.view_layer.update();return obs,mats,old
def surface_uv_and_paint(o,car):
 me=o.data;nv=len(me.vertices);nl=len(me.loops);nf=len(me.polygons);coords=np.empty(nv*3,np.float32);me.vertices.foreach_get('co',coords);coords=coords.reshape(-1,3)
 W=np.array(o.matrix_world,np.float32);q=coords@W[:3,:3].T+W[:3,3]
 ids=np.empty(nl,np.int32);me.loops.foreach_get('vertex_index',ids)
 normal=np.empty(nf*3,np.float32);me.polygons.foreach_get('normal',normal);normal=normal.reshape(-1,3)@W[:3,:3].T
 starts=np.empty(nf,np.int32);lens=np.empty(nf,np.int32);me.polygons.foreach_get('loop_start',starts);me.polygons.foreach_get('loop_total',lens);axis=np.repeat(np.argmax(np.abs(normal),axis=1),lens)
 p=q[ids];u=np.empty((nl,2),np.float32)
 for a in range(3):
  cols=[i for i in range(3) if i!=a];mask=axis==a;u[mask]=p[mask][:,cols]
 iswheel='wheel_' in o.name;u/= .31 if iswheel else 1.08
 uv=me.uv_layers.new(name='PA53_SurfaceArt');uv.data.foreach_set('uv',u.ravel())
 # Restrict this color layer to the paint material in the shader. No structural changes.
 if 'paint' not in [m.name for m in me.materials]:return
 color=np.array(PAINT[car],np.float32);z=q[:,2];x=q[:,0];y=q[:,1]
 dust=np.clip((.58-z)/.35,0,1)**2*(.22+.06*np.sin(y*15+x*21)+.035*np.cos(y*41-z*36))
 dust=np.maximum(0,dust);a=np.array([.18,.16,.13],np.float32)
 C=np.ones((nv,4),np.float32);C[:,:3]=color*(1-dust[:,None])+a*dust[:,None]
 C[:,:3]*=(1+.010*np.sin(x*85+y*60+z*30))[:,None]
 c=me.color_attributes.new(name='PA53_PaintTint',type='FLOAT_COLOR',domain='POINT');c.data.foreach_set('color',C.ravel());me.color_attributes.active_color=c
def remove_by_material(o,names,keep_inverse=False):
 me=o.data;b=bmesh.new();b.from_mesh(me)
 fs=[f for f in b.faces if ((me.materials[f.material_index].name in names)!=keep_inverse)]
 if fs:bmesh.ops.delete(b,geom=fs,context='FACES')
 loose=[v for v in b.verts if not v.link_faces]
 if loose:bmesh.ops.delete(b,geom=loose,context='VERTS')
 b.to_mesh(me);b.free();me.update();return len(fs)
def adapt_car(mats,car):
 for m in mats:
  b=pbr(m);n=m.name
  if n=='paint':
   b.inputs['Base Color'].default_value=(*PAINT[car],1);b.inputs['Metallic'].default_value=.45;b.inputs['Coat Weight'].default_value=.86;b.inputs['Coat Roughness'].default_value=.10
   v=m.node_tree.nodes.new('ShaderNodeVertexColor');v.layer_name='PA53_PaintTint';m.node_tree.links.new(v.outputs['Color'],b.inputs['Base Color'])
   link_texture(b,m,'paint-rough.jpg','Roughness','PA53_SurfaceArt')
  elif n in ('glass','glass_dark'):
   b.inputs['Base Color'].default_value=(.013,.021,.026,1);b.inputs['Alpha'].default_value=.69 if n=='glass' else .89;b.inputs['Coat Weight'].default_value=.58
   link_texture(b,m,'glass-rough.jpg','Roughness','PA53_SurfaceArt')
  elif n=='rubber':
   b.inputs['Base Color'].default_value=(.019,.018,.018,1)
   link_texture(b,m,'rubber-rough.jpg','Roughness','PA53_SurfaceArt')
   link_texture(b,m,'rubber-grain-normal.jpg','Normal','PA53_SurfaceArt',.32)
  elif n in ('led','brake_light_on','red','orange','ambient','picture','picture_light','picture_hill','picture_field','screen'):
   b.inputs['Emission Strength'].default_value=0
   if n=='led':b.inputs['Base Color'].default_value=(.69,.73,.77,1);b.inputs['Metallic'].default_value=.33;b.inputs['Roughness'].default_value=.14;b.inputs['Coat Weight'].default_value=.75
   if n in ('brake_light_on','red'):b.inputs['Base Color'].default_value=(.32,.010,.016,1);b.inputs['Roughness'].default_value=.11;b.inputs['Coat Weight'].default_value=.70
   if n=='orange':b.inputs['Base Color'].default_value=(.40,.12,.018,1);b.inputs['Roughness'].default_value=.16;b.inputs['Coat Weight'].default_value=.55
  elif n in ('silver','chrome','mirror','steel'):
   b.inputs['Roughness'].default_value=max(.16,b.inputs['Roughness'].default_value)
  m.name=NAMES[car]+' | '+n
def adapt_bike(mats):
 for m in mats:
  b=pbr(m);n=m.name
  if n=='black_rubber':
   b.inputs['Base Color'].default_value=(.018,.017,.016,1);link_texture(b,m,'rubber-grain-normal.jpg','Normal',normalstrength=.16)
  if n in ('livery_frame','livery_fork','livery_arm'):
   b.inputs['Coat Weight'].default_value=.25;b.inputs['Coat Roughness'].default_value=.18
  m.name=NAMES['downhill_bike']+' | '+n
record={}
for car,n in NAMES.items():
 for k,suffix in [(0,''),(1,'_lod2')]:
  newworld();filename=car+suffix+'.glb';obs,mats,old=parts(n,SOURCES/filename)
  if car!='downhill_bike':
   for o in obs:
    remove_by_material(o,{'plate_text'})
    surface_uv_and_paint(o,car)
   adapt_car(mats,car)
   # Removed source steering wheel node from the exterior art, but leave inert seat
   # silhouette/background geometry behind tinted windows (no interior interaction).
   for o in list(obs):
    if o.name.endswith(' | steering_wheel'):obs.remove(o);bpy.data.objects.remove(o,do_unlink=True)
  else:adapt_bike(mats)
  bpy.context.view_layer.update();bpy.ops.file.pack_all();path=n+f'-LOD{k}.glb';export(path,obs)
  record[path]={'source':filename,'original':old,'converted':stats(obs),'modification':'static exterior art, normalized ground center; original author LOD2 becomes local LOD1; no animation or functional code.'}
# Reuse cached CC0 licensed parking rack, not a new design.
newworld();obs,mats,old=parts('Decorative-Cycle-Stand',SOURCES/'bicicletario.glb')
scale=1.85
for o in obs:
 removed=remove_by_material(o,{'concreto','amarelo'},True)
 o.matrix_world=Matrix.Diagonal((scale,scale,scale,1))@o.matrix_world
 print('rack placeholder faces removed',removed)

for m in mats:
 b=pbr(m);n=m.name
 if n in ('amarelo','vermelho'):
  b.inputs['Base Color'].default_value=(.055,.115,.105,1);b.inputs['Metallic'].default_value=.34;b.inputs['Roughness'].default_value=.42
 elif n=='metal':b.inputs['Metallic'].default_value=.7;b.inputs['Roughness'].default_value=.37
 m.name='Cycle-Stand | '+n
bpy.context.view_layer.update();export('Decorative-Cycle-Stand.glb',obs)
record['Decorative-Cycle-Stand.glb']={'source':'bicicletario.glb','original':old,'converted':stats(obs),'modification':'same licensed CC0 model, removed embedded placeholder bicycle silhouettes, retained actual concrete base and parking loops, uniformly scaled and recolored.'}
(R/'build-info.json').write_text(json.dumps(record,indent=2,ensure_ascii=False))
