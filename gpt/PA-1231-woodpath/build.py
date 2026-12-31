import bpy, bmesh, pathlib, math, random, json
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
from math import sin,cos,pi
P=pathlib.Path(__file__).resolve().parent;OUT=P/'pack'; BASE=P.parent
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
def coll(name):
 c=bpy.data.collections.new(name);sc.collection.children.link(c);return c
ART=coll("Woodland walk – composition");STAGE=coll("Day and dusk – presentation only")
def import_glb(p):
 before=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=str(p));return [o for o in bpy.data.objects if o not in before and o.type=='MESH']
def C(y):return .86*sin((y+3)*.43)+.30*sin(y*.89)
def dist(x,y):return abs(x-C(y))
def W(y):return 1.1+.14*sin(.87*y)+.11*cos(.43*y+.6)
def h(x,y):return .056*sin(x*.68+y*.49)+.037*sin(y*.93)+.023*sin(x*1.87+y*.61)*max(.02,min(1,(dist(x,y)-.7)*2.3))+.025*max(0,min(1,(dist(x,y)-W(y))*.5))
def mat(n,c):
 m=bpy.data.materials.new(n);m.use_nodes=True;b=m.node_tree.nodes.get('Principled BSDF');b.inputs['Base Color'].default_value=(*c,1);b.inputs['Roughness'].default_value=.88;return m
soil=mat('Graded footpath, existing forest floor A',(.29,.21,.10))
for name,prop in [('walkpath-color','Base Color'),('walkpath-normal','Normal'),('walkpath-rough','Roughness')]:
 nd=soil.node_tree.nodes;lk=soil.node_tree.links;im=nd.new('ShaderNodeTexImage');im.image=bpy.data.images.load(str(P/'src'/(name+'.jpg')));im.image.colorspace_settings.name='sRGB' if prop=='Base Color' else 'Non-Color'
 if prop=='Normal':
  nm=nd.new('ShaderNodeNormalMap');nm.inputs['Strength'].default_value=.68;lk.new(im.outputs[0],nm.inputs['Color']);lk.new(nm.outputs[0],nd.get('Principled BSDF').inputs[prop])
 else:lk.new(im.outputs[0],nd.get('Principled BSDF').inputs[prop])
def mesh(name,v,f,mat):
 m=bpy.data.meshes.new(name);m.from_pydata(v,[],f);m.update();o=bpy.data.objects.new(name,m);ART.objects.link(o)
 if mat:m.materials.append(mat)
 return o
nx,ny=144,187;v=[];faces=[]
for a in range(nx+1):
 for b in range(ny+1):
  x=-10+20*a/nx;y=-8+26*b/ny;v.append((x,y,h(x,y)))
for a in range(nx):
 for b in range(ny):
  k=a*(ny+1)+b;faces.append((k,k+ny+1,k+ny+2,k+1))
o=mesh('Seamless sloping soil with soft footpath margins',v,faces,soil);uv=o.data.uv_layers.new();uv.data.foreach_set('uv',[a for l in o.data.loops for a in ((v[l.vertex_index][0]+10)/20,(v[l.vertex_index][1]+8)/26)])
for f in o.data.polygons:f.use_smooth=True
tree_src={}
tree_path=BASE/'PA-1231-greenery'/'pack'
for lod in [0,1,2]:
 tree_src[lod]=import_glb(tree_path/f'CreekGarden_LOD{lod}.glb')
tree_specs=[('Park_Oak',0,-3.25,-2.35,1.30,.30),('River_Ash',0,3.15,.05,1.17,2.24),('Slender_Ash',0,-3.48,3.8,1.10,4.12),
 ('River_Ash',1,-6.65,3.20,1.21,2.11),('Park_Oak',1,5.95,5.2,1.17,-1.2),('Slender_Ash',1,2.92,8.8,1.06,1.57),('River_Ash',1,-3.96,10.7,1.20,3.1),('Park_Oak',1,5.34,13.1,1.15,3.2),
 ('Park_Oak',2,-7.1,14,1.20,1.6),('River_Ash',2,-3.3,16.4,1.1,-.3),('Slender_Ash',2,1.9,16.8,1.17,-.9),('Park_Oak',2,6.9,17.2,1.27,2.9),('River_Ash',2,-8.0,9.4,1.25,.6),('Slender_Ash',2,8.4,1.7,1.03,5.3),('River_Ash',2,8.5,10.2,1.24,1.2)]
