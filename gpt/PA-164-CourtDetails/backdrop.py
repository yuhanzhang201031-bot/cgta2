"""Reversible camera-visible static civilian horizon art only.
No physics, actual geographic map, navigation or game functions.
Reuse exact authorized scenic meshes and visual sky; do not alter original PA150 scene data.
"""
from pathlib import Path
import bpy,math,json,hashlib,zipfile,struct,itertools
from mathutils import Matrix,Vector
def add_backdrop(scene,wide,low,root,P,base_materials):
 W=P/'work';O=P/'output';sha=lambda b:hashlib.sha256(b).hexdigest()
 spec=json.loads((P/'overlay-dependencies.json').read_text())
 # Only remove exact transient copies produced in this independent reconstruction.
 for r in json.loads((P/'base-dependencies.json').read_text()):
  path=W/(r['key']+'.glb')
  if path.is_file():
   assert sha(path.read_bytes())==r['glb_sha256'];path.unlink()
 # Fingerprint the actual PA150 scene before/after extension. No source material/data modifications.
 base_objs=list(scene.objects);base_mats=list(bpy.data.materials);base_images=list(bpy.data.images)
 def norm(v):
  if isinstance(v,(str,int,bool)):return v
  if isinstance(v,float):return round(v,8)
  try:return [norm(x)for x in v]
  except TypeError:return str(v)
 def msh(me):
  h=hashlib.sha256()
  for v in me.vertices:h.update(struct.pack('3f',*v.co))
  for p in me.polygons:h.update(struct.pack('II',len(p.vertices),p.material_index));h.update(struct.pack('I'*len(p.vertices),*p.vertices))
  for uv in me.uv_layers:
   for v in uv.data:h.update(struct.pack('2f',*v.uv))
  return h.hexdigest()
 def nodes(nt):
  if nt is None:return None
  q=[]
  for n in nt.nodes:
   d={'name':n.name,'type':n.bl_idname,'sockets':{x.identifier:norm(x.default_value)for x in n.inputs if hasattr(x,'default_value')}}
   if hasattr(n,'image') and n.image:d['image']=n.image.name
   for k in ('operation','blend_type','interpolation','extension','distribution','vector_type','uv_map'):
    if hasattr(n,k):d[k]=getattr(n,k)
   if hasattr(n,'color_ramp'):d['ramp']=[(x.position,list(x.color))for x in n.color_ramp.elements]
   q.append(d)
  return {'nodes':q,'links':sorted([n.from_node.name,n.from_socket.identifier,n.to_node.name,n.to_socket.identifier]for n in nt.links)}
 def state():
  mesh={o.data.name:msh(o.data)for o in base_objs if o.type=='MESH'}
  obs={}
  for o in base_objs:
   r={'matrix':norm(o.matrix_world),'type':o.type,'parent':o.parent.name if o.parent else None,'hide':o.hide_render,'pass':o.pass_index}
   if o.type=='MESH':r['mesh']=mesh[o.data.name];r['mats']=[m.name if m else ''for m in o.data.materials]
   if o.type=='CAMERA':r['camera']={k:norm(getattr(o.data,k))for k in ('type','lens','sensor_width','sensor_height','sensor_fit','clip_start','clip_end','shift_x','shift_y','ortho_scale')}
   if o.type=='LIGHT':r['light']={k:norm(getattr(o.data,k))for k in ('type','energy','color','angle') if hasattr(o.data,k)}
   obs[o.name]=r
  return {'objects':obs,'materials':{m.name:nodes(m.node_tree)for m in base_mats},'images':{i.name:sha(bytes(i.packed_file.data))if i.packed_file else None for i in base_images if i.source=='FILE'},'world':nodes(scene.world.node_tree)}
 bpy.context.view_layer.update();before=state();bsig=sha(json.dumps(before,sort_keys=True,ensure_ascii=False).encode())
 col=bpy.data.collections.new('PA158 | Optional distant civilian scenic extension');scene.collection.children.link(col)
 def link(o):
  for c in list(o.users_collection):c.objects.unlink(o)
  col.objects.link(o)
  o['visual_only']=True
  if o.type=='MESH':
   o.visible_camera=True;o.visible_diffuse=False;o.visible_glossy=False;o.visible_transmission=False;o.visible_volume_scatter=False;o.visible_shadow=False
 def mat_camera_only(m):
  if hasattr(m,'cycles') and hasattr(m.cycles,'emission_sampling'):m.cycles.emission_sampling='NONE'
 def read(q):
  src=(root/q['archive']).resolve();assert src.is_relative_to(root)and src.stat().st_size==q['archive_bytes']and sha(src.read_bytes())==q['archive_sha256']
  with zipfile.ZipFile(src)as z:
   assert z.testzip()is None;b=z.read(q['member']);assert len(b)==q['asset_bytes'] and sha(b)==q['asset_sha256']
  p=W/q['out'];p.write_bytes(b);return p
 def bounds(obs):
  v=[o.matrix_world@v.co for o in obs if o.type=='MESH'for v in o.data.vertices];return [[min(x[i]for x in v)for i in range(3)],[max(x[i]for x in v)for i in range(3)]]
 def tri(obs):
  t=0
  for o in obs:
   if o.type=='MESH':o.data.calc_loop_triangles();t+=len(o.data.loop_triangles)
  return t
 def import_item(key,T,pass_index):
  q=next(x for x in spec if x['key']==key);p=read(q);old=set(scene.objects)
  bpy.ops.import_scene.gltf(filepath=str(p));obs=list(set(scene.objects)-old);bpy.context.view_layer.update();orig=bounds(obs);btri=tri(obs)
  mat_before={o.name:msh(o.data)for o in obs if o.type=='MESH'}
  for o in obs:
   if o.parent is None:o.matrix_world=T@o.matrix_world
   link(o)
   if o.type=='MESH':o.pass_index=pass_index
  bpy.context.view_layer.update();assert btri==tri(obs)and mat_before=={o.name:msh(o.data)for o in obs if o.type=='MESH'}
  # GLB textures are embedded in Blender's imported packed images. Delete only this exact transient GLB copy.
  assert sha(p.read_bytes())==q['asset_sha256'];p.unlink()
  return obs,{'key':key,'sourceSHA':q['asset_sha256'],'triangles':btri,'rawBounds':orig,'displayBounds':bounds(obs),'matrix':norm(T),'passIndex':pass_index,'sourceMeshLocalDataUnchanged':True}
 fades=[];added=[]
 def haze_layers(obs,key,amount_day,amount_dusk,tint_day,tint_dusk,dim_texture=None):
  mats={m for o in obs if o.type=='MESH'for m in o.data.materials if m};subs={}
  for m in mats:
   nmat=m.copy();nmat.name='PA158 atmosphere | '+key+' | '+m.name;mat_camera_only(nmat)
   if not nmat.use_nodes:nmat.use_nodes=True
   nt=nmat.node_tree;n=nt.nodes;L=nt.links;out=next(x for x in n if x.type=='OUTPUT_MATERIAL' and x.is_active_output)
   original=out.inputs['Surface'].links[0].from_socket if out.inputs['Surface'].is_linked else None
   if original is None:continue
   if dim_texture is not None:
    for bs in [x for x in n if x.type=='BSDF_PRINCIPLED']:
     soc=bs.inputs['Base Color'];old=soc.links[0].from_socket if soc.is_linked else None
     tint=n.new('ShaderNodeMixRGB');tint.blend_type='MULTIPLY';tint.inputs[0].default_value=1;tint.inputs[2].default_value=(*dim_texture,1)
     if old:L.new(old,tint.inputs[1])
     else:tint.inputs[1].default_value=soc.default_value[:]
     L.new(tint.outputs[0],soc)
   em=n.new('ShaderNodeEmission');em.inputs['Color'].default_value=(*tint_day,1);em.inputs['Strength'].default_value=1
   mx=n.new('ShaderNodeMixShader');mx.inputs[0].default_value=amount_day;L.new(original,mx.inputs[1]);L.new(em.outputs[0],mx.inputs[2]);L.new(mx.outputs[0],out.inputs['Surface'])
   fades.append((mx,em,amount_day,amount_dusk,tint_day,tint_dusk));subs[m]=nmat
  for o in obs:
   if o.type=='MESH':
    for i,m in enumerate(o.data.materials):
     if m in subs:o.data.materials[i]=subs[m]
 # Three distinct legal existing distant civilian building exteriors, not repeated towers.
 # Model-specific ground apron offsets maintained in new distant appearance. No geometry changes.
 for key,loc,yaw,i in [('library',(-131,150,-.18),-8,8),('meridian',(104,158,-.35),12,9),('oriel',(-28,176,-.18),-9,10)]:
  T=Matrix.Translation(loc)@Matrix.Rotation(math.radians(yaw),4,'Z');obs,rr=import_item(key,T,i)
  assert rr['displayBounds'][0][1]>105
  haze_layers(obs,key,.22,.15,(.27,.34,.38),(.049,.072,.108));added.append(rr)
 # Independent authored rocky profile from PA100, the already-reviewed PA94 successor.
 # Only scenic display transforms and visual haze: flatten apparent distant relief, not physical terrain data.
 T=Matrix.Translation((0,310,-3))@Matrix.Diagonal(Vector((.84,.57,.43,1)))
 obs,rr=import_item('ridge',T,11);haze_layers(obs,'ridge',.68,.74,(.37,.47,.53),(.075,.123,.197),(.56,.67,.75));added.append(rr)
 # Camera-visible gradual extension beyond existing green plane. Starts under old plane and rises slowly
 # behind the source scenery; matching green at the old edge, gradating to horizon haze.
 v=[];f=[];xs=[-580+i*1160/80 for i in range(81)];ys=[190+i*460/76 for i in range(77)]
 for j,y in enumerate(ys):
  for i,x in enumerate(xs):
   t=max(0,(y-251)/399);z=-.235+ max(0,t)*2.1*(.9+math.sin(x*.022+y*.012)*.25+math.sin(x*.045-y*.023)*.20)
   v.append((x,y,z))
 for j in range(len(ys)-1):
  for i in range(len(xs)-1):
   k=j*len(xs)+i;f.append((k,k+1,k+1+len(xs),k+len(xs)))
 me=bpy.data.meshes.new('Independent visual meadow-to-air transition');me.from_pydata(v,[],f);me.update();ground=bpy.data.objects.new('PA158 gradual distant green foreground extension',me);col.objects.link(ground);link(ground);ground.pass_index=12
 gm=base_materials['green'].copy();gm.name='PA158 fading distant ground';gm.use_nodes=True;mat_camera_only(gm);ground.data.materials.append(gm)
 nt=gm.node_tree;n=nt.nodes;L=nt.links;out=next(x for x in n if x.type=='OUTPUT_MATERIAL' and x.is_active_output);old=out.inputs['Surface'].links[0].from_socket
 geo=n.new('ShaderNodeNewGeometry');se=n.new('ShaderNodeSeparateXYZ');L.new(geo.outputs['Position'],se.inputs[0]);rng=n.new('ShaderNodeMapRange');rng.interpolation_type='SMOOTHSTEP';rng.clamp=True;rng.inputs['From Min'].default_value=255;rng.inputs['From Max'].default_value=470;rng.inputs['To Min'].default_value=0;rng.inputs['To Max'].default_value=.94;L.new(se.outputs['Y'],rng.inputs['Value'])
 em=n.new('ShaderNodeEmission');em.inputs['Color'].default_value=(.36,.46,.50,1);em.inputs['Strength'].default_value=1
 mx=n.new('ShaderNodeMixShader');L.new(rng.outputs['Result'],mx.inputs[0]);L.new(old,mx.inputs[1]);L.new(em.outputs[0],mx.inputs[2]);L.new(mx.outputs[0],out.inputs['Surface'])
 # True rendered visual sky pano, NOT HDR light: camera-only dome, old PA150 world unchanged.
 q=next(x for x in spec if x['key']=='sky');p=read(q);im=bpy.data.images.load(str(p));im.pack();assert sha(bytes(im.packed_file.data))==q['asset_sha256'];p.unlink()
 bpy.ops.mesh.primitive_uv_sphere_add(segments=64,ring_count=32,radius=850,location=(0,0,0));dome=bpy.context.object;dome.name='PA158 camera-only licensed visual sky dome';link(dome);dome.pass_index=13
 for pp in dome.data.polygons:pp.use_smooth=True
 sm=bpy.data.materials.new('PA158 visual sky, not original scene light');sm.use_nodes=True;mat_camera_only(sm);dome.data.materials.append(sm)
 n=sm.node_tree.nodes;L=sm.node_tree.links;n.clear();o=n.new('ShaderNodeOutputMaterial');g=n.new('ShaderNodeNewGeometry');nor=n.new('ShaderNodeVectorMath');nor.operation='NORMALIZE';L.new(g.outputs['Position'],nor.inputs[0])
 rot=n.new('ShaderNodeVectorRotate');rot.rotation_type='AXIS_ANGLE';rot.inputs['Axis'].default_value=(0,0,1);rot.inputs['Angle'].default_value=.47;L.new(nor.outputs[0],rot.inputs['Vector'])
 pitch=n.new('ShaderNodeVectorRotate');pitch.rotation_type='AXIS_ANGLE';pitch.inputs['Axis'].default_value=(1,0,0);pitch.inputs['Angle'].default_value=.17;L.new(rot.outputs[0],pitch.inputs['Vector'])
 tex=n.new('ShaderNodeTexEnvironment');tex.image=im;tex.projection='EQUIRECTANGULAR';L.new(pitch.outputs[0],tex.inputs['Vector'])
 mix=n.new('ShaderNodeMixRGB');mix.blend_type='MULTIPLY';mix.inputs[0].default_value=1;mix.inputs[2].default_value=(1,1,1,1);L.new(tex.outputs['Color'],mix.inputs[1])
 skyem=n.new('ShaderNodeEmission');skyem.inputs['Strength'].default_value=1.25;L.new(mix.outputs[0],skyem.inputs['Color']);L.new(skyem.outputs[0],o.inputs['Surface'])
 # Exact old materials, images, lights, meshes, transforms, lenses, world remain intact.
 bpy.context.view_layer.update();after=state()
 if before!=after:
  diag={k:[x for x in before[k] if before[k][x]!=after[k].get(x)] for k in before if k!='world'};diag['worldEqual']=before['world']==after['world'];print('BASE DIFFERENCE',diag);(O/'base-difference.json').write_text(json.dumps(diag,indent=2));assert before==after,'PA150 source scene was altered'
 (O/'overlay-proof.json').write_text(json.dumps({'baseSceneBeforeAfterExact':True,'baseSceneSHA':bsig,'baseObjects':len(base_objs),'baseMeshObjects':sum(o.type=='MESH'for o in base_objs),'baseMaterials':len(base_mats),'basePackedImages':len(base_images),'baseCameraMatrices':{o.name:norm(o.matrix_world)for o in (wide,low)},'baseWorldUnchanged':True,'newCameraOnlyItems':added,'visualSkySHA':q['asset_sha256'],'groundExtensionTriangles':tri([ground]),'skyDomeTriangles':tri([dome]),'note':'All overlay meshes camera-visible only, no indirect, transmission, glossy or shadow contribution; old source data intact. Dusk sky is a graded visual use of day panorama, not real dusk/weather data. No game.'},indent=2))
 def set_light(night):
  for mx,ee,d,n,cld,cln in fades:
   mx.inputs[0].default_value=n if night else d;ee.inputs['Color'].default_value=(*(cln if night else cld),1)
  em.inputs['Color'].default_value=(.066,.11,.17,1)if night else (.36,.46,.50,1)
  mix.inputs[2].default_value=(.52,.70,1,1)if night else (1,1,1,1)
  skyem.inputs['Strength'].default_value=.24 if night else 1.25
 return set_light
