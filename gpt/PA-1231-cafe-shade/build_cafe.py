import bpy,math,pathlib,json,hashlib,random,struct
from mathutils import Vector,Matrix
from math import cos,sin,pi,sqrt
P=pathlib.Path(__file__).resolve().parent
src=P/'metadata'/'PH-outdoor-table-chair-source.glb';expect='b0a0560449e9516889f2bd311afa8ace065c0ab714a2d3dadc43cff5d666585b'
assert hashlib.sha256(src.read_bytes()).hexdigest()==expect
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.context.preferences.filepaths.save_version=0
bpy.ops.import_scene.gltf(filepath=str(src));bpy.context.view_layer.update()
original=[o for o in bpy.context.scene.objects if o.type=='MESH'];assert len(original)==3
source_mats=[m for m in bpy.data.materials if 'outdoor_table_chair' in m.name]
source_images=[i for i in bpy.data.images if i.packed_file]
def digest_images():
 return {i.name:{'sha256':hashlib.sha256(bytes(i.packed_file.data)).hexdigest(),'pixels':list(i.size)} for i in source_images}
source_img_proof=digest_images()
def mat(n,c,metal=0,rough=.5,coat=0):
 m=bpy.data.materials.new(n);m.diffuse_color=(*c,1);m.use_nodes=True;s=m.node_tree.nodes.get('Principled BSDF')
 for k,v in [('Base Color',(*c,1)),('Metallic',metal),('Roughness',rough),('Coat Weight',coat),('Coat Roughness',.25)]:s.inputs[k].default_value=v
 return m
canvas=mat('Original oatmeal linen canopy',(.68,.57,.42),0,.69,.03)
canvas_dark=mat('Original weathered cream canopy variation',(.60,.52,.40),0,.73,.03)
hem=mat('Original muted teal canvas binding',(.042,.18,.19),0,.71)
thread=mat('Original warm linen stitch',(.54,.44,.31),0,.70)
steel=mat('Original graphite powder-coated umbrella ornament',(.049,.065,.066),.55,.38,.12)
bronze=mat('Original satin warm metal visual trim',(.29,.23,.16),.70,.35,.11)
stone=mat('Original basalt-shelf visual base',(.105,.108,.104),.05,.67)
ceram=mat('Original warm unbranded ceramic',(.69,.62,.48),0,.29,.18)
ceram2=mat('Original smoked teal ceramic',(.047,.17,.17),0,.29,.18)
coffee=mat('Original dark cafe decorative liquid appearance',(.063,.025,.011),0,.17,.22)
# Original authored fabric micro-weave & tiny shade texture — no external bitmaps.
rng=random.Random(1213109)
W=512
col=bpy.data.images.new('Original woven linen tint',width=W,height=W,alpha=True);norm=bpy.data.images.new('Original woven linen micro normal',width=W,height=W,alpha=True);norm.colorspace_settings.name='Non-Color'
cp=[];np=[]
for j in range(W):
 for i in range(W):
  warp=cos(2*pi*i/4.0);weft=cos(2*pi*j/4.0);v=.94+.028*warp+.023*weft+.028*(rng.random()-.5)+.014*sin(i*.04+j*.037)
  cp.extend((min(1,v),min(1,v),min(1,v),1))
  dx=.14*sin(2*pi*i/4.0);dy=.14*sin(2*pi*j/4.0);n=Vector((-dx,-dy,1));n.normalize();np.extend((n.x*.5+.5,n.y*.5+.5,n.z*.5+.5,1))
col.pixels.foreach_set(cp);col.pack();norm.pixels.foreach_set(np);norm.pack()
for m,base in [(canvas,(.76,.65,.47,1)),(canvas_dark,(.72,.61,.44,1)),(hem,(.075,.27,.29,1)),(thread,(.62,.49,.34,1))]:
 nd=m.node_tree.nodes;lk=m.node_tree.links;tex=nd.new('ShaderNodeTexImage');tex.image=col;mul=nd.new('ShaderNodeMixRGB');mul.blend_type='MULTIPLY';mul.inputs[0].default_value=1;mul.inputs[2].default_value=base;lk.new(tex.outputs['Color'],mul.inputs[1]);lk.new(mul.outputs['Color'],nd.get('Principled BSDF').inputs['Base Color'])
 nt=nd.new('ShaderNodeTexImage');nt.image=norm;nm=nd.new('ShaderNodeNormalMap');nm.inputs['Strength'].default_value=.32;lk.new(nt.outputs['Color'],nm.inputs['Color']);lk.new(nm.outputs['Normal'],nd.get('Principled BSDF').inputs['Normal'])
 nd.get('Principled BSDF').inputs['Sheen Weight'].default_value=.10
