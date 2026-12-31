"""Original static civilian exterior portrait composition; no functional vehicles, real site or routes."""
from pathlib import Path
import bpy,hashlib,json,math,random,struct,sys
from mathutils import Matrix,Vector
P=Path(__file__).resolve().parent;R=P.parent
D={x['label']:x for x in json.loads((P/'dependencies.json').read_text())}
def fsha(p):
 with p.open('rb')as f:return hashlib.file_digest(f,'sha256').hexdigest()
for a in D.values():assert a['member_sha']==fsha(R/a['file'])
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene;bpy.context.preferences.filepaths.save_version=0
def coll(name):
 c=bpy.data.collections.new(name);s.collection.children.link(c);return c
art=coll('Original street-surface and planting artwork');light=coll('Static photography and lighting');proof=[]; groups={}
def geom(o):
 h=hashlib.sha256()
 for v in o.data.vertices:h.update(struct.pack('<fff',*v.co))
 for p in o.data.polygons:h.update(struct.pack('<I',len(p.vertices)));h.update(struct.pack('<'+'I'*len(p.vertices),*p.vertices));h.update(struct.pack('<I',p.material_index))
 for u in o.data.uv_layers:
  h.update(u.name.encode())
  for p in u.data:h.update(struct.pack('<ff',*p.uv))
 return h.hexdigest()
def bounds(obs):
 q=[o.matrix_world@Vector(v)for o in obs for v in o.bound_box if o.type=='MESH']
 return [[min(v[i]for v in q)for i in range(3)],[max(v[i]for v in q)for i in range(3)]]
def tri(obs):
 t=0
 for o in obs:o.data.calc_loop_triangles();t+=len(o.data.loop_triangles)
 return t
def T(x,y,z,yaw=0,scale=1):
 return Matrix.Translation((x,y,z))@Matrix.Rotation(math.radians(yaw),4,'Z')@Matrix.Scale(scale,4)
def import_source(key,name,mat,select=lambda o:True):
 c=coll(name);prev=set(s.objects);bpy.ops.import_scene.gltf(filepath=str(R/D[key]['file']));obs=list(set(s.objects)-prev);bpy.context.view_layer.update()
 meshes=[o for o in obs if o.type=='MESH'and select(o)];others=[o for o in obs if o not in meshes]
 assert meshes
 old={o:o.matrix_world.copy()for o in meshes};h={o:geom(o)for o in meshes};ma={o:[m.name for m in o.data.materials]for o in meshes}
 for o in meshes:
  o.parent=None;o.matrix_world=old[o]
  for a in list(o.users_collection):a.objects.unlink(o)
  c.objects.link(o)
 for o in others:bpy.data.objects.remove(o,do_unlink=True)
 for o in meshes:o.name=name+' | '+o.name;o.matrix_world=mat@old[o]
 bpy.context.view_layer.update()
 assert all(geom(o)==h[o] and [m.name for m in o.data.materials]==ma[o]for o in meshes)
 groups[name]=meshes
 proof.append({'label':name,'asset':key,'mesh_count':len(meshes),'triangles':tri(meshes),'bounds':bounds(meshes),'source_sha':D[key]['member_sha'],'mesh_and_material_slots_unchanged':True})
 return meshes
def instance_from(obs,name,mat,key):
 c=coll(name);cl=[]
 for o in obs:
  obj=o.copy();obj.data=o.data;obj.name=name+' | '+o.name.split('| ')[-1];c.objects.link(obj);obj.matrix_world=mat@o.matrix_world;cl.append(obj)
 bpy.context.view_layer.update()
 groups[name]=cl
 assert all(a.data==b.data for a,b in zip(obs,cl))
 proof.append({'label':name,'asset':key,'mesh_count':len(cl),'triangles':tri(cl),'bounds':bounds(cl),'source_sha':D[key]['member_sha'],'mesh_pointers_shared':True})
 return cl
