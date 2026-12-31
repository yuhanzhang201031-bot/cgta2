"""Independent, fictional civilian exterior art combination, nothing operational.
Rebuild with Blender 4.3.2 and the exact local ZIP dependencies. No archive code execution.
blender -b --threads 3 --disable-autoexec -P build_quarter.py -- --root <archive parent> [--preview|--no-render]
"""
from pathlib import Path
import bpy, math, json, hashlib, zipfile, argparse, sys
from mathutils import Matrix,Vector
import itertools
P=Path(__file__).resolve().parent;W=P/'work';O=P/'output';W.mkdir(exist_ok=True);O.mkdir(exist_ok=True)
ap=argparse.ArgumentParser();ap.add_argument('--root',type=Path,default=P.parent);ap.add_argument('--preview',action='store_true');ap.add_argument('--no-render',action='store_true')
a=ap.parse_args(sys.argv[sys.argv.index('--')+1:]if '--' in sys.argv else [])
rroot=a.root.resolve()
deps=json.loads((P/'dependencies.json').read_text())
inspection=json.loads((P/'source-inspection.json').read_text())
def fsha(p):
 with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
for row in deps:
 src=(rroot/row['archive_path']).resolve()
 assert src.is_relative_to(rroot) and fsha(src)==row['archive_sha256']
 with zipfile.ZipFile(src) as z:
  assert z.testzip() is None
  payload=z.read(row['member'])
 assert len(payload)==row['glb_bytes'] and hashlib.sha256(payload).hexdigest()==row['glb_sha256']
 dest=W/row['member'];dest.parent.mkdir(parents=True,exist_ok=True);dest.write_bytes(payload)
bpy.ops.wm.read_factory_settings(use_empty=True);s=bpy.context.scene
bpy.context.preferences.filepaths.save_version=0
# Six group placements, all original model dimensions unchanged; rotation/translation only.
# Coordinates are a stage layout in abstract Blender units, not a real-world city or navigation data.
# Full rectangular original aprons are preserved. Grade offsets from actual authored broad plinth surfaces.
placements={
 'shop-rill':{'yaw':90,'translation':[-16.16,-45.6,-.17],'reference_top':.17,'lot':'southwest corner: east-facing retail'},
 'shop-harbor':{'yaw':0,'translation':[-25.6,-44.0,-.17],'reference_top':.17,'lot':'southwest turn: south-facing cafe'},
 'northfold':{'yaw':90,'translation':[-36,-21.5,.035],'reference_top':-.035,'lot':'west internal small civic warehouse court'},
 'auburn':{'yaw':-90,'translation':[22.0,-34.5,0.0],'reference_top':0,'lot':'southeast, heritage hotel'},
 'meridian':{'yaw':90,'translation':[-24.175,12.5,-.17],'reference_top':.17,'lot':'west upper corner, department hall'},
 'juniper':{'yaw':-90,'translation':[21.5,13.4,0.0],'reference_top':0,'lot':'east upper corner, residential'},
 'helio':{'yaw':0,'translation':[0.0,59.0,-.18],'reference_top':.18,'lot':'north, office frontage closes vista'},
}
# Existing single tree LOD1 model, five linked decorative instances; display scales only, no new species.
trees=[
 {'name':'West south verge 1','pos':[-16,-58.5,.0],'scale':.66,'yaw':14},
 {'name':'West south verge 2','pos':[-24.5,-23,.0],'scale':.63,'yaw':67},
 {'name':'West mid garden','pos':[-41,14,.0],'scale':.70,'yaw':128},
 {'name':'East south verge','pos':[14.8,-58,.0],'scale':.67,'yaw':210},
 {'name':'East mid garden','pos':[37,14,.0],'scale':.65,'yaw':278},
 {'name':'East roofline garden 1','pos':[45,54,.0],'scale':.70,'yaw':322},
 {'name':'East roofline garden 2','pos':[49,70,.0],'scale':.71,'yaw':88}
]
for name,d in placements.items():
 T=Matrix.Translation(d['translation'])@Matrix.Rotation(math.radians(d['yaw']),4,'Z')
 b=inspection[name]['bounds']; vs=[T@Vector(v) for v in itertools.product(*zip(*b))]
 d['target_bounds']=[[min(v[i] for v in vs) for i in range(3)],[max(v[i]for v in vs)for i in range(3)]]
 d['matrix']=[list(x)for x in T]
 # root reference surface is aligned to either neutral pavement top 0 or existing asphalt -0.08.
 d['placed_reference_top']=d['reference_top']+d['translation'][2]
