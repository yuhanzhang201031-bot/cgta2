import bpy,bmesh,math,pathlib,json,struct,hashlib,random
from mathutils import Vector,Matrix
P=pathlib.Path(__file__).resolve().parent
src=P/'metadata'/'Balak-Small-Airplane-source.glb'
expect='020086413ab6cdd26662bafe564ca55cd3d8de8d1b5411c0109e2136be9c3f39'
assert hashlib.sha256(src.read_bytes()).hexdigest()==expect
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.context.preferences.filepaths.save_version=0
bpy.ops.import_scene.gltf(filepath=str(src));bpy.context.view_layer.update()
orig=[o for o in bpy.context.scene.objects if o.type=='MESH']
pts=[o.matrix_world@v.co for o in orig for v in o.data.vertices]
mi=Vector([min(v[i] for v in pts) for i in range(3)]);ma=Vector([max(v[i] for v in pts) for i in range(3)])
art_scale=7/max(ma-mi) # Arbitrary display-art units, not physical dimensions of any real aircraft.
center=Vector(((mi.x+ma.x)/2,(mi.y+ma.y)/2,mi.z))
def normalized(v):return [(v[i]-mi[i])/(ma[i]-mi[i]) for i in range(3)]
# Scene-pose adjustment for the already modelled low decorative contact shapes.
# A rigid orientation of the entire visual object only — NOT a wheel or flight system.
body=next(o for o in orig if 'Fuselage' in o.name)
support_groups=[set(),set(),set()]
for face in body.data.polygons:
 if body.data.materials[face.material_index].name!='Black':continue
 for j in face.vertices:
  v=body.matrix_world@body.data.vertices[j].co;a=normalized(v)
  if a[2]>.19:continue
  k=0 if a[0]<.44 else 2 if a[0]>.56 else 1
  support_groups[k].add(tuple((v-center)*art_scale))
supports=[]
for group in support_groups:
 z0=min(v[2] for v in group);pp=[v for v in group if v[2]-z0<.025]
 supports.append(Vector([sum(v[k] for v in pp)/len(pp) for k in range(3)]))
n=(supports[2]-supports[0]).cross(supports[1]-supports[0]).normalized()
if n.z<0:n=-n
pose=n.rotation_difference(Vector((0,0,1)))
rotated=[pose@((v-center)*art_scale) for v in pts]
shift=min(v.z for v in rotated)
def art_position(v):
 q=pose@((v-center)*art_scale);q.z-=shift;return q
contact_before=max(v.z for v in supports)-min(v.z for v in supports)
contact_after=max((pose@v).z for v in supports)-min((pose@v).z for v in supports)
def mat(n,col,metal,rough,coat=0):
 m=bpy.data.materials.new(n);m.diffuse_color=(*col,1);m.use_nodes=True;p=m.node_tree.nodes.get('Principled BSDF')
 for key,val in [('Base Color',(*col,1)),('Metallic',metal),('Roughness',rough),('Coat Weight',coat),('Coat Roughness',.23)]:p.inputs[key].default_value=val
 return m
cream=mat('Pearl ivory unbranded paint',(.71,.72,.68),.25,.32,.32)
teal=mat('Muted petrol-blue unbranded stripe',(.022,.14,.19),.27,.31,.30)
grey=mat('Satin grey exterior visual trim',(.30,.33,.34),.6,.37,.10)
rubber=mat('Charcoal decorative static exterior',(.028,.034,.036),.05,.54)
glass=mat('Dark reflecting scenic window surface',(.028,.065,.086),.20,.16,.46)
prop=mat('Graphite stationary decorative prop silhouette',(.045,.06,.065),.32,.37,.10)
M=[cream,teal,grey,rubber,glass,prop]
# Original repeatable embedded roughness, just visible paint aesthetics.
rng=random.Random(1213102);im=bpy.data.images.new('Original soft enamel roughness',width=256,height=256,alpha=True);im.colorspace_settings.name='Non-Color'
px=[]
for y in range(256):
 for x in range(256):
  r=.31+.025*math.sin(x*.09+y*.038)+rng.uniform(-.034,.034);px.extend((r,r,r,1))
im.pixels.foreach_set(px);im.pack()
for m in (cream,teal):
 t=m.node_tree.nodes.new('ShaderNodeTexImage');t.image=im;m.node_tree.links.new(t.outputs['Color'],m.node_tree.nodes.get('Principled BSDF').inputs['Roughness'])
