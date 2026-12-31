import bpy,math,json,random,hashlib,struct
from pathlib import Path
from mathutils import Vector,Matrix
from math import cos,sin,pi
P=Path(__file__).resolve().parent;R=P.parent
ASSETS={
 'house':R/'PA-1231-marigoldclose-v2/MarigoldClose-PA101.blend',
 'oldnear':R/'PA-1231-marigoldclose-v2/MarigoldClose-LOD0-PA101.glb',
 'oldfar':R/'PA-1231-marigoldclose/MarigoldClose-LOD1.glb',
 'oldzip':R/'PA-1231-marigoldclose/PA-97-MarigoldClose.zip',
 'revisionzip':R/'PA-1231-marigoldclose-v2/PA-101-MarigoldClose-v2.zip',
 'trees':R/'PA-1231-greenery/pack/CreekGarden-editable.blend',
 'treezip':R/'PA-1231-greenery/PA-1231-Greenery-CreekGarden.zip',
 'bench':R/'PA-1231-junipermews/sources/banco_praca.glb',
 'grate':R/'PA-1231-streetdetails/DrainGrate-LOD0.glb',
}
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
sha_before={k:sha(v) for k,v in ASSETS.items()};rng=random.Random(106)
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.context.preferences.filepaths.save_version=0;sc=bpy.context.scene
def co(n):
 c=bpy.data.collections.new(n);sc.collection.children.link(c);return c
def mat(name,c,rough=.72,metal=0,tex=None,norm=None):
 m=bpy.data.materials.new(name);m.diffuse_color=(*c,1);m.use_nodes=True;nt=m.node_tree;b=nt.nodes.get('Principled BSDF');b.inputs['Base Color'].default_value=(*c,1);b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal
 if tex:
  t=nt.nodes.new('ShaderNodeTexImage');t.image=bpy.data.images.load(str(P/'sources'/tex),check_existing=True);t.image.pack();nt.links.new(t.outputs['Color'],b.inputs['Base Color'])
 if norm:
  t=nt.nodes.new('ShaderNodeTexImage');t.image=bpy.data.images.load(str(P/'sources'/norm),check_existing=True);t.image.colorspace_settings.name='Non-Color';t.image.pack();n=nt.nodes.new('ShaderNodeNormalMap');n.inputs['Strength'].default_value=.78;nt.links.new(t.outputs['Color'],n.inputs['Color']);nt.links.new(n.outputs['Normal'],b.inputs['Normal'])
 return m
pavemats=[mat('PA106 old limestone flagstone '+str(i),c,.83,tex=f'old-flagstone-{i}.jpg',norm='flagstone-normal.png') for i,c in enumerate([(.38,.34,.27),(.30,.27,.21),(.45,.40,.32),(.28,.27,.23),(.33,.30,.25)])]
grout=mat('PA106 soft deep sand joints',(.155,.141,.108),.93)
edge=mat('PA106 aged low stone border',(.39,.35,.27),.83,tex='old-flagstone-1.jpg',norm='flagstone-normal.png')
soil=mat('PA106 dark courtyard planting soil',(.083,.070,.052),.96)
leaves=[mat('PA106 decorative small fallen leaf '+str(i),c,.92) for i,c in enumerate([(.25,.17,.060),(.34,.235,.084),(.16,.18,.070),(.43,.27,.080)])]
tufts=[mat('PA106 small original grass blade '+str(i),c,.84) for i,c in enumerate([(.13,.19,.075),(.19,.25,.093),(.24,.29,.12)])]
G={};group='Pavement'
def add(n,vs,fs,m):
 V,F=G.setdefault((group,n,m.name),([],[]));k=len(V);V.extend(vs);F.extend([tuple(k+i for i in f) for f in fs])
def box(n,p,s,m):
 x,y,z=p;a,b,c=[i/2 for i in s];v=[(x+i*a,y+j*b,z+k*c) for k in(-1,1) for j in(-1,1) for i in(-1,1)];add(n,v,[(0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),(0,4,6,2),(1,3,7,5)],m)
