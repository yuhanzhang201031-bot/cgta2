import bpy, math, json, pathlib, sys
from mathutils import Vector
from math import sin,cos,pi,atan2,sqrt
OUT=pathlib.Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
materials={}
def mat(n,c,m=0,r=.45,coat=0,emit=None,trans=0):
 a=bpy.data.materials.new(n);a.diffuse_color=(*c,1);a.use_nodes=True;p=a.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*c,1);p.inputs['Metallic'].default_value=m;p.inputs['Roughness'].default_value=r;p.inputs['Coat Weight'].default_value=coat;p.inputs['Coat Roughness'].default_value=.2
 p.inputs['Transmission Weight'].default_value=trans
 if emit:p.inputs['Emission Color'].default_value=(*c,1);p.inputs['Emission Strength'].default_value=emit
 materials[n]=a;return a
steel=mat('Satin pale titanium-grey',(.28,.33,.35),.81,.29,.12)
edge=mat('Brushed sill trim',(.27,.32,.33),.86,.29,.10)
roof=mat('Muted graphite roof',(.13,.17,.18),.54,.36,.1)
green=mat('Deep petrol enamel',(.025,.115,.125),.35,.29,.23)
line=mat('Warm white accent',(.76,.75,.62),.28,.28,.16)
rubber=mat('Recessed rubber gasket',(.023,.03,.031),0,.51)
char=mat('Cast dark ornamental metal',(.043,.055,.058),.66,.45)
tread=mat('Wheel metal tread',(.092,.105,.11),.79,.32)
hub=mat('Wheel cap satin steel',(.10,.12,.128),.60,.38)
door=mat('Pale vestibule door',(.43,.49,.50),.65,.32,.13)
glass=mat('Smoked blue grey glazing',(.035,.066,.077),0,.13,.25,trans=.83)
glass_dark=mat('End glazing',(.032,.062,.073),.32,.19,.42)
drape=mat('Decorative interior pale fabric',(.36,.39,.34),0,.61,emit=.06)
seat=mat('Decorative seat silhouette',(.105,.17,.17),0,.6)
warm=mat('Window warm interior tone',(.69,.43,.16),0,.55,emit=.12)
mark=mat('Small amber decorative marker',(.39,.11,.022),.25,.25,emit=.35)
black=mat('Dark panel recess',(.018,.024,.026),.10,.62)
# Embedded original fine satin roughness map, no external texture dependency.
import random
rng=random.Random(40078)
im=bpy.data.images.new('Original fine brushed coating | roughness',width=256,height=256,alpha=True)
im.colorspace_settings.name='Non-Color'
px=[]
rows=[rng.uniform(-.035,.035) for _ in range(256)]
for y in range(256):
 for x in range(256):
  v=max(.15,min(.45,.30+rows[y]+rng.uniform(-.035,.035)+.018*sin(x*.10+y*.07)))
  px.extend((v,v,v,1))
im.pixels.foreach_set(px);im.pack()
for m in (steel,door,edge):
 nd=m.node_tree.nodes;lk=m.node_tree.links
 tex=nd.new('ShaderNodeTexImage');tex.image=im;tex.label='Original embedded micro-roughness'
 lk.new(tex.outputs['Color'],nd.get('Principled BSDF').inputs['Roughness'])
COL=None
def mesh(name,vs,fs,ma,smooth=False):
 m=bpy.data.meshes.new(name);m.from_pydata(vs,[],fs);m.update();
 if ma in (steel,door,edge):
  uv=m.uv_layers.new(name='SatinUV')
  for f in m.polygons:
   axis=max(range(3),key=lambda i:abs(f.normal[i]));axes=[i for i in range(3) if i!=axis]
   for loop in f.loop_indices:
    v=m.vertices[m.loops[loop].vertex_index].co;uv.data[loop].uv=(v[axes[0]]*.8,v[axes[1]]*.8)
 o=bpy.data.objects.new(name,m);COL.objects.link(o);o.data.materials.append(ma)
 if smooth:
  for q in m.polygons:q.use_smooth=True
 return o
