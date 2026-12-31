import bpy,math,random,json
from mathutils import Vector,Matrix
from math import sin,cos,pi
from pathlib import Path
P=Path(__file__).resolve().parent
random.seed(2579);bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
sc=bpy.context.scene
def mat(name,col,rough=.66,metal=0,em=0):
 m=bpy.data.materials.new(name);m.use_nodes=True;m.diffuse_color=(*col,1)
 n=m.node_tree.nodes.get('Principled BSDF');n.inputs['Base Color'].default_value=(*col,1);n.inputs['Roughness'].default_value=rough;n.inputs['Metallic'].default_value=metal
 if em:n.inputs['Emission Color'].default_value=(*col,1);n.inputs['Emission Strength'].default_value=em
 return m
def img_mat(name,img,rough,metal=0):
 m=mat(name,(.3,.3,.3),rough,metal);nt=m.node_tree;n=nt.nodes.new('ShaderNodeTexImage');n.image=img;nt.links.new(n.outputs['Color'],nt.nodes.get('Principled BSDF').inputs['Base Color']);return m
def coll(name):
 c=bpy.data.collections.new(name);sc.collection.children.link(c);return c
def transfer(o,c):
 for oc in list(o.users_collection):oc.objects.unlink(o)
 c.objects.link(o)
manifest=[]
def importasset(name,file,loc,exclude):
 c=coll(name);before=set(sc.objects);bpy.ops.import_scene.gltf(filepath=str(P/'sources'/file));obs=[o for o in sc.objects if o not in before];removed=[]
 for o in obs:
  if o.type=='MESH' and any(o.name.startswith(s) for s in exclude):
   removed.append(o.name);bpy.data.objects.remove(o,do_unlink=True);continue
  if not o.parent:o.location+=Vector(loc)
  transfer(o,c)
  o['prior_art_asset']=name
 manifest.append({'source':file,'translate_game_art_units':loc,'cropped_scene_only_mesh_names':removed})
 return c
# Preserve scale and model faces of the three previously delivered assets. Remove separate diorama floor plates.
market=importasset('Tideline / pre-existing','Tideline.glb',(-17,.35,-.03),('Quay dressed stone foundation','Individually jointed paving','Stone quay edge','Quiet tidal foreground','Tidal glints','Turned mooring posts','Bollard heads','Foot bolts'))
north=importasset('NorthFold / pre-existing','NorthFold-LOD0.glb',(8.55,4.20,.02),('LOD0 / Yard apron',))
arc=importasset('Arcstep / pre-existing','Arcstep-Far.glb',(15,142,-.02),('P01 city block','P02 public pavements','Stone seating rim','Planter bed'))
# Ground materials, including the already embedded original masonry/asphalt surface image where available.
imgs={i.name:i for i in bpy.data.images}
asphalt=next((m for m in bpy.data.materials if m.name.startswith('Damp aggregate')),None) or mat('Damp grey street',(.155,.171,.17),.52)
stones=[mat('Fine-grain paving '+str(i),(.365+i*.012,.354+i*.013,.32+i*.012),.81) for i in range(6)]
curb=mat('Honed granite curb',(.48,.47,.42),.78);seam=mat('Sand grout',(.16,.162,.151),.82);earth=mat('Promenade planters soil',(.19,.143,.092),.88);terr=mat('Warm-grey planter stone',(.31,.34,.34),.79);wood=mat('Iroko furniture',(.39,.23,.105),.68);brun=mat('Weathered iron',(.043,.10,.103),.4,.44);bronze=mat('Polished iron cap',(.29,.32,.31),.38,.58);mark=mat('Weathered road paint',(.71,.74,.67),.75); water=mat('Calm blue slate water',(.059,.15,.16),.21,.52); glint=mat('Surface current glints',(.13,.25,.25),.36,.39);leaves=[mat('Tree foliage '+str(i),(.08+i*.022,.165+i*.022,.10+i*.008),.86) for i in range(7)]
bark=mat('Tree bark',(.16,.117,.073),.91);green=mat('Low background meadow',(.16,.24,.15),.94);lampglass=mat('Porcelain globe',(.98,.68,.37),.26,0,2.0)
# Shared art ground: one continuous pedestrian plaza, a light civilian street, and a narrow visible water ribbon.
batch={};section='Shared walkway'
def add(n,vs,fs,m):
 key=(section,n,m.name);pv,pf=batch.setdefault(key,([],[]));k=len(pv);pv.extend(vs);pf.extend([tuple(i+k for i in f) for f in fs])