# Original small visually speckled stone bitmap
st=bpy.data.images.new('Original muted mineral-speckle tint',width=256,height=256,alpha=True);pix=[]
for y in range(256):
 for x in range(256):
  q=.23+.047*(rng.random()-.5)+.018*cos(x*.025+y*.034);pix.extend((q*.98,q,q*.97,1))
st.pixels.foreach_set(pix);st.pack();n=stone.node_tree.nodes.new('ShaderNodeTexImage');n.image=st;stone.node_tree.links.new(n.outputs['Color'],stone.node_tree.nodes.get('Principled BSDF').inputs['Base Color'])
COL=None
texmat=(canvas,canvas_dark,hem,thread,stone)
def mesh(n,vs,fs,m,smooth=False):
 a=bpy.data.meshes.new(n);a.from_pydata(vs,[],fs);a.update();o=bpy.data.objects.new(n,a);COL.objects.link(o);a.materials.append(m)
 if smooth:
  for f in a.polygons:f.use_smooth=True
 if m in texmat:
  uv=a.uv_layers.new(name='Original scenic UV')
  for f in a.polygons:
   ax=max(range(3),key=lambda i:abs(f.normal[i]));axes=[i for i in range(3) if i!=ax]
   if m in (canvas,canvas_dark):axes=[0,1]
   for i in f.loop_indices:
    v=a.vertices[a.loops[i].vertex_index].co;uv.data[i].uv=(v[axes[0]]*(2.4 if m!=stone else .7),v[axes[1]]*(2.4 if m!=stone else .7))
 return o
def box(n,c,d,m,b=0,seg=2):
 x,y,z=[q/2 for q in d];vs=[(c[0]+j*x,c[1]+k*y,c[2]+l*z) for l in(-1,1) for k in(-1,1) for j in(-1,1)]
 fs=[(0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),(0,4,6,2),(1,3,7,5)]
 o=mesh(n,vs,fs,m)
 if b:
  bpy.context.view_layer.objects.active=o;k=o.modifiers.new('Soft visual edge','BEVEL');k.width=b;k.segments=seg;bpy.ops.object.modifier_apply(modifier=k.name)
  try:mo=o.modifiers.new('Weighted face normals','WEIGHTED_NORMAL');bpy.ops.object.modifier_apply(modifier=mo.name)
  except:pass
 return o
def tube(n,ps,r,m,segments,closed=False):
 # Mesh tube along artistic curve with no actual moving mechanism.
 ps=[Vector(p) for p in ps];N=len(ps)
 vs=[]
 for j,p in enumerate(ps):
  prev=ps[(j-1)%N] if closed or j>0 else ps[0]
  nex=ps[(j+1)%N] if closed or j<N-1 else ps[-1]
  d=nex-prev
  if d.length<1e-7:d=Vector((0,0,1))
  d.normalize();x=d.cross(Vector((0,0,1)))
  if x.length<.12:x=d.cross(Vector((0,1,0)))
  x.normalize();y=d.cross(x)
  for i in range(segments):
   a=i*2*pi/segments;vs.append(tuple(p+r*(cos(a)*x+sin(a)*y)))
 fs=[(j*segments+i,j*segments+(i+1)%segments,((j+1)%N)*segments+(i+1)%segments,((j+1)%N)*segments+i) for j in range(N if closed else N-1) for i in range(segments)]
 if not closed:fs += [tuple(reversed(range(segments))),tuple((N-1)*segments+i for i in range(segments))]
 return mesh(n,vs,fs,m,True)
def lathe(n,c,profile,m,segments=32):
 vs=[(c[0]+r*cos(i*2*pi/segments),c[1]+r*sin(i*2*pi/segments),c[2]+z) for r,z in profile for i in range(segments)]
 fs=[(j*segments+i,j*segments+(i+1)%segments,(j+1)*segments+(i+1)%segments,(j+1)*segments+i) for j in range(len(profile)-1) for i in range(segments)]
 fs.extend([tuple(reversed(range(segments))),tuple((len(profile)-1)*segments+i for i in range(segments))])
 return mesh(n,vs,fs,m,True)