for k,v in placements.items():
 x0,y0,z0=v['target_bounds'][0];x1,y1,z1=v['target_bounds'][1]
 for k2,v2 in placements.items():
  if k2<=k:continue
  xx0,yy0,_=v2['target_bounds'][0];xx1,yy1,_=v2['target_bounds'][1]
  assert min(x1,xx1)-max(x0,xx0)<=1e-4 or min(y1,yy1)-max(y0,yy0)<=1e-4,(k,k2)
def material(name,base,roughness,scale,variation,kind=None):
 m=bpy.data.materials.new(name);m.use_nodes=True;nt=m.node_tree;nd=nt.nodes;lk=nt.links;bs=nd.get('Principled BSDF')
 bs.inputs['Roughness'].default_value=roughness
 geo=nd.new('ShaderNodeNewGeometry');noise=nd.new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=scale;noise.inputs['Detail'].default_value=2;lk.new(geo.outputs['Position'],noise.inputs['Vector'])
 ramp=nd.new('ShaderNodeValToRGB');ramp.color_ramp.elements[0].position=.17;ramp.color_ramp.elements[0].color=(*(c*(1-variation) for c in base),1)
 ramp.color_ramp.elements[1].position=.85;ramp.color_ramp.elements[1].color=(*(c*(1+variation)for c in base),1)
 lk.new(noise.outputs['Fac'],ramp.inputs[0]);lk.new(ramp.outputs['Color'],bs.inputs['Base Color'])
 h=nd.new('ShaderNodeBump');h.inputs['Strength'].default_value=.20;h.inputs['Distance'].default_value=.028;lk.new(noise.outputs['Fac'],h.inputs['Height']);lk.new(h.outputs['Normal'],bs.inputs['Normal'])
 if kind=='pave':
  tile=nd.new('ShaderNodeTexBrick');tile.inputs['Scale'].default_value=1.0;tile.inputs['Brick Width'].default_value=.92;tile.inputs['Row Height'].default_value=.48;tile.inputs['Mortar Size'].default_value=.012;tile.inputs['Mortar Smooth'].default_value=.014;tile.offset=.5
  tile.inputs['Color1'].default_value=(*base,1);tile.inputs['Color2'].default_value=(*(c*.87 for c in base),1);tile.inputs['Mortar'].default_value=(*(c*.50 for c in base),1)
  lk.new(geo.outputs['Position'],tile.inputs['Vector']);mix=nd.new('ShaderNodeMixRGB');mix.blend_type='MULTIPLY';mix.inputs[0].default_value=.22;lk.new(tile.outputs['Color'],mix.inputs[1]);lk.new(ramp.outputs['Color'],mix.inputs[2]);lk.new(mix.outputs[0],bs.inputs['Base Color'])
  bump=nd.new('ShaderNodeBump');bump.invert=True;bump.inputs['Strength'].default_value=.32;bump.inputs['Distance'].default_value=.023;lk.new(tile.outputs['Fac'],bump.inputs['Height']);lk.new(h.outputs['Normal'],bump.inputs['Normal']);lk.new(bump.outputs['Normal'],bs.inputs['Normal'])
 return m
mat={
 'stone':material('PA91 soft limestone shared pavement',(.37,.35,.315),.82,18,.14,'pave'),
 'asphalt':material('PA91 warm charcoal street field',(.067,.073,.077),.93,29,.20),
 'garden':material('PA91 muted olive verge',(.16,.205,.12),.91,5,.33),
 'support':material('PA91 hidden underlay',(.20,.21,.20),.91,16,.08),
 'mulch':material('PA91 bark-toned garden inset',(.084,.056,.037),.91,13,.20),
 'edging':material('PA91 street-side coping',(.31,.305,.28),.84,23,.10),
 'line':material('PA91 understated decorative dashed marks',(.38,.36,.27),.84,36,.12),
}
batches={k:{'v':[],'f':[],'count':0} for k in mat}
def addbox(k,x0,x1,y0,y1,z0,z1):
 if x1-x0<1e-5 or y1-y0<1e-5 or z1-z0<1e-5:return
 d=batches[k];i=len(d['v']);d['v'] += [(x0,y0,z0),(x1,y0,z0),(x1,y1,z0),(x0,y1,z0),(x0,y0,z1),(x1,y0,z1),(x1,y1,z1),(x0,y1,z1)]
 d['f'] += [tuple(i+j for j in q) for q in [(0,3,2,1),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,6,7)]];d['count']+=1