# Architectural portraits, not a real location or facility layout.
N=import_source('NorthFold','NorthFold exterior portrait',T(-17.2,14.0,.035))
Q=import_source('RivetWorks','RivetWorks converted gallery portrait',T(13.3,11.45,0.0))
V=import_source('SlateParcel','Slate Parcel parked static art',T(-20.8,-2.6,-.16,79))
L=import_source('lamp','Existing CC0 lamp 1',T(-7.2,3.72,0,90,2.48))
for j,x in enumerate((-31.8,24.8),2):
 instance_from(L,'Existing CC0 lamp '+str(j),Matrix.Translation((x+7.2,0,0)),'lamp')
# Simple landscape framing. Each root set is kept separate from architecture and neighboring tree crowns.
oak=import_source('CreekGarden','Existing park oak silhouette 1',T(0,28.0,-.0995,22),lambda o:o.name.startswith('Park_Oak__'))
for j,(x,y,angle,sc)in enumerate([(-20,29,-40,.91),(-32,30,34,.98),(-42,24,89,.85),(12,26,-15,1.10),(24,24,60,1.08),(35,25,80,.98),(44,23,143,.93),(0.0,33,-85,1.10),(-60,41,20,1.5),(-46,44,55,1.6),(-34,41,-120,1.35),(-23,43,82,1.45),(-12,38,36,1.33),(0,46,121,1.65),(12,40,12,1.45),(24,45,-77,1.5),(35,39,-41,1.43),(47,43,10,1.7),(60,39,45,1.5),(-63,57,51,1.6),(-49,57,98,1.62),(-35,58,-17,1.55),(-21,55,32,1.7),(-5,57,-65,1.65),(9,57,60,1.7),(24,57,14,1.65),(39,58,-27,1.71),(55,57,-92,1.7),(69,57,44,1.69)],2):
 M=T(x,y,-.0995,angle-22,sc)@Matrix.Translation((0,-28.0,.0995))
 out=instance_from(oak,'Existing park oak silhouette '+str(j),M,'CreekGarden')
 # Normalize visual bottom precisely to ground if source roots previously offset.
 z=bounds(out)[0][2]
 for o in out:o.location.z+=(-z)
 bpy.context.view_layer.update();proof[-1]['bounds']=bounds(out)
# A second verified original tree species adds irregular silhouettes on the edge of the green backdrop.
ash=import_source('CreekGarden','Existing slender ash silhouette 1',T(-54.5,33,-.1064,-25,1.15)@Matrix.Translation((-4.42,0,0)),lambda o:o.name.startswith('Slender_Ash__'))
z=bounds(ash)[0][2]
for o in ash:o.location.z-=z
bpy.context.view_layer.update();proof[-1]['bounds']=bounds(ash)
for i,(x,y,angle,sc) in enumerate([(-73,18,20,1.25),(-63,24,100,1.18),(-40.5,34,75,1.3),(-6,37,40,1.24),(9,35,-75,1.1),(31,34,82,1.3),(51,35,-25,1.4),(67,32,23,1.2)],2):
 M=T(x,y,0,angle+25,sc/1.15)@Matrix.Translation((54.5,-33,.1064))
 # Shapes remain identical; position normalized independently.
 out=instance_from(ash,'Existing slender ash silhouette '+str(i),M,'CreekGarden')
 z=bounds(out)[0][2]
 for o in out:o.location.z-=z
 bpy.context.view_layer.update();proof[-1]['bounds']=bounds(out)
def mesh(name,v,f,mat):
 m=bpy.data.meshes.new(name);m.from_pydata(v,[],f);m.update();o=bpy.data.objects.new(name,m);art.objects.link(o);m.materials.append(mat);return o
def rect(name,a,b,z,mat):
 x,y=a;X,Y=b;return mesh(name,[(x,y,z),(X,y,z),(X,Y,z),(x,Y,z)],[(0,1,2,3)],mat)
def box(name,a,b,mat):
 x,y,z=a;X,Y,Z=b
 return mesh(name,[(x,y,z),(X,y,z),(X,Y,z),(x,Y,z),(x,y,Z),(X,y,Z),(X,Y,Z),(x,Y,Z)],[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],mat)
