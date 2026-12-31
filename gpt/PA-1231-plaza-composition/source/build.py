"""Amber Court: a fictional civilian pedestrian composition using verified local model copies."""
import bpy,sys,os,json,hashlib,math,random
from pathlib import Path
from mathutils import Vector,Matrix
root=Path(__file__).resolve().parent.parent;src=root/'source/assets';os.chdir(root)
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.context.preferences.filepaths.save_version=0
s=bpy.context.scene
def hashfile(f):return hashlib.sha256(f.read_bytes()).hexdigest()
def group(n):
 c=bpy.data.collections.new(n);s.collection.children.link(c);return c
def move(o,c):
 for old in list(o.users_collection):old.objects.unlink(o)
 c.objects.link(o)
checks={};buildings=[];imported_materials={}
models=[
 ('PA29-v2 Cascade Gardens','Cascade-v2-LOD1.glb','274381fb80f7471e120dc7041fa1b395964dfe695516b44788937a5cfb73381f',(-23,21,.008),0,70330,True),
 ('PA32 Quay Gardens','QuayGardens-LOD0.glb','f2de0154623ac2b81bb8b580682dc03789b8fea3cbdc5d49743b87f8eceb6dc4',(21.5,23,.035),0,76904,True),
 ('PA33 Meridian Hall','Meridian-Near.glb','73e9b48a572c19f838cc69facec761efc358cfee02a77ced3f2375b52a678582',(42,-15,-.135),-90,23600,True),
 ('Veil Basin public water feature','Veil-Basin.glb','d5596d1d64c2f4ccb32fab328ae5aa5e38cea723ba2a3d146361d325c1f5f026',(-3,-12,.006),0,66036,False),
 ('Creek Garden west grove','CreekGarden-LOD1.glb','35f377fefb885f9ccd40bc8354166eb75da91d53f7cfd262f7e11eebff7127af',(-33,-11,.027),90,21190,False),
 ('Creek Garden south grove','CreekGarden-LOD1.glb','35f377fefb885f9ccd40bc8354166eb75da91d53f7cfd262f7e11eebff7127af',(12,-29,.027),0,21190,False),
 ('Creek Garden north grove','CreekGarden-LOD1.glb','35f377fefb885f9ccd40bc8354166eb75da91d53f7cfd262f7e11eebff7127af',(-1,40,.027),0,21190,False)
]
def assemble(model):
 name,fn,digest,xyz,angle,expected,isbuild=model;path=src/fn;assert hashfile(path)==digest
 old=set(bpy.data.objects);old_m=set(bpy.data.materials);bpy.ops.import_scene.gltf(filepath=str(path))
 obs=[o for o in bpy.data.objects if o not in old];meshes=[o for o in obs if o.type=='MESH']
 imported_materials[name]=[m for m in bpy.data.materials if m not in old_m]
 for o in meshes:o.data.calc_loop_triangles()
 n=sum(len(o.data.loop_triangles) for o in meshes);assert n==expected
 c=group(name);control=bpy.data.objects.new(name+' | Transform',None);c.objects.link(control);control.empty_display_size=2
 for o in meshes:
  M=o.matrix_world.copy();o.parent=control;o.matrix_world=M;move(o,c)
 for o in obs:
  if o.type!='MESH':bpy.data.objects.remove(o,do_unlink=True)
 control.location=xyz;control.rotation_euler.z=math.radians(angle);bpy.context.view_layer.update()
 points=[o.matrix_world@Vector(v) for o in meshes for v in o.bound_box];lo=[round(min(v[i] for v in points),5) for i in range(3)];hi=[round(max(v[i] for v in points),5) for i in range(3)]
 checks[name]={'source':fn,'sha256':digest,'triangles_before_layout':n,'mesh_objects':len(meshes),'position':list(xyz),'rotation_deg':angle,'scale':1.0,'boundsMin':lo,'boundsMax':hi,'buildingIdentity':isbuild}
 if isbuild:buildings.append(name)
for m in models:assemble(m)
# No footprint collision within the original asset rectangles. The central plaza remains open.
def rect(n):
 x,y=checks[n]['boundsMin'],checks[n]['boundsMax'];return x[0],y[0],x[1],y[1]