def clip(poly,axis,s,b):
 if not poly:return []
 R=[]
 for j,x in enumerate(poly):
  y=poly[(j+1)%len(poly)];xi=(x[axis]-b)*s>=-1e-9;yi=(y[axis]-b)*s>=-1e-9
  if xi:R.append(x)
  if xi!=yi:
   t=(b-x[axis])/(y[axis]-x[axis]);R.append(tuple(x[k]+(y[k]-x[k])*t for k in range(2)))
 return R
# New strictly decorative, irregular art floor. Grate fixture from previous PA73 set with a shallow visible recess.
D=json.loads((P/'stones.json').read_text());left,right,bottom,top=D['bounds'];gx=6.52;gy=-6.88
xmin,xmax,ymin,ymax=gx-.482,gx+.482,gy-.310,gy+.310
def carve(poly):
 if max(x[0] for x in poly)<xmin or min(x[0] for x in poly)>xmax or max(x[1] for x in poly)<ymin or min(x[1] for x in poly)>ymax:return [poly]
 a=clip(poly,0,-1,xmin);b=clip(poly,0,1,xmax);c=clip(clip(poly,0,1,xmin),0,-1,xmax);return [a,b,clip(c,1,-1,ymin),clip(c,1,1,ymax)]
box('Recessed common courtyard visual base',((left+right)/2,(bottom+top)/2,-.136),(right-left,top-bottom,.240),grout)
pave_count=0
for row in D['stones']:
 for q in carve(row['points']):
  if len(q)<3:continue
  A=sum(q[j][0]*q[(j+1)%len(q)][1]-q[(j+1)%len(q)][0]*q[j][1] for j in range(len(q)))*.5
  if abs(A)<.004:continue
  if A<0:q=q[::-1]
  cx=sum(p[0] for p in q)/len(q);cy=sum(p[1] for p in q)/len(q);N=len(q);zz=row['z'];tx,ty=row['tilt'];vs=[]
  for level,fac in [(-.035,1),(-.014,1),(0,.955)]:
   for x,y in q:
    x=cx+(x-cx)*fac;y=cy+(y-cy)*fac;vs.append((x,y,zz+level+tx*(x-cx)+ty*(y-cy)))
  fs=[tuple(range(N-1,-1,-1)),tuple(range(2*N,3*N))]
  for j in range(2):
   for k in range(N):fs.append((j*N+k,j*N+(k+1)%N,(j+1)*N+(k+1)%N,(j+1)*N+k))
  add('Individual irregular beveled flagstones',vs,fs,pavemats[row['mat']]);pave_count+=1
# Tree raised irregular mineral circles above the paving, not a regular grid of plastic pots.
group='Original planter rings and tiny leaves'
for ti,(x,y,r) in enumerate([(-10.65,-7.0,1.08),(10.40,1.15,1.04)]):
 N=18
 for j in range(N):
  a=2*pi*(j+.012)/N;b=2*pi*(j+1-.012)/N;rr=r*(1+0.025*sin(j*2.9+ti))
  vs=[(x+k*cos(t),y+k*sin(t),z) for z in [.014,.205+rng.uniform(-.012,.013)] for t in [a,b] for k in [rr-.18,rr]]
  add('Low individually cut curved planter edging',vs,[(0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),(0,4,6,2),(1,3,7,5)],edge)
 add('Exposed irregular courtyard loam disk',[(x+r*.825*cos(j*2*pi/N),y+r*.825*sin(j*2*pi/N),.132) for j in range(N)],[tuple(range(N))],soil)
 for j in range(24):
  aa=rng.uniform(0,2*pi);rho=rng.uniform(.42,r*.72);xx=x+rho*cos(aa);yy=y+rho*sin(aa)
  for k in range(rng.randint(3,6)):
   th=rng.uniform(0,2*pi);h=rng.uniform(.07,.22);w=rng.uniform(.017,.035)
   v=[(xx+w*cos(th),yy+w*sin(th),.135),(xx-w*cos(th),yy-w*sin(th),.135),(xx+.05*sin(th),yy-.05*cos(th),.135+h)]
   add('Tiny grass leaves accent in ordinary decorative planters',v,[(0,1,2)],tufts[(j+k)%3])
 # modest drift of curled leaves near tree pit, geometric and physically above stone surface
 for j in range(24):
  th=rng.uniform(0,2*pi);rr=rng.uniform(r*1.02,r*1.78);xx=x+rr*cos(th);yy=y+rr*sin(th);L=rng.uniform(.025,.062);W=L*.36;z=.029
  vv=[(xx+L*cos(th),yy+L*sin(th),z),(xx-W*sin(th),yy+W*cos(th),z+.006),(xx-L*cos(th),yy-L*sin(th),z+.004),(xx+W*sin(th),yy-W*cos(th),z),(xx,yy,z+.012)]
  add('Sparse naturally scattered tiny dry leaves',vv,[(0,1,4),(1,2,4),(2,3,4),(3,0,4)],leaves[j%4])