# common visual base under all original plinths; broad surrounding scene is just a display ground.
extent=(-56,58,-72,82)
addbox('support',*extent[:2],*extent[2:],-.68,-.39)
for k,d in placements.items():
 x0,y0,z0=d['target_bounds'][0];x1,y1,z1=d['target_bounds'][1]
 addbox('support',x0,x1,y0,y1,-.39,z0)
# Non-overlapping grid cells: no site or road functionality; actual lot cutouts avoid overpainting original asset aprons.
xs={extent[0],extent[1],-55,-44,-42,-38,-10,-8,8,10,34,39,43,55}
ys={extent[2],extent[3],-67,-56,-52,-16,-15,-5,-4,30,31,42,44,77,80}
for d in placements.values():
 b=d['target_bounds'];xs.update(round(t,5) for t in [b[0][0],b[1][0]]);ys.update(round(t,5) for t in [b[0][1],b[1][1]])
def in_lot(x,y):
 return next((k for k,d in placements.items() if d['target_bounds'][0][0]+1e-5<x<d['target_bounds'][1][0]-1e-5 and d['target_bounds'][0][1]+1e-5<y<d['target_bounds'][1][1]-1e-5),None)
def field(x,y):
 if (-8<x<8 and -72<y<44) or (-55<x<55 and -15<y<-5) or (-55<x<55 and 31<y<42): return 'asphalt'
 if (-55<x<-44 and -55<y<28) or (34<x<43 and -55<y<30) or (39<x<55 and 42<y<80) or x<-55 or x>55 or y>80 or y<-67:return 'garden'
 return 'stone'
# quantized axis boundaries coalesce tiny floating-point siblings
xs=sorted(xs);ys=sorted(ys);tile_meta={'stone':0,'asphalt':0,'garden':0,'asset_cutout':0}
for x0,x1 in zip(xs,xs[1:]):
 for y0,y1 in zip(ys,ys[1:]):
  xc=(x0+x1)/2;yc=(y0+y1)/2
  if in_lot(xc,yc):tile_meta['asset_cutout']+=1;continue
  key=field(xc,yc);top=-.08 if key=='asphalt' else 0;addbox(key,x0,x1,y0,y1,-.39,top);tile_meta[key]+=1
# restrained edge bands and nonfunctional painted accents; existing Folio asphalt extends to the central street, so do not double its decorative markings.
for a0,b0 in [(-66,-53),(-49,-42.2),(-15,-6),(-4,29),(42,44)]:
 addbox('edging',-8.13,-8.0,a0,b0,-.08,.008)
for a0,b0 in [(-66,-53),(-51.5,-17.4),(-4,30.7),(42,44)]:
 addbox('edging',8.0,8.13,a0,b0,-.08,.008)
for yv in [-62,-56,-50,-44,-38,-32,-26,-20,-.5,6,12,18,24,28]:
 addbox('line',-.045,.045,yv-.95,yv+.95,-.079,-.072)
for xv in [-49,-43,-37,-31,-25,-19,17,23,29,35,41,47,53]:
 addbox('line',xv-.9,xv+.9,-10.06,-9.96,-.079,-.072)
# decorative near-neutral inset planting pads, within already-open surrounding visual ground.
for t in trees:
 x,y,z=t['pos'];d=2.1
 assert in_lot(x,y) is None
 addbox('edging',x-d,x+d,y-d,y+d,0,.065)
 addbox('mulch',x-d+.18,x+d-.18,y-d+.18,y+d-.18,.065,.075)
 t['pos'][2]=.075
# Subtle broad neutral background beyond actual modeled district, not a complete city.
addbox('garden',-280,280,-280,280,-.85,-.69)
def finalize_batches():
 for k,d in batches.items():
  me=bpy.data.meshes.new('PA91 stage '+k);me.from_pydata(d['v'],[],d['f']);me.update()
  o=bpy.data.objects.new('PA91 stage | '+k,me);s.collection.objects.link(o);o.data.materials.append(mat[k]);o['display_only']=True