def clearance(a,b):
 x1,x2,y1,y2=rect(a);x3,x4,y3,y4=rect(b);dx=max(0,x1-x4,x3-x2);dy=max(0,y1-y4,y3-y2)
 return round(math.hypot(dx,dy),4)
gaps={}
for i,a in enumerate(checks):
 for b in list(checks)[i+1:]:
  gap=clearance(a,b);gaps[a+' / '+b]=gap
  assert gap>0,(a,b,gap)
# Original assets aren't altered. New ground and small plaza fixtures are authored here.
g=group('Original plaza ground and civic details')
def mat(n,c,r=.67,metal=0,es=0):
 m=bpy.data.materials.new(n);m.diffuse_color=(*c,1);m.use_nodes=True;p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*c,1);p.inputs['Metallic'].default_value=metal;p.inputs['Roughness'].default_value=r
 if es:p.inputs['Emission Color'].default_value=(*c,1);p.inputs['Emission Strength'].default_value=es
 return m
def stone(n,c,r=.66,grain=7):
 m=mat(n,c,r);nd=m.node_tree.nodes;ln=m.node_tree.links;p=nd.get('Principled BSDF');tex=nd.new('ShaderNodeTexNoise');tex.inputs['Scale'].default_value=grain;tex.inputs['Detail'].default_value=2.2;tex.inputs['Roughness'].default_value=.78
 co=nd.new('ShaderNodeTexCoord');ln.new(co.outputs['Object'],tex.inputs['Vector']);ramp=nd.new('ShaderNodeValToRGB');ramp.color_ramp.elements[0].position=.19;ramp.color_ramp.elements[0].color=(*(v*.79 for v in c),1);ramp.color_ramp.elements[1].position=.86;ramp.color_ramp.elements[1].color=(*(min(1,v*1.18) for v in c),1);ln.new(tex.outputs['Fac'],ramp.inputs[0]);ln.new(ramp.outputs[0],p.inputs['Base Color']);b=nd.new('ShaderNodeBump');b.inputs['Strength'].default_value=.21;b.inputs['Distance'].default_value=.026;ln.new(tex.outputs['Fac'],b.inputs['Height']);ln.new(b.outputs[0],p.inputs['Normal']);return m
