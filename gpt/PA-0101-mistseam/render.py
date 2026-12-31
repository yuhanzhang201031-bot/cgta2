"""Actual independent GLB CPU Cycles matched rendering and simple static opening checks."""
from pathlib import Path
import bpy,hashlib,json,math,time
from mathutils import Vector
P=Path(__file__).resolve().parent;M=json.loads((P/'verify.json').read_text())
def sha(p):
 with p.open('rb')as f:return hashlib.file_digest(f,'sha256').hexdigest()
rows=[];depth={}
for lod in (0,1):
 bpy.ops.wm.open_mainfile(filepath=str(P/'MistSeam.blend'));s=bpy.context.scene
 # Remove both art collections from photography copy only; import exact standalone GLB.
 for c in list(bpy.data.collections):
  if c.name.startswith('Mist Seam LOD'):
   for o in list(c.objects):bpy.data.objects.remove(o,do_unlink=True)
   bpy.data.collections.remove(c)
 for m in list(bpy.data.meshes):
  if m.users==0:bpy.data.meshes.remove(m)
 for m in list(bpy.data.materials):
  if m.users==0:bpy.data.materials.remove(m)
 for i in list(bpy.data.images):
  if i.users==0:bpy.data.images.remove(i)
 old=set(s.objects);f=P/f'MistSeam-LOD{lod}.glb';assert sha(f)==M['models'][str(lod)]['sha256'];bpy.ops.import_scene.gltf(filepath=str(f))
 art=[o for o in s.objects if o not in old and o.type=='MESH'];assert len(art)==21
 bpy.context.view_layer.update()
 # Common primary facades retain actual recessed pane hit, adjacent wall hit, via ordinary artwork view ray.
 cases=[]
 for i in (0,4,9,14):
  ff=-7.6;left=-11.2;L=12.0;edge=.012
  aa=left+edge+(L-2*edge)*.94/3;uw=(L-2*edge)*1.13/3;center=aa+uw/2
  width=uw*(.91 if i==0 else .86)
  z=(0 if i==0 else 4.85+(i-1)*3.18)+1.16
  for lab,x in (('glazing',center-width*.25),('adjacent wall',aa+(.10 if i==0 else .255))):
   orig=Vector((x,ff-1.5,z));ok,loc,n,index,obj,Mx=s.ray_cast(bpy.context.evaluated_depsgraph_get(),orig,Vector((0,1,0)))
   assert ok and obj in art,(i,lab,obj)
   nm=obj.data.materials[0].name;dep=float(loc.y-ff)
   if lab=='glazing':
    assert (.70<dep<.90 if i==0 else .25<dep<.45) and any(a in nm.lower()for a in ('glass','pane','drape')),(i,lab,nm,dep)
   else:assert abs(dep)<.02 and ('stone' in nm or 'cladding' in nm),(i,lab,nm,dep)
   cases.append({'facade_exterior_row':i,'sample':lab,'hit_material':nm,'visual_recess_depth_art_units':dep})
 # Inspect ordinary visible front slit and adjacent outer surface. This is static mesh and color art only.
 for x,lab,expected in [(1.28,'dark rear face of narrow visual cut',2.22),(.52,'adjacent ordinary outer wall',0.0)]:
  z=4.85+4*3.18+1.25;ok,loc,n,index,obj,Mx=s.ray_cast(bpy.context.evaluated_depsgraph_get(),Vector((x,-9.0,z)),Vector((0,1,0)))
  assert ok and obj in art;dep=float(loc.y+7.6)
  assert abs(dep-expected)<.025,(lab,dep,obj.data.materials[0].name)
  cases.append({'sample':lab,'hit_material':obj.data.materials[0].name,'visual_recess_depth_art_units':dep})
 # Sample the two sloped roof artwork planes; actual ray result must agree with only the art surface shape.
 for x,y in [(-4.0,-2.1),(4.0,-2.1),(-3.0,5.3),(4.0,5.3)]:
  top=4.85+14*3.18;exp=top+1.58+2.95*((x+11.2)/22.95)+.86*(1-abs(y-1.4)/10.18)+.025
  ok,loc,n,index,obj,Mx=s.ray_cast(bpy.context.evaluated_depsgraph_get(),Vector((x,y,65)),Vector((0,0,-1)))
  assert ok and obj in art and abs(loc.z-exp)<1e-3,(x,y,loc.z,exp)
  cases.append({'sample':'folded roof plane','x_art':x,'y_art':y,'hit_art_z':float(loc.z),'expected_art_z':exp,'abs_error':abs(loc.z-exp),'hit_material':obj.data.materials[0].name})
 depth[str(lod)]=cases
 bg=s.world.node_tree.nodes.get('Background');su=bpy.data.objects['Art sun'];key=bpy.data.objects['Cool photography fill'];edge=bpy.data.objects['Pale folded roof rim']
 def setting(phase):
  if phase=='day':
   su.data.energy=3.15;su.data.color=(1,.92,.81);su.rotation_euler=(Vector((0,0,18))-Vector((-40,-58,70))).to_track_quat('-Z','Y').to_euler()
   key.data.energy=13500;edge.data.energy=24000;bg.inputs['Color'].default_value=(.48,.56,.65,1);bg.inputs['Strength'].default_value=.47
   s.cycles.samples=36;s.view_settings.exposure=0.0
  else:
   su.data.energy=.43;su.data.color=(1,.62,.38);su.rotation_euler=(Vector((0,0,18))-Vector((-46,-35,31))).to_track_quat('-Z','Y').to_euler()
   key.data.energy=2600;key.data.color=(.59,.72,1);edge.data.energy=4300;edge.data.color=(.94,.76,.55);bg.inputs['Color'].default_value=(.27,.34,.50,1);bg.inputs['Strength'].default_value=.33
   s.cycles.samples=44;s.view_settings.exposure=.22
 # same matched camera and lighting, sky art only, no background layout.
 s.render.resolution_x=1080;s.render.resolution_y=1440;s.render.resolution_percentage=100;s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=94
 s.cycles.sample_clamp_indirect=3;s.cycles.use_denoising=False;s.cycles.seed=190
 for phase in ('day','evening'):
  setting(phase)
  for k,name in enumerate(('Wide folded roof and cut seam','Close asymmetric facade and foyer'),1):
   s.camera=bpy.data.objects[name];p=P/f'L{lod}-{k}-{phase}.jpg';s.render.filepath=str(p)
   start=time.monotonic();bpy.ops.render.render(write_still=True);secs=round(time.monotonic()-start,3)
   rows.append({'file':p.name,'lod':lod,'camera':name,'phase':phase,'samples':s.cycles.samples,'res':[s.render.resolution_x,s.render.resolution_y],'actual_seconds':secs,'sha':sha(p),'source_GLBSHA':sha(f),'location':list(s.camera.location),'rotation':list(s.camera.rotation_euler),'lens':s.camera.data.lens})
   (P/'actual-render-evidence.json').write_text(json.dumps(rows,indent=2)+'\n')
 # Independent camera-alpha art-mask renders, lower resolution only to check static outline continuity.
 s.render.film_transparent=True;bpy.data.objects['Backdrop'].hide_render=True
 s.render.resolution_x=540;s.render.resolution_y=720;s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGBA';s.cycles.samples=4
 for k,name in enumerate(('Wide folded roof and cut seam','Close asymmetric facade and foyer'),1):
  s.camera=bpy.data.objects[name];s.render.filepath=str(P/f'L{lod}-{k}-outline.png');bpy.ops.render.render(write_still=True)
 (P/'recess-ray-proof.json').write_text(json.dumps(depth,indent=2)+'\n')
