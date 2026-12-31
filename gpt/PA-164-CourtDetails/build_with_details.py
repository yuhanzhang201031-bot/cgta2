"""Fictional civic exterior-art stage. Imports only exact local GLB dependencies.
No real geography, route behavior, gameplay, or modification of source geometry.
Run in isolated Blender process: blender -b --threads 3 --disable-autoexec -P build_court.py -- --root <archive parent> [--preview]
"""
from pathlib import Path
import bpy,math,json,hashlib,zipfile,argparse,sys,itertools,random,struct
from mathutils import Vector,Matrix
from bpy_extras.object_utils import world_to_camera_view
P=Path(__file__).resolve().parent;W=P/'work';O=P/'output';W.mkdir(exist_ok=True);O.mkdir(exist_ok=True)
ap=argparse.ArgumentParser();ap.add_argument('--root',type=Path,default=P.parent);ap.add_argument('--preview',action='store_true')
args=ap.parse_args(sys.argv[sys.argv.index('--')+1:]if '--' in sys.argv else []);root=args.root.resolve()
deps=json.loads((P/'base-dependencies.json').read_text())
sha=lambda b:hashlib.sha256(b).hexdigest()
for r in deps:
 p=(root/r['archive_path']).resolve();assert p.is_relative_to(root) and p.stat().st_size==r['archive_bytes'] and sha(p.read_bytes())==r['archive_sha256']
 with zipfile.ZipFile(p) as z:
  assert z.testzip() is None;b=z.read(r['member']);assert sha(b)==r['glb_sha256'] and len(b)==r['glb_bytes']
 (W/(r['key']+'.glb')).write_bytes(b)
bpy.ops.wm.read_factory_settings(use_empty=True);s=bpy.context.scene;bpy.context.preferences.filepaths.save_version=0
# All source building dimensions and mesh data remain exact. Positions are art-stage local, not real coordinates.
def verts(obs):return [o.matrix_world@v.co for o in obs if o.type=='MESH'for v in o.data.vertices]
def bounds(obs):
 v=verts(obs);return [[min(p[i]for p in v)for i in range(3)],[max(p[i]for p in v)for i in range(3)]]
def trinum(obs):
 n=0
 for o in obs:
  if o.type=='MESH':o.data.calc_loop_triangles();n+=len(o.data.loop_triangles)
 return n
def fingerprint(obs):
 h=hashlib.sha256()
 for o in sorted(obs,key=lambda n:n.name):
  if o.type!='MESH':continue
  m=o.data
  for v in m.vertices:h.update(struct.pack('3f',*v.co))
  for poly in m.polygons:h.update(struct.pack('II',len(poly.vertices),poly.material_index));h.update(struct.pack('I'*len(poly.vertices),*poly.vertices))
  for uv in m.uv_layers:
   for x in uv.data:h.update(struct.pack('2f',*x.uv))
 return h.hexdigest()
groups={};proof=[]
for i,r in enumerate(deps[:-1],1):
 old=set(s.objects);bpy.ops.import_scene.gltf(filepath=str(W/(r['key']+'.glb')));obs=list(set(s.objects)-old);bpy.context.view_layer.update()
 start={o.name:o.matrix_world.copy() for o in obs};b0=bounds(obs);tris=trinum(obs);fp=fingerprint(obs)
 T=Matrix.Translation(r['loc'])@Matrix.Rotation(math.radians(r['yaw']),4,'Z')
 e=bpy.data.objects.new('Asset reference | '+r['key'],None);s.collection.objects.link(e);e.matrix_world=T
 e['source_member']=r['member'];e['source_sha256']=r['glb_sha256'];e['static_art_only']=True
 for o in obs:
  if o.parent is None:o.parent=e;o.matrix_world=T@start[o.name]
  if o.type=='MESH':o.pass_index=i
 bpy.context.view_layer.update()
 b=bounds(obs);err=max(abs(o.matrix_world[x][y]-(T@start[o.name])[x][y])for o in obs for x in range(4)for y in range(4))
 assert tris==r['triangles']==trinum(obs) and fp==fingerprint(obs) and err<0.00005,(r['key'],tris,r['triangles'],err)
 em=0
 for m in {m for o in obs if o.type=='MESH'for m in o.data.materials if m}:
  if not m.use_nodes:continue
  for n in m.node_tree.nodes:
   if n.type=='BSDF_PRINCIPLED':
    c=n.inputs.get('Emission Color');a=n.inputs.get('Emission Strength')
    if c and a and (c.is_linked or max(c.default_value[:3])>0) and (a.is_linked or a.default_value>0):em+=1
 groups[r['key']]=obs
 proof.append({'key':r['key'],'passIndex':i,'sourceSHA':r['glb_sha256'],'sourceTriangles':tris,'placedTriangles':trinum(obs),'meshObjects':sum(o.type=='MESH'for o in obs),'localMeshAndUVFingerprintBefore':fp,'localMeshAndUVFingerprintAfter':fingerprint(obs),'untransformedBounds':b0,'placedBounds':b,'rigidMatrixResidual':err,'originalApronTop':r['grade'],'placedApronTop':r['grade']+r['loc'][2],'sourceEmissivePrincipledCount':em,'foregroundPavingZ':-.028})