pivots={'Park_Oak':(.2,.7,.12),'River_Ash':(-4.6,.18,.12),'Slender_Ash':(4.35,.05,.12)}
for idx,(typ,lod,x,y,s,ang) in enumerate(tree_specs):
 T=Matrix.Translation((x,y,h(x,y)-.015))@Matrix.Rotation(ang,4,'Z')@Matrix.Diagonal((s,s,s,1))@Matrix.Translation(-Vector(pivots[typ]))
 for src in tree_src[lod]:
  if src.name.startswith(typ+'__'):
   obj=src.copy();ART.objects.link(obj);obj.name=f'Tree {idx+1:02} / {typ} / '+('boughs' if '__limbs' in src.name else 'foliage');obj.matrix_world=T@src.matrix_world
# remove staging source objects but retain shared meshes where reused
for arr in tree_src.values():
 for src in arr:bpy.data.objects.remove(src,do_unlink=True)
# Forest floor assets read directly from verified exports. Same mesh geometry and UVs, conformed to the contiguous ground.
flr_path=BASE/'PA-1231-forestfloor-v2'/'pack';r=random.Random(261231)
sources={}
for lod in [0,1]:
 arr=import_glb(flr_path/f'UnderBeech-LOD{lod}.glb');ground=next(o for o in arr if o.name.startswith('Continuous relief'))
 v=[ground.matrix_world@v.co for v in ground.data.vertices];f=[tuple(p.vertices) for p in ground.data.polygons];tree=BVHTree.FromPolygons(v,f)
 sources[lod]=(arr,ground,tree)
def add_debris(lod,x,y,s,ang,num):
 arr,oldg,bvh=sources[lod];T=Matrix.Translation((x,y,0))@Matrix.Rotation(ang,4,'Z')@Matrix.Diagonal((s,s,s,1))
 for src in arr:
  if src is oldg or src.name.startswith('Raised midribs') or src.name.startswith('Ground hugging'):continue
  dst=src.copy();dst.data=src.data.copy();ART.objects.link(dst);dst.name=f'Woodland litter {num:02} – {src.name.split(".")[0]}';dst.matrix_world=Matrix.Identity(4)
  for vertex in dst.data.vertices:
   p=src.matrix_world@vertex.co;hit,_n,_i,_d=bvh.ray_cast(Vector((p.x,p.y,1)),Vector((0,0,-1)),2);rel=p.z-(hit.z if hit is not None else 0)
   q=T@p;vertex.co=(q.x,q.y,h(q.x,q.y)+rel*s)
  b=bmesh.new();b.from_mesh(dst.data);b.verts.ensure_lookup_table();bad=[]
  # Trim decorative debris at broader soft margins; leave occasional stray leaves on the trail edge.
  for f in b.faces:
   m=f.calc_center_median();d=dist(m.x,m.y);edge=W(m.y)-.42+.15*sin(m.x*13+m.y*8)
   if d<edge or abs(m.x)>9.8 or m.y>17.8 or m.y<-7.8:bad.append(f)
  if bad:bmesh.ops.delete(b,geom=bad,context='FACES')
  loose=[v for v in b.verts if not v.link_faces]
  if loose:bmesh.ops.delete(b,geom=loose,context='VERTS')
  b.to_mesh(dst.data);b.free();dst.data.update()
  if not len(dst.data.polygons):bpy.data.objects.remove(dst,do_unlink=True)
# Mix close and reduced distant patches, no duplicate source ground rectangles.
patches=[(0,-2.55,-3.4,.93,.16),(0,2.79,-2.13,.9,2.76),(0,-2.9,.07,.86,-.42)]
patches+=[(1,x,y,.82+r.uniform(0,.32),r.uniform(-pi,pi)) for x,y in [(-2.8,2.6),(2.75,.38),(3.45,3),(-3,5.4),(3.2,6.3),(-2.8,8.3),(2.9,9.2),(-3.4,11.4),(3.2,12),(-1.8,14.2),(2.7,15.4),(-5.9,-1.4),(5.7,-2.6)]]
for i,p in enumerate(patches):add_debris(*p,i)
for arr,_g,_tree in sources.values():
 for x in arr:bpy.data.objects.remove(x,do_unlink=True)
# Original supporting grass and fern silhouettes, sporadic along forest margins, not an added catalogue asset.
gm=[mat(f'Understorey / grass shade {i}',c) for i,c in enumerate([(.078,.125,.026),(.115,.163,.032),(.06,.105,.023),(.135,.175,.044),(.043,.075,.02)])]
verts=[];faces=[];mids=[]
def poly(points,mi):
 i=len(verts);verts.extend(points);faces.append(tuple(range(i,i+len(points))));mids.append(mi)