def mbase(name,col,rough=.62):
 m=bpy.data.materials.new(name);m.diffuse_color=(*col,1);m.use_nodes=True;n=m.node_tree.nodes;p=n.get('Principled BSDF');p.inputs['Base Color'].default_value=(*col,1);p.inputs['Roughness'].default_value=rough
 return m,p,n,m.node_tree.links
def mottled(name,a,b,scale,grain,rough=.78):
 m,p,n,l=mbase(name,a,rough)
 tc=n.new('ShaderNodeTexCoord');noise=n.new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=scale;noise.inputs['Detail'].default_value=4;roughn=n.new('ShaderNodeTexNoise');roughn.inputs['Scale'].default_value=grain;roughn.inputs['Detail'].default_value=2
 l.new(tc.outputs['Object'],noise.inputs['Vector']);l.new(tc.outputs['Object'],roughn.inputs['Vector'])
 ramp=n.new('ShaderNodeValToRGB');ramp.color_ramp.elements[0].position=.18;ramp.color_ramp.elements[0].color=(*a,1);ramp.color_ramp.elements[1].position=.82;ramp.color_ramp.elements[1].color=(*b,1);l.new(noise.outputs['Fac'],ramp.inputs[0]);l.new(ramp.outputs[0],p.inputs['Base Color'])
 bump=n.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.30;bump.inputs['Distance'].default_value=.028;l.new(roughn.outputs['Fac'],bump.inputs['Height']);l.new(bump.outputs['Normal'],p.inputs['Normal'])
 return m
road,p,n,l=mbase('Morrow original road texture unmarked region',(.10,.10,.10),.72)
tc=n.new('ShaderNodeTexCoord');sep=n.new('ShaderNodeSeparateXYZ');l.new(tc.outputs['Object'],sep.inputs[0]);uv=n.new('ShaderNodeCombineXYZ')
for i,a in enumerate(('X','Y')):
 mult=n.new('ShaderNodeMath');mult.operation='MULTIPLY';mult.inputs[1].default_value=.34;l.new(sep.outputs[a],mult.inputs[0]);wave=n.new('ShaderNodeMath');wave.operation='PINGPONG';wave.inputs[1].default_value=1;l.new(mult.outputs[0],wave.inputs[0]);q=n.new('ShaderNodeMath');q.operation='MULTIPLY_ADD';q.inputs[1].default_value=.35;q.inputs[2].default_value=.06;l.new(wave.outputs[0],q.inputs[0]);l.new(q.outputs[0],uv.inputs[i])
def image(key,non=False):
 o=n.new('ShaderNodeTexImage');o.image=bpy.data.images.load(str(R/D[key]['file']));o.image.pack();o.image.colorspace_settings.name='Non-Color' if non else 'sRGB';l.new(uv.outputs[0],o.inputs['Vector']);return o