# Ensure full original lot AABBs do not overlap. This is static art assembly only.
clearances=[]
for a,b in itertools.combinations(proof,2):
 p,q=a['placedBounds'],b['placedBounds']
 dx=max(p[0][0]-q[1][0],q[0][0]-p[1][0]);dy=max(p[0][1]-q[1][1],q[0][1]-p[1][1])
 assert dx>=-.0001 or dy>=-.0001,(a['key'],b['key'],dx,dy)
 clearances.append({'a':a['key'],'b':b['key'],'separationX':dx,'separationY':dy,'aabbOverlap':False})
# Static stage materials: shallow textured limestone, asphalt accents, warm stone planter, water reflecting recessed court.
def mat(name,c,rough=.8,noise_scale=20,delta=.11,metal=0,emit=0,pave=False):
 m=bpy.data.materials.new(name);m.use_nodes=True;n=m.node_tree.nodes;lk=m.node_tree.links;bs=n.get('Principled BSDF')
 bs.inputs['Roughness'].default_value=rough;bs.inputs['Metallic'].default_value=metal
 g=n.new('ShaderNodeNewGeometry');t=n.new('ShaderNodeTexNoise');t.inputs['Scale'].default_value=noise_scale;t.inputs['Detail'].default_value=2.5;lk.new(g.outputs['Position'],t.inputs['Vector'])
 r=n.new('ShaderNodeValToRGB');r.color_ramp.elements[0].position=.15;r.color_ramp.elements[0].color=(*(max(0,v*(1-delta))for v in c),1);r.color_ramp.elements[1].position=.86;r.color_ramp.elements[1].color=(*(min(1,v*(1+delta))for v in c),1);lk.new(t.outputs['Fac'],r.inputs[0]);lk.new(r.outputs['Color'],bs.inputs['Base Color'])
 b=n.new('ShaderNodeBump');b.inputs['Strength'].default_value=.18;b.inputs['Distance'].default_value=.023;lk.new(t.outputs['Fac'],b.inputs['Height']);lk.new(b.outputs['Normal'],bs.inputs['Normal'])
 if pave:
  k=n.new('ShaderNodeTexBrick');k.inputs['Scale'].default_value=1;k.inputs['Brick Width'].default_value=1.35;k.inputs['Row Height'].default_value=.68;k.inputs['Mortar Size'].default_value=.018;k.inputs['Mortar Smooth'].default_value=.013;k.inputs['Color1'].default_value=(*c,1);k.inputs['Color2'].default_value=(*(v*.86 for v in c),1);k.inputs['Mortar'].default_value=(*(v*.64 for v in c),1);lk.new(g.outputs['Position'],k.inputs['Vector']);mx=n.new('ShaderNodeMixRGB');mx.blend_type='MULTIPLY';mx.inputs[0].default_value=.42;lk.new(k.outputs['Color'],mx.inputs[1]);lk.new(r.outputs['Color'],mx.inputs[2]);lk.new(mx.outputs[0],bs.inputs['Base Color']);bb=n.new('ShaderNodeBump');bb.invert=True;bb.inputs['Strength'].default_value=.18;bb.inputs['Distance'].default_value=.023;lk.new(k.outputs['Fac'],bb.inputs['Height']);lk.new(b.outputs['Normal'],bb.inputs['Normal']);lk.new(bb.outputs['Normal'],bs.inputs['Normal'])
 if emit:
  bs.inputs['Emission Color'].default_value=(*c,1);bs.inputs['Emission Strength'].default_value=emit
 return m