def box(n,xyz,s,m):
 x,y,z=xyz;a,b,c=[i/2 for i in s];vs=[(x+i*a,y+j*b,z+k*c) for k in(-1,1) for j in(-1,1) for i in(-1,1)];add(n,vs,[(0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),(0,4,6,2),(1,3,7,5)],m)
def tube(n,p,q,r0,r1,m,N=8):
 p,q=Vector(p),Vector(q);d=(q-p).normalized();a=d.cross(Vector((0,0,1)))
 if a.length<.01:a=d.cross(Vector((1,0,0)))
 a.normalize();b=d.cross(a)
 vs=[tuple(cent+rad*(cos(2*pi*j/N)*a+sin(2*pi*j/N)*b)) for (cent,rad) in [(p,r0),(q,r1)] for j in range(N)]
 fs=[tuple(range(N-1,-1,-1)),tuple(range(N,2*N))]+[(i,(i+1)%N,N+(i+1)%N,N+i) for i in range(N)]
 add(n,vs,fs,m)
def slab(n,x0,x1,y0,y1,z,mat):
 add(n,[(x0,y0,z),(x1,y0,z),(x1,y1,z),(x0,y1,z)],[(0,1,2,3)],mat)
# Immerse all façades in a continuous plane; no overlays where previously independent dais blocks were removed.
box('Subgrade continuity',(0,185,-.275),(470,402,.43),seam)
slab('Rear scenic lawn',-233,233,8,384,-.055,green)
slab('Continuous plaza base',-44,44,-16.2,8,-.054,asphalt)
slab('Street wearing surface',-54,54,-12.57,-7.35,-.048,asphalt)
for y0,y1 in [(-15.96,-12.59),(-7.25,8)]:
 for ir in range(math.ceil((y1-y0)/.45)):
  ya=y0+ir*.45;yb=min(ya+.437,y1)
  if yb<=ya+.025:break
  for ix in range(92):
   xa=max(-41,-41+ix*.9+(0.45 if ir%2 else 0));xb=min(41,xa+.889)
   if xb-xa<.02:continue
   # Paver top is at z=.02, exactly at Tideline's prior base and below NorthFold's steps.
   box('Running-bond paving',((xa+xb)/2,(ya+yb)/2,-.016),(xb-xa,yb-ya,.073),random.choice(stones))
for y in [-12.61,-7.27,-16.04]:
 for j in range(103):
  x=-40.8+j*.80;box('Beveled-look granite edging',(x,y,-.011),(.787,.15,.22 if y==-16.04 else .065),curb)
# Single unobtrusive white dotted seam gives road scale; no transport network or traffic system.
for x in range(-40,42,4):
 box('Paint dash',(x,-9.95,-.041),(1.58,.095,.009),mark)
for y in [-12.39,-7.49]:
 slab('Road-edge grit strip',-45,45,y-.045,y+.045,-.041,terr)
# Tiny water ribbon for visual framing only, not docking or real surroundings.
section='Seafront visual strip'
box('Decorative seawall fascia',(0,-16.24,-.50),(82,.38,1.05),terr)
slab('Calm water strip',-110,110,-82,-16.445,-.65,water)
for i in range(180):
 x=random.uniform(-44,44);y=random.uniform(-33,-16.6);s=random.uniform(.13,1.30)
 add('Sparse low surface glints',[(x-s,y,-.648),(x,y+.017,-.648),(x+s,y,-.648),(x+.05,y-.01,-.648)],[(0,1,2,3)],glint)
# Decorative trees and planters on the shared open space. Original abstract species, no plant kit reused.
section='Planting and street furniture'
def canopy(n,x,y,z,ax,ay,az,m):
 N=12;K=6;vs=[(x+ax*sin(pi*j/K)*cos(k*2*pi/N)*(random.uniform(.88,1.09)),y+ay*sin(pi*j/K)*sin(k*2*pi/N)*(random.uniform(.88,1.09)),z+az*cos(pi*j/K)) for j in range(K+1) for k in range(N)]
 fs=[(j*N+k,j*N+(k+1)%N,(j+1)*N+(k+1)%N,(j+1)*N+k) for j in range(K) for k in range(N)];add(n,vs,fs,m)