def make_furniture(near):
 global COL
 COL=bpy.data.collections.new('L0 | detailed table-chair and canopy' if near else 'L1 | reduced static furniture and canopy')
 bpy.context.scene.collection.children.link(COL)
 counts={}
 for src_o in original:
  ob=src_o.copy();ob.data=src_o.data.copy();COL.objects.link(ob)
  name=src_o.name;ob.name=('Near | ' if near else 'Far | ')+name
  # unchanged source mesh/material/UV at close tier; far reduce only visual meshes.
  if not near:
   bpy.context.view_layer.objects.active=ob
   mod=ob.modifiers.new('Distant static detail reduction','DECIMATE');mod.decimate_type='COLLAPSE';mod.ratio=.62 if 'table' in name.split('_')[-1] else .55
   bpy.ops.object.modifier_apply(modifier=mod.name)
  ob.data.calc_loop_triangles();counts[name]=len(ob.data.loop_triangles)
 return COL,counts
def canopy(near):
 cx=-.08;cy=-.08;R=1.15;N=8;seg=14 if near else 5;rad=11 if near else 4;z0=2.33
 def pos(k,t,u):
  a=(k+t)*2*pi/N
  # A fabric panel is gently sagged between radial visual seams and has a softened octagonal outline.
  radius=R*u*(.984-.037*sin(pi*t)**2)
  z=z0-.35*u**.73-.040*sin(pi*t)**2*u**1.8-.009*sin(t*4*pi)*u**3
  return(cx+radius*cos(a),cy+radius*sin(a),z)
 for k in range(N):
  vs=[pos(k,t/seg,.018+(1-.018)*i/rad) for i in range(rad+1) for t in range(seg+1)]
  fs=[(i*(seg+1)+j,i*(seg+1)+j+1,(i+1)*(seg+1)+j+1,(i+1)*(seg+1)+j) for i in range(rad) for j in range(seg)]
  # Panels share exact seam vertices in position; decorative crease is narrow.
  o=mesh(f'Canvas panel {k+1}',vs,fs,canvas if k%3 else canvas_dark,True)
  if near:
   seam=[pos(k,0,.04+.96*i/12) for i in range(13)]
   tube('Subtle top canvas seam',[(x,y,z+.0025) for x,y,z in seam],.0035,thread,6)
  # Wide bound hem, visually a cloth fabric edge not metallic ribs.
  points=[pos(k,t/seg,1.0) for t in range(seg+1)]
  inpts=[pos(k,t/seg,.974) for t in range(seg+1)]
  combined=[(x,y,z+.0045) for x,y,z in points+inpts]
  fs=[(i,i+1,i+1+len(points),i+len(points)) for i in range(seg)]
  mesh('Deep teal stitched edge band',combined,fs,hem,True)
 # Thin edge piping stays visible in distant silhouette.
 path=[pos(k,j/(seg if near else 5),1.0) for k in range(N) for j in range(seg if near else 5)]
 tube('Continuous textile hem',path,.006 if near else .009,hem,6 if near else 4,True)
 # Static underside ribs + hub only visible decoration, no functional folding system.
 for k in range(N):
  a=2*pi*k/N
  pts=[pos(k,0,u) for u in(.08,.28,.53,.78,.975)]
  tube('Slim fixed under-canopy visual rib',[(x,y,z-.022) for x,y,z in pts],.008,steel,8 if near else 5)
 lathe('Small cap over fabric apex',(cx,cy,z0-.025),[(.029,0),(.037,.023),(.029,.044),(.013,.054)],bronze,24 if near else 10)
 # Stand is visibly offset from the table, with a decorative bent static overhang.
 bx=1.23;by=-.09
 box('Dark bevelled weighted base visual',(bx,by,.047),(.47,.48,.094),stone,.026 if near else .010,3 if near else 1)
 lathe('Low circular decorative stem foot',(bx,by,.094),[(.096,0),(.096,.018),(.052,.045)],steel,40 if near else 14)
 tube('Tall static graphite post',[(bx,by,.115),(bx,by,2.14)],.035,steel,24 if near else 10)
 arm=[(bx,by,2.11),(bx-.015,by,2.20),(bx-.08,by,2.30),(bx-.19,by,2.39),(bx-.39,by,2.43),(bx-.65,by,2.43),(bx-.97,by,2.40),(cx,cy,2.38)]
 tube('Curved static offset shade arm',arm,.031,steel,20 if near else 8)
 tube('Small fixed top shade attachment',[(cx,cy,2.38),(cx,cy,z0+.026)],.023,bronze,20 if near else 8)
 if near:
  for z in(.145,1.84,2.09):lathe('Narrow decorative metal collar',(bx,by,z),[(.043,0),(.043,.025)],bronze,24)