finalize_batches()
# Common procedural sky and directionally soft daylight, no external environment.
world=bpy.data.worlds.new('PA91 diffuse blue sky');s.world=world;world.use_nodes=True
nt=world.node_tree; bg=nt.nodes.get('Background');sky=nt.nodes.new('ShaderNodeTexSky');sky.sky_type='NISHITA';sky.sun_elevation=math.radians(35);sky.sun_rotation=math.radians(125);sky.sun_disc=False;sky.altitude=.1;sky.air_density=1;sky.dust_density=.65;sky.ozone_density=1
nt.links.new(sky.outputs['Color'],bg.inputs['Color']);bg.inputs['Strength'].default_value=.20
def light(name,energy,col,rot,angle):
 d=bpy.data.lights.new(name,'SUN');d.energy=energy;d.color=col;d.angle=math.radians(angle);o=bpy.data.objects.new(name,d);s.collection.objects.link(o);o.rotation_euler=tuple(math.radians(x)for x in rot);return o
light('PA91 soft afternoon sunlight',2.5,(1,.88,.74),(37,-39,-28),9)
light('PA91 faint blue fill',.16,(.64,.80,1),(47,10,151),60)
def cam(name,loc,target,lens,ortho=None):
 d=bpy.data.cameras.new(name);d.lens=lens;d.clip_end=700;d.type='PERSP' if ortho is None else 'ORTHO';d.sensor_width=36
 if ortho is not None:d.ortho_scale=ortho
 o=bpy.data.objects.new(name,d);s.collection.objects.link(o);o.location=loc;o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler();return o
# Aerial diagonal exposes the central cross street; second camera at pedestrian-like art height.
wide=cam('PA91 quarter panorama',(102,-150,166),(0,5,31),40,218)
near=cam('PA91 pedestrian street view',(5.0,-58.0,2.7),(-20.0,-38.0,4.8),28.0)
s.camera=wide
s.render.engine='CYCLES';s.cycles.samples=16;s.cycles.use_denoising=False;s.cycles.seed=91;s.cycles.max_bounces=6;s.cycles.diffuse_bounces=3;s.cycles.glossy_bounces=2;s.cycles.transparent_max_bounces=8
s.render.resolution_x=1360;s.render.resolution_y=820;s.render.resolution_percentage=100;s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=94
s.render.film_transparent=False;s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast';s.view_settings.exposure=-.05
roots={}
for row in deps:
 k=row['key']
 if k=='maple-prop':continue
 d=placements[k];o=bpy.data.objects.new('PA91 placement | '+k,None);s.collection.objects.link(o);o.matrix_world=Matrix(d['matrix']);o.empty_display_type='PLAIN_AXES';o.empty_display_size=2;roots[k]=o
 o['dependency_archive']=row['archive'];o['dependency_member']=row['member'];o['dependency_sha']=row['glb_sha256'];o['display_only']=True
tree_roots=[]
tree_dep=next(r for r in deps if r['key']=='maple-prop')
for t in trees:
 e=bpy.data.objects.new('PA91 tree reference | '+t['name'],None);s.collection.objects.link(e);e.location=t['pos'];e.rotation_euler.z=math.radians(t['yaw']);e.scale=(t['scale'],)*3;e.empty_display_type='PLAIN_AXES';e.empty_display_size=1.5;e['source_sha']=tree_dep['glb_sha256'];tree_roots.append(e)
# Template is intentionally empty of dependency models; the script verifies and restores assets.
bpy.ops.wm.save_as_mainfile(filepath=str(O/'PA91-quarter-template.blend'),compress=True)
def mesh_hash(o):
 h=hashlib.sha256();me=o.data
 for v in me.vertices:h.update(bytes(__import__('struct').pack('3f',*v.co)))
 for poly in me.polygons:h.update(__import__('struct').pack('I',len(poly.vertices)));h.update(__import__('struct').pack('I'*len(poly.vertices),*poly.vertices))
 for uv in me.uv_layers:
  for v in uv.data:h.update(__import__('struct').pack('2f',*v.uv))
 return h.hexdigest()
def bounds(obs):
 lo=[float('inf')]*3;hi=[-float('inf')]*3
 for o in obs:
  if o.type!='MESH':continue
  for v in o.data.vertices:
   q=o.matrix_world@v.co
   for j in range(3):lo[j]=min(lo[j],q[j]);hi[j]=max(hi[j],q[j])
 return [lo,hi]