def clone_geometry(near):
 col=bpy.data.collections.new('L0 | satin close decorative shell' if near else 'L1 | original distant geometry');bpy.context.scene.collection.children.link(col)
 for src_o in orig:
  # Exterior visual meshes only. No flight/operational data or internals in this 2-mesh source.
  mesh=bpy.data.meshes.new(('Close' if near else 'Distant')+' decorated shell')
  coords=[tuple(art_position(src_o.matrix_world@v.co)) for v in src_o.data.vertices]
  faces=[tuple(f.vertices) for f in src_o.data.polygons]
  mesh.from_pydata(coords,[],faces);mesh.update()
  is_prop='Propeller' in src_o.name
  for m in M:mesh.materials.append(m)
  for i,f in enumerate(mesh.polygons):
   old=src_o.data.polygons[i];name=src_o.data.materials[old.material_index].name
   v=normalized(src_o.matrix_world@old.center)
   if name=='White':idx=0
   elif name=='Red':idx=1
   elif name=='Gray':idx=2
   elif name=='Black':
    idx=5 if is_prop else (4 if v[2]>.22 else 3) # visual material grouping only
   else:idx=3
   f.material_index=idx
  o=bpy.data.objects.new(('Near' if near else 'Far')+(' | stationary decorative propeller shape' if is_prop else ' | exterior shell including windows and decorative feet'),mesh);col.objects.link(o)
  if near:
   # Very light non-functional bevel applied only to the existing exterior's mesh edges.
   # Preserve visual topology by welding exact duplicate import vertices, then round visual edges.
   bm=bmesh.new();bm.from_mesh(o.data);bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.00001);bm.to_mesh(o.data);bm.free();o.data.update()
   bpy.context.view_layer.objects.active=o
   mod=o.modifiers.new('Micro chamfer visual finish','BEVEL');mod.width=.014;mod.segments=2;mod.limit_method='ANGLE';mod.angle_limit=math.radians(32);mod.use_clamp_overlap=True
   bpy.ops.object.modifier_apply(modifier=mod.name)
   for f in o.data.polygons:f.use_smooth=True
   try:
    o.data.set_sharp_from_angle(angle=math.radians(53))
    mo=o.modifiers.new('Weighted facade shading','WEIGHTED_NORMAL');mo.keep_sharp=True;bpy.ops.object.modifier_apply(modifier=mo.name)
   except Exception:pass
  # Same art UV mapping and embedded material across both static detail tiers.
  uv=o.data.uv_layers.new(name='Original scenic enamel mapping')
  for f in o.data.polygons:
   ax=max(range(3),key=lambda i:abs(f.normal[i]));axes=[i for i in range(3) if i!=ax]
   for l in f.loop_indices:
    v=o.data.vertices[o.data.loops[l].vertex_index].co
    uv.data[l].uv=(v[axes[0]]*.45,v[axes[1]]*.45)
 return col
near=clone_geometry(True);far=clone_geometry(False)
for o in orig:bpy.data.objects.remove(o,do_unlink=True)
for m in list(bpy.data.materials):
 if m.users==0:bpy.data.materials.remove(m)
def metrics(c):
 objs=[o for o in c.objects if o.type=='MESH'];bpy.context.view_layer.update()
 for o in objs:o.data.calc_loop_triangles()
 pts=[o.matrix_world@Vector(v) for o in objs for v in o.bound_box]
 return {'meshes':len(objs),'triangles':sum(len(o.data.loop_triangles) for o in objs),'visual_normalized_aabb':[[min(x[i] for x in pts) for i in range(3)],[max(x[i] for x in pts) for i in range(3)]],'material_face_counts':{m.name:sum(1 for o in objs for f in o.data.polygons if o.data.materials[f.material_index]==m) for m in M}}
def metadata(path):
 b=path.read_bytes();magic,ver,total,jlen,typ=struct.unpack_from('<4sIIII',b);j=json.loads(b[20:20+jlen])
 assert not j.get('animations') and not j.get('skins')
 assert not any('uri' in x for x in j.get('images',[])+j.get('buffers',[]))
 j['asset']['copyright']='Original Small Airplane by Vojtěch Balák — Creative Commons Attribution 3.0 (CC BY 3.0)'
 j['asset']['extras']={'OriginalAuthor':'Vojtěch Balák','OriginalTitle':'Small Airplane','OriginalSource':'https://poly.pizza/m/7cvx6ex-xfL','License':'https://creativecommons.org/licenses/by/3.0/','MirrorCommit':'af285a7073a1afb2e5fc39df40e12f4fcc269189','MirrorSource':'https://github.com/AlperKartkaya/FlightBench/blob/af285a7073a1afb2e5fc39df40e12f4fcc269189/frontend/public/models/aircraft.glb','Modifications':'Static decorative geometry only; visual normalization and rigid scene-pose alignment, unbranded repaint, original artist attribution retained, exterior material finish; close tier gentle visual chamfer; no animations, simulation, equipment or controls.'}
 raw=json.dumps(j,ensure_ascii=False,separators=(',',':')).encode();raw+=b' '*((-len(raw))%4);rest=b[20+jlen:];path.write_bytes(struct.pack('<4sII',b'glTF',2,20+len(raw)+len(rest))+struct.pack('<II',len(raw),0x4E4F534A)+raw+rest)