def cube(n,c,size,ma,bev=0,smooth=False):
 x,y,z=[v/2 for v in size];cx,cy,cz=c
 vs=[(cx+a*x,cy+b*y,cz+d*z) for d in(-1,1) for b in(-1,1) for a in(-1,1)]
 fs=[(0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),(0,4,6,2),(1,3,7,5)]
 o=mesh(n,vs,fs,ma)
 if bev:
  mo=o.modifiers.new('Rounded visual edges','BEVEL');mo.width=bev;mo.segments=2 if smooth else 1
  bpy.context.view_layer.objects.active=o
  bpy.ops.object.modifier_apply(modifier=mo.name)
  try:
   mo=o.modifiers.new('Smooth broad faces','WEIGHTED_NORMAL');bpy.ops.object.modifier_apply(modifier=mo.name)
  except:pass
 return o
def box_section(x,z):
 # Artistic taper on either end. Nominal coordinates are fictional visual units.
 t=max(0,(abs(x)-8.19)/.41)
 return 1.39 # flat, coplanar external metal skin; no triangular brightness facets.
def side_p(s,x,z,re=0):
 return (x,s*(box_section(x,z)-re),z)
def contour(theta,w,h,corner):
 # ray intersect rounded rectangle, w/h half extents
 dx,dz=cos(theta),sin(theta);a=min(w/max(abs(dx),1e-9),h/max(abs(dz),1e-9));low=0;high=a
 for i in range(17):
  r=(low+high)*.5;u=abs(dx*r)-w+corner;v=abs(dz*r)-h+corner
  if sqrt(max(u,0)**2+max(v,0)**2)+min(max(u,v),0)<=corner:low=r
  else:high=r
 return (dx*low,dz*low)
def angles(n,cell=None,cx=0,cz=0):
 a=[i*2*pi/n for i in range(n)]
 if cell:
  l,r,b,t=cell
  a.extend((atan2(z-cz,x-cx)%(2*pi)) for x in(l,r) for z in(b,t))
 return sorted(set(round(v,9) for v in a))
def rloop(s,cx,cz,w,h,r,aa,re=0):
 out=[]
 for q in aa:
  dx,dz=contour(q,w,h,r);out.append(side_p(s,cx+dx,cz+dz,re))
 return out
def ring(n,a,b,ma,flip=False,smooth=False):
 k=len(a);fs=[(i,(i+1)%k,(i+1)%k+k,i+k) for i in range(k)]
 if flip:fs=[tuple(reversed(f)) for f in fs]
 return mesh(n,a+b,fs,ma,smooth)
def disc(n,l,ma,flip=False):
 # fan guaranteed simple and convex
 cc=tuple(sum(v[i] for v in l)/len(l) for i in range(3))
 fs=[(len(l),i,(i+1)%len(l)) for i in range(len(l))]
 if flip:fs=[tuple(reversed(f)) for f in fs]
 return mesh(n,l+[cc],fs,ma)
def panel(s,name,cell,cx,cz,w,h,r,near,ma=steel,is_door=False):
 aa=angles(48 if near else 16,cell,cx,cz)
 a=[]
 l,rr,b,t=cell
 for q in aa:
  dx,dz=cos(q),sin(q)
  x=(rr-cx)/dx if dx>1e-8 else (l-cx)/dx if dx< -1e-8 else 1e8
  z=(t-cz)/dz if dz>1e-8 else (b-cz)/dz if dz< -1e-8 else 1e8
  a.append(side_p(s,cx+min(x,z)*dx,cz+min(x,z)*dz))
 outer=rloop(s,cx,cz,w,h,r,aa,0)
 inner=rloop(s,cx,cz,w-.055,h-.055,max(.025,r-.04),aa,.09 if near else .055)
 lip=rloop(s,cx,cz,w-.021,h-.021,max(.025,r-.015),aa,-.008 if near else 0)
 rim=rloop(s,cx,cz,w-.032,h-.032,max(.025,r-.025),aa,.035)
 ring(name+' shell with opening',a,outer,ma,s==1)
 ring(name+' chamfered frame',outer,lip,edge if near else rubber,s==1,smooth=near)
 ring(name+' inward gasket face',lip,rim,rubber,s==1,smooth=near)
 ring(name+' deep reveal',rim,inner,rubber,s==1)
 disc(name+' inset glazing',inner,glass,s==1)
 if near:
  # Layer behind pane is intentionally non-technical scenic dressing only.
  deep=rloop(s,cx,cz,w-.075,h-.075,max(.025,r-.06),aa,.16)
  disc(name+' backdrop',deep,warm,s==1)
  if not is_door:
   cube(name+' fabric left',(cx-w+.14,s*(box_section(cx,cz)-.135),cz),(.14,.035,h*1.64),drape,.014)
   cube(name+' fabric right',(cx+w-.14,s*(box_section(cx,cz)-.135),cz),(.14,.035,h*1.64),drape,.014)
   cube(name+' dark soft silhouette',(cx-.14,s*(box_section(cx,cz)-.128),cz-.23),(w*.63,.025,.31),seat,.032)
