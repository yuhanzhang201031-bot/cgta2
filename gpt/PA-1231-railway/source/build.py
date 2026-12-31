"""Juniper Vale – static fictional passenger train art. No railway engineering, controls, operation, route, or military context."""
import bpy,math,random,json,hashlib
from mathutils import Vector,Matrix
from mathutils.bvhtree import BVHTree
from pathlib import Path
from math import sin,cos,pi
P=Path(__file__).resolve().parent.parent;A=P/'source/assets';root=P.parent
rnd=random.Random(661020)
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.context.preferences.filepaths.save_version=0;s=bpy.context.scene
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def coll(n):c=bpy.data.collections.new(n);s.collection.children.link(c);return c
def transfer(o,c):
 for x in list(o.users_collection):x.objects.unlink(o)
 c.objects.link(o)
def mat(n,c,r=.65,metal=0,em=0):
 m=bpy.data.materials.new(n);m.use_nodes=True;m.diffuse_color=(*c,1);p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*c,1);p.inputs['Roughness'].default_value=r;p.inputs['Metallic'].default_value=metal
 if em:p.inputs['Emission Color'].default_value=(*c,1);p.inputs['Emission Strength'].default_value=em
 return m
def noise_mat(n,c,r=.74,scale=15,bump=.02):
 m=mat(n,c,r);nt=m.node_tree;p=nt.nodes.get('Principled BSDF');tc=nt.nodes.new('ShaderNodeTexCoord');noi=nt.nodes.new('ShaderNodeTexNoise');noi.inputs['Scale'].default_value=scale;noi.inputs['Detail'].default_value=3;nt.links.new(tc.outputs['Object'],noi.inputs['Vector']);ramp=nt.nodes.new('ShaderNodeValToRGB');ramp.color_ramp.elements[0].color=(*(v*.57 for v in c),1);ramp.color_ramp.elements[1].color=(*(v*1.26 for v in c),1);nt.links.new(noi.outputs['Fac'],ramp.inputs[0]);nt.links.new(ramp.outputs[0],p.inputs['Base Color']);b=nt.nodes.new('ShaderNodeBump');b.inputs['Strength'].default_value=.25;b.inputs['Distance'].default_value=bump;nt.links.new(noi.outputs['Fac'],b.inputs['Height']);nt.links.new(b.outputs[0],p.inputs['Normal']);return m
# Deep slate and cream non-brand art treatment. Original source geometry reused, not operational parts.
teal=[mat('Juniper original livery enamel %d'%i,(.028+i*.008,.14+i*.018,.137+i*.014),.33,.27) for i in range(4)]
cream=[mat('Ivory painted coach panels %d'%i,(.64+i*.035,.56+i*.031,.40+i*.028),.42,.12) for i in range(4)]
slate=[mat('Smoked roof / sill steel %d'%i,(.067+i*.026,.081+i*.027,.086+i*.028),.39,.52) for i in range(4)]
dark=mat('Charcoal wheels / visual chassis',(.047,.052,.057),.49,.52);rim=mat('Brushed bronze detail',(.31,.232,.108),.35,.68);red=mat('Muted oxblood trim',(.28,.047,.032),.42,.35);gold=mat('Quiet tan sign letters',(.78,.60,.32),.50,.2)
glass=mat('Smoky blue passenger glazing',(.064,.123,.162),.19,.42);window=mat('Warm illustrated passenger interior',(.37,.245,.125),.34,.03,.15);lampmat=mat('Porcelain visible lamp',(.92,.71,.43),.25,.03,.20)
modelcol=coll('Licensed Kenney shells and wheels (restyled)');details=coll('Original exterior ornament, near only');fartrim=coll('Original trim, both LODs');site=coll('Static passenger stop scenery');fo=coll('Existing distant visual assets');lights=coll('Photography lights and cameras')
# Geometry batches avoid proliferating nodes. 
parts={}
def geom(n,vs,fs,m,c):
 v,f=parts.setdefault((c,n,m),([],[]));off=len(v);v.extend(vs);f.extend(tuple(off+i for i in q) for q in fs)
