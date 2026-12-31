"""Rainline Row: fictional civilian streetscape, existing verified assets plus original dry/wet presentation surfaces."""
from pathlib import Path
import bpy,sys,json,random,math,hashlib
from mathutils import Vector,Matrix
root=Path(__file__).resolve().parent.parent;src=root/'source/assets';s=None
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.context.preferences.filepaths.save_version=0;s=bpy.context.scene
def group(n):
 c=bpy.data.collections.new(n);s.collection.children.link(c);return c
def place(o,c):
 for old in list(o.users_collection):old.objects.unlink(o)
 c.objects.link(o)
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
expected={
 'Rill.glb':('777cc71bba013585a888c87e6e79441c2e0bda35645b879aef0c0ef1fa2686f0',10874),
 'Loom.glb':('97b9fb89a655b1b0238ec8a0f9b23c63429c405922c72380aa900ec0ee6b20ad',11740),
 'Aster.glb':('c6bf0ccca4763e4f90165c8b6b0fd7c4c1220672813fe3794349049cdfbca766',12996),
 'Harbor.glb':('dcc7ca8adb64d1e27fada3748210a820b26bdf0b1914deaaba0096d214f54d16',14034),
 'Prism-Near.glb':('45518f612aeae6bfc1c531650b6e3e42c4c25c89e51c670d6f4971959141e229',17288),
 'Maple-LOD0.glb':('3daa408880cbb68584e7d81c0a8da4e15c7db991b680afd7143177732213aaf6',24074),
 'poste_luz.glb':('6187c15c04bc8d4883bd1a27a1d9789d98aa7c2599531dca77b9b58e7bf3d61f',236)
}
model_manifest={};modelmats={}
def add(name,fn,pos,rotation=0,scale=1.0,civic=False):
 digest,n=expected[fn];assert sha(src/fn)==digest
 before=set(bpy.data.objects);oldmat=set(bpy.data.materials);bpy.ops.import_scene.gltf(filepath=str(src/fn));new=list(set(bpy.data.objects)-before);meshes=[o for o in new if o.type=='MESH'];mats=set(bpy.data.materials)-oldmat
 for o in meshes:o.data.calc_loop_triangles()
 actual=sum(len(o.data.loop_triangles) for o in meshes);assert actual==n,(fn,actual,n)
 coll=group(name);control=bpy.data.objects.new(name+' (root)',None);coll.objects.link(control);control.empty_display_size=.6
 for o in meshes:
  M=o.matrix_world.copy();o.parent=control;o.matrix_world=M;place(o,coll)
 for o in new:
  if o.type!='MESH':bpy.data.objects.remove(o,do_unlink=True)
 control.location=pos;control.rotation_euler.z=math.radians(rotation);control.scale=(scale,)*3;bpy.context.view_layer.update()
 pts=[o.matrix_world@Vector(p) for o in meshes for p in o.bound_box];lo=[round(min(p[i] for p in pts),6) for i in range(3)];hi=[round(max(p[i] for p in pts),6) for i in range(3)]
 model_manifest[name]={'firstSourceName':fn,'sha256':digest,'actualTriangles':actual,'importedMeshes':len(meshes),'position':pos,'rotationZ':rotation,'scale':scale,'boundsMin':lo,'boundsMax':hi,'building':civic}
 modelmats[name]=list(mats)
 return name
shops=[]
for i,fn in enumerate(['Rill.glb','Loom.glb','Aster.glb','Harbor.glb']):shops.append(add('PA39-v2 '+fn[:-4],fn,(-10.2+6.8*i,0,0),civic=True))
tower=add('PA30 Prism tower','Prism-Near.glb',(25.5,5.05,-.03),civic=True)
tree1=add('Maple street tree west','Maple-LOD0.glb',(-16.0,-19.2,.17),12)
tree2=add('Maple street tree east','Maple-LOD0.glb',(12.5,-19.2,.17),168)
tree3=add('Maple street tree at far sidewalk','Maple-LOD0.glb',(37.0,-19.2,.17),255)
lampxs=[-22.0,-3.2,17.8,34.9]
for i,x in enumerate(lampxs):add('CC0 street lamp %d'%(i+1),'poste_luz.glb',(x,-15.35,.17),90,2.30)
gap=[]
for a,b in zip(shops,shops[1:]):
 g=model_manifest[b]['boundsMin'][0]-model_manifest[a]['boundsMax'][0];assert abs(g)<.00001;gap.append(g)
