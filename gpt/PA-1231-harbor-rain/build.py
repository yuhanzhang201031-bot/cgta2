from pathlib import Path
import bpy,math,random,json,struct,hashlib
from mathutils import Vector,Matrix
P=Path(__file__).resolve().parent
BASE=P.parent/'PA-1231-harbor-view'/'Harbour-View.blend'
assert BASE.is_file()
bpy.ops.wm.open_mainfile(filepath=str(BASE));bpy.context.preferences.filepaths.save_version=0;sc=bpy.context.scene
def hash_ob(o):
 # Exact mesh vertices, face indices and object world transforms; material sockets intentionally excluded.
 h=hashlib.sha256()
 for v in o.data.vertices:h.update(struct.pack('<3f',*v.co))
 for p in o.data.polygons:
  h.update(struct.pack('<I',len(p.vertices)));h.update(struct.pack('<'+'I'*len(p.vertices),*p.vertices))
 for row in o.matrix_world:h.update(struct.pack('<4f',*row))
 return h.hexdigest()
def snap():
 return {o.name:hash_ob(o) for o in sc.objects if o.type=='MESH'}
orig=snap()
# Separate background-only geometry revision requested after PA24 visual review.
old=bpy.data.collections.get('Arcstep / pre-existing')
assert old
old_names=[o.name for o in old.objects]
for o in list(old.objects):bpy.data.objects.remove(o,do_unlink=True)
bpy.data.collections.remove(old)
col=bpy.data.collections.new('Arcstep / corrected far v2');sc.collection.children.link(col)
pre=set(sc.objects);bpy.ops.import_scene.gltf(filepath=str(P/'sources'/'Arcstep-Far-v2.glb'))
removed=[]
for o in [j for j in sc.objects if j not in pre]:
 if any(o.name.startswith(s) for s in ['P01 city block','P02 public pavements','Stone seating rim','Planter bed','Plaza miniature plinth','A | CC0 cycle rack','B | CC0 civic scale model']):
  removed.append(o.name);bpy.data.objects.remove(o,do_unlink=True);continue
 if not o.parent:o.location+=Vector((15,142,-.02))
 for c in list(o.users_collection):c.objects.unlink(o)
 col.objects.link(o);o['prior_art_asset']='Arcstep-Far-v2'
# Preserve the existing twelve tree objects. Add a distant green visual buffer with linked reused mesh datablocks (not new trees).
fol=bpy.data.collections.get('Existing CreekGarden foliage');assert fol
sourcegroups=[]
for root in ['River_Ash','Park_Oak','Slender_Ash']:
 obs=[o for o in fol.objects if root in o.name and o.type=='MESH'][:2]
 assert len(obs)==2
 pt=[o.matrix_world@v.co for o in obs for v in o.data.vertices]
 center=Vector(((min(v.x for v in pt)+max(v.x for v in pt))/2,(min(v.y for v in pt)+max(v.y for v in pt))/2,min(v.z for v in pt)))
 sourcegroups.append((obs,center))
dest=bpy.data.collections.new('Reused trees / distant green buffer');sc.collection.children.link(dest)
random.seed(3128)
# Scattered ornamental silhouettes behind the shops, never a model of actual premises.
for i in range(21):
 x=-51+i*5.3+random.uniform(-1.7,1.7);y=57+random.uniform(-9,17);obs,anchor=sourcegroups[i%3];s=random.uniform(1.2,1.7)
 T=Matrix.Translation(Vector((x,y,-.055)))@Matrix.Rotation(random.uniform(-2.4,2.4),4,'Z')@Matrix.Diagonal((s,s,s,1))@Matrix.Translation(-anchor)
 for src in obs:
  o=bpy.data.objects.new('Distant re-use '+src.name,src.data);dest.objects.link(o);o.matrix_world=T@src.matrix_world;o['prior_art_asset']='CreekGarden LOD1 duplicate for visual depth'
bpy.context.view_layer.update()
updated=snap()
unchanged=[n for n in orig if n not in old_names]
mismatch=[n for n in unchanged if updated.get(n)!=orig[n]]
assert not mismatch,mismatch
# Build a shared material controller with a single editable wetness value. Original texture/image links remain in dry path.
G=bpy.data.node_groups.new('PA28 • Wetness control','ShaderNodeTree')
G.interface.new_socket(name='Wetness',in_out='OUTPUT',socket_type='NodeSocketFloat')
v=G.nodes.new('ShaderNodeValue');v.name='Wetness';v.label='0 dry, 1 wet — change here';v.outputs[0].default_value=1.0;v.location=(-200,40)
out=G.nodes.new('NodeGroupOutput');out.location=(140,40);G.links.new(v.outputs[0],out.inputs['Wetness'])
def mathnode(nt,a,b,op):
 n=nt.nodes.new('ShaderNodeMath');n.operation=op
 for ind,val in enumerate((a,b)):
  if isinstance(val,(float,int)):n.inputs[ind].default_value=val
  else:nt.links.new(val,n.inputs[ind])
 return n.outputs[0]