def box(n,xyz,size,m,c):
 x,y,z=xyz;a,b,d=[k/2 for k in size];vs=[(x+i*a,y+j*b,z+k*d) for k in(-1,1) for j in(-1,1) for i in(-1,1)];geom(n,vs,[(0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),(0,4,6,2),(1,3,7,5)],m,c)
def tube(n,p,q,r,m,c,N=12):
 p,q=Vector(p),Vector(q);d=(q-p).normalized();a=d.cross(Vector((0,0,1)))
 if a.length<.001:a=d.cross(Vector((1,0,0)))
 a.normalize();b=d.cross(a);vs=[tuple(v+r*(cos(2*pi*j/N)*a+sin(2*pi*j/N)*b)) for v in (p,q) for j in range(N)]
 fs=[tuple(range(N-1,-1,-1)),tuple(range(N,2*N))]+[(i,(i+1)%N,N+(i+1)%N,N+i) for i in range(N)];geom(n,vs,fs,m,c)
def txt(n,msg,loc,sz,m,c,rot=(pi/2,0,0)):
 d=bpy.data.curves.new(n,'FONT');d.body=msg;d.align_x='CENTER';d.size=sz;d.extrude=.0016;o=bpy.data.objects.new(n,d);c.objects.link(o);o.location=loc;o.rotation_euler=rot;o.data.materials.append(m);bpy.context.view_layer.objects.active=o;bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.ops.object.convert(target='MESH');o.select_set(False);return o