for i in range(240):
 y=r.uniform(-6.5,15.8);side=r.choice([-1,1]);x=C(y)+side*(W(y)+r.choices([r.uniform(.12,.7),r.uniform(.65,2.3),r.uniform(2.2,5.6)],[.30,.5,.2])[0])
 if abs(x)>9.:continue
 rad=r.uniform(.035,.17);H=r.uniform(.09,.31);zz=h(x,y)
 for j in range(r.randint(7,15)):
  ang=r.uniform(-pi,pi);D=Vector((cos(ang),sin(ang),0));S=Vector((-sin(ang),cos(ang),0));B=Vector((x,y,zz))+D*r.uniform(.002,rad*.25);reach=rad*r.uniform(.4,1.9);height=H*r.uniform(.44,1.20);wd=r.uniform(.005,.013);P0=B;P1=B+D*reach*.26+Vector((0,0,height*.68));P2=B+D*reach*.77+Vector((0,0,height));P3=B+D*reach*1.30+Vector((0,0,height*.63));mi=r.randrange(len(gm))
  poly([P0-S*wd*.6,P0+S*wd*.6,P1+S*wd,P1-S*wd],mi);poly([P1-S*wd,P1+S*wd,P2+S*wd*.59,P2-S*wd*.59],mi);poly([P2-S*wd*.59,P2+S*wd*.59,P3],mi)
grass=mesh('Irregular tufts – original scene dressing',verts,faces,None)
for m in gm:grass.data.materials.append(m)
for p,i in zip(grass.data.polygons,mids):p.material_index=i
# eliminate redundant slot images from removed props
for _ in range(3):bpy.data.orphans_purge(do_local_ids=True,do_linked_ids=True,do_recursive=True)
# presentation
world=bpy.data.worlds.new('Woodland sky');world.use_nodes=True;sc.world=world
bg=world.node_tree.nodes['Background']
sunD=bpy.data.lights.new('Sun through foliage','SUN');sun=bpy.data.objects.new('Sun through foliage',sunD);STAGE.objects.link(sun);sun.rotation_euler=Vector((.6,.44,-.72)).to_track_quat('-Z','Y').to_euler()
sunD.angle=.20
def area(n,loc,aim,power,size,color):
 d=bpy.data.lights.new(n,'AREA');d.energy=power;d.shape='DISK';d.size=size;d.color=color;o=bpy.data.objects.new(n,d);STAGE.objects.link(o);o.location=loc;o.rotation_euler=(Vector(aim)-o.location).to_track_quat('-Z','Y').to_euler();return o
fill=area('Sky openings',(-4,-1,7),(0,3,0),460,6,(.74,.83,1));rim=area('Evening clearing',(4,8,5),(0,3,0),0,6,(1,.55,.26))
camd=bpy.data.cameras.new('Path view');cam=bpy.data.objects.new('Path view',camd);STAGE.objects.link(cam);sc.camera=cam
def pose(loc,target,mm):cam.location=loc;cam.rotation_euler=(Vector(target)-cam.location).to_track_quat('-Z','Y').to_euler();camd.lens=mm
sc.render.engine='CYCLES';sc.cycles.samples=32;sc.cycles.use_denoising=False;sc.cycles.max_bounces=6;sc.cycles.transparent_max_bounces=10;sc.render.resolution_x=1000;sc.render.resolution_y=660;sc.render.resolution_percentage=100;sc.render.image_settings.file_format='JPEG';sc.render.image_settings.quality=94;sc.render.threads_mode='FIXED';sc.render.threads=3;sc.view_settings.view_transform='AgX'
def day():
 bg.inputs[0].default_value=(.66,.75,.86,1);bg.inputs[1].default_value=.36;sunD.color=(1,.91,.78);sunD.energy=2.45;fill.data.energy=420;rim.data.energy=0;sun.rotation_euler=Vector((.59,.45,-.72)).to_track_quat('-Z','Y').to_euler()
def dusk():
 bg.inputs[0].default_value=(.34,.46,.80,1);bg.inputs[1].default_value=.23;sunD.color=(1,.58,.32);sunD.energy=1.25;fill.data.energy=160;rim.data.energy=410;sun.rotation_euler=Vector((-.86,.41,-.31)).to_track_quat('-Z','Y').to_euler()
day();pose((.65,-5.15,1.10),(.1,4.15,1.9),28)
bpy.ops.file.pack_all();bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'Woodpath.blend'),compress=True)
for o in bpy.context.selected_objects:o.select_set(False)
for o in ART.objects:o.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(OUT/'Woodpath.glb'),use_selection=True, export_yup=True)
for name,light,loc,target,mm in [('01-late-morning',day,(.65,-5.15,1.10),(.1,4.15,1.9),28),('02-evening',dusk,(-.72,-3.6,1.2),(-.25,4.35,2.4),28)]:
 light();pose(loc,target,mm);sc.render.filepath=str(OUT/(name+'.jpg'));bpy.ops.render.render(write_still=True)