# Existing CreekGarden mid LOD branch-card trees, their MIT/CC0 source credits included.
before=set(sc.objects);bpy.ops.import_scene.gltf(filepath=str(P/'sources/CreekGarden_LOD1.glb'));tree_src=[o for o in sc.objects if o not in before];species=[]
for prefix in ['River_Ash','Park_Oak','Slender_Ash']:
 obs=[o for o in tree_src if o.name.startswith(prefix) and o.type=='MESH']
 pts=[o.matrix_world@v.co for o in obs for v in o.data.vertices];anchor=Vector(((min(v.x for v in pts)+max(v.x for v in pts))/2,(min(v.y for v in pts)+max(v.y for v in pts))/2,min(v.z for v in pts)))
 H=max(v.z for v in pts)-anchor.z
 species.append(([(o.data,o.matrix_world.copy(),o.name) for o in obs],anchor,H))
for o in tree_src:bpy.data.objects.remove(o,do_unlink=True)
trees_collection=coll('Existing CreekGarden foliage');tree_index=0
def tree(x,y,s=1):
 global tree_index
 source,anchor,H=species[tree_index%3]
 scale=5.4*s/H;R=Matrix.Rotation(tree_index*1.25,4,'Z');T=Matrix.Translation(Vector((x,y,.075)))@R@Matrix.Diagonal((scale,scale,scale,1))@Matrix.Translation(-anchor)
 for me,mw,name in source:
  o=bpy.data.objects.new('CreekGarden reuse / '+name,me);trees_collection.objects.link(o);o.matrix_world=T@mw;o['prior_art_asset']='CreekGarden LOD1'
 tree_index+=1
 box('Tree setting',(x,y,.045),(2.4*s,2.05*s,.12),earth)
 for a in [-1,1]:
  box('Planter long lip',(x,y+a*1.06*s,.10),(2.52*s,.14,.21),terr);box('Planter end lip',(x+a*1.22*s,y,.10),(.14,2.02*s,.21),terr)
def bench(x,y):
 for t in [-.81,.81]:
  tube('Bench cast feet',(x+t,y-.18,.03),(x+t,y-.18,.54),.05,.045,brun);tube('Bench back posts',(x+t,y+.18,.03),(x+t,y+.21,.96),.055,.045,brun)
 for t in range(6):box('Bench teak seat planks',(x,y-.245+t*.090,.45),(1.9,.08,.052),wood)
 for t in range(3):box('Bench teak back planks',(x,y+.244,.68+t*.099),(1.9,.055,.088),wood)
def pole(x,y):
 tube('Street light tapered shaft',(x,y,.045),(x,y,3.6),.085,.059,brun,12);tube('Lantern arm',(x,y,3.47),(x,y-.49,3.47),.035,.032,brun,8);tube('Lantern drop',(x,y-.49,3.47),(x,y-.49,3.31),.033,.040,brun,8)
 canopy('Street lamp globe',x,y-.49,3.28,.15,.15,.20,lampglass);tube('Lantern hood',(x,y-.49,3.46),(x,y-.49,3.53),.235,.11,bronze,12)
for x,y,s in [(-26.5,-4.85,.95),(-7.9,-4.90,1.03),(23.0,-4.2,.88),(-28.5,6.8,1.2),(-13,11.1,1.16),(14,15,1.25),(24.5,10,1.12),(-30,18,1.35),(-6.5,19.5,1.18),(31.0,32,1.42),(15,29,1.08),(-22,31,1.6)]:tree(x,y,s)
for x,y in [(-12.5,-5.8),(16.9,-5.65),(1.7,-14.65),(-20.9,-14.65)]:bench(x,y)
for x in [-31.5,-13.7,3.3,21.0,34.6]:pole(x,-13.7)
# Geometry batches with planar UV, preserving distinct material, scene collection labels and source objects.
for (grp,n,mname),(vs,fs) in batch.items():
 c=bpy.data.collections.get(grp) or coll(grp)
 m=bpy.data.materials[mname];mesh=bpy.data.meshes.new(n);mesh.from_pydata(vs,[],fs);mesh.update();o=bpy.data.objects.new(n,mesh);c.objects.link(o);o.data.materials.append(m)
 if m==asphalt:
  uv=mesh.uv_layers.new(name='Aggregate repeat')
  for i,loop in enumerate(mesh.loops):co=mesh.vertices[loop.vertex_index].co;uv.data[i].uv=(co.x/5.4,co.y/5.4)
 # Smooth shaded masses with detailed individual tuft color variation
 if n.startswith(('Crown','Tree crown','Street lamp globe')):
  for poly in mesh.polygons:poly.use_smooth=True