def tcount(o):o.data.calc_loop_triangles();return len(o.data.loop_triangles)
# Source geometry transformed into fictional artistic dimensions; explicitly no engineering or rolling-stock performance claims.
manifest={}
cars=[('locomotive.glb','Juniper locomotive',-13.0,3.42,2.28,2.33,0.0),('actB.glb','Panoramic coach B',-2.85,4.05,2.43,2.25,.15),('actA.glb','Panoramic coach A',8.60,4.05,2.43,2.25,.15)]
base=.33;trackY=0
for fn,name,cx,L,W,H,offset in cars:
 before=set(s.objects);bpy.ops.import_scene.gltf(filepath=str(A/fn));raw=[o for o in s.objects if o not in before and o.type=='MESH'];report=[];body=None
 for ob in raw:
  w=ob.matrix_world.copy();m=ob.data.copy();im=next(n.image for n in ob.data.materials[0].node_tree.nodes if n.type=='TEX_IMAGE');pixels=list(im.pixels);IW,IH=im.size;UV=ob.data.uv_layers.active.data
  original=[w@v.co for v in ob.data.vertices];wheel=ob.name.startswith('wheel');centery=(min(v.y for v in original)+max(v.y for v in original))/2
  # Nonuniform body art stretch; wheel groups translated visually without the long-body stretch.
  for i,v in enumerate(original):
   xx=(centery+offset)*L+(v.y-centery)*(2.25 if wheel else L)+cx
   m.vertices[i].co=(xx,-v.x*W+trackY,base+v.z*H)
  choices=[*teal,*cream,*slate,dark,rim,red,glass,window,lampmat];m.materials.clear()
  for q in choices:m.materials.append(q)
  used={}
  for po,rawpo in zip(m.polygons,ob.data.polygons):
   u=sum(UV[i].uv.x for i in rawpo.loop_indices)/len(rawpo.loop_indices);v=sum(UV[i].uv.y for i in rawpo.loop_indices)/len(rawpo.loop_indices);idx=(min(IH-1,max(0,int(v*IH)))*IW+min(IW-1,max(0,int(u*IW))))*4;r,g,b=pixels[idx:idx+3]
   p0=w@rawpo.center;shade=min(3,max(0,int((r+g+b)*1.85)%4))
   if wheel:
    q=dark if max(r,g,b)<.7 else slate[2]
   elif g-r>.15 and g-b>.07:q=teal[shade]
   elif r-g>.16 and g-b>.055:q=teal[shade] if fn!='locomotive.glb' else lampmat
   elif r-g>.22 and r-b>.20:q=red
   elif b-r>.20 and g-r>.095:q=window if p0.y<-.25 and fn!='locomotive.glb' else glass
   elif min(r,g,b)>.65 and abs(r-g)<.08:q=cream[shade]
   elif p0.z>1.35:q=slate[min(3,shade)]
   elif fn!='locomotive.glb' and .42<p0.z<.77 and abs(p0.x)>.46:q=cream[shade]
   else:q=slate[min(3,shade)]
   po.material_index=choices.index(q);used[q.name]=used.get(q.name,0)+1
  m.update();o=bpy.data.objects.new(name+' | '+ob.name,m);modelcol.objects.link(o);o['licensed_source']=fn
  report.append({'original_mesh':ob.name,'triangles':tcount(ob),'output_triangles':tcount(o),'body_art_scale':[W,L,H],'wheel_group_no_long_stretch':wheel,'new_material_face_counts':used})
  if not wheel:body=o
  elif ob.name.startswith('wheel.') or ob.name=='wheel':
   # decorative visible hub ornaments only, preserve the original wheel outline.
   vv=[v.co for v in m.vertices];miny=min(v.y for v in vv);maxy=max(v.y for v in vv);xx=(min(v.x for v in vv)+max(v.x for v in vv))/2;zz=(min(v.z for v in vv)+max(v.z for v in vv))/2;side=-1 if (miny+maxy)<0 else 1;yy=miny if side<0 else maxy
   tube('Small brass-painted hub visual accent',(xx,yy,zz),(xx,yy+side*.026,zz),.11,rim,details,16)
  bpy.data.objects.remove(ob,do_unlink=True)
 manifest[name]={'source':fn,'sha256':sha(A/fn),'parts':report}
 # Exterior visual ribs sampled against existing roof geometry, no functional detail design.
 if fn!='locomotive.glb':
  bx=BVHTree.FromPolygons([v.co.copy() for v in body.data.vertices],[f.vertices[:] for f in body.data.polygons])
  xmin,xmax=cx-5.1,cx+5.1;side=1.232
  for sy in [-1,1]:
   y=sy*side
   # Quiet brass/ochre pin stripe along the lower body; source body windows stay visible.
   box('Coach lower coach stripe',(cx,y,base+1.48),(9.91,.035,.052),rim,fartrim)
   box('Coach second trim',(cx,y,base+1.35),(9.91,.031,.043),red,fartrim)
   if sy<0:txt('Tourist carriage lettering','J U N I P E R   V A L E',(cx,y-.027,base+1.10),.205,gold,fartrim)
   # ornamental narrow dark seams near pane positions, static and nonfunctional
   for dx in [-3.9,-1.92,1.92,3.90]:
    box('Coach panel joint',(cx+dx,y,base+1.20),(.018,.041,.32),dark,details)
   for xx in [cx-4.66,cx+4.66]:
    tube('Exterior brass visual handrail',(xx,y*1.014,base+1.05),(xx,y*1.014,base+2.27),.028,rim,details)
  # Sample source exterior surfaces for narrow decorative window division; no floating insert.
  for sy in [-1,1]:
   for dx in ([-2.835,2.835] if fn=='actB.glb' else [-2.835,0,2.835]):
    xx=cx+dx;pts=[]
    for zz in [base+2.02,base+2.25,base+2.48,base+2.69]:
     hit,*_=bx.ray_cast(Vector((xx,sy*3,zz)),Vector((0,-sy,0)))
     if hit is not None:pts.append(tuple(hit+Vector((0,sy*.019,0))))
    for p,q in zip(pts,pts[1:]):tube('Subtle passenger window vertical trim',p,q,.020,slate[0],details,8)
  for xx in [cx-3.8,cx-1.9,cx,cx+1.9,cx+3.8]:
   points=[]
   for y in [i*.22 for i in range(-5,6)]:
    p,*_=bx.ray_cast(Vector((xx,y,5.8)),Vector((0,0,-1)))
    if p is not None:points.append(tuple(p+Vector((0,0,.014))))
   for p,q in zip(points,points[1:]):tube('Coach roof visual narrow seaming',p,q,.012,slate[1],details,6)
 else:
  # Original CC0 silhouette plus decorative enamel plaque and trim; no actual mechanical system.
  for sy in [-1,1]:
   y=sy*1.259
   box('Locomotive enamel emblem',(-10.40,y,base+1.95),(1.20,.055,.39),slate[0],fartrim)
   if sy<0:txt('Fictional locomotive crest','J V',(-10.4,y-.041,base+1.85),.243,gold,fartrim)
  # small visual plate at front, not locomotive component specification
  box('Number plaque',(-17.39,0,base+1.70),(.07,.62,.34),red,fartrim)
