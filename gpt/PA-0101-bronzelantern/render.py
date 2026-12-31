"""Actual independent GLB CPU Cycles matched rendering and simple static opening checks."""
from pathlib import Path
import bpy,hashlib,json,math,time
from mathutils import Vector
P=Path(__file__).resolve().parent;M=json.loads((P/'verify.json').read_text())
def sha(p):
 with p.open('rb')as f:return hashlib.file_digest(f,'sha256').hexdigest()
rows=[];depth={}
for lod in (0,1):
 bpy.ops.wm.open_mainfile(filepath=str(P/'BronzeLantern.blend'));s=bpy.context.scene
 # Remove both art collections from photography copy only; import exact standalone GLB.
 for c in list(bpy.data.collections):
  if c.name.startswith('Bronze Lantern LOD'):
   for o in list(c.objects):bpy.data.objects.remove(o,do_unlink=True)
   bpy.data.collections.remove(c)
 for m in list(bpy.data.meshes):
  if m.users==0:bpy.data.meshes.remove(m)
 for m in list(bpy.data.materials):
  if m.users==0:bpy.data.materials.remove(m)
 for i in list(bpy.data.images):
  if i.users==0:bpy.data.images.remove(i)
 old=set(s.objects);f=P/f'BronzeLantern-LOD{lod}.glb';assert sha(f)==M['models'][str(lod)]['sha256'];bpy.ops.import_scene.gltf(filepath=str(f))
 art=[o for o in s.objects if o not in old and o.type=='MESH'];assert len(art)==22
 bpy.context.view_layer.update()
 # Common primary facades retain actual recessed pane hit, adjacent wall hit, via ordinary artwork view ray.
 cases=[]
 for i in (1,4,9,14):
  scale=1.18 if i==1 else 1.0
  ff=-9.5*scale;left=-5.8*scale;L=11.6*scale;edge=.14 if i==1 else .10
  uw=(L-2*edge)/3;aa=left+edge+uw;center=aa+uw/2;width=uw*(.81 if i==1 else .78)
  z=(5.1 if i==1 else 9.22+(i-2)*3.2)+1.02
  for label,x in (('glazing',center-.26*width),('adjacent wall',aa+.30)):
   orig=Vector((x,ff-1.4,z));ok,loc,n,index,obj,Mx=s.ray_cast(bpy.context.evaluated_depsgraph_get(),orig,Vector((0,1,0)))
   assert ok and obj in art,(i,label,obj)
   nm=obj.data.materials[0].name;dep=float(loc.y-ff)
   if label=='glazing':assert .31<dep<.78 and any(a in nm.lower()for a in ('glass','pane','glow','blind')),(i,label,nm,dep)
   else:assert abs(dep)<.02 and 'sandstone' in nm,(i,label,nm,dep)
   cases.append({'facade_exterior_row':i,'sample':label,'hit_material':nm,'visual_recess_depth_art_units':dep})
 depth[str(lod)]=cases
 bg=s.world.node_tree.nodes.get('Background');su=bpy.data.objects['Art sun'];key=bpy.data.objects['Cool photography fill'];edge=bpy.data.objects['High soft copper rim']
 def setting(phase):
  if phase=='day':
   su.data.energy=3.25;su.data.color=(1,.92,.81);su.rotation_euler=(Vector((0,0,18))-Vector((-40,-58,70))).to_track_quat('-Z','Y').to_euler()
   key.data.energy=12500;edge.data.energy=22000;bg.inputs['Color'].default_value=(.48,.56,.65,1);bg.inputs['Strength'].default_value=.47
   s.cycles.samples=38;s.view_settings.exposure=0.0
  else:
   su.data.energy=.43;su.data.color=(1,.62,.38);su.rotation_euler=(Vector((0,0,18))-Vector((-46,-35,31))).to_track_quat('-Z','Y').to_euler()
   key.data.energy=2600;key.data.color=(.59,.72,1);edge.data.energy=4300;edge.data.color=(.94,.76,.55);bg.inputs['Color'].default_value=(.27,.34,.50,1);bg.inputs['Strength'].default_value=.33
   s.cycles.samples=46;s.view_settings.exposure=.22
 # same matched camera and lighting, sky art only, no background layout.
 s.render.resolution_x=1080;s.render.resolution_y=1440;s.render.resolution_percentage=100;s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=94
 s.cycles.sample_clamp_indirect=3;s.cycles.use_denoising=False;s.cycles.seed=186
 for phase in ('day','evening'):
  setting(phase)
  for k,name in enumerate(('Wide facade crown','Close foyer and curved facets'),1):
   s.camera=bpy.data.objects[name];p=P/f'L{lod}-{k}-{phase}.jpg';s.render.filepath=str(p)
   start=time.monotonic();bpy.ops.render.render(write_still=True);secs=round(time.monotonic()-start,3)
   rows.append({'file':p.name,'lod':lod,'camera':name,'phase':phase,'samples':s.cycles.samples,'res':[s.render.resolution_x,s.render.resolution_y],'actual_seconds':secs,'sha':sha(p),'source_GLBSHA':sha(f),'location':list(s.camera.location),'rotation':list(s.camera.rotation_euler),'lens':s.camera.data.lens})
   (P/'actual-render-evidence.json').write_text(json.dumps(rows,indent=2)+'\n')
 # Independent camera-alpha art-mask renders, lower resolution only to check static outline continuity.
 s.render.film_transparent=True;bpy.data.objects['Backdrop'].hide_render=True
 s.render.resolution_x=540;s.render.resolution_y=720;s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGBA';s.cycles.samples=4
 for k,name in enumerate(('Wide facade crown','Close foyer and curved facets'),1):
  s.camera=bpy.data.objects[name];s.render.filepath=str(P/f'L{lod}-{k}-outline.png');bpy.ops.render.render(write_still=True)
 (P/'recess-ray-proof.json').write_text(json.dumps(depth,indent=2)+'\n')