grout=stone('Warm taupe joints',(.35,.34,.299),.85,12)
tiles=[stone('Split quartzite paving %02d'%i,(.57+i*.017,.535+i*.012,.46+i*.012),.76,9) for i in range(5)]
basalt=stone('Basalt route band',(.235,.253,.248),.8)
curbmat=stone('Limestone kerb',(.55,.518,.449),.79)
soil=stone('Topsoil verge',(.095,.075,.04),.95,12);grass=stone('Grass verge',(.18,.245,.09),.87,4)
copper=mat('Brushed brass fixtures',(.35,.18,.067),.40,.5);charcoal=mat('Bollards · charcoal',(.078,.098,.084),.46,.50)
paint=mat('Faded paint',(.73,.70,.59),.73);oak=mat('Resting deck slats',(.35,.19,.075),.65)
lantern=mat('Path lantern glass',(.98,.71,.34),.29,0,1.7)
r=random.Random(20261231);meshparts={}
F=[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
V=[(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]
def poly(n,vs,fs,m):
 v,f=meshparts.setdefault((n,m),([],[]));off=len(v);v.extend(vs);f.extend(tuple(off+i for i in ff) for ff in fs)
def box(n,x,y,z,w,d,h,m):
 poly(n,[(x+i*w/2,y+j*d/2,z+k*h/2) for i,j,k in V],F,m)
def top(n,l,rr,b,t,z,m):
 if rr-l>.025 and t-b>.025:poly(n,[(l,b,z),(rr,b,z),(rr,t,z),(l,t,z)],[(0,1,2,3)],m)
def cyl(n,x,y,z,rad,h,m,k=14):
 v=[(x+rad*math.cos(2*math.pi*i/k),y+rad*math.sin(2*math.pi*i/k),zz) for zz in (z,z+h) for i in range(k)]
 fs=[tuple(reversed(range(k))),tuple(range(k,2*k))]+[(i,(i+1)%k,(i+1)%k+k,i+k) for i in range(k)];poly(n,v,fs,m)
def cut(rect,block):
 l,rr,b,t=rect;L,R,B,T=block;L,R=max(l,L),min(rr,R);B,T=max(b,B),min(t,T)
 if L>=R or B>=T:return [rect]
 return [x for x in [(l,L,b,t),(R,rr,b,t),(L,R,b,B),(L,R,T,t)] if x[1]-x[0]>.03 and x[3]-x[2]>.03]
# Keep ground under copied asset plinths, but don't place new visible pavers above their bases.
left,right,bottom,upper=-50,59,-33.25,41
box('Continuous pedestrian subgrade',(left+right)/2,(bottom+upper)/2,-.16,right-left,upper-bottom,.23,grout)
excluded=[rect(n) for n in checks]
# A small rectangular perimeter of darker joint paving follows multiple circulation zones, not the outlines of real places.
for i in range(59):
 y=bottom+.045+i*1.26;b=y;t=min(upper,y+1.225)
 if t<=b:continue
 for j in range(72):
  x=left-1.55+(j+.5*(i%2))*1.55;l=max(left,x);rr=min(right,x+1.524)
  if rr<=l:continue
  pieces=[(l,rr,b,t)]
  for R in excluded:pieces=[q for p in pieces for q in cut(p,R)]
  for p in pieces:
   # Precisely clip contrasting strips so their edges stay continuous rather than staggered/checkered.
   bands=[(-24,-21.8,bottom,8),(9.6,11.2,-21,9),(left,right,bottom,-31)]
   normal=[p]
   for band in bands:
    new=[]
    for q in normal:
     L,R=max(q[0],band[0]),min(q[1],band[1]);B,T=max(q[2],band[2]),min(q[3],band[3])
     if R-L>.025 and T-B>.025:top('Pedestrian stone setts',L,R,B,T,.012,basalt)
     new.extend(cut(q,band))
    normal=new
   for q in normal:top('Pedestrian stone setts',*q,.012,tiles[r.randrange(len(tiles))])
# Road perimeter: original asphalt source sampled in a neutral corner (no prepainted crossroad pattern).
def roadmat():
 m=mat('Reused original asphalt (Morrow Crossing crop)',(.15,.15,.15),.84)
 n=m.node_tree.nodes;l=m.node_tree.links;p=n.get('Principled BSDF')
 tc=n.new('ShaderNodeTexCoord');sep=n.new('ShaderNodeSeparateXYZ');l.new(tc.outputs['Object'],sep.inputs[0]);comb=n.new('ShaderNodeCombineXYZ')
 # Triplanar-free repeat from 8x8 local scene units of a rectified neutral original image patch.
 for axis in ['X','Y']:
  scaled=n.new('ShaderNodeMath');scaled.operation='MULTIPLY';scaled.inputs[1].default_value=.125;l.new(sep.outputs[axis],scaled.inputs[0]);frac=n.new('ShaderNodeMath');frac.operation='FRACT';l.new(scaled.outputs[0],frac.inputs[0]);mul=n.new('ShaderNodeMath');mul.operation='MULTIPLY_ADD';mul.inputs[1].default_value=.30;mul.inputs[2].default_value=.08;l.new(frac.outputs[0],mul.inputs[0]);l.new(mul.outputs[0],comb.inputs[axis])
 im=n.new('ShaderNodeTexImage');im.image=bpy.data.images.load(str(src/'road-albedo.jpg'),check_existing=True);im.image.pack();l.new(comb.outputs[0],im.inputs['Vector']);l.new(im.outputs['Color'],p.inputs['Base Color'])
 rr=n.new('ShaderNodeTexImage');rr.image=bpy.data.images.load(str(src/'road-rough.jpg'),check_existing=True);rr.image.colorspace_settings.name='Non-Color';rr.image.pack();l.new(comb.outputs[0],rr.inputs['Vector']);l.new(rr.outputs['Color'],p.inputs['Roughness'])
 bump=n.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.2;bump.inputs['Distance'].default_value=.018;l.new(im.outputs['Color'],bump.inputs['Height']);l.new(bump.outputs[0],p.inputs['Normal']);return m
asphalt=roadmat()
box('Southern street slab',4.5,-37.8,-.17,109,9.15,.20,asphalt)
for i in range(98):
 x=left+(i+.5)*1.11
 box('Extruded stone kerb',x,bottom-.125,.006,1.092,.29,.22,curbmat)
for i in range(8):
 box('Pedestrian crossing band',-10.5+i*.89,-37.6,-.063,.44,4.5,.011,paint)
for x in [-35,-25,19,34,49]:box('Broken faded street marking',x,-37.72,-.067,3.6,.11,.009,paint)
# Small decorative surface drainage grates at road edge, not functional utility plans.
for cx in [-43,-20,20,50]:
 box('Drainage surround',cx,bottom-.42,-.047,.77,.50,.035,charcoal)
 for j in range(8):box('Grate ribs',cx-.32+j*.092,bottom-.42,-.021,.047,.44,.025,charcoal)
# Low civic rest edges and lanterns at plaza boundaries. Preserve large unobstructed central space.
for a,b in [(-23,-8),(-23,-25),(17,-24),(17,1)]:
 box('Low sandstone rest wall',a,b,.22,2.5,.67,.43,curbmat)
 for j in range(5):box('Warm slats',a,b-.26+j*.13,.465,2.35,.102,.085,oak)
for x,y in [(-45,-28),(-19,-27),(8,-19),(20,-4),(20,7),(-12,3),(-44,1),(54,-31)]:
 cyl('Public walkway bollard',x,y,.017,.09,.82,charcoal,14)
 cyl('Bollard brass collar',x,y,.78,.096,.045,copper,14)
 cyl('Luminous path caps',x,y,.83,.086,.05,lantern,14)
for x,y in [(-29,-22),(-12,-3),(9,-8),(17,10)]:
 cyl('Lantern bases',x,y,.017,.17,.24,curbmat)
 cyl('Tall lantern posts',x,y,.24,.058,3.18,charcoal)
 cyl('Bronze lantern housings',x,y,3.40,.14,.25,copper)
 cyl('Lantern emitters',x,y,3.45,.13,.145,lantern)
# Capped kerb planters create an inviting, ordinary park border.
for cx,cy,w,d in [(-45,-18,4.8,17),(49,4,5.2,10.2),(-47,28,4.2,13.5)]:
 box('Outer grass beds',cx,cy,.04,w,d,.105,grass)
 for xx in [-1,1]:box('Outer curb trim',cx+xx*(w/2),cy,.085,.16,d,.20,curbmat)
 for yy in [-1,1]:box('Outer curb trim',cx,cy+yy*(d/2),.085,w,.16,.20,curbmat)
# Fill remaining background with a quiet grassy landscape so street-level views have a soft horizon.
box('Distant art display terrain',0,10,-.55,1100,1100,.34,grass)
for (n,m),(v,f) in meshparts.items():
 d=bpy.data.meshes.new(n);d.from_pydata(v,[],f);d.materials.append(m);d.update();o=bpy.data.objects.new(n+' | '+m.name,d);g.objects.link(o)
# Record geometry and placement, no real coordinates or physical planning.
groundtri=0
for o in g.objects:
 if o.type=='MESH':o.data.calc_loop_triangles();groundtri+=len(o.data.loop_triangles)
data={'scope':'independent fictional civilian plaza art; no formal game integration','buildingIdentities':buildings,'countDistinctExistingBuildings':len(buildings),'countNewBuildings':0,'placements':checks,'pairClearances_scene_units_AABB':gaps,'newGroundTriangles':groundtri,'tsum_geometry':sum(z['triangles_before_layout'] for z in checks.values())+groundtri,'originalRoadSourceSHA256':{k:hashfile(src/k) for k in ['road-albedo.jpg','road-rough.jpg']}}
(root/'composition-check.json').write_text(json.dumps(data,indent=2))
# Photography rig: two lighting states and three named viewpoints.
rig=group('Photography and lights — only preview')
s.render.engine='CYCLES';s.cycles.samples=48;s.cycles.max_bounces=5;s.cycles.use_denoising=False;s.cycles.sample_clamp_indirect=2.6;s.render.resolution_x=1200;s.render.resolution_y=820;s.render.resolution_percentage=100;s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=91
s.world=bpy.data.worlds.new('Warm afternoon sky');s.world.use_nodes=True;bg=s.world.node_tree.nodes.get('Background')
def light(n,t,xyz,e,col,sz,dest=None):
 d=bpy.data.lights.new(n,t);d.energy=e;d.color=col
 if t=='SUN':d.angle=sz
 elif t=='POINT':d.shadow_soft_size=sz
 else:d.shape='DISK';d.size=sz
 o=bpy.data.objects.new(n,d);rig.objects.link(o);o.location=xyz
 if dest is not None:o.rotation_euler=(Vector(dest)-o.location).to_track_quat('-Z','Y').to_euler()
 return o
sun=light('Late afternoon sunshine','SUN',(-70,-35,62),3.25,(1,.87,.69),.09,(0,0,8))
fill=light('Broad sky reflector','AREA',(4,-24,86),52000,(.67,.79,1),70,(0,11,15))
fixtures=[]
for x,y in [(-29,-22),(-12,-3),(9,-8),(17,10),(-23,8.2),(21.5,12),(28,-13),(-8,-8),(2,-16)]:
 fixtures.append(light('Warm public fixture','POINT',(x,y,3.3 if (x,y) in [(-29,-22),(-12,-3),(9,-8),(17,10)] else 2.1),0,(1,.65,.34),.32))
cams={}
for n,xyz,at,lens,typ in [
 ('01 Overview',(-72,-107,91),(3,5,16),143,'ORTHO'),
 ('02 Pedestrian avenue',(-20,-28,1.78),(-2,15,6.5),30,'PERSP'),
 ('03 Fountain benches',(13,-23,1.88),(-9,6,9.0),29,'PERSP')]:
 d=bpy.data.cameras.new(n);o=bpy.data.objects.new(n,d);rig.objects.link(o);o.location=xyz;o.rotation_euler=(Vector(at)-o.location).to_track_quat('-Z','Y').to_euler();d.type=typ
 if typ=='ORTHO':d.ortho_scale=lens
 else:d.lens=lens;d.sensor_width=36
 cams[n]=o
def day():
 bg.inputs[0].default_value=(.62,.74,.87,1);bg.inputs[1].default_value=.48
 sun.data.energy=3.25;sun.data.color=(1,.87,.69);fill.data.energy=52000;fill.data.color=(.67,.79,1)
 for f in fixtures:f.data.energy=0
def dusk():
 bg.inputs[0].default_value=(.225,.34,.57,1);bg.inputs[1].default_value=.37;sun.data.energy=.15;sun.data.color=(.57,.69,1);fill.data.energy=15000
 for i,f in enumerate(fixtures):f.data.energy=620 if i<4 else 930
 for n,ms in imported_materials.items():
  for m in ms:
   if not m.use_nodes:continue
   p=m.node_tree.nodes.get('Principled BSDF')
   if not p:continue
   if n.startswith('PA29') and m.name.startswith('Residence glazing '):
    i=int(m.name.rsplit(' ',1)[-1]);p.inputs['Emission Color'].default_value=(1,.55,.20,1);p.inputs['Emission Strength'].default_value=[.035,.11,.58,.035,.33][i]
   elif n.startswith('PA29') and 'Warm entry lamp' in m.name:p.inputs['Emission Strength'].default_value=4
   elif n.startswith('PA32') and 'Curtained pane amber' in m.name:p.inputs['Emission Strength'].default_value=.72
   elif n.startswith('PA32') and 'Warm opal lighting' in m.name:p.inputs['Emission Strength'].default_value=2.1
   elif n.startswith('PA33') and ('Storefront' in m.name or 'Display ' in m.name):
    p.inputs['Emission Strength'].default_value=max(p.inputs['Emission Strength'].default_value*1.4,.2)
   elif n.startswith('Veil') and 'Lamps' in m.name:p.inputs['Emission Strength'].default_value=3.0
 lantern.node_tree.nodes.get('Principled BSDF').inputs['Emission Strength'].default_value=3.4
def shot(cam,n):
 s.camera=cams[cam];s.render.filepath=str(root/'renders'/n);bpy.ops.render.render(write_still=True)
day();s.camera=cams['01 Overview'];bpy.ops.file.pack_all();bpy.ops.wm.save_as_mainfile(filepath=str(root/'Amber-Court-day.blend'),compress=True)
shot('01 Overview','01-Overview-day.jpg')
shot('02 Pedestrian avenue','02-Avenue-day.jpg')
dusk();s.camera=cams['01 Overview'];bpy.ops.file.pack_all();bpy.ops.wm.save_as_mainfile(filepath=str(root/'Amber-Court-evening.blend'),compress=True)
shot('01 Overview','03-Overview-evening.jpg')
shot('03 Fountain benches','04-Basin-evening.jpg')