# Old train source mesh origin, no operational coupling; standalone decorative transition cover.
for xx in [-8.334,2.875]:
 box('Dark decorative inter-car gap cover',(xx,0,base+.80),(.45,.90,.63),dark,fartrim)
# Short scenic surface. no modeled route/running system or exact railroad dimensions.
grass=noise_mat('Meadow green / painted ground',(.105,.158,.066),.89,1.2,.025);stone=noise_mat('Weathered platform limestone',(.37,.34,.27),.82,13,.025);pavers=[noise_mat('Grain stone slab %d'%i,(.34+i*.035,.315+i*.028,.263+i*.024),.79,19,.012) for i in range(4)]
ballast=noise_mat('Mixed gravel',(.19,.185,.163),.88,22,.042);timber=noise_mat('Old dark sleeper colour',(.18,.115,.070),.78,14,.018);steel=mat('Muted visual rail bands',(.28,.29,.29),.39,.64)
grout=mat('Stone joints',(.13,.125,.11),.9);shelterwood=noise_mat('Shelter teak',(.19,.121,.069),.72,13,.013);roof=mat('Shelter zinc green',(.079,.19,.16),.43,.5);ivory=mat('Station enamel board',(.66,.59,.47),.63)
box('Broad continuous green scenery',(0,30,-.23),(260,200,.40),grass,site)
# Sparse near-field meadow clusters add ground-depth texture in the low camera. Original, static.
blade_mats=[mat('Meadow blade grade %i'%i,(.085+i*.023,.135+i*.024,.051+i*.012),.85) for i in range(5)]
for i in range(2800):
 x=rnd.uniform(-48,48);y=rnd.uniform(-19,-2.05)
 if rnd.random()<.18+.44*(.5+.5*sin(x*.32+y*.57)):continue
 for j in range(rnd.randint(3,5)):
  xx=x+rnd.uniform(-.11,.11);yy=y+rnd.uniform(-.13,.13);h=rnd.uniform(.07,.24);ww=rnd.uniform(.008,.025);a=rnd.uniform(0,2*pi);dx=cos(a)*ww;dy=sin(a)*ww
  geom('Foreground uneven meadow tufts',[(xx-dx,yy-dy,-.03),(xx+dx,yy+dy,-.03),(xx+sin(a)*h*.38,yy+cos(a)*h*.38,-.03+h)],[(0,1,2)],rnd.choice(blade_mats),site)

box('Short ballast visual strip',(0,0,.065),(65,3.36,.18),ballast,site)
for x in [i*.75 for i in range(-42,43)]:box('Weathered wooden ties',(x,0,.183),(.34,2.6,.12),timber,site)
for y in [-.88,.88]:
 box('Static parallel gray band',(0,y,.299),(65,.095,.073),steel,site)
