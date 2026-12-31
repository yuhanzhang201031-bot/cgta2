import bpy,pathlib,math,random,json
from mathutils import Vector,Matrix
from math import cos,sin,pi,exp,sqrt
P=pathlib.Path(__file__).resolve().parent;O=P/'pack';sc=bpy.context.scene
staging=bpy.data.collections['Root beds / presentation'];lodcs=[bpy.data.collections['LOD'+str(i)+' mature tree pair'] for i in range(3)]
# The author's pine lowest outer tips were the alignment datum, leaving the trunk foot ~0.17m high.
# Move the complete species down uniformly at each distance, leaving thin roots partly buried.
for L in range(3):
 for o in list(lodcs[L].objects):
  if o.name.startswith('Pine_'):o.location.z-=.178
# The broadleaf model has a flat cut foot. Add a separately editable set of irregular root buttresses.
# Wood and leaves remain unchanged and use the source bark atlas.
loc=Vector((-5.4,0,-.028))
root_specs=[(.14,.92,.11,.15),(.92,.75,.12,.14),(2.02,.57,.10,.11),(2.95,1.01,.16,.18),(3.95,.72,.095,.13),(5.03,.83,.12,.16),(5.78,.58,.085,.10)]
def root_geometry(L):
 r=random.Random(4181);v=[];f=[];uv=[];N=[10,7,5][L];steps=[8,6,4][L]
 rootbranchspec=[]
 def p(q,t,h):
  v.append(tuple(q));uv.append((t,h));return len(v)-1
 def tube(theta,length,w,height,offset,branch=False,start=None):
  dir=Vector((cos(theta),sin(theta),0));side=Vector((-sin(theta),cos(theta),0));rows=[];phase=r.random()*pi*2;random_u=r.random();random_v=r.random()
  for i in range(steps+1):
   t=i/steps
   if branch:
    base=start+dir*(length*t)+side*(.06*sin(t*pi)+.04*sin(t*2*pi+phase));z=.025-.09*t+.013*sin(pi*t)
    center=Vector((base.x,base.y,z));horizontal=w*(1-t)**.8+.003;vertical=(w*.48)*(1-t)**.8+.004
   else:
    radius=.19+(length-.19)*t
    center=dir*radius+side*(.05*sin(t*pi*1.45+phase)*t+.03*sin(3*pi*t)*t)
    center.z=.105*exp(-t*3.8)-.048*t**2
    horizontal=w*(1-t)**.72+.005
    vertical=height*(1-t)**1.4+.008
   # Flatten below soil, preserve a continuous taper and upper buttress profile.
   row=[]
   for j in range(N):
    a=2*pi*j/N;flank=horizontal*(1+.07*sin(j*2.4+t*5+phase));vertical2=vertical*(1+.045*cos(j*3.1+t*4))
    q=center+side*cos(a)*flank+Vector((0,0,sin(a)*vertical2))
    row.append(p(q,random_u+j/N*(.14 if not branch else .09),random_v+t*.39))
   rows.append(row)
  for i in range(steps):
   for k in range(N):f.append((rows[i][k],rows[i][(k+1)%N],rows[i+1][(k+1)%N],rows[i+1][k]))
  f.append(tuple(reversed(rows[0])));f.append(tuple(rows[-1]))
 for idx,(a,length,w,height) in enumerate(root_specs):
  tube(a,length,w,height,idx)
  # Two lower divergent lateral roots; they sink into the ground rather than end in claws.
  if idx in (0,3):
   dir=Vector((cos(a),sin(a),0));start=dir*(length*.64);tube(a+(.45 if idx else -.52),.32,w*.48,height*.35,idx+10,True,start)
 m=bpy.data.meshes.new('Original Maple root buttresses LOD'+str(L));m.from_pydata(v,[],f);m.update();o=bpy.data.objects.new('Maple_LOD'+str(L)+'_RootButtress',m);lodcs[L].objects.link(o);o.location=loc
 m.materials.append(bpy.data.objects['Maple_LOD'+str(L)+'_Wood'].data.materials[0]);lay=m.uv_layers.new();lay.data.foreach_set('uv',[u for l in m.loops for u in uv[l.vertex_index]])
 for q in m.polygons:q.use_smooth=True
 return o
