import bpy, math, random,json,numpy as np
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from math import sin,cos,pi
P=Path.cwd();O=P/'dense-final';O.mkdir(exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=str(P/'leafy-final'/'SummerVerge-editable.blend'));s=bpy.context.scene;bpy.context.preferences.filepaths.save_version=0
shared=bpy.data.collections['Shared landscape surface'];surf=shared.objects.get('6m x 4m gently irregular lawn and gravel shoulder');bv=BVHTree.FromObject(surf,bpy.context.evaluated_depsgraph_get())
lods=[bpy.data.collections[f'LOD{i} grass geometries']for i in range(2)];opt=[bpy.data.collections[f'LOD{i} optional meadow flowers']for i in range(2)]
mat=bpy.data.materials['Turf blades · per-corner color atlas, single material']
for c in lods:
 for o in list(c.objects):
  if o.name.startswith('CurvedTurf_'):bpy.data.objects.remove(o,do_unlink=True)
def edge(y):return -1.30+.34*sin(1.32*y+.80)+.12*sin(3*y-.45)
def ground(x,y):
 hit,_,_,_=bv.ray_cast(Vector((x,y,1)),Vector((0,0,-1)),2)
 return hit.z if hit else None
# muted mids and warm green tips. Source scan remains primary hue cue; dark roots shaded by geometry.
pal=np.array([(.055,.108,.020,1),(.075,.146,.029,1),(.097,.167,.045,1),(.112,.182,.049,1),(.136,.198,.063,1),(.081,.154,.040,1),(.16,.206,.071,1),(.066,.126,.026,1)],np.float32)
class Mesh:
 def __init__(self,n):self.n=n;self.v=[];self.f=[];self.colors=[]
 def add(self,co):self.v.append(tuple(co));return len(self.v)-1
 def face(self,ids,cols):self.f.append(tuple(ids));self.colors.extend(cols)
 def build(self,c):
  if not self.f:return
  m=bpy.data.meshes.new(self.n);m.from_pydata(self.v,[],self.f)
  m.materials.append(mat);m.update()
  for p in m.polygons:p.use_smooth=True
  at=m.color_attributes.new(name='BladeColor',type='FLOAT_COLOR',domain='CORNER');at.data.foreach_set('color',np.asarray(self.colors,dtype=np.float32).ravel());m.color_attributes.active_color=at
  o=bpy.data.objects.new(self.n,m);c.objects.link(o)
r=random.Random(581598);micro=[]
for iy in range(91):
 for ix in range(139):
  x=-2.97+ix*.043+r.uniform(-.019,.019);y=-1.97+iy*.043+r.uniform(-.019,.019)
  d=x-edge(y);density=.90+.10*sin(x*1.8+y*.67)+.10*cos(y*3.2-x*.53)
  if d<-.08 or not (-2.97<x<2.97 and -1.97<y<1.97):continue
  probability=(.08+.72*max(0,d+.08)/.34 if d<.26 else density)
  if r.random()>probability:continue
  for j in range(r.choice([3,3,4,4,5])):
   xx=x+r.uniform(-.022,.022);yy=y+r.uniform(-.022,.022);g=ground(xx,yy)
   if g is None:continue
   a=r.uniform(-pi,pi);h=r.uniform(.016,.043)*(1.18 if d<.36 else 1)*(1+.12*sin(xx*4.1+yy*3))
   w=r.uniform(.005,.012);lean=r.uniform(.74,1.75)*h;roll=r.uniform(-.82,.82)
   micro.append((xx,yy,g-.004,h,w,a,lean,roll,r.randrange(len(pal)),r.random()<(.49 if d<.38 else .36)))
report={}
for k in range(2):
 batches={};count=0
 for x,y,z,h,w,a,lean,roll,mi,far in micro:
  if k and not far:continue
  count+=1
  g=Vector((x,y,z));D=Vector((cos(a),sin(a),0));W=Vector((-sin(a),cos(a),0));w*=1.26 if k else 1
  first=g+D*(lean*.36)+Vector((0,0,h*.72));tip=g+D*lean+Vector((0,0,h*r.uniform(.61,.93) if False else h*.78))
  tw=W*cos(roll)+Vector((0,0,sin(roll)));ix=max(0,min(3,int((x+3)/1.5)));iy=max(0,min(1,int((y+2)/2)));key=ix,iy
  if key not in batches:batches[key]=Mesh(f'CurvedTurf_{ix}_{iy}_LOD{k}')
  m=batches[key];a0=m.add(g-W*w*.42);a1=m.add(g+W*w*.42);a2=m.add(first+tw*w*.46);a3=m.add(first-tw*w*.46);a4=m.add(tip)
  c=pal[mi];root=c.copy();root[:3]*=.86;mid=c.copy();top=c.copy();top[:3]*=1.16
  m.face((a0,a1,a2,a3),(root,root,mid,mid));m.face((a3,a2,a4),(mid,mid,top))
 for m in batches.values():m.build(lods[k])
 report[str(k)]={'fine_blades':count,'fine_triangles':count*3,'actual_ground_BVH_centres':count,'root_sink_m':.004,'batches':len(batches)}
for k in range(2):
 for j in range(2):lods[j].hide_render=j!=k;lods[j].hide_viewport=j!=k;opt[j].hide_render=j!=k;opt[j].hide_viewport=j!=k
 bpy.ops.object.select_all(action='DESELECT');obs=list(shared.objects)+list(lods[k].objects)+list(opt[k].objects)
 for o in obs:o.select_set(True)
 bpy.ops.export_scene.gltf(filepath=str(O/f'SummerVerge_LOD{k}.glb'),export_format='GLB',use_selection=True,export_texcoords=True,export_yup=True,export_materials='EXPORT',export_extras=True)
 d={}
 for o in obs:o.data.calc_loop_triangles();d[o.name]=len(o.data.loop_triangles)
 report[str(k)].update({'triangles':sum(d.values()),'mesh_objects':len(obs),'object_triangles':d})
(O/'dense-stats.json').write_text(json.dumps(report,indent=2))
for j in range(2):lods[j].hide_render=j!=0;lods[j].hide_viewport=j!=0;opt[j].hide_render=j!=0;opt[j].hide_viewport=j!=0
bpy.ops.file.pack_all();bpy.ops.wm.save_as_mainfile(filepath=str(O/'SummerVerge-editable.blend'),compress=True)
for k in range(2):
 for j in range(2):lods[j].hide_render=j!=k;lods[j].hide_viewport=j!=k;opt[j].hide_render=j!=k;opt[j].hide_viewport=j!=k
 s.render.filepath=str(O/f'0{k+1}-edge-LOD{k}.jpg');bpy.ops.render.render(write_still=True)
cam=s.camera;cam.location=(-.15,-.58,.42);cam.rotation_euler=(Vector((-1.10,.10,.02))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.lens=54
for j in range(2):lods[j].hide_render=j!=0;lods[j].hide_viewport=j!=0;opt[j].hide_render=j!=0;opt[j].hide_viewport=j!=0
s.render.filepath=str(O/'03-turf-detail.jpg');bpy.ops.render.render(write_still=True)