def cups(near):
 # Two small unbranded purely decorative cafe cups and saucers; no additional model source.
 for i,(x,y,c) in enumerate([(-.18,-.14,ceram),(.09,.09,ceram2)]):
  z=.727
  lathe('Small plain ceramic saucer',(x,y,z),[(.025,0),(.060,.003),(.070,.012),(.067,.019),(.040,.016),(.018,.012)],c,36 if near else 12)
  lathe('Hollow-rim ceramic scene cup',(x,y,z+.017),[(.022,0),(.033,0),(.041,.015),(.043,.067),(.040,.084),(.035,.080),(.033,.022),(.015,.018)],c,40 if near else 14)
  lathe('Decorative dark cup surface',(x,y,z+.017),[(.026,.061),(.034,.062),(.021,.062)],coffee,30 if near else 12)
  if near:
   # fixed small ceramic handle ornament, not connected to any operational part.
   a=1 if i==0 else -1;path=[(x+a*(.042+.024*sin(pi*j/10)),y,z+.042+.025*cos(pi*j/10)) for j in range(11)]
   tube('Rounded ceramic handle',path,.006,c,10)
near,ncounts=make_furniture(True);canopy(True);cups(True)
far,fcounts=make_furniture(False);canopy(False);cups(False)
for o in original:bpy.data.objects.remove(o,do_unlink=True)
assert digest_images()==source_img_proof
def metrics(c):
 objs=[o for o in c.objects if o.type=='MESH'];bpy.context.view_layer.update()
 for o in objs:o.data.calc_loop_triangles()
 pts=[o.matrix_world@Vector(v) for o in objs for v in o.bound_box]
 return {'objects':len(objs),'triangles':sum(len(o.data.loop_triangles) for o in objs),'bounds':[[min(x[i] for x in pts) for i in range(3)],[max(x[i] for x in pts) for i in range(3)]],'material_count':len({m.name for o in objs for m in o.data.materials})}
def encode_metadata(path):
 b=path.read_bytes();_,_,_,jl,_=struct.unpack_from('<4sIIII',b);j=json.loads(b[20:20+jl]);j['asset']['extras']={'SourceAsset':'Outdoor Table Chair Set 01','SourceAuthor':'James Ray Cock (Poly Haven)','SourceLicense':'CC0 1.0','SourceURL':'https://polyhaven.com/a/outdoor_table_chair_set_01','LicenseURL':'https://polyhaven.com/license','SourceMirrorCommit':'9cfd381e85fd7903ac1bbe6d7cc5aeb16a085ddb','SourceSHA256':expect,'Modifications':'Original detailed source table/chair geometry and textures retained at close tier; static far reduction. Shade umbrella/cups and their textures authored for this visual-only candidate. No embedded scene, mechanics or game.'}
 raw=json.dumps(j,ensure_ascii=False,separators=(',',':')).encode();raw+=b' '*((-len(raw))%4);rest=b[20+jl:];path.write_bytes(struct.pack('<4sII',b'glTF',2,20+len(raw)+len(rest))+struct.pack('<II',len(raw),0x4E4F534A)+raw+rest)
def baked(c,filename):
 global COL
 COL=bpy.data.collections.new('Temporary batch');bpy.context.scene.collection.children.link(COL);groups={}
 for ob in c.objects:groups.setdefault(tuple(m.name for m in ob.data.materials),[]).append(ob)
 for sig,objs in groups.items():
  bpy.ops.object.select_all(action='DESELECT');cop=[]
  for ob in objs:
   o=ob.copy();o.data=ob.data.copy();COL.objects.link(o);o.select_set(True);cop.append(o)
  bpy.context.view_layer.objects.active=cop[0]
  if len(cop)>1:bpy.ops.object.join()
  bpy.context.view_layer.objects.active.name='Baked static | '+sig[0]
 bpy.ops.object.select_all(action='DESELECT')
 for ob in COL.objects:ob.select_set(True)
 bpy.context.view_layer.objects.active=list(COL.objects)[0]
 met=metrics(COL)
 bpy.ops.export_scene.gltf(filepath=str(P/filename),use_selection=True,export_format='GLB',export_apply=True,export_yup=True,export_draco_mesh_compression_enable=False,export_animations=False,export_skins=False)
 encode_metadata(P/filename)
 for ob in list(COL.objects):bpy.data.objects.remove(ob,do_unlink=True)
 bpy.data.collections.remove(COL);return met