collections={'Pavement':co('PA106 original irregular courtyard stonework'),'Original planter rings and tiny leaves':co('PA106 original planting beds and scattered accents')}
for (g,n,mn),(vs,fs) in G.items():
 me=bpy.data.meshes.new(n);me.from_pydata(vs,[],fs);me.update();o=bpy.data.objects.new(n,me);collections[g].objects.link(o);m=bpy.data.materials[mn];me.materials.append(m)
 if m in pavemats+[edge]:
  uv=me.uv_layers.new(name='Mineral planar visual scale')
  for p in me.polygons:
   axis=max(range(3),key=lambda k:abs(p.normal[k]))
   for li in p.loop_indices:
    v=me.vertices[me.loops[li].vertex_index].co;uv.data[li].uv=((v.y if axis==0 else v.x)/1.1,(v.y if axis==2 else v.z)/1.1)
# Export only new paving geometry. No references to reused models or tree textures in this standalone asset.
bpy.ops.object.select_all(action='DESELECT')
for o in collections['Pavement'].objects:o.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(P/'FlagstoneCourtyard-ArtOnly.glb'),export_format='GLB',use_selection=True,export_texcoords=True,export_animations=False)
bpy.ops.object.select_all(action='DESELECT')
# Link old *.blend meshes without appending/packing duplicative model geometry.
def load_collection(path,name):
 with bpy.data.libraries.load(str(path),link=True,relative=False) as (src,dst):
  assert name in src.collections;dst.collections=[name]
 return dst.collections[0]
def instance(src,dest,name,T=Matrix.Identity(4)):
 o=bpy.data.objects.new(name,src.data);dest.objects.link(o);o.matrix_world=T@src.matrix_world
 o['linked_origin_obj']=src.name;return o
house_src=load_collection(ASSETS['house'],'LOD0 / Marigold Close');hc=co('PA101 unchanged linked houses placed on common pavement')
hc_objs=[];excluded=[];overrides={}
for src in house_src.objects:
 if src.type!='MESH':continue
 if any(s in src.name for s in ['Single compact slate display plinth','Individual narrow paving tile']):
  excluded.append(src.name);continue
 o=instance(src,hc,'PA101 linked / '+src.name);hc_objs.append(o)
 for i,slot in enumerate(o.material_slots):
  m=slot.material
  if m and ('Warm curtain pane' in m.name or 'Warm milky lamp globe' in m.name):
   if m.name not in overrides:
    n=m.copy();n.name='PA106 scene-only emission preview / '+m.name;overrides[m.name]=n
   slot.link='OBJECT';slot.material=overrides[m.name]
