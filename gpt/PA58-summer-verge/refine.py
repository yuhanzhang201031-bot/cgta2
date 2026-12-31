import bpy, math, json, random
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from math import sin,cos,pi
P=Path.cwd();O=P/'pack'
bpy.ops.wm.open_mainfile(filepath=str(P/'initial'/'SummerVerge-editable.blend'));bpy.context.preferences.filepaths.save_version=0;s=bpy.context.scene
lods=[bpy.data.collections[f'LOD{i} grass geometries']for i in range(2)];opt=[bpy.data.collections[f'LOD{i} optional meadow flowers']for i in range(2)]
shared=bpy.data.collections['Shared landscape surface'];surf=shared.objects.get('6m x 4m gently irregular lawn and gravel shoulder');bv=BVHTree.FromObject(surf,bpy.context.evaluated_depsgraph_get())
def edge(y):return -1.30+.34*sin(1.32*y+.80)+.12*sin(3*y-.45)
def ground(x,y):
 hit,_,_,_=bv.ray_cast(Vector((x,y,1)),Vector((0,0,-1)),2)
 return hit.z if hit else None
def md(name,c):
 m=bpy.data.materials.new(name);m.use_nodes=True;bs=m.node_tree.nodes.get('Principled BSDF');bs.inputs['Base Color'].default_value=(*c,1);bs.inputs['Roughness'].default_value=.83;return m
mats=[md('Summer blades · '+str(i),c)for i,c in enumerate([(.035,.084,.012),(.049,.13,.018),(.075,.145,.025),(.091,.186,.031),(.114,.192,.045),(.062,.152,.031),(.163,.229,.063),(.035,.10,.023),(.13,.205,.037)])]
class Mesh:
 def __init__(self,n,mats):self.n=n;self.mats=mats;self.v=[];self.f=[];self.mi=[]
 def add(self,co):self.v.append(tuple(co));return len(self.v)-1
 def face(self,f,i=0):self.f.append(tuple(f));self.mi.append(i)
 def build(self,c):
  m=bpy.data.meshes.new(self.n);m.from_pydata(self.v,[],self.f)
  for a in self.mats:m.materials.append(a)
  m.polygons.foreach_set('material_index',self.mi)
  for p in m.polygons:p.use_smooth=True
  m.update();o=bpy.data.objects.new(self.n,m);c.objects.link(o);return o
r=random.Random(581588);micro=[]
# Microtufts of gently arched, tapered real mesh blades. Jittered placement with broad-scale density variations.
for iy in range(67):
 for ix in range(94):
  x=-2.97+ix*.063+r.uniform(-.029,.029);y=-1.97+iy*.059+r.uniform(-.027,.027)
  d=x-edge(y)
  if d<-.11 or not (-2.97<x<2.97 and -1.97<y<1.97):continue
  density=.86+.11*sin(x*1.8+y*.67)+.10*cos(y*3.2-x*.53)
  probability=(.1+.7*max(0,d+.12)/.38 if d<.26 else density)
  if r.random()>probability:continue
  for j in range(r.choice([3,3,4,4,5])):
   xx=x+r.uniform(-.026,.026);yy=y+r.uniform(-.026,.026)
   g=ground(xx,yy)
   if g is None:continue
   a=r.uniform(-pi,pi);h=r.uniform(.020,.057)*(1.3 if d<.36 else 1)*(1+.10*sin(xx*4.1+yy*3))
   w=r.uniform(.0038,.0088);lean=r.uniform(.40,1.42)*h;roll=r.uniform(-.75,.75)
   micro.append((xx,yy,g-.004,h,w,a,lean,roll,r.randrange(len(mats)),r.random()<(.49 if d<.38 else .36)))
report={}
for k in range(2):
 batches={};count=0
 for x,y,z,h,w,a,lean,roll,mi,far in micro:
  if k and not far:continue
  count+=1
  g=Vector((x,y,z));D=Vector((cos(a),sin(a),0));W=Vector((-sin(a),cos(a),0))
  # Width has real 3D twist and tip hangs down with noticeable leaf curvature; no infinitely thin needle.
  w*=1.27 if k else 1
  first=g+D*(lean*.28)+Vector((0,0,h*.67));tip=g+D*lean+Vector((0,0,h*.86))
  twisted=W*cos(roll)+Vector((0,0,sin(roll)))
  ix=max(0,min(3,int((x+3)/1.5)));iy=max(0,min(1,int((y+2)/2)));key=ix,iy
  if key not in batches:batches[key]=Mesh(f'CurvedTurf_{ix}_{iy}_LOD{k}',mats)
  m=batches[key];a0=m.add(g-W*w*.46);a1=m.add(g+W*w*.46);a2=m.add(first+twisted*w*.43);a3=m.add(first-twisted*w*.43);a4=m.add(tip)
  m.face((a0,a1,a2,a3),mi);m.face((a3,a2,a4),mi)
 for m in batches.values():m.build(lods[k])
 report[str(k)]={'microblade_count':count,'microblade_triangles':count*3,'root_center_sampled':count,'root_center_sink_m':.004,'batch_count':len(batches)}