stats={'source':{'source_sha256':expect,'triangles':sum(ncounts.values()),'source_texture_original_packed_bytes':source_img_proof,'near_furniture_triangles':ncounts,'far_furniture_triangles':fcounts}}
for c,tag in((near,'near'),(far,'far')):stats[tag]={'editable':metrics(c),'export':baked(c,f'Sage-Cafe-Shade-{tag}.glb')}
assert digest_images()==source_img_proof
(P/'asset-metrics.json').write_text(json.dumps(stats,indent=2));print('METRICS',json.dumps(stats))
far.hide_render=True;far.hide_viewport=True
COL=bpy.data.collections.new('Studio | photo ground and cameras only');bpy.context.scene.collection.children.link(COL)
ground=mat('Original neutral paved surface proof',(.24,.235,.215),0,.70)
nd=ground.node_tree.nodes;lk=ground.node_tree.links;n=nd.new('ShaderNodeTexNoise');n.inputs['Scale'].default_value=14;n.inputs['Detail'].default_value=3;t=nd.new('ShaderNodeTexCoord');lk.new(t.outputs['Object'],n.inputs['Vector']);b=nd.new('ShaderNodeBump');b.inputs['Strength'].default_value=.2;b.inputs['Distance'].default_value=.012;lk.new(n.outputs['Fac'],b.inputs['Height']);lk.new(b.outputs['Normal'],nd.get('Principled BSDF').inputs['Normal'])
mesh('Neutral artwork floor only',[(-200,-200,-.008),(200,-200,-.008),(200,200,-.008),(-200,200,-.008)],[(0,1,2,3)],ground)
def area(n,pos,e,size,col,t=(0,0,1.15)):
 d=bpy.data.lights.new(n,'AREA');d.energy=e;d.size=size;d.color=col;o=bpy.data.objects.new(n,d);COL.objects.link(o);o.location=pos;o.rotation_euler=(Vector(t)-o.location).to_track_quat('-Z','Y').to_euler();return o
key=area('Sunlit side window',( -3,-4,5.3),720,3.0,(1,.88,.69))
rim=area('Diffuse sky rim',(3,3.3,4.3),460,4.0,(.68,.83,1))
fill=area('Soft front bounce',(-3,2.4,3.0),180,3.0,(.87,.94,1))
s=bpy.context.scene;world=bpy.data.worlds.new('Soft outdoor neutral visual');s.world=world;world.use_nodes=True;bg=world.node_tree.nodes['Background'];bg.inputs[0].default_value=(.7,.78,.88,1);bg.inputs[1].default_value=.43
def cam(n,pos,target,lens):
 d=bpy.data.cameras.new(n);o=bpy.data.objects.new(n,d);COL.objects.link(o);o.location=pos;o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler();d.lens=lens;d.clip_end=150;return o
c0=cam('01 | detailed leisure set',(-3.8,-4.4,3.25),(.28,-.05,1.20),46);c1=cam('02 | distant static leisure set',(-6.15,-7.15,4.45),(.28,-.05,1.12),52)
s.camera=c0;s.render.engine='CYCLES';s.cycles.samples=76;s.cycles.use_denoising=False;s.cycles.max_bounces=6;s.render.resolution_x=1320;s.render.resolution_y=840;s.render.resolution_percentage=100;s.render.threads_mode='FIXED';s.render.threads=4;s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast';s.render.image_settings.file_format='PNG'
bpy.ops.wm.save_as_mainfile(filepath=str(P/'Sage-Cafe-Shade.blend'),compress=True)
s.render.filepath=str(P/'01-near.png');bpy.ops.render.render(write_still=True)
near.hide_render=True;near.hide_viewport=True;far.hide_render=False;far.hide_viewport=False;s.camera=c1;s.cycles.samples=48;s.render.filepath=str(P/'02-far.png');bpy.ops.render.render(write_still=True)
print('DONE')