def side_strip(s,n,xs,z0,z1,ma,offset=0):
 vs=[side_p(s,x,z,offset) for x in xs for z in(z0,z1)]
 fs=[(i*2,i*2+1,(i+1)*2+1,(i+1)*2) if s==1 else (i*2,(i+1)*2,(i+1)*2+1,i*2+1) for i in range(len(xs)-1)]
 return mesh(n,vs,fs,ma)
def section_mesh(n,xs,profile,ma,smooth=True,ends=False):
 vs=[(x,y*(box_section(x,3.67)/box_section(0,3.67)),z) for x in xs for y,z in profile];k=len(profile)
 fs=[(j*k+i,(j+1)*k+i,(j+1)*k+i+1,j*k+i+1) for j in range(len(xs)-1) for i in range(k-1)]
 if ends:fs+=[tuple(reversed(range(k))),tuple((len(xs)-1)*k+i for i in range(k))]
 return mesh(n,vs,fs,ma,smooth)
def yzrect(x,cy,cz,wy,hz,r,segments):
 aa=angles(segments)
 return [(x,cy+contour(a,wy,hz,r)[0],cz+contour(a,wy,hz,r)[1]) for a in aa]
def yzring(n,x0,x1,cy,cz,wy,hz,r,iwy,ihz,ir,segments,ma):
 return ring(n,yzrect(x0,cy,cz,wy,hz,r,segments),yzrect(x1,cy,cz,iwy,ihz,ir,segments),ma,smooth=True)
def lathe_wheel(n,x,y,z,s,near):
 nseg=44 if near else 14
 # Abstract wheel silhouette with concentric material surfaces; no usable mechanical geometry.
 profile=[(-.15,.08),(-.15,.36),(-.12,.47),(-.08,.52),(.055,.52),(.09,.485),(.13,.455),(.13,.39),(.095,.30),(.115,.16),(.14,.10)]
 k=len(profile);vs=[(x+r*cos(a*2*pi/nseg),y+s*d,z+r*sin(a*2*pi/nseg)) for d,r in profile for a in range(nseg)]
 fs=[(i*nseg+j,i*nseg+(j+1)%nseg,(i+1)*nseg+(j+1)%nseg,(i+1)*nseg+j) for i in range(k-1) for j in range(nseg)]
 # Cap both innermost visible circles to avoid hollow toy-wheel appearance.
 ai=len(vs);vs+=[(x,y+s*profile[0][0],z),(x,y+s*profile[-1][0],z)]
 fs += [(ai,j,(j+1)%nseg) for j in range(nseg)] + [(ai+1,(k-1)*nseg+(j+1)%nseg,(k-1)*nseg+j) for j in range(nseg)]
 o=mesh(n,vs,fs,char,True)
 for m in(tread,hub,rubber):o.data.materials.append(m)
 for i,p in enumerate(o.data.polygons):q=i//nseg;p.material_index=1 if q in(2,3,4,5) else 2 if q in(8,9,10,11) else 0
 return o