# Small optional flowers tucked among the turf rather than raised sparse stalks.
for c in opt:
 for o in list(c.objects):bpy.data.objects.remove(o,do_unlink=True)
stem=bpy.data.materials['Leaf and stem'];petal=bpy.data.materials['Small cream-white petals'];ctr=bpy.data.materials['Warm flower center']
flowers=[]
for i in range(18):
 y=r.uniform(-1.78,1.78);x=edge(y)+r.uniform(.35,.90);z=ground(x,y)
 if z is None:continue
 flowers.append((x,y,z-.003,r.uniform(.033,.060),r.uniform(-pi,pi)))
for k in range(2):
 m=Mesh(f'Optional low wildflowers LOD{k}',[stem,petal,ctr])
 for i,(x,y,z,h,a) in enumerate(flowers):
  if k and i%2:continue
  p=Vector((x,y,z));t=p+Vector((.009*cos(a),.009*sin(a),h));w=Vector((.0015*cos(a),.0015*sin(a),0))
  for wi in [w,Vector((-w.y,w.x,0))]:
   m.face([m.add(p-wi),m.add(p+wi),m.add(t+wi*.35),m.add(t-wi*.35)])
  for j in range(5):
   a0=a+j*2*pi/5;d=Vector((cos(a0),sin(a0),.14));v=Vector((-sin(a0),cos(a0),0))*.0033
   m.face([m.add(t+d*.0015),m.add(t+d*.006+v),m.add(t+d*.011),m.add(t+d*.006-v)],1)
  mid=m.add(t+Vector((0,0,.0024)));ring=[m.add(t+Vector((.0027*cos(j*pi/3),.0027*sin(j*pi/3),.0008)))for j in range(6)]
  for j in range(6):m.face((mid,ring[j],ring[(j+1)%6]),2)
 m.build(opt[k])
base=json.loads((P/'initial'/'geometry-and-contact.json').read_text());stats={}
for k in range(2):
 for j in range(2):lods[j].hide_render=j!=k;lods[j].hide_viewport=j!=k;opt[j].hide_render=j!=k;opt[j].hide_viewport=j!=k
 bpy.ops.object.select_all(action='DESELECT');obs=list(shared.objects)+list(lods[k].objects)+list(opt[k].objects)
 for o in obs:o.select_set(True)
 bpy.ops.export_scene.gltf(filepath=str(O/f'SummerVerge_LOD{k}.glb'),export_format='GLB',use_selection=True,export_texcoords=True,export_yup=True,export_materials='EXPORT',export_extras=True)
 d={}
 for o in obs:o.data.calc_loop_triangles();d[o.name]=len(o.data.loop_triangles)
 stats[str(k)]={'mesh_objects':len(obs),'triangles':sum(d.values()),'objects':d,'scan_placements':base['stats'][str(k)]['plant_placements'],**report[str(k)],'low_flower_count':len(flowers) if not k else len(flowers[::2])}
base['final_geometry']=stats;base['microblade_note']='All turf blade roots are directly sampled from the shared terrain mesh BVH and sunk 4mm at center. This is static geometric grounding, not collision.'
(O/'geometry-and-contact.json').write_text(json.dumps(base,indent=2))
cam=s.camera
def camera(loc,target,lens):cam.location=loc;cam.rotation_euler=(Vector(target)-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.lens=lens
camera((.62,-.90,1.45),(-.78,.16,.02),48)
s.cycles.samples=44;s.cycles.use_denoising=False;s.render.resolution_x=900;s.render.resolution_y=600
for j in range(2):lods[j].hide_render=j!=0;lods[j].hide_viewport=j!=0;opt[j].hide_render=j!=0;opt[j].hide_viewport=j!=0
bpy.ops.file.pack_all();bpy.ops.wm.save_as_mainfile(filepath=str(O/'SummerVerge-editable.blend'),compress=True)
for k in range(2):
 for j in range(2):lods[j].hide_render=j!=k;lods[j].hide_viewport=j!=k;opt[j].hide_render=j!=k;opt[j].hide_viewport=j!=k
 s.render.filepath=str(O/f'0{k+1}-edge-LOD{k}.jpg');bpy.ops.render.render(write_still=True)
camera((-.15,-.58,.42),(-1.10,.10,.02),54)
for j in range(2):lods[j].hide_render=j!=0;lods[j].hide_viewport=j!=0;opt[j].hide_render=j!=0;opt[j].hide_viewport=j!=0
s.render.filepath=str(O/'03-turf-detail.jpg');bpy.ops.render.render(write_still=True)