materials={'under':mat('Neutral concealed art support',(.19,.205,.20),.94,6,.14),'stone':mat('Offset limestone paving',(.38,.365,.33),.85,18,.12,pave=True),'darkstone':mat('Basalt plazas',(.18,.19,.194),.88,28,.14,pave=True),'asphalt':mat('Warm charcoal surrounding surface',(.065,.073,.079),.91,44,.17),'edge':mat('Warm coping stone',(.36,.35,.32),.74,16,.085),'green':mat('Low planted ground',(.125,.19,.094),.95,7,.35),'soil':mat('Fine bark mulch',(.078,.053,.033),.93,13,.27),'water':mat('Quiet dark pool',(.037,.132,.143),.16,2,.10,.25),'metal':mat('Dark bronze street furniture',(.061,.075,.078),.47,22,.07,.62),'wood':mat('Aged honey cedar slats',(.28,.163,.078),.67,8,.17),'glass':mat('Warm opal public lantern',(.90,.74,.47),.28,6,.03,0,.6),'strip':mat('Soft pale decorative terrazzo',(.47,.44,.36),.78,28,.11)}
batches={k:[[],[],0]for k in materials}
faces=[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
def box(k,x0,x1,y0,y1,z0,z1):
 if min(x1-x0,y1-y0,z1-z0)<=1e-6:return
 v,f,n=batches[k];i=len(v);v.extend([(x0,y0,z0),(x1,y0,z0),(x1,y1,z0),(x0,y1,z0),(x0,y0,z1),(x1,y0,z1),(x1,y1,z1),(x0,y1,z1)]);f.extend([tuple(i+j for j in q)for q in faces]);batches[k][2]+=1
# Ground top just below original broad apron top, intentionally hides buried sides. No real-world structural model.
box('under',-250,250,-160,250,-.78,-.55)
# Piecewise visual surfaces, full support under each existing building plinth; surfaces do not cover original top.
# Outer very large backdrop field below plaza level.
box('green',-250,250,-160,250,-.55,-.20)
# Primary court colors and boundary strips as non-functional artwork.
xs=[-94,-89,-72,-50,-45,-20,-15,-10,10,15,20,45,51,75,89,94]
ys=[-69,-58,-47,-35,-26,-20,-6,8,12,37,44,50,84,94,101]
# Rectangles cover visible stage without z-fighting; foreground lower dais cut from palette below reflecting pool.
for x0,x1 in zip(xs,xs[1:]):
 for y0,y1 in zip(ys,ys[1:]):
  x=(x0+x1)/2;y=(y0+y1)/2
  if abs(x)<20 and y<=12:style='stone'
  elif abs(x)<20 and 12<y<44:style='darkstone'
  elif abs(x)>75 or 37<y<44:style='asphalt'
  elif 20<abs(x)<45 and -26<y<8:style='darkstone'
  elif y<-47:style='darkstone'
  elif y>84:style='stone'
  else:style='stone'
  box(style,x0,x1,y0,y1,-.20,-.028 if style!='asphalt' else -.075)
# Shallow rectangular reflecting sculpture, raised above the continuous paved ground, no external terrain.
box('darkstone',-12.9,12.9,-40.8,-28.1,-.029,.09)
box('water',-12.2,12.2,-40.1,-28.8,.092,.235)
box('edge',-12.9,-12.2,-40.8,-28.1,.09,.46)
box('edge',12.2,12.9,-40.8,-28.1,.09,.46)
box('edge',-12.2,12.2,-40.8,-40.1,.09,.46)
box('edge',-12.2,12.2,-28.8,-28.1,.09,.46)
# Inset glittering nonfunctional stone lines, low green planters and seated terraces.
for x in (-17.7,17.7):
 for y in range(-55,11,5):
  box('strip',x-.024,x+.024,y-.65,y+.65,-.029,-.019)
for a in [(-22,-15,-55,-47),(15,22,-55,-47),(-47,-39,-40,-34),(39,47,-40,-34),(-12,-5,1,8),(5,12,1,8),(-53,-44,37,43),(42,51,43,48),(-92,-82,-37,-23),(-73,-61,-47,-37),(-69,-58,-24,-11),(61,69,-22,-12),(52,63,-45,-34),(79,91,-24,-10),(-91,-83,42,55),(-70,-60,48,61),(-71,-61,75,88),(-51,-41,85,96),(-14,-4,84,97),(13,23,86,97),(51,62,85,97),(77,88,67,81),(79,90,43,58)]:
 x0,x1,y0,y1=a
 box('edge',x0,x1,y0,y1,-.029,.44);box('soil',x0+.22,x1-.22,y0+.22,y1-.22,.441,.48);box('green',x0+.31,x1-.31,y0+.31,y1-.31,.481,.56)
# Six bench groups around the low water gallery, not attached to original buildings.
for x in (-16.1,16.1):
 for yy in (-42.9,-34.5,-26.0):
  box('metal',x-.36,x+.36,yy-1.4,yy-1.25,-.028,.46);box('metal',x-.36,x+.36,yy+1.25,yy+1.4,-.028,.46)
  for k in range(5):box('wood',x-.40+k*.155,x-.265+k*.155,yy-1.5,yy+1.5,.45,.54)
# Fine paving motifs around the reflecting pool, no road system.
for y in (-49,-24,13):
 box('strip',-13.8,13.8,y-.07,y+.07,-.028,-.018)
# Distinct planted/verge sculpture cubes kept below eye level.
def make_lathe(name,x,y,z,radii,ma,sides=12):
 v=[];f=[]
 for r,zz in radii:
  v += [(x+math.cos(j*math.tau/sides)*r,y+math.sin(j*math.tau/sides)*r,z+zz)for j in range(sides)]
 for q in range(len(radii)-1):
  for j in range(sides):j2=(j+1)%sides;f.append((q*sides+j,q*sides+j2,(q+1)*sides+j2,(q+1)*sides+j))
 f.extend([tuple(reversed(range(sides))),tuple((len(radii)-1)*sides+j for j in range(sides))]);m=bpy.data.meshes.new(name);m.from_pydata(v,[],f);m.update();o=bpy.data.objects.new(name,m);s.collection.objects.link(o);m.materials.append(materials[ma]);return o
lamps=[]
for x,y in [(-19,-60),(19,-60),(-19,-24),(19,-24),(-36,11),(36,11),(-69,43),(71,44)]:
 make_lathe('Decorative lamp base',x,y,-.028,[(.19,0),(.19,.22),(.09,.30),(.09,3.10),(.045,3.30)],'metal')
 make_lathe('Quiet opal lamp shade',x,y,3.25,[(.08,0),(.29,.14),(.30,.26),(.18,.34)],'glass')
 l=bpy.data.lights.new('Warm court point','POINT');l.energy=0;l.color=(1,.74,.44);l.shadow_soft_size=.6;ob=bpy.data.objects.new('Court lantern light',l);s.collection.objects.link(ob);ob.location=(x,y,3.35);lamps.append(l)
stage=[]
for k,(v,f,n) in batches.items():
 if not v:continue
 me=bpy.data.meshes.new('Court stage | '+k);me.from_pydata(v,[],f);me.update();ob=bpy.data.objects.new('Court stage | '+k,me);s.collection.objects.link(ob);me.materials.append(materials[k]);stage.append({'name':k,'cuboids':n,'triangles':2*len(f)})
# Exact source decorative foliage imported once, then four linked copies rather than duplicated assets.
old=set(s.objects);bpy.ops.import_scene.gltf(filepath=str(W/'maple.glb'));tree=list(set(s.objects)-old);bpy.context.view_layer.update();tb=bounds(tree);treeMeshes=[o for o in tree if o.type=='MESH'];treeTri=trinum(tree)
# keep source tree mesh matrix in world coords and create linked display instances only
for o in tree:o.hide_render=True;o.hide_viewport=True
trees=[]
for i,(x,y,sc,yaw)in enumerate([(-18.8,-50.5,.64,15),(18.9,-50.1,.70,-75),(-43,-36.7,.72,38),(43,-36.5,.66,156),(-8.5,4.2,.59,104),(8.5,4.1,.63,215),(-48.6,40.0,.62,73),(46.2,45.3,.64,268),(-87,-30,.83,12),(-67,-42,.81,95),(-64,-17.5,.74,188),(65,-17,.82,35),(57,-39,.75,132),(85,-17,.88,80),(-87,49,.77,140),(-65,54,.72,40),(-66,81,.88,278),(-46,90,.89,11),(-9,91,.81,121),(18,92,.88,209),(57,91,.83,87),(83,75,.84,65),(84,50,.74,23),(-85,108,.89,57),(-63,113,.96,27),(-44,119,.92,104),(-24,114,1.01,18),(-7,123,1.06,159),(12,114,.95,33),(31,122,.99,70),(52,111,.91,148),(74,119,1.02,203),(92,110,.9,284)]):
 z=-.20 if y>101 else .56;T=Matrix.Translation((x,y,z-tb[0][2]*sc))@Matrix.Rotation(math.radians(yaw),4,'Z')@Matrix.Scale(sc,4)
 inst=[]
 for o in treeMeshes:
  n=bpy.data.objects.new('Linked Maple %02d | '%i+o.name,o.data);s.collection.objects.link(n);n.matrix_world=T@o.matrix_world;inst.append(n)
 bpy.context.view_layer.update();b=bounds(inst)
 assert abs(b[0][2]-z)<.00004
 for g in proof:
  q=g['placedBounds'];dx=max(b[0][0]-q[1][0],q[0][0]-b[1][0]);dy=max(b[0][1]-q[1][1],q[0][1]-b[1][1]);assert dx>=-.03 or dy>=-.03,(i,g['key'],dx,dy)
 trees.append({'instance':i,'bounds':b,'displayScale':sc,'sourceTriangleCount':treeTri,'bottomResidual':abs(b[0][2]-z)})
# Cameras: elevated view of staggered urban court, and pedestrian view along planted plaza; no simulation.
world=bpy.data.worlds.new('Court gradient air');s.world=world;world.use_nodes=True;wn=world.node_tree.nodes;wl=world.node_tree.links;background=wn.get('Background')
tx=wn.new('ShaderNodeTexCoord');zz=wn.new('ShaderNodeSeparateXYZ');wl.new(tx.outputs['Normal'],zz.inputs[0]);r=wn.new('ShaderNodeValToRGB');r.color_ramp.elements[0].position=.02;r.color_ramp.elements[1].position=.9;wl.new(zz.outputs['Z'],r.inputs['Fac']);wl.new(r.outputs['Color'],background.inputs['Color'])
def light(name,energy,col,rot,angle):
 d=bpy.data.lights.new(name,'SUN');d.energy=energy;d.color=col;d.angle=math.radians(angle);o=bpy.data.objects.new(name,d);s.collection.objects.link(o);o.rotation_euler=tuple(math.radians(v)for v in rot);return d
sun=light('Wide western daylight',2.4,(1,.88,.74),(24,-32,-35),8);fill=light('Diffuse blue return',.34,(.64,.79,1),(48,18,145),55)
def camera(name,loc,tar,ortho=None,lens=38):
 c=bpy.data.cameras.new(name);ob=bpy.data.objects.new(name,c);s.collection.objects.link(ob)
 if ortho:c.type='ORTHO';c.ortho_scale=ortho
 else:c.lens=lens;c.sensor_width=36
 ob.location=loc;ob.rotation_euler=(Vector(tar)-ob.location).to_track_quat('-Z','Y').to_euler();c.clip_end=1200;return ob
wide=camera('Skyline from elevated promenade',(-4,-191,53),(0,22,28),None,41)
low=camera('Pedestrian looking across water gallery',(-7,-72,6.1),(0,26,19),None,24)
s.render.engine='CYCLES';s.cycles.samples=8 if args.preview else 22;s.cycles.use_denoising=False;s.cycles.seed=150;s.cycles.max_bounces=6;s.cycles.diffuse_bounces=3;s.cycles.glossy_bounces=3
s.render.resolution_x=780 if args.preview else 1400;s.render.resolution_y=510 if args.preview else 820;s.render.resolution_percentage=100;s.render.film_transparent=False;s.render.image_settings.file_format='PNG'
s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast';s.view_settings.exposure=.35
def lighting(night):
 if night:
  r.color_ramp.elements[0].color=(.19,.25,.40,1);r.color_ramp.elements[1].color=(.065,.109,.21,1);background.inputs['Strength'].default_value=.28;sun.energy=.22;sun.color=(.91,.74,.62);fill.energy=.14
  for d in lamps:d.energy=21
 else:
  r.color_ramp.elements[0].color=(.63,.74,.89,1);r.color_ramp.elements[1].color=(.34,.55,.83,1);background.inputs['Strength'].default_value=.59;sun.energy=2.75;sun.color=(1,.91,.80);fill.energy=.40
  for d in lamps:d.energy=0
# Optional ID masks produced from same rendering, one for each group. No extra artificial window emphasis.
def render(cam,night,name,masks=False):
 s.camera=cam;lighting(night);s.use_nodes=masks
 if not args.preview:s.render.resolution_y=760 if cam==wide else 900
 s.render.filepath=str(O/(name+'.png'))
 if masks:
  layer=s.view_layers[0];layer.use_pass_object_index=True;layer.use_pass_emit=True
  t=s.node_tree;t.nodes.clear();rl=t.nodes.new('CompositorNodeRLayers');co=t.nodes.new('CompositorNodeComposite');t.links.new(rl.outputs['Image'],co.inputs['Image'])
  for rr in proof:
   node=t.nodes.new('CompositorNodeIDMask');node.index=rr['passIndex'];node.use_antialiasing=True;t.links.new(rl.outputs['IndexOB'],node.inputs['ID value']);f=t.nodes.new('CompositorNodeOutputFile');f.base_path=str(O);f.file_slots[0].path=name+'-id-'+rr['key']+'-';f.format.file_format='PNG';f.format.color_mode='BW';t.links.new(node.outputs['Alpha'],f.inputs[0])
  if night:
   f=t.nodes.new('CompositorNodeOutputFile');f.base_path=str(O);f.file_slots[0].path=name+'-emit-';f.format.file_format='PNG';f.format.color_mode='RGB';t.links.new(rl.outputs['Emit'],f.inputs[0])
 bpy.ops.render.render(write_still=True)
geo={'buildings':proof,'separation':clearances,'stage':stage,'stageTriangles':sum(x['triangles']for x in stage),'treeSourceBounds':tb,'treeSourceTriangles':treeTri,'trees':trees,'windowMaterialsUntouched':True,'note':'Fictional static art stage. Ground top set to -0.028 under modeled apron top 0. Original source geometry and scale preserved. No performance claims.'}
(O/'geometry-proof.json').write_text(json.dumps(geo,indent=2))
# PA158: attach an independently reversible background-only extension after PA150's complete build.
sys.path.insert(0,str(P))
from backdrop import add_backdrop
set_backdrop_lighting=add_backdrop(s,wide,low,root,P,materials)
# PA164's small independently removable decorative plaza detail collection.
from details import add_details
detail_masks=add_details(s,wide,low,root,P,materials)
proof.extend(detail_masks)

# Extra real overlay ID masks; the seven original mask definitions remain unchanged.
proof.extend({'key':k,'passIndex':i} for k,i in [('back-library',8),('back-meridian',9),('back-oriel',10),('back-ridge',11),('back-ground',12),('back-sky',13)])
original_lighting=lighting
def lighting(night):
 original_lighting(night)
 set_backdrop_lighting(night)
if args.preview:
 render(wide,False,'preview-wide-day',True);render(low,False,'preview-street-day',True)
else:
 render(wide,False,'01-skyline-day',True);render(wide,True,'02-skyline-dusk',True);render(low,False,'03-street-day',True);render(low,True,'04-street-dusk',True)
print('PA150 actual renders complete')
