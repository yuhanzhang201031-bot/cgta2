"""Actual independent GLB CPU Cycles matched rendering and simple static opening checks."""
from pathlib import Path
import bpy,hashlib,json,math,time
from mathutils import Vector
P=Path(__file__).resolve().parent;M=json.loads((P/'verify.json').read_text())
def sha(p):
 with p.open('rb')as f:return hashlib.file_digest(f,'sha256').hexdigest()
rows=[];depth={}
for lod in (0,1):
 bpy.ops.wm.open_mainfile(filepath=str(P/'LinenBridge.blend'));s=bpy.context.scene
 # Remove both art collections from photography copy only; import exact standalone GLB.
 for c in list(bpy.data.collections):
  if c.name.startswith('Linen Bridge LOD'):
   for o in list(c.objects):bpy.data.objects.remove(o,do_unlink=True)
   bpy.data.collections.remove(c)
 for m in list(bpy.data.meshes):
  if m.users==0:bpy.data.meshes.remove(m)
 for m in list(bpy.data.materials):
  if m.users==0:bpy.data.materials.remove(m)
 for i in list(bpy.data.images):
  if i.users==0:bpy.data.images.remove(i)
 old=set(s.objects);f=P/f'LinenBridge-LOD{lod}.glb';assert sha(f)==M['models'][str(lod)]['sha256'];bpy.ops.import_scene.gltf(filepath=str(f))
 art=[o for o in s.objects if o not in old and o.type=='MESH'];assert len(art)==M['models'][str(lod)]['nodes']
 bpy.context.view_layer.update()
 # Actual ordinary static front projection samples, one authentic pane on every exterior row.
 cases=[]
 def sample(which,i,xleft,faceY,L,n,is_ground=False,is_link=False):
  k=1 if is_ground else 0;z=0 if is_ground else 5.24+(i-1)*3.02;h=5.24 if is_ground else 3.02
  e=.012;weights=[1.+(.07 if (j+i+k+which)%3==0 else -.031) for j in range(n)]
  j=3 if is_ground else 0;span=L-2*e
  aa=xleft+e+span*sum(weights[:j])/sum(weights);bw=span*weights[j]/sum(weights);cent=aa+bw/2
  width=bw*(.88 if is_ground else (.85 if is_link else (.66 if (which+i//4+j+k)%4==0 else .75)))
  u0=cent-width/2;u1=cent+width/2;f=.049 if lod==0 else .055
  U=u0+.012+f;U1=u1-.012-f
  # middle of first visible pane; avoid vertical mullion and optional transom.
  panes=3 if is_ground and width>2.6 else 2 if width>1.14 else 1
  t=U+(U1-U)*.50/panes
  for lab,x,expected in [('glazing',t,.78 if is_ground else .23 if is_link else .35),('adjacent wall',aa+.025,.0)]:
   ztest=z+1.57
   ori=Vector((x,faceY-1.05,ztest));ok,loc,normal,index,obj,Mx=s.ray_cast(bpy.context.evaluated_depsgraph_get(),ori,Vector((0,1,0)))
   assert ok and obj in art,(which,i,lab,obj)
   nm=obj.data.materials[0].name;d=float(loc.y-faceY)
   if lab=='glazing':
    assert abs(d-expected)<.025 and any(w in nm.lower()for w in ('glass','pane','drape')),(which,i,lab,nm,d,expected)
   else:
    assert -.12<=d<=.015 and any(w in nm.lower()for w in ('brick','stone','wood','oak','satin')),(which,i,lab,nm,d)
   cases.append({'wing':which,'row':i,'sample':lab,'hit_material':nm,'visual_recess_depth_art_units':d,'podium':is_ground,'link':is_link})
 sample(0,0,-13.55,-7.88,26.65,7,True)
 for wi,(x,y,L,N,n) in enumerate([(-13.55,-7,11.10,15,5),(2.05,-5.88,10.53,12,4)]):
  for i in range(1,N+1):sample(wi,i,x,y,L,n)
 for i in range(1,6):sample(0,i,-2.05,-3.55,4.10,2,False,True)
 # Decorative roof surface and common art base contact: static render tests only.
 for x,y,z0 in [(-7.0,-1.0,5.24+15*3.02+.66),(6.0,-1.0,5.24+12*3.02+.66),(-12.80,-8.58,.33)]:
  ok,loc,n,index,obj,Mx=s.ray_cast(bpy.context.evaluated_depsgraph_get(),Vector((x,y,70)),Vector((0,0,-1)))
  assert ok and obj in art
  assert abs(loc.z-z0)<.20 or (y<-8.0 and loc.z>3.70),(x,y,z0,loc.z,obj.name)
  cases.append({'sample':'roof or entry ornament visible top','hit_material':obj.data.materials[0].name,'x_art':x,'y_art':y,'z_art':float(loc.z)})
 for x,y in [(-12.8,-8.80),(-4.7,-8.80),(4.7,-8.80),(12.5,-8.80)]:
  # The upper face of the display plinth beneath the planters is at the same zero art level.
  ok,loc,n,index,obj,Mx=s.ray_cast(bpy.context.evaluated_depsgraph_get(),Vector((x,y,-.09)),Vector((0,0,1)))
  assert ok and obj in art and abs(loc.z)<1e-5,(x,y,loc.z,obj)
  cases.append({'sample':'planter supported by real display base, upward surface ray','hit_material':obj.data.materials[0].name,'z_art':float(loc.z)})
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
 s.cycles.sample_clamp_indirect=3;s.cycles.use_denoising=False;s.cycles.seed=193
 for phase in ('day','evening'):
  setting(phase)
  for k,name in enumerate(('Wide linked wing exterior and stepping heights','Close shared entrance and short central link'),1):
   s.camera=bpy.data.objects[name];p=P/f'L{lod}-{k}-{phase}.jpg';s.render.filepath=str(p)
   start=time.monotonic();bpy.ops.render.render(write_still=True);secs=round(time.monotonic()-start,3)
   rows.append({'file':p.name,'lod':lod,'camera':name,'phase':phase,'samples':s.cycles.samples,'res':[s.render.resolution_x,s.render.resolution_y],'actual_seconds':secs,'sha':sha(p),'source_GLBSHA':sha(f),'location':list(s.camera.location),'rotation':list(s.camera.rotation_euler),'lens':s.camera.data.lens})
   (P/'actual-render-evidence.json').write_text(json.dumps(rows,indent=2)+'\n')
 # Independent camera-alpha art-mask renders, lower resolution only to check static outline continuity.
 s.render.film_transparent=True;bpy.data.objects['Backdrop'].hide_render=True
 s.render.resolution_x=540;s.render.resolution_y=720;s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGBA';s.cycles.samples=4
 for k,name in enumerate(('Wide linked wing exterior and stepping heights','Close shared entrance and short central link'),1):
  s.camera=bpy.data.objects[name];s.render.filepath=str(P/f'L{lod}-{k}-outline.png');bpy.ops.render.render(write_still=True)
 (P/'recess-ray-proof.json').write_text(json.dumps(depth,indent=2)+'\n')