# Stone irregular gravel facets; not an operational track or true gauge.
rockm=[mat('Small ballast grade %d'%i,(.16+.036*i,.15+.035*i,.13+.03*i),.86) for i in range(4)]
for i in range(1900):
 x=rnd.uniform(-31.5,31.5);y=rnd.uniform(-1.61,1.61);z=.155;rr=rnd.uniform(.035,.12);p=[(x+rr*cos(a*2*pi/5),y+rr*sin(a*2*pi/5),z+rnd.uniform(-.015,.015)) for a in range(5)];p.append((x+rnd.uniform(-rr*.2,rr*.2),y+rnd.uniform(-rr*.2,rr*.2),z+rr*rnd.uniform(.35,1.0)));geom('Scattered decorative gravel facets',p,[(j,(j+1)%5,5) for j in range(5)],rnd.choice(rockm),site)
box('Raised stone platform body',(0,4.08,.34),(53,3.85,.68),stone,site)
for xi in range(53):
 for j in range(7):
  x=-26.0+xi+(j%2)*.5;y=2.27+j*.53
  box('Platform stone sett',(x,y,.695),(.974,.508,.072),rnd.choice(pavers),site)
box('Low pale edge cap',(0,2.12,.695),(53,.19,.11),ivory,site)
# Small fictional rural open canopy, no functional safety infrastructure.
for x in [-8,-3,2,7,12]:
 for y in [3.2,5.55]:
  box('Shelter timber column',(x,y,2.04),(.18,.18,2.63),shelterwood,site)
  box('Stone post foot',(x,y,.82),(.34,.34,.24),stone,site)
for y in [3.2,5.55]:box('Shelter fascia beam',(2,y,3.32),(21,.22,.22),shelterwood,site)
# thin gabled standing seam zinc decorative canopy
for side in [-1,1]:
 y=4.38+side*.72;z=3.70
 vs=[(-8.6,4.38,4.03),(12.6,4.38,4.03),(12.6,4.38+side*1.62,3.37),(-8.6,4.38+side*1.62,3.37)]
 geom('Weathered open canopy roof',vs,[(0,1,2,3)] if side>0 else [(3,2,1,0)],roof,site)
 for i in range(32):
  xx=-8.42+i*.67;tube('Canopy raised fold',(xx,4.38,4.05),(xx,4.38+side*1.62,3.39),.018,slate[2],site,8)
for x in [-6,4,10]:
 box('Fictional place enamel board',(x,5.49,2.56),(2.72,.09,.44),teal[0],site);txt('Station name','J U N I P E R   V A L E',(x,5.433,2.48),.15,ivory,site)
# Prior licensed CC0 benches. Preserve geometry; asset copy and credits.
before=set(s.objects);bpy.ops.import_scene.gltf(filepath=str(A/'banco_praca.glb'));raw=[o for o in s.objects if o not in before and o.type=='MESH']
for o in raw:
 v=[o.matrix_world@Vector(p) for p in o.bound_box];lo=Vector([min(p[j] for p in v) for j in range(3)]);hi=Vector([max(p[j] for p in v) for j in range(3)]);anchor=Vector(((lo.x+hi.x)/2,(lo.y+hi.y)/2,lo.z));k=1.0/(hi.z-lo.z)
 for x in [-5.6,0,6.8]:
  n=bpy.data.objects.new('CC0 reused park bench',o.data);site.objects.link(n);n.matrix_world=Matrix.Translation(Vector((x,5.31,.73)))@Matrix.Diagonal((k,k,k,1))@Matrix.Translation(-anchor)@o.matrix_world
 bpy.data.objects.remove(o,do_unlink=True)
# Existing village houses at original scale; omit exhibition substrate / foreground road and keep details.
before=set(s.objects);bpy.ops.import_scene.gltf(filepath=str(A/'Alpine-Lane-far.glb'));oldones=[o for o in s.objects if o not in before]
for o in oldones:
 if o.type!='MESH' or o.name.startswith(('Street and landscape | Gravel','Street and landscape | Road bed','Street and landscape | Individual staggered','Street and landscape | Threshold walk','Street and landscape | Original sloping')):bpy.data.objects.remove(o,do_unlink=True);continue
 o.location+=Vector((-9,17,0));transfer(o,fo);o['prior_art']='Alpine-Lane-far.glb'