# Original data retains its material definitions; only local object-specific emission previews for dusk.
tree_src=load_collection(ASSETS['trees'],'Botanical strip • LOD1');tc=co('Existing linked CreekGarden decorative trees')
tree_placements=[]
for i,(name,x,y,h,rot) in enumerate([('Park_Oak',-10.65,-7.0,4.9,.65),('Slender_Ash',10.40,1.15,6.3,-.90)]):
 obs=[o for o in tree_src.objects if o.type=='MESH' and o.name.startswith(name)]
 pts=[o.matrix_world@v.co for o in obs for v in o.data.vertices]
 # Use base of original *limbs* contact, and source stem horizontal lower root center, not canopy center.
 trunk=next(o for o in obs if '__limbs' in o.name);root=[trunk.matrix_world@v.co for v in trunk.data.vertices];mn=min(v.z for v in root);bot=[v for v in root if v.z<=mn+.18]
 center=Vector((sum(v.x for v in bot)/len(bot),sum(v.y for v in bot)/len(bot),mn))
 scale=h/(max(v.z for v in pts)-mn);T=Matrix.Translation(Vector((x,y,.132)))@Matrix.Rotation(rot,4,'Z')@Matrix.Diagonal((scale,scale,scale,1))@Matrix.Translation(-center)
 for o in obs:instance(o,tc,'CreekGarden linked '+name+'/'+o.name,T)
 tree_placements.append({'name':name,'source_objects':[o.name for o in obs],'root_anchor':[x,y,.132],'scale':scale,'rotation_radians':rot})
# Prior verified small independent decor only. These few kilobytes imported as local data, not linked large source copies.
fc=co('Existing small ordinary civilian furniture')
def imported(path,places,length,angles=None):
 before=set(sc.objects);bpy.ops.import_scene.gltf(filepath=str(path));objs=[o for o in sc.objects if o not in before];ms=[o for o in objs if o.type=='MESH'];pts=[o.matrix_world@v.co for o in ms for v in o.data.vertices]
 lo=Vector([min(v[i] for v in pts) for i in range(3)]);hi=Vector([max(v[i] for v in pts) for i in range(3)]);A=Vector(((lo.x+hi.x)/2,(lo.y+hi.y)/2,lo.z));scale=length/max(hi.x-lo.x,hi.y-lo.y) if length else 1
 parts=[(o.data,o.matrix_world.copy(),o.name) for o in ms]
 for o in objs:bpy.data.objects.remove(o,do_unlink=True)
 for j,pos in enumerate(places):
  angle=angles[j] if angles else 0
  T=Matrix.Translation(Vector(pos))@Matrix.Rotation(angle,4,'Z')@Matrix.Diagonal((scale,scale,scale,1))@Matrix.Translation(-A)
  for m,mw,n in parts:
   o=bpy.data.objects.new('Reuse '+path.stem+' / '+n,m);fc.objects.link(o);o.matrix_world=T@mw;o['original_source_sha']=sha_before['bench' if path==ASSETS['bench'] else 'grate']
imported(ASSETS['bench'],[(-10.65,-5.10,.025),(10.48,-2.30,.025)],1.65,[.22,pi/2])
imported(ASSETS['grate'],[(gx,gy,-.116)],None)
# Neutral artist backdrop beyond the compact courtyard. The focus is a local decorative composition, not a map.
bpy.ops.mesh.primitive_plane_add(size=170,location=(0,0,-.258));b=bpy.context.object;b.name='Studio only surrounding matte ground';b.data.materials.append(mat('Studio muted exterior background',(.24,.22,.19),.95))
def aim(o,p):o.rotation_euler=(Vector(p)-o.location).to_track_quat('-Z','Y').to_euler()
def light(n,k,loc,p,col,E,size):
 d=bpy.data.lights.new(n,k);o=bpy.data.objects.new(n,d);sc.collection.objects.link(o);o.location=loc;aim(o,p);d.color=col;d.energy=E
 if k=='SUN':d.angle=size
 else:d.shape='DISK';d.size=size
 return o
world=bpy.data.worlds.new('Fictional old-city natural light');world.use_nodes=True;sc.world=world;bg=world.node_tree.nodes.get('Background');bg.inputs[0].default_value=(.73,.79,.88,1);bg.inputs[1].default_value=.48
sun=light('Low warm afternoon sun','SUN',(-19,-28,17),(0,0,4),(1,.81,.64),2.85,.075)
fill=light('Wide sky-tinted reflected light','AREA',(18,-20,13),(0,-3,3),(.70,.83,1),1050,21)
# Modest local light from warm facade wall fixtures makes blue-hour context believable.
lamps=[]
for x,y in [(-7.12,-3.78),(.63,-3.65),(4.45,-3.66)]:
 lamps.append(light('Small warm wall-light preview','AREA',(x,y,2.42),(x,y+.21,1.10),(1,.58,.29),22,.37))