# Create compact GLB before adding photographic elements.
bpy.ops.object.select_all(action='SELECT');bpy.ops.export_scene.gltf(filepath=str(P/'Harbour-View.glb'),export_format='GLB',use_selection=True,export_extras=True,export_animations=False,export_texcoords=True)
(P/'assembly.json').write_text(json.dumps(manifest,indent=2)+'\n')
# Rendering only: background illumination, camera and physical evening fixtures; no lamps added to final GLB.
def aim(o,p):o.rotation_euler=(Vector(p)-o.location).to_track_quat('-Z','Y').to_euler()
def light(n,kind,loc,p,col,en,size):
 da=bpy.data.lights.new(n,kind);o=bpy.data.objects.new(n,da);sc.collection.objects.link(o);o.location=loc;aim(o,p);da.energy=en;da.color=col
 if kind=='AREA':da.shape='DISK';da.size=size
 else:da.angle=size
 return o
sun=light('Sun after showers','SUN',(-18,-39,26),(0,0,0),(1,.80,.62),3.0,.10)
fill=light('Sky soft reflection','AREA',(6,-17,23),(0,0,0),(.57,.72,.91),2400,27)
world=bpy.data.worlds.new('Cloudy coastal daylight');sc.world=world;world.use_nodes=True;bg=world.node_tree.nodes.get('Background');bg.inputs[0].default_value=(.52,.65,.74,1);bg.inputs[1].default_value=.62
cam=bpy.data.cameras.new('Pedestrian viewfinder');co=bpy.data.objects.new('Camera',cam);sc.collection.objects.link(co);sc.camera=co
sc.render.engine='CYCLES';sc.cycles.samples=30;sc.cycles.use_denoising=False;sc.render.resolution_x=1360;sc.render.resolution_y=820;sc.render.resolution_percentage=100;sc.render.image_settings.file_format='JPEG';sc.render.image_settings.quality=94;sc.render.threads_mode='FIXED';sc.render.threads=4;sc.view_settings.view_transform='AgX'
cam.type='PERSP';cam.lens=35;co.location=(-29,-52,20);aim(co,(0,18,10.5))
sc.render.filepath=str(P/'01-Day-panorama.jpg');bpy.ops.wm.save_as_mainfile(filepath=str(P/'Harbour-View.blend'),compress=True);bpy.ops.render.render(write_still=True)
# Near view across the pedestrian street with meaningful front facade scale and continuous walkway.
cam.lens=30;co.location=(-7.2,-15.0,2.20);aim(co,(-15,-1.0,2.99));sc.render.resolution_x=1300;sc.render.resolution_y=790;sc.render.filepath=str(P/'03-Market-corner.jpg');bpy.ops.render.render(write_still=True)
# Sunset panorama from the same camera coordinates, lights only and no geometry change.
cam.lens=35;co.location=(-29,-52,20);aim(co,(0,18,10.5));sun.data.energy=.72;sun.data.color=(1,.49,.22);aim(sun,(9,10,0));bg.inputs[0].default_value=(.24,.36,.62,1);bg.inputs[1].default_value=.32;fill.data.energy=280;fill.data.color=(.45,.64,1)
for x in [-21.7,-17,-12.3]:light('Market after closing','AREA',(x,-2.34,2.95),(x,-4.5,.1),(1,.52,.22),78,1.30)
for x in [.0,8.5,17.1]:light('Warm doorway glow','AREA',(x,-.25,4.22),(x,-4.1,.1),(1,.56,.24),140,2.0)
for x in [-31.5,-13.7,3.3,21.0,34.6]:light('Promenade lantern glow','AREA',(x,-14.19,3.14),(x,-14.19,-1),(1,.58,.28),42, .25)
sc.render.resolution_x=1360;sc.render.resolution_y=820;sc.render.filepath=str(P/'02-Evening-panorama.jpg');bpy.ops.render.render(write_still=True)