def make_col(name,near):
 global COL
 COL=bpy.data.collections.new(name);bpy.context.scene.collection.children.link(COL)
 misc_x=[-8.6,-8.2,-7.2,-6,-4,-2,0,2,4,6,7.2,8.2,8.6]
 if not near:misc_x=[-8.6,-8.2,-6,-3,0,3,6,8.2,8.6]
 # 8 wide bays and 2 end vestibule modules per side
 bounds=[-8.6,-7.09,-5.3175,-3.545,-1.7725,0,1.7725,3.545,5.3175,7.09,8.6]
 for s in(-1,1):
  for j in range(10):
   l,r=bounds[j:j+2];x=(l+r)/2
   if j in(0,9):
    name=f'{"L" if s==-1 else "R"} Vestibule_{j}'
    # Visible outline + inset window. Not hinged or functional; no engineering dimensions.
    # body door as inset, rounded panel extension plus dark seam.
    # Entire bay is single metal ring around the actual aperture; avoids coincident under-skin.
    aa=angles(36 if near else 16)
    a=rloop(s,x,2.47,.54,1.11,.10,aa,-.012)
    b=rloop(s,x,2.47,.506,1.076,.085,aa,-.018)
    ring(name+' door perimeter seam',a,b,rubber,s==1)
    # insert door skin with window, separate surrounding rectangle smaller than outline
    # visible chamfered door outline is a static decorative seam.
    panel(s,name+' glass',(l,r,1.3,3.69),x,2.94,.35,.47,.105,near,door,True)
    if near:cube(name+' handle visual',(x+.365,s*(box_section(x,2.21)+.028),2.19),(.075,.055,.24),edge,.018)
   else:
    name=f'{"L" if s==-1 else "R"} Panorama_{j}'
    panel(s,name,(l,r,1.3,3.69),x,2.86,.71,.49,.16,near)
  side_strip(s,'Lower deep petrol stripe',misc_x,1.56,1.76,green,-.007)
  side_strip(s,'Thin warm accent line',misc_x,1.77,1.794,line,-.010)
  side_strip(s,'Lower shadow waist',misc_x,1.31,1.42,roof,-.006)
  side_strip(s,'Upper shallow metallic bead',misc_x,3.58,3.61,edge,-.004)
  if near:
   # Small non-brand maintenance markings, decorative low strip and flush panel seams
   for k,x in enumerate([-6.65,-3.55,0,3.55,6.65]):
    if k in(1,3):
     cube('Flush lower visual panel',(x,s*(box_section(x,1.48)+.009),1.48),(.44,.018,.11),steel,.012)
   for x in(-7.88,7.88):
    cube('Small amber ornamental body marker',(x,s*(box_section(x,1.91)+.017),1.91),(.115,.045,.065),mark,.018)
 # Bottom band side shell (curved and continuous)
 py=[(-1.39,1.3),(-1.30,1.12),(-1.18,.99),(1.18,.99),(1.30,1.12),(1.39,1.3)]
 section_mesh('Continuous rolled lower band',misc_x,py,roof,True)
 # Roof arch from side top to gently curved crown
 n=36 if near else 10
 prof=[(-1.39*cos(i*pi/n),3.69+.46*sin(i*pi/n)**.75) for i in range(n+1)]
 section_mesh('Continuous curved satin roof',misc_x,prof,roof,True)
 # Nondescript roof joint seams and ornaments, not systems.
 for x in(-7.72,0,7.72):
  if near:
   section_mesh('Subtle transverse roof seam',[x-.015,x+.015],[(y,z+.009) for y,z in prof],char,True)
 # Shallow non-functional top accent seam strips follow crown.
 for y in(-.60,.60):
  z=3.69+.46*(sqrt(max(0,1-(y/1.39)**2)))**.75
  if near:section_mesh('Low longitudinal roof visual seam',[-7.8,7.8],[(y-.02,z+.007),(y+.02,z+.007)],char,True)
 # Rounded passenger vehicle tail faces. End principal perimeter
 for s in(-1,1):
  xx=s*8.60
  # all in YZ plane, use a generic static end cap with recessed centre surround
  boundary=[(xx,-1.18,1.04),(xx,-1.30,1.17),(xx,-1.39,1.3),(xx,-1.39,3.69)]
  boundary+=[(xx,-1.39*cos(i*pi/n),3.69+.46*sin(i*pi/n)**.75) for i in range(1,n)]
  boundary +=[(xx,1.39,3.69),(xx,1.39,1.3),(xx,1.30,1.17),(xx,1.18,1.04)]
  disc('Rounded graphite and steel end panel',boundary,steel,s==1)
  ns=40 if near else 16
  outer=yzrect(xx+s*.055,0,2.45,.62,1.24,.13,ns)
  inner=yzrect(xx+s*.13,0,2.45,.50,1.13,.10,ns)
  ring('Recessed decorative corridor contour',outer,inner,rubber,s==-1,near)
  disc('Static dark end face',inner,black,s==-1)
  g=yzrect(xx+s*.145,0,3.03,.33,.43,.13,ns)
  disc('End inset dark glass',g,glass_dark,s==-1)
  for y in(-.89,.89):
   rr=yzrect(xx+s*.026,y,1.55,.1,.07,.045,ns)
   disc('End small amber marker',rr,mark,s==-1)
  cube('Satin low bumper visual',(xx,0,.92),(.15,1.62,.17),char,.04 if near else 0)
 # Wheel and bottom ornamental shapes; non-functional pieces
 for x in(-5.9,-4.65,4.65,5.9):
  for s in(-1,1):
   lathe_wheel('Circular satin wheel disc',x,s*1.03,.535,s,near)
   if near:
    # visually recessed circular cap only
    cap=yzrect(x,0,0,.1,.1,.05,12) # unused profile; no mechanical shaft
 for x in(-5.275,5.275):
  for s in(-1,1):
   cube('Shadowed wheel-set side ornament',(x,s*.92,.83),(2.19,.34,.32),char,.10 if near else 0)
   cube('Restrained dark upper wheel-set silhouette',(x,s*1.16,.935),(2.14,.22,.18),roof,.05 if near else .015)
   if near:
    for off in(-.74,.74):
     cube('Decorative charcoal housing edge',(x+off,s*1.045,.85),(.23,.11,.39),hub,.065)
 for x,w in(-2.65,1.76),(0,2.8),(2.7,1.24):
  cube('Plain underside shade volume',(x,0,.95),(w,1.88,.49),char,.095 if near else .04)
  if near:cube('Underbody silver lower edge',(x,0,.74),(w*.92,1.76,.08),hub,.022)
 if near:
  for s in(-1,1):
   for x in(-3.45,3.45):
    cube('Small rounded lower trim point',(x,s*.88,.88),(.12,.19,.19),edge,.04)
 return COL