def ramp(nt,input,p0,p1,lo=0,hi=1):
 n=nt.nodes.new('ShaderNodeValToRGB');n.color_ramp.interpolation='EASE';e=n.color_ramp.elements;e[0].position=p0;e[0].color=(lo,lo,lo,1);e[1].position=p1;e[1].color=(hi,hi,hi,1);nt.links.new(input,n.inputs['Fac']);return n.outputs['Color']
def noise(nt,pos,s,d,r):
 n=nt.nodes.new('ShaderNodeTexNoise');n.noise_dimensions='3D';n.inputs['Scale'].default_value=s;n.inputs['Detail'].default_value=d;n.inputs['Roughness'].default_value=r;nt.links.new(pos,n.inputs['Vector']);return n.outputs['Fac']
def mixRGB(nt,a,b,fac,blend='MIX'):
 n=nt.nodes.new('ShaderNodeMixRGB');n.blend_type=blend
 if isinstance(fac,(float,int)):n.inputs[0].default_value=fac
 else:nt.links.new(fac,n.inputs[0])
 for index,val in [(1,a),(2,b)]:
  if isinstance(val,(float,int)):n.inputs[index].default_value=(val,val,val,1)
  elif isinstance(val,tuple):n.inputs[index].default_value=val
  else:nt.links.new(val,n.inputs[index])
 return n.outputs[0]
weather_materials=[]
for m in list(bpy.data.materials):
 if not m.name.startswith(('Fine-grain paving','Damp aggregate','Honed granite curb','Weathered road paint')):
  continue
 # In PA24 the old yard plate was removed; only common plaza and street use Damp aggregate.
 users=[o.name for o in sc.objects if o.type=='MESH' and m in tuple(o.data.materials)]
 if not users:continue
 assert all(n.startswith(('Running-bond paving','Subgrade continuity','Continuous plaza base','Street wearing surface','Beveled-look granite edging','Paint dash')) for n in users),(m.name,users)
 nt=m.node_tree;b=next(n for n in nt.nodes if n.type=='BSDF_PRINCIPLED');bc=b.inputs['Base Color'];rr=b.inputs['Roughness']
 base=bc.links[0].from_socket if bc.is_linked else tuple(bc.default_value)
 rough=rr.links[0].from_socket if rr.is_linked else float(rr.default_value)
 # All pavers share a world-space patch mask, eliminating seams from per-material randomisation.
 geo=nt.nodes.new('ShaderNodeNewGeometry');geo.label='World position for all paving batches'
 sep=nt.nodes.new('ShaderNodeSeparateXYZ');nt.links.new(geo.outputs['Normal'],sep.inputs[0]);up=mathnode(nt,sep.outputs['Z'],.72,'GREATER_THAN')
 med=noise(nt,geo.outputs['Position'],.72,2.5,.66);large=noise(nt,geo.outputs['Position'],.23,1.5,.6)
 puddles=mathnode(nt,med,.62,'MULTIPLY');puddles=mathnode(nt,puddles,mathnode(nt,large,.38,'MULTIPLY'),'ADD')
 puddles=ramp(nt,puddles,.49,.64,0,1)
 ctr=nt.nodes.new('ShaderNodeGroup');ctr.node_tree=G;wet=ctr.outputs['Wetness']
 wtop=mathnode(nt,wet,up,'MULTIPLY')
 puddlewet=mathnode(nt,wtop,puddles,'MULTIPLY')
 # Very wet surface retains texture; smooth regions are brighter only where actual light reflects.
 # Dry and wet values interpolate continuously. Puddle masks gently blend into damp ground.
 shade=mathnode(nt,1,mathnode(nt,wtop,.25,'MULTIPLY'),'SUBTRACT')
 shade=mathnode(nt,shade,mathnode(nt,puddlewet,.28,'MULTIPLY'),'SUBTRACT')
 newbase=mixRGB(nt,base,shade,1.0,'MULTIPLY');nt.links.new(newbase,bc)
 wetrough=mathnode(nt,.27,mathnode(nt,puddles,.20,'MULTIPLY'),'SUBTRACT')
 newrough=mathnode(nt,mathnode(nt,rough,mathnode(nt,1,wtop,'SUBTRACT'),'MULTIPLY'),mathnode(nt,wetrough,wtop,'MULTIPLY'),'ADD')
 nt.links.new(newrough,rr)
 coat=mathnode(nt,wtop,mathnode(nt,.24,mathnode(nt,puddles,.47,'MULTIPLY'),'ADD'),'MULTIPLY');nt.links.new(coat,b.inputs['Coat Weight'])
 b.inputs['Coat IOR'].default_value=1.333
 coatrough=mathnode(nt,.29,mathnode(nt,puddles,.23,'MULTIPLY'),'SUBTRACT');nt.links.new(coatrough,b.inputs['Coat Roughness'])
 # Micro-grain becomes subtle under the apparent shallow puddle. No new geometry or time simulation.
 fine=noise(nt,geo.outputs['Position'],45,2.2,.59)
 if not b.inputs['Normal'].is_linked:
  bu=nt.nodes.new('ShaderNodeBump');bu.inputs['Distance'].default_value=.012;nt.links.new(fine,bu.inputs['Height']);nt.links.new(mathnode(nt,.28,mathnode(nt,puddlewet,.24,'MULTIPLY'),'SUBTRACT'),bu.inputs['Strength']);nt.links.new(bu.outputs['Normal'],b.inputs['Normal'])
 weather_materials.append({'name':m.name,'mesh_users':users})