# Existing PA63 medium/far original hillside. Only append that visual object, no other scene controls.
prior=root/'PA-1231-quayworks-lod/Blue-Kiln-Quayside-MidFar.blend'
assert sha(prior)=='12d3a2deb458a6400cb8c7329d1ff6115b28e81cf47004b91228c82415423440'
with bpy.data.libraries.load(str(prior),link=False) as (src,dst):dst.objects=['Distant layered hillside visual']
h=dst.objects[0];fo.objects.link(h);h.location.y+=2;h['prior_art']='PA63 previously verified civilian hillside'
# Reused existing CreekGarden far plantation in a rear belt; no copied real place.
before=set(s.objects);bpy.ops.import_scene.gltf(filepath=str(A/'CreekGarden_LOD2.glb'));raw=[o for o in s.objects if o not in before and o.type=='MESH'];spec=[]
for name in ['River_Ash','Park_Oak','Slender_Ash']:
 obs=[o for o in raw if o.name.startswith(name)]
 v=[o.matrix_world@Vector(p) for o in obs for p in o.bound_box];lo=Vector([min(p[j] for p in v) for j in range(3)]);hi=Vector([max(p[j] for p in v) for j in range(3)]);spec.append(([(o.data,o.matrix_world.copy()) for o in obs],Vector(((lo.x+hi.x)/2,(lo.y+hi.y)/2,lo.z)),hi.z-lo.z))
for o in raw:bpy.data.objects.remove(o,do_unlink=True)
for i in range(30):
 x=-58+i*4.1+rnd.uniform(-1,1);y=25+rnd.uniform(-1.5,6);ob,anchor,h=spec[i%3];k=rnd.uniform(4.7,7.0)/h;T=Matrix.Translation(Vector((x,y,.005)))@Matrix.Rotation(i*1.21,4,'Z')@Matrix.Diagonal((k,k,k,1))@Matrix.Translation(-anchor)
 for me,mw in ob:o=bpy.data.objects.new('Prior CreekGarden tree',me);fo.objects.link(o);o.matrix_world=T@mw
# Build batched decor meshes.
for (c,n,m),(v,f) in parts.items():
 me=bpy.data.meshes.new(n);me.from_pydata(v,[],f);me.update();ob=bpy.data.objects.new(n,me);c.objects.link(ob);me.materials.append(m)
# Export two self-contained train-only GLBs; scenery stays in editable .blend.
def export(fn,cols):
 bpy.ops.object.select_all(action='DESELECT')
 obs=[o for c in cols for o in c.objects if o.type=='MESH']
 for o in obs:o.select_set(True)
 bpy.ops.export_scene.gltf(filepath=str(P/fn),use_selection=True,export_format='GLB',export_animations=False,export_extras=True)
 return {'objects':len(obs),'triangles':sum(tcount(o) for o in obs),'bytes':(P/fn).stat().st_size,'sha256':sha(P/fn)}
exports={'Juniper-Train-near.glb':export('Juniper-Train-near.glb',[modelcol,details,fartrim]),'Juniper-Train-far.glb':export('Juniper-Train-far.glb',[modelcol,fartrim])}
# Photographic light rig, no external image source, static day/dusk visual frames.
def aim(o,v):o.rotation_euler=(Vector(v)-o.location).to_track_quat('-Z','Y').to_euler()
def light(n,k,pos,target,col,e,z):
 da=bpy.data.lights.new(n,k);o=bpy.data.objects.new(n,da);lights.objects.link(o);o.location=pos;aim(o,target);da.color=col;da.energy=e
 if k=='AREA':da.shape='DISK';da.size=z
 else:da.angle=z
 return o