for L in range(3):root_geometry(L)
# Slight mossy soil accumulation closes the base contact transition without covering trunks.
ground=bpy.data.objects['Worn earth and soft root collar']
for v in ground.data.vertices:
 x,y,z=v.co;dist2=(x+5.4)**2+y*y;v.co.z +=.036*exp(-dist2/.32)
ground.data.update()
# Export independent species assets at their ground-anchor origin.
for c in lodcs:c.hide_render=False;c.hide_viewport=False
def select_only(o):
 for x in bpy.context.selected_objects:x.select_set(False)
 for x in o:x.select_set(True)
for kind,center in [('Maple',(-5.4,0,-.028)),('Pine',(5.3,.35,-.025))]:
 for L in range(3):
  obs=[o for o in lodcs[L].objects if o.name.startswith(kind+'_')]
  mats=[o.matrix_world.copy() for o in obs];T=Matrix.Translation(-Vector(center))
  for o,M in zip(obs,mats):o.matrix_world=T@M
  select_only(obs);bpy.ops.export_scene.gltf(filepath=str(O/f'{kind}-LOD{L}.glb'),use_selection=True,export_yup=True,export_normals=True,export_texcoords=True)
  for o,M in zip(obs,mats):o.matrix_world=M
select_only(list(staging.objects));bpy.ops.export_scene.gltf(filepath=str(O/'TreeGroundStage.glb'),use_selection=True,export_yup=True)
# Final statistics after root refinement, preserving actual source wood/foliage counts.
d=json.loads((O/'tiers-authored.json').read_text())
for L in range(3):
 for kind in ['Maple','Pine']:
  obs=[o for o in lodcs[L].objects if o.name.startswith(kind+'_')]
  for o in obs:o.data.calc_loop_triangles()
  s=d['statistics'][kind.lower()+'_LOD'+str(L)];s['triangles']=sum(len(o.data.loop_triangles) for o in obs);s['root_buttress_triangles']=sum(len(o.data.loop_triangles) for o in obs if 'RootButtress' in o.name)
d['root_refinement']={'maple':'new separately editable irregular root buttresses; artist trunk undamaged','pine_alignment_z_m':-.178,'staging_soil_mound_max_m':.036};(O/'tiers-authored.json').write_text(json.dumps(d,indent=2))
def show(L):
 for i,c in enumerate(lodcs):c.hide_render=(i!=L);c.hide_viewport=(i!=L)
show(0);bpy.ops.file.pack_all();bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(O/'TreeCanopy.blend'),compress=True)
# Re-render all three comparable crowns and both ground close shots to match final geometry exactly.
cam=sc.camera;camd=cam.data
def pose(loc,aim,mm,ortho=None):
 cam.location=loc;cam.rotation_euler=(Vector(aim)-cam.location).to_track_quat('-Z','Y').to_euler();camd.type='ORTHO' if ortho else 'PERSP';camd.ortho_scale=ortho or camd.ortho_scale;camd.lens=mm
pose((0,-31.5,9.2),(0,0,7.7),37,26.0);sc.cycles.samples=44;sc.render.resolution_x=980;sc.render.resolution_y=650
for L in range(3):
 show(L);sc.render.filepath=str(O/f'0{L+1}-LOD{L}-pair.jpg');bpy.ops.render.render(write_still=True)
show(0);sc.render.resolution_x=850;sc.render.resolution_y=560;sc.cycles.samples=48
for n,Lc,aim,mm in [('04-maple-root',(-7.2,-3.9,.80),(-5.2,-.2,.50),39),('05-pine-root',(7.1,-3.45,.64),(5.2,.2,.42),40)]:
 pose(Lc,aim,mm);sc.render.filepath=str(O/(n+'.jpg'));bpy.ops.render.render(write_still=True)
staging.hide_render=True;sc.render.film_transparent=True;sc.render.resolution_x=700;sc.render.resolution_y=500;sc.render.image_settings.file_format='PNG';sc.render.image_settings.color_mode='RGBA';sc.cycles.samples=6;sc.cycles.use_adaptive_sampling=False;pose((0,-34,8.0),(0,0,8.0),40,25.0)
for L in range(3):
 show(L);sc.render.filepath=str(O/f'mask-LOD{L}.png');bpy.ops.render.render(write_still=True)