# Pack original source HDR. Existing fixture materials, tree geometry and facade colours stay unchanged.
im=bpy.data.images.load(str(P/'sources'/'kloofendal_overcast_puresky.hdr'));im.pack()
world=bpy.data.worlds.new('Stillwater • Overcast / same for both surfaces');world.use_nodes=True;nt=world.node_tree;nt.nodes.clear();env=nt.nodes.new('ShaderNodeTexEnvironment');env.image=im;env.label='Greg Zaal, Poly Haven, CC0';env.location=(-120,0)
tc=nt.nodes.new('ShaderNodeTexCoord');mapping=nt.nodes.new('ShaderNodeMapping');mapping.inputs['Rotation'].default_value[2]=math.radians(-76);nt.links.new(tc.outputs['Generated'],mapping.inputs['Vector']);nt.links.new(mapping.outputs['Vector'],env.inputs['Vector'])
bg=nt.nodes.new('ShaderNodeBackground');bg.inputs[1].default_value=.85;nt.links.new(env.outputs['Color'],bg.inputs[0]);output=nt.nodes.new('ShaderNodeOutputWorld');nt.links.new(bg.outputs[0],output.inputs['Surface']);sc.world=world
# Remove the previous studio sunlight in favour of soft HDR environment; retain very weak broad bounced light for readable facade.
for o in list(sc.objects):
 if o.type=='LIGHT':
  if o.name in ('Sun after showers','Sky soft reflection'):
   bpy.data.objects.remove(o,do_unlink=True)
def extra_area(n,loc,p):
 dat=bpy.data.lights.new(n,'AREA');dat.energy=900;dat.color=(.75,.81,.88);dat.shape='DISK';dat.size=22;ob=bpy.data.objects.new(n,dat);sc.collection.objects.link(ob);ob.location=loc;ob.rotation_euler=(Vector(p)-ob.location).to_track_quat('-Z','Y').to_euler()
extra_area('Diffuse sky bounce',(-4,-14,20),(-6,-2,0))
# Two controlled photographs: same camera, environment, mesh, exposure, render seed; only wetness value is different.
cam=sc.camera;cam.data.type='PERSP';cam.data.lens=29
def look(pos,poi):cam.location=pos;cam.rotation_euler=(Vector(poi)-cam.location).to_track_quat('-Z','Y').to_euler()
look((-10.2,-14.2,1.85),(-17,-1.40,2.73))
sc.render.engine='CYCLES';sc.cycles.samples=36;sc.cycles.use_denoising=False;sc.cycles.seed=221232;sc.render.resolution_x=1320;sc.render.resolution_y=820;sc.render.resolution_percentage=100;sc.render.image_settings.file_format='JPEG';sc.render.image_settings.quality=94;sc.render.threads_mode='FIXED';sc.render.threads=4;sc.view_settings.view_transform='AgX';sc.view_settings.exposure=0
# Record before/after identity hashes and exact geometry changes.
(P/'verify.json').write_text(json.dumps({'PA24_source_geometry':len(orig),'unchanged_non_Arcstep_meshes':len(unchanged),'non_Arcstep_changed':mismatch,'Arcstep_old_items_replaced':len(old_names),'Arcstep_new_items_kept':len(col.objects),'Arcstep_v2_removed_display_items':removed,'distant_existing_tree_duplicate_instances':len(dest.objects),'weather_materials':weather_materials,'mesh_geometry_hashes':{'original_non_arcstep':{n:orig[n] for n in unchanged},'revised_non_arcstep':{n:updated[n] for n in unchanged}},'source_HDR_sha256':hashlib.sha256((P/'sources/kloofendal_overcast_puresky.hdr').read_bytes()).hexdigest(),'same_camera':{'location':list(cam.location),'rotationEuler':list(cam.rotation_euler),'focal_length':cam.data.lens,'resolution':[1320,820]}},indent=2)+'\n')
sc.render.filepath=str(P/'02-After-rain.jpg');v.outputs[0].default_value=1;sc['PA28']='Weather Finish: Wetness group value 0 dry / 1 wet';bpy.ops.wm.save_as_mainfile(filepath=str(P/'Harbour-Rain.blend'),compress=True)
v.outputs[0].default_value=0;sc.render.filepath=str(P/'01-Dry-overcast.jpg');bpy.ops.render.render(write_still=True)
v.outputs[0].default_value=1;sc.render.filepath=str(P/'02-After-rain.jpg');bpy.ops.render.render(write_still=True)
# Wider view of the same wet finish: updated Arcstep far-v2 and the backdrop's existing-tree copies.
cam.data.lens=34;look((-23,-44,13),(1,20,8.5));sc.render.resolution_x=1360;sc.render.resolution_y=820;sc.cycles.samples=28;sc.render.filepath=str(P/'03-After-rain-wide.jpg');bpy.ops.render.render(write_still=True)