def triangles(obs):
 v=0
 for o in obs:
  if o.type=='MESH':o.data.calc_loop_triangles();v+=len(o.data.loop_triangles)
 return v
proof=[]
for row in deps:
 k=row['key'];old=set(s.objects);bpy.ops.import_scene.gltf(filepath=str(W/row['member']));obs=list(set(s.objects)-old);bpy.context.view_layer.update()
 oldb=bounds(obs);oldtri=triangles(obs);assert oldtri==inspection[k]['tri'],(k,oldtri,inspection[k]['tri'])
 hashes={o:mesh_hash(o)for o in obs if o.type=='MESH'};mats={o:tuple(m.name if m else None for m in o.data.materials)for o in hashes}
 if k=='maple-prop':
  c=bpy.data.collections.new('PA91 Maple original single linked geometry')
  for o in obs:
   for src in list(o.users_collection):src.objects.unlink(o)
   c.objects.link(o)
  for o in tree_roots:o.instance_type='COLLECTION';o.instance_collection=c
  proof.append({'key':k,'model_triangles':oldtri,'source_meshes':len(hashes),'linked_instances':len(tree_roots),'all_geometry_hash_equal':all(mesh_hash(o)==v for o,v in hashes.items()),'source_bounds':oldb,'tree_placement':trees})
  continue
 T=Matrix(placements[k]['matrix']);orig={o:o.matrix_world.copy()for o in obs}
 for o in obs:
  if o.parent is None:o.parent=roots[k];o.matrix_world=T@orig[o]
 bpy.context.view_layer.update()
 residual=max(abs(o.matrix_world[i][j]-(T@orig[o])[i][j])for o in obs for i in range(4)for j in range(4))
 got=bounds(obs);exp=placements[k]['target_bounds'];bound_err=max(abs(a-b)for x,y in zip(got,exp)for a,b in zip(x,y));assert residual<1e-4 and bound_err<1e-4,(k,residual,bound_err)
 assert triangles(obs)==oldtri and all(mesh_hash(o)==v and tuple(m.name if m else None for m in o.data.materials)==mats[o] for o,v in hashes.items())
 proof.append({'key':k,'model_triangles':oldtri,'source_meshes':len(hashes),'source_bounds':oldb,'placed_bounds':got,'expected_rigid_world_matrix_error_max':residual,'expected_rotated_world_bounds_error_max':bound_err,'all_geometry_hash_equal':True,'all_material_slot_names_equal':True,'apron_reference_top':placements[k]['placed_reference_top'],'placement':placements[k]})
bpy.context.view_layer.update()
s.render.use_file_extension=True
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(W/'PA91-assembled-local.blend'),compress=True)
stage_tris=sum(len(d['f'])*2 for d in batches.values())
report={'building_asset_source_groups':6,'source_building_model_members':7,'new_building_designs':0,'existing_tree_species':1,'tree_linked_instances':len(trees),'building_triangle_instances':sum(r['model_triangles'] for r in proof if r['key']!='maple-prop'),'tree_expanded_triangle_instances':next(r['model_triangles'] for r in proof if r['key']=='maple-prop')*len(trees),'stage_triangle_instances':stage_tris,'stage_grid_counts':tile_meta,'stage_extent':extent,'all_original_lot_rectangles_disjoint':True,'groups':proof,'source_geometry_changes':False,'note':'Static fictional art stage, no operational roadway or ground physics. Triangle counts not game performance.'}
(O/'assembly-proof.json').write_text(json.dumps(report,indent=2))
(O/'stage-layout.json').write_text(json.dumps({'placements':placements,'tree_instances':trees,'tile_counts':tile_meta,'camera_choices':{'overall':list(wide.location),'near':list(near.location)}},indent=2))
if a.no_render:sys.exit(0)
if a.preview:
 s.render.resolution_x=860;s.render.resolution_y=520;s.cycles.samples=7
else:s.render.resolution_x=1360;s.render.resolution_y=820;s.cycles.samples=36
for cam_obj,name in [(wide,'01-overall-quarter'),(near,'02-street-level')]:
 s.camera=cam_obj;s.render.filepath=str((W if a.preview else O)/(name+'.jpg'))
 bpy.ops.render.render(write_still=True)