al=image('road albedo');ro=image('road roughness',True);mix=n.new('ShaderNodeMixRGB');mix.blend_type='MULTIPLY';mix.inputs[0].default_value=.6;noise=n.new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=.18;l.new(tc.outputs['Object'],noise.inputs[0])
ramp=n.new('ShaderNodeValToRGB');ramp.color_ramp.elements[0].color=(.52,.56,.58,1);ramp.color_ramp.elements[1].color=(.92,.94,.95,1);l.new(noise.outputs['Fac'],ramp.inputs[0]);l.new(ramp.outputs[0],mix.inputs[2]);l.new(al.outputs['Color'],mix.inputs[1]);l.new(mix.outputs[0],p.inputs['Base Color']);l.new(ro.outputs[0],p.inputs['Roughness'])
b=n.new('ShaderNodeBump');b.inputs['Distance'].default_value=.025;b.inputs['Strength'].default_value=.25;l.new(al.outputs[0],b.inputs['Height']);l.new(b.outputs[0],p.inputs['Normal'])
slab=mottled('Original weathered concrete pavement',(.21,.22,.22),(.42,.405,.36),1.6,51)
slab2=mottled('Original weathered light forecourt segment',(.27,.26,.23),(.45,.43,.39),2.0,61)
grout=mottled('Original muted charcoal joints',(.08,.1,.10),(.15,.15,.13),2,40)
earth=mottled('Distant olive shrub ground tone',(.047,.072,.031),(.115,.145,.067),.22,15)
mulch=mottled('Decorative dark planting fill',(.055,.046,.034),(.12,.105,.085),9,41)
curb=mottled('Original chipped pale kerb surface',(.22,.235,.24),(.38,.38,.36),2.4,65)
wetedge=mottled('Original darker weathered outer paving edge',(.052,.06,.065),(.115,.125,.127),5.4,85,.67)
# Form nonoverlapping visible surface tiles around each original building apron and leave archived mesh unmodified.
nb=bounds(N);qb=bounds(Q)
for ba in (nb,qb):assert abs(ba[1][2])>3
# Exterior backing plane underneath all art; intentional overlap only hidden foundation/base slab rims.
rect('Deep continuous visual backing',(-96,-80),(96,88),-.43,earth)
rect('Dark asphalt foreground',(-72,-45),(72,3.30),-.16,road)
rect('Deep planted tonal background',(-96,35),(96,86),-.002,earth)
rect('Left muted landscape frame',(-96,3.4),(-65,35),-.002,earth)
rect('Right muted landscape frame',(65,3.4),(96,35),-.002,earth)
# Near apron sidewalk is raised only against road, flush with both retained front planes at z=0.
rect('Recessed slab joint ground',(-65,3.30),(65,5.999),-.026,grout)
rng=random.Random(167)
for k in range(3):
 y=3.42+k*.86
 for a in range(92):
  x=-65+(a+.5*(k%2))*1.42+.012;X=min(x+1.398,65);x=max(-65,x)
  if X-x<.05:continue
  box('Weathered individual art pavement panel',(x,y,-.055),(X,y+.825,0),slab2 if rng.random()<.24 else slab)
for i in range(175):
 x=-65+i*.75+.012;X=min(x+.725,65)
 if X-x<.06:continue
 box('Short pale curb face',(x,3.115,-.16),(X,3.40,.004),curb)
# Small weather-darkened strip below the separated kerb visual edge. It is mere shader variation.
rect('Soft dirt tint beside pavement lip',(-65,2.80),(65,3.10),-.156,wetedge)
# Near-camera ornamental verge breaks up the original large uniform foreground; intentionally only static art.
rect('Muted foreground paving backing',(-72,-45),(72,-10.60),-.03,grout)
for k in range(4):
 y=-14.0+k*.86
 for j in range(104):
  x=-72+(j+.5*(k%2))*1.42+.012;X=min(x+1.395,72);x=max(-72,x)
  if X-x>.05:box('Art foreground weathered pavement',(x,y,-.04),(X,min(y+.825,-10.6),0),slab if (j+k)%5 else slab2)
for j in range(192):
 x=-72+j*.75+.012;X=min(x+.726,72)
 if X-x>.05:box('Art foreground low kerb',(x,-10.72,-.16),(X,-10.45,.003),curb)
rect('Foreground quiet soil tones',(-72,-45),(72,-14.03),-.027,earth)
# Sparse ordinary natural tuft accents along the near foreground verge.
for j,col in enumerate([(.078,.103,.033),(.118,.141,.048),(.17,.18,.07)]):
 mat,_p,_n,_l=mbase('Art foreground fine grass tone '+str(j),col,.82);vs=[];fs=[]
 for k in range(520):
  x=rng.uniform(-66,66);y=rng.uniform(-16.1,-14.06);h=rng.uniform(.065,.23);ww=rng.uniform(.015,.039);th=rng.uniform(0,2*math.pi);dx=ww*math.cos(th);dy=ww*math.sin(th);i=len(vs);vs.extend([(x-dx,y-dy,-.024),(x+dx,y+dy,-.024),(x+rng.uniform(-.11,.11),y+rng.uniform(-.11,.11),h)]);fs.append((i,i+1,i+2))
 mesh('Loose foreground ordinary grass accent '+str(j),vs,fs,mat)
