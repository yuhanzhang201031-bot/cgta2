"""PA172: four independent static lighting choices on exact original civilian art.
This is not a clock, weather simulation, real geography, gameplay, physical light measurement or military feature.
"""
from pathlib import Path
import bpy, math, json, struct, hashlib
def render_study(s,camera,original_lighting,proof,P,preview=False):
 O=P/'output';O.mkdir(exist_ok=True);sh=lambda b:hashlib.sha256(b).hexdigest()
 # Fixed independent lighting samples: not a time evolution. Only existing lamps/world and camera-only sky tint change.
 presets=[
 {'key':'01-dawn','name':'清晨暖边','nightBase':False,'sunRotation':[67,-11,-18],'sunEnergy':1.65,'sunColor':[1,.78,.58],'fillEnergy':.22,'fillColor':[.65,.78,1],'worldStrength':.41,'worldLow':[.53,.62,.78],'worldHigh':[.29,.42,.67],'lampEnergy':0,'exposure':.26,'visualSkyTint':[1,.87,.75],'visualSkyStrength':.82,'distanceGrade':.89},
 {'key':'02-noon','name':'正午清光','nightBase':False,'sunRotation':[18,-22,-34],'sunEnergy':3.1,'sunColor':[1,.96,.88],'fillEnergy':.38,'fillColor':[.76,.86,1],'worldStrength':.60,'worldLow':[.67,.76,.88],'worldHigh':[.36,.53,.78],'lampEnergy':0,'exposure':.10,'visualSkyTint':[1,1,1],'visualSkyStrength':1.24,'distanceGrade':1.0},
 {'key':'03-dusk','name':'黄昏暖冷交界','nightBase':True,'sunRotation':[70,12,114],'sunEnergy':.78,'sunColor':[1,.59,.38],'fillEnergy':.19,'fillColor':[.62,.74,1],'worldStrength':.31,'worldLow':[.30,.30,.44],'worldHigh':[.095,.14,.28],'lampEnergy':48,'exposure':.31,'visualSkyTint':[.86,.72,.88],'visualSkyStrength':.39,'distanceGrade':1.20},
 {'key':'04-night','name':'夜晚窗灯','nightBase':True,'sunRotation':[70,12,114],'sunEnergy':.018,'sunColor':[.52,.66,1],'fillEnergy':.025,'fillColor':[.55,.70,1],'worldStrength':.095,'worldLow':[.13,.19,.34],'worldHigh':[.038,.062,.14],'lampEnergy':125,'exposure':.60,'visualSkyTint':[.46,.64,1],'visualSkyStrength':.064,'distanceGrade':.30}
 ]
 s.camera=camera;s.render.resolution_x=1120 if not preview else 700;s.render.resolution_y=720 if not preview else 450;s.render.resolution_percentage=100
 s.cycles.samples=22 if not preview else 6;s.cycles.seed=150;s.cycles.use_denoising=False
 s.render.image_settings.file_format='PNG';s.render.film_transparent=False
 sun=bpy.data.objects['Wide western daylight'];fill=bpy.data.objects['Diffuse blue return']
 lamps=[o for o in s.objects if o.type=='LIGHT'and o.name.startswith('Court lantern light')]
 assert len(lamps)==8
 bg=s.world.node_tree.nodes.get('Background');assert bg
 wr=next(n for n in s.world.node_tree.nodes if n.type=='VALTORGB')
 sm=bpy.data.materials['PA158 visual sky, not original scene light'];skyem=next(n for n in sm.node_tree.nodes if n.type=='EMISSION');skymix=next(n for n in sm.node_tree.nodes if n.type=='MIX_RGB' and n.blend_type=='MULTIPLY')
 distant=[]
 for m in bpy.data.materials:
  if m.name.startswith('PA158 atmosphere |') or m.name=='PA158 fading distant ground':
   distant.extend([n for n in m.node_tree.nodes if n.type=='EMISSION']) 
 def norm(v):
  try:return [norm(x)for x in v] if not isinstance(v,str)else v
  except TypeError:return v
 def geometry():
  # Exact mesh object matrices plus mesh/UV/material slot geometry identity, including old and overlay objects.
  me={};obs={}
  for o in s.objects:
   if o.type=='MESH':
    m=o.data
    if m.name not in me:
     h=hashlib.sha256()
     for v in m.vertices:h.update(struct.pack('3f',*v.co))
     for p in m.polygons:h.update(struct.pack('II',len(p.vertices),p.material_index));h.update(struct.pack('I'*len(p.vertices),*p.vertices))
     for uv in m.uv_layers:
      for v in uv.data:h.update(struct.pack('2f',*v.uv))
     me[m.name]=h.hexdigest()
    obs[o.name]={'mesh':me[m.name],'matrix':[list(x)for x in o.matrix_world],'slots':[(x.link,x.material.name if x.material else None)for x in o.material_slots],'hide':o.hide_render,'pass':o.pass_index}
  cam={k:getattr(camera.data,k)for k in ('type','lens','sensor_width','sensor_height','sensor_fit','clip_start','clip_end','shift_x','shift_y')}
  return sh(json.dumps({'meshes':obs,'cameraMatrix':[list(x)for x in camera.matrix_world],'camera':cam},sort_keys=True).encode())
 def fixed_surface():
  # Preserve every building/plant/furniture/paving material (excludes only optional camera-visible distant atmospheric and sky colors).
  rec=[]
  for m in sorted(bpy.data.materials,key=lambda x:x.name):
   if m.name.startswith('PA158 atmosphere |')or m.name in ('PA158 fading distant ground','PA158 visual sky, not original scene light'):continue
   if not m.use_nodes:continue
   for n in m.node_tree.nodes:
    d={'m':m.name,'n':n.name,'type':n.bl_idname,'inputs':{x.identifier:norm(x.default_value)for x in n.inputs if hasattr(x,'default_value')}}
    if hasattr(n,'image')and n.image:d['image']=n.image.name
    rec.append(d)
  return sh(json.dumps(rec,sort_keys=True,default=str).encode())
 bpy.context.view_layer.update();geom=geometry();surf=fixed_surface()
 keys=[x for x in proof if x['passIndex']<=7];assert len(keys)==7
 records=[]
 def apply(p):
  original_lighting(p['nightBase'])
  sun.rotation_euler=tuple(math.radians(x)for x in p['sunRotation']);sun.data.energy=p['sunEnergy'];sun.data.color=p['sunColor']
  fill.data.energy=p['fillEnergy'];fill.data.color=p['fillColor']
  bg.inputs['Strength'].default_value=p['worldStrength']
  wr.color_ramp.elements[0].color=(*p['worldLow'],1);wr.color_ramp.elements[1].color=(*p['worldHigh'],1)
  for l in lamps:l.data.energy=p['lampEnergy']
  s.view_settings.exposure=p['exposure'];skyem.inputs['Strength'].default_value=p['visualSkyStrength'];skymix.inputs[2].default_value=(*p['visualSkyTint'],1)
  for em in distant:
   c=em.inputs['Color'].default_value;c0=[c[i]*p['distanceGrade']for i in range(3)];em.inputs['Color'].default_value=(*c0,1)
  bpy.context.view_layer.update()
 def render(p):
  apply(p);assert geometry()==geom and fixed_surface()==surf,'Source geometry/camera/original surface changed'
  lay=s.view_layers[0];lay.use_pass_object_index=True;lay.use_pass_emit=True;lay.use_pass_diffuse_direct=True
  s.use_nodes=True;t=s.node_tree;t.nodes.clear();rl=t.nodes.new('CompositorNodeRLayers');co=t.nodes.new('CompositorNodeComposite');t.links.new(rl.outputs['Image'],co.inputs['Image'])
  for q in keys:
   mask=t.nodes.new('CompositorNodeIDMask');mask.index=q['passIndex'];mask.use_antialiasing=True;t.links.new(rl.outputs['IndexOB'],mask.inputs['ID value'])
   f=t.nodes.new('CompositorNodeOutputFile');f.base_path=str(O);f.file_slots[0].path=p['key']+'-id-'+q['key']+'-';f.format.file_format='PNG';f.format.color_mode='BW';t.links.new(mask.outputs['Alpha'],f.inputs[0])
  for name,socket in [('emit','Emit'),('direct','DiffDir')]:
   f=t.nodes.new('CompositorNodeOutputFile');f.base_path=str(O);f.file_slots[0].path=p['key']+'-'+name+'-';f.format.file_format='PNG';f.format.color_mode='RGB';t.links.new(rl.outputs[socket],f.inputs[0])
  s.render.filepath=str(O/(p['key']+'.png'));bpy.ops.render.render(write_still=True)
  records.append({'preset':p,'geometryAndCameraSHA':geom,'originalSurfaceSHA':surf,'cameraMatrix':[list(x)for x in camera.matrix_world],'cameraLens':camera.data.lens,'resolution':[s.render.resolution_x,s.render.resolution_y],'samples':s.cycles.samples,'seed':s.cycles.seed,'originalBuildingEmissionMaterialsUnchanged':True,'existingLampCount':len(lamps),'renderSHA':sh((O/(p['key']+'.png')).read_bytes())})
  (O/'actual-lighting-proof.json').write_text(json.dumps({'presets':presets,'completedStates':records,'scope':'Independent static lighting only. No animation or dynamic weather. Existing visual sky LDR recolored, not measured time or weather; near source surfaces and geometry invariant.'},ensure_ascii=False,indent=2)+'\n')
 # One independent side-light trial only. All original four presets remain intact.
 from court_art_light import attach_candidate,detach_candidate,light_snapshot
 night=presets[-1]
 assert not preview
 before=dict(night,key='night-original')
 render(before)
 prior_lights=light_snapshot(s)
 layer=attach_candidate(s)
 same_original=light_snapshot(s,exclude=layer)==prior_lights
 assert same_original,'Original lamps altered'
 render(dict(night,key='night-candidate'))
 detach_candidate(layer)
 assert light_snapshot(s)==prior_lights
 assert geometry()==geom and fixed_surface()==surf
 (O/'reversible-layer-proof.json').write_text(json.dumps({'originalLightsSameAfterRestore':True,'originalLightsSameDuringCandidate':same_original,'geometryCameraSameAfterRemoval':True,'surfacesSameAfterRemoval':True,'candidateLayer':layer},indent=2)+'\n')
 print('PA172 completed actual four static light choices',len(records))