cam=bpy.data.cameras.new('Courtyard art camera');ob=bpy.data.objects.new('Courtyard art camera',cam);sc.collection.objects.link(ob);sc.camera=ob;cam.type='PERSP'
sc.render.engine='CYCLES';sc.cycles.samples=26;sc.cycles.use_denoising=False;sc.cycles.seed=106;sc.render.resolution_x=1320;sc.render.resolution_y=850;sc.render.resolution_percentage=100;sc.render.image_settings.file_format='JPEG';sc.render.image_settings.quality=94;sc.render.threads_mode='FIXED';sc.render.threads=4;sc.view_settings.view_transform='AgX'
def lighting(night):
 sun.data.energy=.48 if night else 2.85;sun.data.color=(1,.61,.38) if night else (1,.81,.64);fill.data.energy=180 if night else 1050
 bg.inputs[0].default_value=(.26,.36,.56,1) if night else (.73,.79,.88,1);bg.inputs[1].default_value=.34 if night else .48
 for name,m in overrides.items():
  m.node_tree.nodes.get('Principled BSDF').inputs['Emission Strength'].default_value=(1.72 if 'curtain' in name.lower() else 2.24) if night else .055
 for l in lamps:l.data.energy=24 if night else 0
# Main shot from a modest person-level oblique angle. Reused house mesh shapes & surfaces not rescaled.
lighting(False);cam.lens=43;ob.location=(1.8,-16.85,2.90);aim(ob,(.25,-3.3,3.75));sc.render.filepath=str(P/'01-Old-Courtyard-near.jpg')
# Set linked library paths relative to the fresh composition path, no pack-library duplication.
bpy.ops.wm.save_as_mainfile(filepath=str(P/'Marigold-Courtyard-linked.blend'),compress=True)
bpy.ops.file.make_paths_relative()
bpy.ops.wm.save_as_mainfile(filepath=str(P/'Marigold-Courtyard-linked.blend'),compress=True)
bpy.ops.render.render(write_still=True)
lighting(True);cam.lens=35;ob.location=(13.8,-24.2,8.65);aim(ob,(-.1,-2.25,3.45));sc.render.resolution_x=1320;sc.render.resolution_y=900;sc.cycles.samples=27
sc.render.filepath=str(P/'02-Old-Courtyard-bluehour.jpg');bpy.ops.render.render(write_still=True)
def tris(objs):
 t=0
 for o in objs:
  if o.type=='MESH':o.data.calc_loop_triangles();t+=len(o.data.loop_triangles)
 return t
sha_after={k:sha(v) for k,v in ASSETS.items()};assert sha_after==sha_before
record={'sources':{k:{'path':str(v.relative_to(R)),'sha256':sha_before[k],'size':v.stat().st_size} for k,v in ASSETS.items()},'unchanged_source_asset_hashes':sha_after==sha_before,'linked_house_mesh_instances':len(hc_objs),'excluded_studio_display_only_objects':excluded,'scene_preview_emission_override_original_names':sorted(overrides),'linked_tree_mesh_instances':len(tc.objects),'tree_placements':tree_placements,'original_flagstone_cells':len(D['stones']),'constructed_paving_polygons_including_grate_edge_clips':pave_count,'paving_triangles':tris(collections['Pavement'].objects),'other_new_scene_decoration_triangles':tris(collections['Original planter rings and tiny leaves'].objects),'retained_house_triangles':tris(hc_objs),'linked_tree_triangles':tris(tc.objects),'small_reused_furniture_triangles':tris(fc.objects),'scene_camera_record':{'day':{'position':[1.8,-16.85,2.9],'look_at':[.25,-3.3,3.75],'lens':43,'pixels':[1320,850]},'dusk':{'position':[13.8,-24.2,8.65],'look_at':[-.1,-2.25,3.45],'lens':35,'pixels':[1320,900]}}}
(P/'assembly.json').write_text(json.dumps(record,ensure_ascii=False,indent=2)+'\n');print(record)