assert model_manifest[tower]['boundsMin'][0]-model_manifest[shops[-1]]['boundsMax'][0]>2.9
# Original street layout pieces. No real place/roads coordinates or game rules.
rnd=random.Random(12277);parts={};surf=group('Original road, pavements and civic street detail');wetcoll=group('Decorative wet-only patches');lightcoll=group('Photography and editable light rig')
def mat(n,c,r=.65,metal=0):
 m=bpy.data.materials.new(n);m.use_nodes=True;m.diffuse_color=(*c,1);p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*c,1);p.inputs['Roughness'].default_value=r;p.inputs['Metallic'].default_value=metal;return m
wetcontrols=[]
def wet_filter(m,base_socket=None,rough_socket=None,wetcolor=.70,wetrough=.45,wetcoat=.30):
 nd=m.node_tree.nodes;lk=m.node_tree.links;p=nd.get('Principled BSDF')
 if base_socket is None:
  base=nd.new('ShaderNodeRGB');base.outputs[0].default_value=p.inputs['Base Color'].default_value;base_socket=base.outputs[0]
 if rough_socket is None:
  rough=nd.new('ShaderNodeValue');rough.outputs[0].default_value=p.inputs['Roughness'].default_value;rough_socket=rough.outputs[0]
 c=nd.new('ShaderNodeValue');c.name='Wet surface condition';c.label='Wet state: 0 dry / 1 damp';c.outputs[0].default_value=0
 scale=nd.new('ShaderNodeMixRGB');scale.blend_type='MULTIPLY';scale.inputs[2].default_value=(wetcolor,wetcolor,wetcolor,1);lk.new(base_socket,scale.inputs[1]);lk.new(c.outputs[0],scale.inputs[0]);lk.new(scale.outputs[0],p.inputs['Base Color'])
 dark=nd.new('ShaderNodeMath');dark.operation='MULTIPLY';dark.inputs[1].default_value=wetrough;lk.new(rough_socket,dark.inputs[0])
 sub=nd.new('ShaderNodeMath');sub.operation='SUBTRACT';sub.inputs[0].default_value=1;lk.new(c.outputs[0],sub.inputs[1])
 dry=nd.new('ShaderNodeMath');dry.operation='MULTIPLY';lk.new(rough_socket,dry.inputs[0]);lk.new(sub.outputs[0],dry.inputs[1]);wet=nd.new('ShaderNodeMath');wet.operation='MULTIPLY';lk.new(dark.outputs[0],wet.inputs[0]);lk.new(c.outputs[0],wet.inputs[1])
 mix=nd.new('ShaderNodeMath');mix.operation='ADD';lk.new(wet.outputs[0],mix.inputs[0]);lk.new(dry.outputs[0],mix.inputs[1]);lk.new(mix.outputs[0],p.inputs['Roughness'])
 coat=nd.new('ShaderNodeMath');coat.operation='MULTIPLY';coat.inputs[1].default_value=wetcoat;lk.new(c.outputs[0],coat.inputs[0]);lk.new(coat.outputs[0],p.inputs['Coat Weight']);p.inputs['Coat Roughness'].default_value=.22
 wetcontrols.append(c.outputs[0]);return m