near=make_col('L0 | Close ornate exterior',True);far=make_col('L1 | distant static silhouette',False)
def metrics(c):
 m=[o for o in c.objects if o.type=='MESH'];tr=sum(len(o.data.loop_triangles) for o in [])
 for o in m:o.data.calc_loop_triangles()
 pts=[o.matrix_world@Vector(v) for o in m for v in o.bound_box]
 return {'objects':len(m),'triangles':sum(len(o.data.loop_triangles) for o in m),'material_slots':len({x.name for o in m for x in o.data.materials}),'bounds':[[min(v[i] for v in pts) for i in range(3)],[max(v[i] for v in pts) for i in range(3)]]}
def export_col(c,file):
 bpy.ops.object.select_all(action='DESELECT')
 # Export only asset; scene ground & cameras are absent.
 c.hide_viewport=False;c.hide_render=False
 for o in c.objects:o.select_set(True)
 bpy.context.view_layer.objects.active=list(c.objects)[0]
 bpy.ops.export_scene.gltf(filepath=str(OUT/file),export_format='GLB',use_selection=True,export_apply=True,export_yup=True,export_draco_mesh_compression_enable=False)
 bpy.ops.object.select_all(action='DESELECT')

# Separate optimized export collections. Editable source keeps named individual pieces.
def batch(c):
 global COL
 COL=bpy.data.collections.new(c.name+' EXPORT_BAKE');bpy.context.scene.collection.children.link(COL)
 groups={}
 for o in list(c.objects):
  if o.type!='MESH':continue
  sig=tuple(m.name for m in o.data.materials)
  groups.setdefault(sig,[]).append(o)
 for sig,objs in groups.items():
  copies=[]
  for src in objs:
   o=src.copy();o.data=src.data.copy();COL.objects.link(o);copies.append(o)
  bpy.ops.object.select_all(action='DESELECT')
  for o in copies:o.select_set(True)
  bpy.context.view_layer.objects.active=copies[0]
  if len(copies)>1:bpy.ops.object.join()
  o=bpy.context.view_layer.objects.active;o.name='Baked | '+sig[0]
 bpy.ops.object.select_all(action='DESELECT')
 return COL
# Only duplicate small model geometry, then discard temporary export objects after writing.
met={}
for c,tag,path in ((near,'near','Northmere-coach-near.glb'),(far,'far','Northmere-coach-far.glb')):
 met[tag]={'editable':metrics(c)}
 b=batch(c)
 export_col(b,path)
 met[tag]['export']=metrics(b)
 for o in list(b.objects):bpy.data.objects.remove(o,do_unlink=True)
 bpy.data.collections.remove(b)

