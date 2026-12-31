import bpy, math, random, pathlib,json,hashlib,struct
from mathutils import Matrix,Vector
from math import sin,cos,pi
p=pathlib.Path(__file__).resolve().parent;O=p/'pack';sc=bpy.context.scene;ART=bpy.data.collections['Woodland walk – composition']
# Only change far continuation and background placement. No change to main walking trail or near tree meshes.
def C(y):return .86*sin((y+3)*.43)+.30*sin(y*.89)
def dist(x,y):return abs(x-C(y))
def W(y):return 1.1+.14*sin(.87*y)+.11*cos(.43*y+.6)
def h(x,y):return .056*sin(x*.68+y*.49)+.037*sin(y*.93)+.023*sin(x*1.87+y*.61)*max(.02,min(1,(dist(x,y)-.7)*2.3))+.025*max(0,min(1,(dist(x,y)-W(y))*.5))
def extra_h(x,y):return h(x,y)+max(0,y-18)*.062+.25*max(0,abs(x)-10)/13*sin(.15*y+.22*x)-.028
def smooth(x):x=max(0,min(1,x));return x*x*(3-2*x)
def delta(x,y):
 # Layers of a broad irregular green-brown rise only outside the principal trail.
 # Avoid sharp edges and preserve main patch boundary exactly.
 d0=smooth((y-18)/10.7)*(2.8+.45*sin(.18*x+.7)+.23*cos(.3*x+.19*y))
 d1=smooth((abs(x)-10.4)/13)*(1.35+.46*sin(y*.29+.6*x))
 return d0+d1
def raised(x,y):return extra_h(x,y)+delta(x,y)
def stats():
 obs=[o for o in ART.objects if o.type=='MESH'];meshes=set(o.data for o in obs)
 for m in meshes:m.calc_loop_triangles()
 return {'scene_mesh_objects':len(obs),'unique_mesh_data':len(meshes),'world_instance_triangles':sum(len(o.data.loop_triangles) for o in obs)}
def fingerprint(o):
 # Capture exact vertex coordinates, loops/materials and transform (near mesh baseline only).
 d=o.data;buf=bytearray()
 for v in d.vertices:buf.extend(struct.pack('<3f',*v.co))
 for l in d.loops:buf.extend(struct.pack('<I',l.vertex_index))
 for t in o.matrix_world:buf.extend(struct.pack('<4f',*t))
 return hashlib.sha256(buf).hexdigest()
main=[o for o in ART.objects if not o.name.startswith(('Rolling forest horizon','Far Canopy','Understory coppice')) and o.type=='MESH'];finger={o.name:fingerprint(o) for o in main}
before=stats()
far=bpy.data.objects['Rolling forest horizon continuation']
for v in far.data.vertices:
 x,y,z=v.co;v.co.z=z+delta(x,y)
far.data.update()
# Shift existing far instance groups by their approximate root position; maintain branches/leaves paired.
groups={}
for o in ART.objects:
 if o.name.startswith(('Far Canopy','Understory coppice')):
  k=o.name.rsplit(' ',1)[0];groups.setdefault(k,[]).append(o)
for group in groups.values():
 pts=[o.matrix_world@Vector(v) for o in group for v in o.bound_box]
 x=(min(q.x for q in pts)+max(q.x for q in pts))*.5;y=(min(q.y for q in pts)+max(q.y for q in pts))*.5
 dz=delta(x,y)
 for o in group:o.location.z+=dz
roots={9:(-7.1,14),10:(-3.3,16.4),11:(1.9,16.8)}
assets={}
for i,(x,y) in roots.items():
 arr=[o for o in ART.objects if o.name.startswith(f'Tree {i:02} /')];assets[i]=(arr,Vector((x,y,h(x,y)-.015)))
r=random.Random(8822)
def place(i,x,y,scale,angle,shrub,label):
 olds,root=assets[i];T=Matrix.Translation((x,y,raised(x,y)))@Matrix.Rotation(angle,4,'Z')@Matrix.Diagonal((scale,scale,scale,1))@Matrix.Translation(-root)
 if shrub:
  # Reuse low-detail crowns only, lower to a naturally ground-hugging understory
  # layer. This is distant scenic dressing, not new tree assets.
  o=next(o for o in olds if 'foliage' in o.name)
  world=T@o.matrix_world;lo=min((world@Vector(b)).z for b in o.bound_box)
  T=Matrix.Translation((0,0,raised(x,y)+.05-lo))@T;olds=[o]
 for o in olds:
  new=o.copy();ART.objects.link(new);new.name=label+(' branches' if 'boughs' in o.name else ' shared crown');new.matrix_world=T@o.matrix_world
# High canopy a second layer behind the initial path. Space jittered, no new mesh data.
for row,y in enumerate([24.8,34.3]):
 for j in range(10):
  x=-22+4.7*j+r.uniform(-1.25,1.25);yy=y+r.uniform(-1.4,1.4)
  place(r.choice([9,10,11]),x,yy,r.uniform(.86,1.25),r.uniform(-pi,pi),False,f'PA26v2 tall backdrop {row:02}-{j:02}')
# Low uneven crowns form soft depth, not a straight green wall; dense near the far turn and gaps.
for row,y in enumerate([19.2,23.9,28.3,34.5]):
 for j in range(12):
  x=-20+3.8*j+r.uniform(-.9,.9);yy=y+r.uniform(-1.4,1.4)
  place(r.choice([9,10,11]),x,yy,r.uniform(.26,.48),r.uniform(-pi,pi),True,f'PA26v2 thicket {row:02}-{j:02}')
# Side ridges screen oblique horizon seen from unchanged camera.
for side in [-1,1]:
 for j in range(8):
  x=side*(12.4+r.uniform(1.4,7));yy=6.8+j*4.0+r.uniform(-.8,.8)
  place(r.choice([9,10,11]),x,yy,r.uniform(.28,.49),r.uniform(-pi,pi),True,f'PA26v2 side brush {side:+}-{j:02}')
after=stats();same={o.name:(finger[o.name]==fingerprint(o)) for o in main}
assert all(same.values())
sc.cycles.samples=80;sc.cycles.use_adaptive_sampling=True;sc.cycles.adaptive_threshold=.032;sc.cycles.adaptive_min_samples=20;sc.cycles.use_denoising=False;sc.render.threads_mode='FIXED';sc.render.threads=4
sc.render.resolution_percentage=100
camera=sc.camera
obj={'before':before,'after':after,'unchanged_main_meshes':len(same),'unchanged_mesh_geometry_and_transform':all(same.values()),'render':{'engine':sc.render.engine,'samples_max':sc.cycles.samples,'adaptive_min_samples':sc.cycles.adaptive_min_samples,'threshold':sc.cycles.adaptive_threshold,'denoising':False,'resolution':[sc.render.resolution_x,sc.render.resolution_y],'camera_world_matrix':[list(r) for r in camera.matrix_world],'camera_mm':camera.data.lens,'threads':4},'near_fingerprints':finger}
(O/'delta.json').write_text(json.dumps(obj,indent=2))
bpy.ops.file.pack_all();bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(O/'Woodpath-review2.blend'),compress=True)
# Same day camera and lights as PA-26 final deliverable.
sc.render.image_settings.file_format='JPEG';sc.render.image_settings.quality=92;sc.render.filepath=str(O/'02-after-same-camera.jpg');bpy.ops.render.render(write_still=True)