def stone(n,c,r=.76):
 m=mat(n,c,r);nd=m.node_tree.nodes;lk=m.node_tree.links;p=nd.get('Principled BSDF')
 tc=nd.new('ShaderNodeTexCoord');noise=nd.new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=12;noise.inputs['Detail'].default_value=2.4;lk.new(tc.outputs['Object'],noise.inputs['Vector']);ram=nd.new('ShaderNodeValToRGB');ram.color_ramp.elements[0].color=(*(v*.75 for v in c),1);ram.color_ramp.elements[1].color=(*(min(1,v*1.16) for v in c),1);lk.new(noise.outputs['Fac'],ram.inputs[0]);b=nd.new('ShaderNodeBump');b.inputs['Strength'].default_value=.24;b.inputs['Distance'].default_value=.014;lk.new(noise.outputs['Fac'],b.inputs['Height']);lk.new(b.outputs[0],p.inputs['Normal'])
 return wet_filter(m,ram.outputs[0],wetcolor=.74,wetrough=.55,wetcoat=.24)
# Existing original road maps reused byte-exact; choose an unmarked patch for a continuous fictional street.
road=mat('Morrow original asphalt sample — dry/wet',(.16,.16,.16),.83);n=road.node_tree.nodes;l=road.node_tree.links;p=n.get('Principled BSDF')
tc=n.new('ShaderNodeTexCoord');sep=n.new('ShaderNodeSeparateXYZ');l.new(tc.outputs['Object'],sep.inputs[0]);uv=n.new('ShaderNodeCombineXYZ')
for a in ['X','Y']:
 q=n.new('ShaderNodeMath');q.operation='MULTIPLY';q.inputs[1].default_value=.135;l.new(sep.outputs[a],q.inputs[0]);f=n.new('ShaderNodeMath');f.operation='FRACT';l.new(q.outputs[0],f.inputs[0]);k=n.new('ShaderNodeMath');k.operation='MULTIPLY_ADD';k.inputs[1].default_value=.32;k.inputs[2].default_value=.075;l.new(f.outputs[0],k.inputs[0]);l.new(k.outputs[0],uv.inputs[a])
albedo=n.new('ShaderNodeTexImage');albedo.image=bpy.data.images.load(str(src/'road-albedo.jpg'));albedo.image.pack();l.new(uv.outputs[0],albedo.inputs['Vector'])
rough=n.new('ShaderNodeTexImage');rough.image=bpy.data.images.load(str(src/'road-rough.jpg'));rough.image.colorspace_settings.name='Non-Color';rough.image.pack();l.new(uv.outputs[0],rough.inputs['Vector'])
bump=n.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.21;bump.inputs['Distance'].default_value=.02;l.new(albedo.outputs['Color'],bump.inputs['Height']);l.new(bump.outputs[0],p.inputs['Normal'])
wet_filter(road,albedo.outputs['Color'],rough.outputs['Color'],wetcolor=.62,wetrough=.43,wetcoat=.40)
pavers=[stone('Sidewalk cream stone %i'%i,(.45+.019*i,.44+.015*i,.39+.012*i)) for i in range(5)]
grout=stone('Visible joint bed',(.19,.20,.187),.84);kerb=stone('Cut curb limestone',(.51,.48,.42),.78)
soil=mat('Planter dark soil',(.087,.066,.04),.90);grass=mat('Street verge',(.12,.18,.066),.86);rust=mat('Decorative bronze grilles',(.16,.12,.067),.46,.42);paint=mat('Subtle worn ivory painted bars',(.63,.61,.52),.73)
tactile=stone('Amber tactile dots',(.48,.325,.12),.62);iron=mat('Matte cast iron',(.066,.082,.075),.63,.65)
charcoal=mat('Lamp shell detail',(.043,.063,.057),.44,.5)
water=mat('Thin wet surface patches',(.034,.046,.038),.12,0);bp=water.node_tree.nodes.get('Principled BSDF');bp.inputs['IOR'].default_value=1.333;bp.inputs['Coat Weight'].default_value=.40;bp.inputs['Coat Roughness'].default_value=.13
# Adjust only instanced ground materials of copied buildings to reflect current display condition. Raw GLB untouched.
for name,mats in modelmats.items():
 if not (name.startswith('PA39') or name.startswith('PA30')):continue
 for m in mats:
  if any(m.name.startswith(a) for a in ['Grey pavers','Stone curb','Charcoal asphalt','Grout','Dark pavers','Paving grout']):
   if m.use_nodes:wet_filter(m,wetcolor=.77,wetrough=.53,wetcoat=.22)