def export(c,fn):
 bpy.ops.object.select_all(action='DESELECT')
 for ob in c.objects:ob.select_set(True)
 bpy.context.view_layer.objects.active=list(c.objects)[0]
 bpy.ops.export_scene.gltf(filepath=str(P/fn),export_format='GLB',use_selection=True,export_apply=True,export_yup=True,export_draco_mesh_compression_enable=False,export_animations=False,export_skins=False)
 metadata(P/fn)
met={'near':metrics(near),'far':metrics(far),'original':'584 static triangles / 2 meshes; source file unchanged','source_sha256':expect,'art_only':True,'static_pose_visual_only':{'method':'rigid artistic flattening of three preexisting visible contact shapes; no mechanics, dimensions, or flight behavior','relative_art_contact_spread_before':contact_before,'relative_art_contact_spread_after':contact_after}}
for col,tag in [(near,'near'),(far,'far')]:export(col,f'Balak-Small-Airplane-{tag}.glb')
(P/'asset-metrics.json').write_text(json.dumps(met,indent=2));print('METRICS',json.dumps(met))
# Presentation only; no actual airport layout.
far.hide_render=True;far.hide_viewport=True
s=bpy.context.scene;stage=bpy.data.collections.new('Studio | neutral presentation proof only');s.collection.children.link(stage)
floor=mat('Warm dark stone display visual',(.125,.135,.134),0,.63)
nd=floor.node_tree.nodes;lk=floor.node_tree.links;t=nd.new('ShaderNodeTexCoord');n=nd.new('ShaderNodeTexNoise');n.inputs['Scale'].default_value=9;n.inputs['Detail'].default_value=2;lk.new(t.outputs['Object'],n.inputs['Vector']);bump=nd.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.2;bump.inputs['Distance'].default_value=.025;lk.new(n.outputs['Fac'],bump.inputs['Height']);lk.new(bump.outputs['Normal'],nd.get('Principled BSDF').inputs['Normal'])
me=bpy.data.meshes.new('Neutral art pad');me.from_pydata([(-450,-450,-.02),(450,-450,-.02),(450,450,-.02),(-450,450,-.02)],[],[(0,1,2,3)]);me.update();fp=bpy.data.objects.new('Neutral presentation floor only',me);stage.objects.link(fp);fp.data.materials.append(floor)
def area(n,pos,e,sz,col,target=(0,0,1),rect=False,sy=1):
 d=bpy.data.lights.new(n,'AREA');d.energy=e;d.shape='RECTANGLE' if rect else 'DISK';d.size=sz;d.color=col
 if rect:d.size_y=sy
 ob=bpy.data.objects.new(n,d);stage.objects.link(ob);ob.location=pos;ob.rotation_euler=(Vector(target)-ob.location).to_track_quat('-Z','Y').to_euler();return ob
key=area('Warm soft daylight proof',(4,5,7),1150,5,(1,.9,.75),rect=True,sy=4)
rim=area('Wide cool enamel reflection',(-5,-4,4),1100,6,(.7,.87,1),rect=True,sy=3)
fill=area('Frontal window reflection',(0,7,3.5),250,4,(.87,.94,1),rect=True,sy=2)
world=bpy.data.worlds.new('Open neutral studio');s.world=world;world.use_nodes=True;bg=world.node_tree.nodes['Background'];bg.inputs[0].default_value=(.62,.72,.85,1);bg.inputs[1].default_value=.35
def camera(name,pos,target,lens):
 d=bpy.data.cameras.new(name);o=bpy.data.objects.new(name,d);stage.objects.link(o);o.location=pos;d.lens=lens;d.clip_end=250;o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler();return o
cam=camera('01 | static near three quarter',(7,9.3,5.6),(0,0,1.0),50)
farcam=camera('02 | distant silhouette proof',(14,18.6,9.6),(0,0,1.0),50)
s.camera=cam;s.render.engine='CYCLES';s.cycles.samples=72;s.cycles.use_denoising=False;s.cycles.max_bounces=5;s.render.resolution_x=1220;s.render.resolution_y=760;s.render.resolution_percentage=100;s.render.threads_mode='FIXED';s.render.threads=4;s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast';s.render.image_settings.file_format='PNG'
bpy.ops.wm.save_as_mainfile(filepath=str(P/'Balak-Small-Airplane.static.blend'),compress=True)
s.render.filepath=str(P/'01-near.png');bpy.ops.render.render(write_still=True)
# Actual distant verification, unchanged lighting and pose. 
near.hide_render=True;near.hide_viewport=True;far.hide_render=False;far.hide_viewport=False;s.camera=farcam;s.cycles.samples=48;s.render.filepath=str(P/'02-far.png');bpy.ops.render.render(write_still=True)
print('DONE')