# Top planes behind sidewalk excluding both archived aprons; pad rectangle around their precise visible edges.
edges_x=sorted([-65,65,nb[0][0],nb[1][0],qb[0][0],qb[1][0]])
edges_y=sorted([6,35,nb[0][1],nb[1][1],qb[0][1],qb[1][1]])
for i in range(len(edges_x)-1):
 for j in range(len(edges_y)-1):
  a,b=edges_x[i:i+2];c,e=edges_y[j:j+2];xm=(a+b)/2;ym=(c+e)/2
  if any(bb[0][0]<xm<bb[1][0] and bb[0][1]<ym<bb[1][1] for bb in (nb,qb)):continue
  if e-c<1e-5 or b-a<1e-5:continue
  rect('Continuous forecourt seam fill',(a,c),(b,e),0 if c<16.90 else -.003,slab if c<16.90 else earth)
# A low grass and bare-earth decorative border in the facade gap; at least two ground details.
# Raised planters stay clear of original building silhouette groups.
for j,(x,y,rx,ry) in enumerate([(1.05,7.35,1.65,1.04),(1.1,11.5,1.55,1.45)]):
 nseg=48
 def e(a,b,z):return [(x+a*math.cos(2*math.pi*k/nseg),y+b*math.sin(2*math.pi*k/nseg),z)for k in range(nseg)]
 v=e(rx,ry,0)+e(rx,ry,.14)+e(rx-.09,ry-.09,.18)+e(rx-.14,ry-.14,.06)
 faces=[(k+a*nseg,(k+1)%nseg+a*nseg,(k+1)%nseg+(a+1)*nseg,k+(a+1)*nseg)for a in range(3)for k in range(nseg)]
 mesh('Shallow planting art edge '+str(j),v,faces,curb);mesh('Soil in ornamental planting oval '+str(j),e(rx-.14,ry-.14,.06),[tuple(range(nseg))],mulch)
 vs=[];fs=[]
 for i in range(200):
  ang=rng.uniform(0,2*math.pi);rad=math.sqrt(rng.random())*.78;u=x+rad*(rx-.1)*math.cos(ang);v0=y+rad*(ry-.1)*math.sin(ang);length=rng.uniform(.10,.25);w=rng.uniform(.011,.024);theta=rng.random()*2*math.pi
  dx=w*math.cos(theta);dy=w*math.sin(theta);idx=len(vs);vs.extend([(u-dx,v0-dy,.06),(u+dx,v0+dy,.06),(u+dx*2+rng.uniform(-.035,.035),v0+dy*2,.06+length)]);fs.append((idx,idx+1,idx+2))
 mesh('Short sedge scenic texture '+str(j),vs,fs,earth)
# Ground finish and foreground lightly darkened non-functional patched tones. No road markings/routes.
# Art camera 1 wide documentary; camera 2 side-eye portrait with roof depth.
def cam(name,loc,target,lens):
 a=bpy.data.cameras.new(name);o=bpy.data.objects.new(name,a);light.objects.link(o);o.location=loc;o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler();a.lens=lens;a.clip_end=350;return o
c1=cam('01 two facades wide',(-17,-37.0,10.4),(-4.7,11,3.9),29.4)
c2=cam('02 lower oblique facade', (24,-21,5.25),(3,10,3.6),30.5)
def sun():
 a=bpy.data.lights.new('Low artistic sunlight','SUN');o=bpy.data.objects.new('Low artistic sunlight',a);light.objects.link(o);o.rotation_euler=(Vector((-5,12,2))-Vector((-35,-42,35))).to_track_quat('-Z','Y').to_euler();a.energy=3.25;a.angle=.075;a.color=(1,.92,.79);return o
su=sun()
def area(name,loc,target,energy,size,col=(1,1,1)):
 a=bpy.data.lights.new(name,'AREA');o=bpy.data.objects.new(name,a);light.objects.link(o);o.location=loc;o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler();a.energy=energy;a.size=size;a.color=col;return o
key=area('Soft art photographic fill',(-10,-15,24),(-4,12,2.5),2100,28,(.84,.90,1))
edge=area('Roof soft horizon accent',(20,19,17),(0,11,3),7200,24,(1,.79,.60))
lamps=[]
for x in (-7.2,-31.8,24.8):
 a=bpy.data.lights.new('Ordinary lamp photography glow','POINT');o=bpy.data.objects.new('Ordinary lamp photography glow',a);light.objects.link(o);o.location=(x,4.70,3.91);a.energy=0;a.color=(1,.69,.44);a.shadow_soft_size=.20;lamps.append(o)