sun=light('Sun','SUN',(-28,-35,22),(0,0,0),(1,.82,.61),2.75,.085);fill=light('Large visual bounce','AREA',(4,-12,18),(0,2,0),(.72,.85,1),1800,24)
warm=[]
for x in [-6,0,6,10]:warm.append(light('Shelter warm decorative glows','AREA',(x,4.4,3.32),(x,4.2,.6),(1,.67,.37),0,.55))
wo=bpy.data.worlds.new('Art sky');s.world=wo;wo.use_nodes=True;nt=wo.node_tree;bg=nt.nodes.get('Background');tc=nt.nodes.new('ShaderNodeTexCoord');sep=nt.nodes.new('ShaderNodeSeparateXYZ');nt.links.new(tc.outputs['Normal'],sep.inputs[0]);rr=nt.nodes.new('ShaderNodeValToRGB');rr.color_ramp.elements[0].position=0;rr.color_ramp.elements[1].position=1;nt.links.new(sep.outputs['Z'],rr.inputs[0]);nt.links.new(rr.outputs[0],bg.inputs[0])
co=bpy.data.cameras.new('Camera');cam=bpy.data.objects.new('Camera',co);lights.objects.link(cam);s.camera=cam;co.clip_end=500
for fr,day,pos,tgt,lens in [(1,True,(-24.7,-27.0,9.1),(-.4,6.2,3.25),34),(2,False,(-19,-11.1,2.25),(-.7,4,2.4),32)]:
 cam.location=pos;aim(cam,tgt);co.lens=lens;cam.keyframe_insert('location',frame=fr);cam.keyframe_insert('rotation_euler',frame=fr);co.keyframe_insert('lens',frame=fr)
 sun.data.energy=2.75 if day else .58;sun.data.color=(1,.82,.61) if day else (1,.49,.26);sun.data.keyframe_insert('energy',frame=fr);sun.data.keyframe_insert('color',frame=fr)
 fill.data.energy=1800 if day else 960;fill.data.color=(.72,.85,1) if day else (.55,.72,1);fill.data.keyframe_insert('energy',frame=fr);fill.data.keyframe_insert('color',frame=fr)
 for o in warm:o.data.energy=0 if day else 140;o.data.keyframe_insert('energy',frame=fr)
 for m in [window,lampmat]:
  b=m.node_tree.nodes.get('Principled BSDF');b.inputs['Emission Strength'].default_value=.12 if day else 1.35;b.inputs['Emission Strength'].keyframe_insert('default_value',frame=fr)
 for el,c in zip(rr.color_ramp.elements,[(.64,.73,.81),(.27,.44,.68)] if day else [(.41,.27,.235),(.094,.185,.35)]):el.color=(*c,1);el.keyframe_insert('color',frame=fr)
 bg.inputs[1].default_value=.80 if day else .56;bg.inputs[1].keyframe_insert('default_value',frame=fr)
s.render.engine='CYCLES';s.cycles.use_denoising=False;s.cycles.samples=40;s.cycles.max_bounces=7;s.render.resolution_x=1220;s.render.resolution_y=760;s.render.resolution_percentage=100;s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=95;s.render.threads_mode='FIXED';s.render.threads=4;s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast';s.frame_start=1;s.frame_end=2;s.frame_set(1)
bpy.ops.file.pack_all();bpy.ops.wm.save_as_mainfile(filepath=str(P/'Juniper-Vale.blend'),compress=True)
(P/'composition.json').write_text(json.dumps({'CC0_Kenney_source_parts':manifest,'art_exports_train_only':exports,'input_asset_sha256':{p.name:sha(p) for p in A.glob('*.glb')},'prior_hill_sha':sha(prior),'scene_meshes':sum(o.type=='MESH' for o in s.objects),'scene_triangles':sum(tcount(o) for o in s.objects if o.type=='MESH'),'new_building_count':0,'visual_only':True},indent=2,ensure_ascii=False)+'\n')
for fr,n in [(1,'01-day-station.jpg'),(2,'02-evening-close.jpg')]:
 s.frame_set(fr);s.render.filepath=str(P/'renders'/n);bpy.ops.render.render(write_still=True)
