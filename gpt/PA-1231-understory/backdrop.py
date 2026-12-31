import bpy,pathlib,random,math
from mathutils import Matrix,Vector
from math import sin,cos,exp,pi
P=pathlib.Path(__file__).resolve().parent;O=P/'revised';sc=bpy.context.scene;stage=bpy.data.collections['Reused background trees / presentation only'];lc=[bpy.data.collections['LOD0 woodland edge vegetation'],bpy.data.collections['LOD1 woodland edge vegetation']]
bpy.context.view_layer.update()
original=[o for o in stage.objects if o.type=='MESH' and o.matrix_world.translation.x<0]
# Stage trees were imported and placed at the original left tree datum. Use shared original assets for far framing.
def old_z(x,y):
 z=.045*sin(x*1.22+y*.71)+.032*sin(y*2.33-x*.71)+.014*sin(x*5.5+y*3.2)
 z+=.11*exp(-((x+1.8)/1.22)**2-((y+.7)/.75)**2)+.135*exp(-((x-2.3)/.85)**2-((y-2.05)/.68)**2)+.14*exp(-((x+2.5)/1.15)**2-((y-2.45)/.78)**2)-.092*exp(-((x+.35)/.86)**2-((y+.95)/1.22)**2)+.21*exp(-((x+1)/3.0)**2-((y-5.8)/1.6)**2)
 return z
def h(x,y):
 rise=max(0,y-7.05);return old_z(x,y)+rise*.12+min(1,rise/4)*(.45+.18*sin(x*.62+y*.2))-.035
root=Vector((-3.7,5.4,old_z(-3.7,5.4)-.01));r=random.Random(4981)
for i,(x,y) in enumerate([(-6.25,8.9),(-2.4,9.75),(1.7,8.45),(5.6,9.35),(-.5,12.8),(6.8,12.2)]):
 s=r.uniform(.80,1.15);T=Matrix.Translation((x,y,h(x,y)))@Matrix.Rotation(r.uniform(-pi,pi),4,'Z')@Matrix.Scale(s,4)@Matrix.Translation(-root)
 for o in original:
  q=o.copy();stage.objects.link(q);q.name=f'Context back tree {i+1:02}';q.matrix_world=T@o.matrix_world
leaf=next((o for o in original if 'Cluster' in o.name or 'Foliage' in o.name or 'cluster' in o.name),None)
if leaf:
 for i,(x,y) in enumerate([(-5.1,6.85),(-3.25,7.4),(-1.6,7.3),(-.05,7.8),(1.65,7.0),(3.3,7.5),(4.95,6.95),(-5.8,9.8),(-3.9,9.0),(-1.1,9.7),(1.2,9.4),(3.8,9.3),(5.9,9.9)]):
  s=r.uniform(.23,.38);T=Matrix.Translation((x,y,h(x,y)))@Matrix.Rotation(r.uniform(-pi,pi),4,'Z')@Matrix.Diagonal((s,s,s*.73,1))@Matrix.Translation(-root)
  M=T@leaf.matrix_world;low=min((M@Vector(q)).z for q in leaf.bound_box);M=Matrix.Translation((0,0,h(x,y)+.12-low))@M
  o=leaf.copy();stage.objects.link(o);o.name=f'Context low foliage {i+1:02}';o.matrix_world=M
# Ground extension outside the exported art patch, only for the static photograph-like frame.
m=bpy.data.meshes.new('Soft distant soil rise');v=[];faces=[];uv=[];nx,ny=40,35
for i in range(nx+1):
 for j in range(ny+1):
  x=-8.3+16.6*i/nx;y=6.97+8.3*j/ny;v.append((x,y,h(x,y)));uv.append((x*.36,y*.36))
for i in range(nx):
 for j in range(ny):
  k=i*(ny+1)+j;faces.append((k,k+ny+1,k+ny+2,k+1))
m.from_pydata(v,[],faces);m.update()
o=bpy.data.objects.new('Backdrop soil extension / stage only',m);stage.objects.link(o);ground=bpy.data.objects['Root-zone hummocks and shallow leaf-filled depressions'];m.materials.append(ground.data.materials[0])
layer=m.uv_layers.new();layer.data.foreach_set('uv',[u for l in m.loops for u in uv[l.vertex_index]])
for q in m.polygons:q.use_smooth=True
def show(L):
 for i,c in enumerate(lc):c.hide_render=i!=L;c.hide_viewport=i!=L
 bpy.context.view_layer.update()
def pose(loc,aim,mm):
 c=sc.camera;c.location=loc;c.rotation_euler=(Vector(aim)-c.location).to_track_quat('-Z','Y').to_euler();c.data.lens=mm
show(0);pose((.62,-3.15,.69),(.22,.85,.49),32);bpy.context.preferences.filepaths.save_version=0;bpy.ops.file.pack_all();bpy.ops.wm.save_as_mainfile(filepath=str(O/'WoodlandEdge.blend'),compress=True)
# Higher ambient brightness softly reveals low fronds; same lighting is applied to both near/far views.
sc.cycles.samples=44;sc.cycles.adaptive_threshold=.05;sc.cycles.adaptive_min_samples=14
for name,L,loc,aim,mm in [('01-understory-close',0,(.62,-3.15,.69),(.22,.85,.49),32),('02-understory-oblique',0,(3.02,-3.55,1.92),(.15,1.02,.42),31),('03-LOD1-same-angle',1,(3.02,-3.55,1.92),(.15,1.02,.42),31)]:
 show(L);pose(loc,aim,mm);sc.render.filepath=str(O/(name+'.jpg'));bpy.ops.render.render(write_still=True)