(OUT/'asset-metrics.json').write_text(json.dumps(met,indent=2))
print('ASSET_METRICS',json.dumps(met))
# Independently usable source contains both original lod collections and presentation studio.
far.hide_render=True;far.hide_viewport=True
COL=bpy.data.collections.new('Studio | visual proof only');bpy.context.scene.collection.children.link(COL)
floor=mat('Warm grey concrete photographic backdrop',(.20,.195,.18),0,.67)
nd=floor.node_tree.nodes;lk=floor.node_tree.links;p=nd.get('Principled BSDF');noise=nd.new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=6;noise.inputs['Detail'].default_value=3;noise.inputs['Roughness'].default_value=.67
geo=nd.new('ShaderNodeTexCoord');lk.new(geo.outputs['Object'],noise.inputs['Vector']);bump=nd.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.18;bump.inputs['Distance'].default_value=.045;lk.new(noise.outputs['Fac'],bump.inputs['Height']);lk.new(bump.outputs['Normal'],p.inputs['Normal'])
cube('Neutral display floor',(0,0,-.155),(1000,1000,.3),floor)
stage=mat('Dark slightly worn raised presentation mat',(.16,.17,.16),0,.69)
# Thin outline under wheels for visual contrast, no rails or active transport system.
cube('Flat photographic presentation pad',(0,0,-.015),(19.8,4.0,.015),stage,.006)
def area(name,pos,power,size,color,target=(0,0,2),shape='DISK',sy=1):
 d=bpy.data.lights.new(name,'AREA');d.energy=power;d.shape=shape;d.size=size;d.color=color
 if shape=='RECTANGLE':d.size_y=sy
 o=bpy.data.objects.new(name,d);COL.objects.link(o);o.location=pos;o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler();return o
key=area('Soft window daylight',(-7,-11,11),3900,9,(1,.87,.73),shape='RECTANGLE',sy=8)
rim=area('Cool long steel reflection',(1,8,8),4200,15,(.70,.83,1),shape='RECTANGLE',sy=5)
fac=area('Large bright side strip',(3,-8,5.5),2300,14,(.86,.94,1),shape='RECTANGLE',sy=2)
end=area('End rim', (11,4,7),1900,5,(1,.85,.66))
world=bpy.data.worlds.new('Northmere studio ambient');bpy.context.scene.world=world;world.use_nodes=True
world.node_tree.nodes['Background'].inputs[0].default_value=(.56,.66,.80,1);world.node_tree.nodes['Background'].inputs[1].default_value=.37
def cam(n,pos,target,lens):
 d=bpy.data.cameras.new(n);o=bpy.data.objects.new(n,d);COL.objects.link(o);o.location=pos;d.lens=lens;d.clip_end=400;o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler();return o
day=cam('01 | full three quarter', (17,-25,10.5),(0,0,2.0),54)
dusk=cam('02 | opposite low view',(-15,22,8.6),(0.1,0,1.95),51)
s=bpy.context.scene;s.camera=day;s.render.engine='CYCLES';s.cycles.samples=72;s.cycles.use_denoising=False;s.cycles.max_bounces=6;s.cycles.transparent_max_bounces=4;s.render.resolution_x=1320;s.render.resolution_y=780;s.render.resolution_percentage=100;s.render.threads_mode='FIXED';s.render.threads=4;s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast';s.render.image_settings.file_format='PNG';s.render.film_transparent=False
# visible showroom only; actual rendering below
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'Northmere-coach.blend'),compress=True)
s.render.filepath=str(OUT/'01-day-near.png');bpy.ops.render.render(write_still=True)
key.data.energy=1800;key.data.color=(.83,.54,.30);rim.data.energy=2000;rim.data.color=(.28,.45,1);fac.data.energy=1150;fac.data.color=(.75,.88,1);end.data.energy=1800;end.data.color=(1,.66,.36);world.node_tree.nodes['Background'].inputs[0].default_value=(.38,.48,.75,1);world.node_tree.nodes['Background'].inputs[1].default_value=.18
warm.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=.62
s.camera=dusk;s.render.filepath=str(OUT/'02-dusk-opposite.png');bpy.ops.render.render(write_still=True)
print('DONE')