F=[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
V=[(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]
def poly(n,vs,fs,m,c=surf):
 v,f=parts.setdefault((c,n,m),([],[]));off=len(v);v.extend(vs);f.extend(tuple(off+j for j in z) for z in fs)
def box(n,x,y,z,w,d,h,m,c=surf):poly(n,[(x+i*w/2,y+j*d/2,z+k*h/2) for i,j,k in V],F,m,c)
def top(n,l,r,b,t,z,m,c=surf):
 if r-l>.02 and t-b>.02:poly(n,[(l,b,z),(r,b,z),(r,t,z),(l,t,z)],[(0,1,2,3)],m,c)
def cylinder(n,x,y,z,r,h,m,N=20):
 vs=[(x+r*math.cos(i*2*math.pi/N),y+r*math.sin(i*2*math.pi/N),zz) for zz in (z,z+h) for i in range(N)]
 fs=[tuple(reversed(range(N))),tuple(range(N,2*N))]+[(i,(i+1)%N,(i+1)%N+N,i+N) for i in range(N)]
 poly(n,vs,fs,m)
# Sidewalk and road meet existing shops' curb without a second fake sidewalk rim.
box('Road stone underlay',5,-10.47,-.12,74,8.61,.26,road)
box('North paving under imported fronts',5,5.6,-.03,74,23.58,.26,grout)
box('South continuous sidewalk',5,-18.20,.044,74,7.06,.20,grout)
for side in [0,1]:
 lo,hi=(-21.72,-14.68) if side==0 else (-6.17,16.95);step=.62
 for yid in range(math.ceil((hi-lo)/step)):
  b=lo+yid*step+.013;t=min(hi,b+step-.021)
  if t<=b:continue
  for xid in range(65):
   l=-32.5+(xid+.5*(yid%2))*1.18+.012;r=min(42,l+1.155);l=max(-32,l)
   if r<=l:continue
   # suppress tiles underneath the original street-side base. Base still supports all joints and gaps.
   cx=(l+r)/2;cy=(b+t)/2
   if side==1 and -13.60<cx<13.60 and -6.16<cy<4.7255:continue
   top('Herring-stagger walkway setts',l,r,b,t,.153 if side==0 else .127,pavers[rnd.randrange(5)])
# South curb and north infill on the gaps; original row curb visible and not overlapped.
for i in range(74):
 x=-31.5+(i+.5)
 box('South curb blocks',x,-14.56,.107,.988,.245,.20,kerb)
 if x<-13.6 or x>13.6:box('North curb infill',x,-6.17,.107,.978,.24,.20,kerb)
for x in [-24,-14,-2,9,21,33]:box('Subtle broken line',x,-10.35,.015,3.15,.095,.009,paint)
for j in range(7):box('Pedestrian crossing stripe',15.5+j*.72,-10.42,.016,.38,6.45,.009,paint)
for y in [-14.7,-6.06]:
 for j in range(11):
  for k in range(3):cylinder('Tactile paving dots',15.4+j*.43,y+k*.19-.19,.16,.038,.012,tactile,8)
# Decorative road texture relief and grates visible at the eye-level camera.
for x in [-19,-6.6,6.9,28.5]:
 box('Gutter grate rim',x,-6.48,.025,.76,.43,.028,iron)
 for i in range(9):box('Gutter grate slats',x-.325+i*.082,-6.48,.049,.043,.38,.025,rust)
for x,y in [(-9.2,-13.3),(3.3,-8.1),(28,-12.9)]:
 cylinder('Rounded manhole cover',x,y,.014,.36,.026,iron,40)
 for j in range(5):box('Manhole grooves',x-.18+j*.09,y,.043,.015,.46,.004,rust)
for cx,cy in [(-16,-19.2),(12.5,-19.2),(37.0,-19.2)]:
 box('Tree planting soil',cx,cy,.156,2.7,2.45,.04,soil)
 for x in [-1,1]:box('Tree pit stone curb',cx+x*1.38,cy,.20,.19,2.6,.13,kerb)
 for y in [-1,1]:box('Tree pit stone curb',cx,cy+y*1.28,.20,2.7,.19,.13,kerb)
 for i in range(6):box('Tree pit rim grate',cx-.9+i*.36,cy-.88,.19,.20,.22,.03,iron)
# Distant grass for a simple presentation backdrop; no actual surrounding location modeled.
box('Neutral distant landscape',0,15,-.46,700,700,.32,grass)
# Thin irregular after-rain patches. Changing only their visibility and material state, not the old models.
for i,(cx,cy,rx,ry) in enumerate([(-19,-8.15,3.0,.72),(-13,-13.34,2.35,.55),(-8,-7.49,2.65,.62),(-.4,-13.15,2.8,.95),(7.8,-7.75,3.55,.93),(23.5,-8.25,2.5,.72),(31.5,-12.4,2.0,.65)]):
 verts=[]
 for j in range(33):
  a=2*math.pi*j/33;rr=.86+.13*math.sin(a*3+i)+.095*math.sin(a*7-i)
  verts.append((cx+rx*rr*math.cos(a),cy+ry*rr*math.sin(a),.0108))
 poly('Shallow reflective rain patches',verts,[tuple(range(len(verts)))],water,wetcoll)
for (coll,n,m),(v,f) in parts.items():
 d=bpy.data.meshes.new(n);d.from_pydata(v,[],f);d.materials.append(m);d.update();o=bpy.data.objects.new(n+' | '+m.name,d);coll.objects.link(o)
 if coll==wetcoll:o.visible_shadow=False
# Two views, three conditions keyed into the same editable scene.
s.render.engine='CYCLES';s.cycles.max_bounces=4;s.cycles.sample_clamp_indirect=2.4;s.cycles.use_denoising=False;s.render.resolution_x=1120;s.render.resolution_y=740;s.render.resolution_percentage=100;s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=92
s.world=bpy.data.worlds.new('Street sky');s.world.use_nodes=True;bg=s.world.node_tree.nodes.get('Background')
def lamp(n,t,xyz,e,col,size,dest=None):
 d=bpy.data.lights.new(n,t);d.energy=e;d.color=col
 if t=='SUN':d.angle=size
 elif t=='POINT':d.shadow_soft_size=size
 else:d.shape='DISK';d.size=size
 o=bpy.data.objects.new(n,d);lightcoll.objects.link(o);o.location=xyz
 if dest is not None:o.rotation_euler=(Vector(dest)-o.location).to_track_quat('-Z','Y').to_euler()
 return d
sun=lamp('Afternoon sunshine','SUN',(-40,-60,52),3.3,(1,.86,.68),.11,(6,0,0))
sky=lamp('Soft sky','AREA',(5,-18,53),20000,(.72,.83,1),42,(5,-1,3))
nightlights=[]
for x in lampxs:
 nightlights.append((lamp('Street post warm pool','POINT',(x,-14.45,4.0),0,(1,.68,.34),.48),390))
for i,x in enumerate([-10.2,-3.4,3.4,10.2]):
 nightlights.append((lamp('Window spill','AREA',(x,-4.3,2.15),0,(1,.64,.29),2.8,(x,-8.8,.35)),240 if i%2 else 170))
nightlights.append((lamp('Prism lobby glow','AREA',(25.5,-2.8,2.1),0,(1,.65,.32),3.4,(25.5,-8.8,.3)),320))
cameras={}
for nm,xyz,look,lens in [('Street approach',(-23,-14.0,1.80),(9,-2.8,7.7),24),('After-rain shopfront',(17.9,-11.8,1.73),(-5.2,-3.6,4.6),29)]:
 d=bpy.data.cameras.new(nm);o=bpy.data.objects.new(nm,d);lightcoll.objects.link(o);o.location=xyz;o.rotation_euler=(Vector(look)-o.location).to_track_quat('-Z','Y').to_euler();d.lens=lens;d.sensor_width=36;cameras[nm]=o
# Preserve original emissive hue and only amplify original, globally grouped warm window materials after dusk;
# no edits to raw GLBs and no random recomputing of historic window identities.
emissions=[]
for name,ms in modelmats.items():
 if not name.startswith(('PA39','PA30')):continue
 for m in ms:
  if not m.use_nodes:continue
  p=m.node_tree.nodes.get('Principled BSDF')
  if not p:continue
  if any(m.name.startswith(n) for n in ['Warm window','Pale window','Store warm strip','Warm sign','Warm entrance strip','Dusk wheat','Dusk amber']):
   b=p.inputs['Emission Strength'].default_value;emissions.append((m.name,p.inputs['Emission Strength'],b))
def keyprop(d,key,val,frame):
 setattr(d,key,val);d.keyframe_insert(data_path=key,frame=frame)
def keysock(socket,val,frame):socket.default_value=val;socket.keyframe_insert(data_path='default_value',frame=frame)
for frame,wet,dusk in [(1,0,False),(2,1,False),(3,1,True)]:
 for v in wetcontrols:keysock(v,wet,frame)
 for ob in wetcoll.objects:keyprop(ob,'hide_render',not wet,frame);keyprop(ob,'hide_viewport',not wet,frame)
 keysock(bg.inputs['Color'],(.22,.34,.58,1) if dusk else (.62,.74,.86,1),frame);keysock(bg.inputs['Strength'],.36 if dusk else .54,frame)
 keyprop(sun,'energy',.15 if dusk else 3.3,frame);keyprop(sun,'color',(.62,.73,1) if dusk else (1,.86,.68),frame);keyprop(sky,'energy',3500 if dusk else 20000,frame)
 for lamp0,e in nightlights:keyprop(lamp0,'energy',e if dusk else 0,frame)
 for name,sv,base in emissions:
  mult=2.5 if name.startswith(('Warm window','Dusk amber','Store warm strip','Warm entrance strip')) else 2.1
  keysock(sv,max(base*mult,1.4) if dusk else base,frame)
 s.timeline_markers.new({1:'DAY DRY',2:'DAY WET',3:'EVENING WET'}[frame],frame=frame)
s.frame_start=1;s.frame_end=3;s.frame_set(1);s.camera=cameras['Street approach']
# Metadata records original transforms and actual triangles; no gameplay, engineering or real site.
groundtris=0
for c in [surf,wetcoll]:
 for ob in c.objects:ob.data.calc_loop_triangles();groundtris+=len(ob.data.loop_triangles)
meta={'scope':'small fictional civilian street exterior; no real geography','existingBuildingCount':5,'newBuildingCount':0,'streetShopSeams_scene_units':gap,'towerGap_scene_units':model_manifest[tower]['boundsMin'][0]-model_manifest[shops[-1]]['boundsMax'][0],'inputs':model_manifest,'newGroundAndPropsTriangles':groundtris,'totalSceneTriangles':sum(x['actualTriangles'] for x in model_manifest.values())+groundtris,'roadTextureHashes':{k:sha(src/k) for k in ['road-albedo.jpg','road-rough.jpg']},'weatherMaterialControls':len(wetcontrols),'warmLightingMaterials':len(emissions)}
(root/'composition.json').write_text(json.dumps(meta,indent=2))
bpy.ops.file.pack_all();bpy.ops.wm.save_as_mainfile(filepath=str(root/'Rainline-Row.blend'),compress=True)
for fr,cam,fn,samples in [(1,'Street approach','01-day-dry.jpg',44),(2,'Street approach','02-day-wet.jpg',44),(3,'After-rain shopfront','03-evening-wet.jpg',64)]:
 s.frame_set(fr);s.camera=cameras[cam];s.cycles.samples=samples;s.render.filepath=str(root/'renders'/fn);bpy.ops.render.render(write_still=True)