w=bpy.data.worlds.new('Ordinary outdoor painted light environment');s.world=w;w.use_nodes=True;bg=w.node_tree.nodes.get('Background');sky=w.node_tree.nodes.new('ShaderNodeTexSky');sky.sky_type='NISHITA';sky.sun_elevation=math.radians(39);sky.sun_rotation=math.radians(130);sky.sun_disc=False;sky.altitude=.18;sky.air_density=1.15;sky.dust_density=1.5;w.node_tree.links.new(sky.outputs[0],bg.inputs['Color']);bg.inputs['Strength'].default_value=.16
s.render.engine='CYCLES';s.cycles.device='CPU';s.cycles.samples=12;s.cycles.use_denoising=False;s.cycles.seed=167;s.cycles.max_bounces=7;s.cycles.transparent_max_bounces=8
s.render.resolution_x=960;s.render.resolution_y=540;s.render.resolution_percentage=100;s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=94;s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast';s.view_settings.exposure=0.0
s.camera=c1
bpy.context.view_layer.update()
# Non-intersection evidence for foreground assets including all source furniture, roofs and base slab.
pairs=[]
names=list(groups)
for i,n1 in enumerate(names):
 b1=bounds(groups[n1])
 for n2 in names[i+1:]:
  b2=bounds(groups[n2]);gap=[max(b1[0][j]-b2[1][j],b2[0][j]-b1[1][j])for j in range(3)]
  pairs.append({'a':n1,'b':n2,'separation':gap,'disjoint_3d_box':max(gap)>0})
# Buildings, static car and lamp props must be individually separated from any other foreground art group.
print('DISJOINT FAILED', [p for p in pairs if not p['disjoint_3d_box'] and not ('silhouette' in p['a'] and 'silhouette' in p['b'])],flush=True)
assert all(p['disjoint_3d_box']for p in pairs if not ('silhouette' in p['a'] and 'silhouette' in p['b']))
# At exact reused base surfaces and all four old tyre bottoms, sample ground separation.
tyres=[o for o in V if o.name.endswith('_Tyre')];assert len(tyres)==4
tire_bottoms=[bounds([o])[0][2]for o in tyres];assert all(abs(z+.16)<1e-5 for z in tire_bottoms)
bpy.ops.file.pack_all()
used={n.image for m in bpy.data.materials if m.use_nodes for n in m.node_tree.nodes if hasattr(n,'image')and n.image and n.image.source=='FILE'}
assert all(im.packed_file for im in used)
# Proof uses these composition bounds and source geometry hashes, not physical engineering analysis.
ev={'source_groups':proof,'foreground_asset_pair_separations':pairs,'all_foreground_bounding_boxes_disjoint':True,'tires_bottoms':tire_bottoms,'asphalt_surface_z':-.16,'north_original_apron_top':bounds([o for o in N if 'Yard apron' in o.name])[1][2],'rivet_original_apron_top':bounds([o for o in Q if 'Forecourt pavers' in o.name])[1][2],'nearby_sidewalk_tiles_top':0.0,'foundation_underrun_intentional':True,'ground_plane_z':-.43,'lamp_bases':[bounds(groups[x])[0][2]for x in names if x.startswith('Existing CC0')],'packed_used_images':len(used),'new_building_count':0,'old_art_original_mesh_unchanged':True,'scene_mesh_count':sum(o.type=='MESH'for o in s.objects),'scene_triangles':tri([o for o in s.objects if o.type=='MESH'])}
(P/'assembly.json').write_text(json.dumps(ev,ensure_ascii=False,indent=2)+'\n')
bpy.ops.wm.save_as_mainfile(filepath=str(P/'Rivet-Northfold-art.blend'),compress=True)
if '--no-preview' not in sys.argv:
 for k,c in enumerate((c1,c2),1):
  s.camera=c;s.render.filepath=str(P/f'preview-{k}.jpg');bpy.ops.render.render(write_still=True)
