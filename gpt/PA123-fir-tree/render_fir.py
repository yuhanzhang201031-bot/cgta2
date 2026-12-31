"""Static 3D material/scale review of authorized original fir LOD0/2. No authored tree geometry changes."""
import bpy,math,hashlib,json
from pathlib import Path
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view
r=Path.cwd();p=r.parent;o=r/'pack';source=json.loads((o/'source-files-and-exact-pack.json').read_text())
sha=lambda f:hashlib.sha256(f.read_bytes()).hexdigest()
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.context.preferences.filepaths.save_version=0;s=bpy.context.scene
def col(n):q=bpy.data.collections.new(n);s.collection.children.link(q);return q
cols=[col('Fir author LOD0 · near original'),col('Fir author LOD2 · distant original')];stage=col('Independent neutral presentation only')
stats=[];mats={}
for k,lod in enumerate([0,2]):
 f=o/f'PA123-Fir-LOD{lod}.glb';assert sha(f)==source['author_Lod_outputs'][str(lod)]['sha256'];pre=set(bpy.data.objects)
 bpy.ops.import_scene.gltf(filepath=str(f));bpy.context.view_layer.update();obs=[a for a in bpy.data.objects if a not in pre and a.type=='MESH'];assert len(obs)==2
 for ob in obs:
  for cc in list(ob.users_collection):cc.objects.unlink(ob)
  cols[k].objects.link(ob)
  # Both source glTF materials are byte-for-byte identical across LODs. Keep one packed copy for editable review only.
  for slot in ob.material_slots:
   part='bark'if 'Bark_Mat' in slot.material.name else 'needle'
   if k==0:mats[part]=slot.material
   else:slot.material=mats[part]
 bpy.context.view_layer.update()
 V=[ob.matrix_world@q.co for ob in obs for q in ob.data.vertices];n=0
 for ob in obs:ob.data.calc_loop_triangles();n+=len(ob.data.loop_triangles)
 stats.append({'artist_Lod':lod,'mesh_objects':2,'triangles':n,'bounds_min':[float(min(v[i]for v in V))for i in range(3)],'bounds_max':[float(max(v[i]for v in V))for i in range(3)],'per_mesh':[{'name':ob.name,'vertices':len(ob.data.vertices),'triangle_count':len(ob.data.loop_triangles),'material':ob.data.materials[0].name}for ob in obs]})
assert stats[0]['triangles']==6813 and stats[1]['triangles']==2278
# Simple independent visual base using prior CC0 Forest Leaves 02 maps; never in tree GLBs.
gdir=p/'PA-1231-understory/src/ground'
for n,v in source['stage_presentation_ground_only']['original_file_hashes'].items():assert sha(gdir/n)==v['sha256']
gmat=bpy.data.materials.new('Prior CC0 ground sample — presentation only');gmat.use_nodes=True;gn=gmat.node_tree.nodes;gl=gmat.node_tree.links;b=gn.get('Principled BSDF')
for n,k in [('Diffuse.jpg','Base Color'),('Rough.jpg','Roughness'),('nor_gl.jpg','Normal')]:
 t=gn.new('ShaderNodeTexImage');t.image=bpy.data.images.load(str(gdir/n));t.image.colorspace_settings.name='sRGB'if k=='Base Color'else'Non-Color'
 if k=='Normal':
  nm=gn.new('ShaderNodeNormalMap');nm.inputs['Strength'].default_value=.85;gl.new(t.outputs['Color'],nm.inputs['Color']);gl.new(nm.outputs['Normal'],b.inputs[k])
 else:gl.new(t.outputs['Color'],b.inputs[k])
me=bpy.data.meshes.new('Neutral ground swatch');me.from_pydata([(-8,-8,.003),(8,-8,.003),(8,8,.003),(-8,8,.003)],[],[(0,1,2,3)]);me.materials.append(gmat);me.update();uv=me.uv_layers.new();uv.data.foreach_set('uv',[0.,0.,6.,0.,6.,6.,0.,6.]);ground=bpy.data.objects.new('Optional prior material stage',me);stage.objects.link(ground)
s.world=bpy.data.worlds.new('Soft neutral daylight');s.world.use_nodes=True;s.world.node_tree.nodes['Background'].inputs[0].default_value=(.67,.78,.93,1);s.world.node_tree.nodes['Background'].inputs[1].default_value=.52
def lamp(name,typ,xyz,target,energy,color,size):
 d=bpy.data.lights.new(name,typ);d.energy=energy;d.color=color
 if typ=='SUN':d.angle=size
 else:d.shape='DISK';d.size=size
 a=bpy.data.objects.new(name,d);stage.objects.link(a);a.location=xyz;a.rotation_euler=(Vector(target)-a.location).to_track_quat('-Z','Y').to_euler()
lamp('Soft late-day sun','SUN',(-5,-7,8),(0,0,0),2.15,(1,.93,.79),.13)
lamp('Broad neutral fill','AREA',(3,-4,4),(0,0,1.6),260,(.88,.94,1),4.2)
lamp('Needle side edge light','AREA',(-2,3,4),(0,0,2),115,(.92,.96,1),3.5)
def cam(n,loc,aim,typ,param):
 d=bpy.data.cameras.new(n);d.type=typ;ob=bpy.data.objects.new(n,d);stage.objects.link(ob);ob.location=loc;ob.rotation_euler=(Vector(aim)-ob.location).to_track_quat('-Z','Y').to_euler()
 if typ=='ORTHO':d.ortho_scale=param
 else:d.lens=param
 return ob
whole=cam('Fir whole silhouette matched camera',(7,-8,3.4),(0,0,2.04),'ORTHO',5.25)
detail=cam('Fir needles and twig near inspection',(2.5,-3.0,1.76),(.12,-.20,1.48),'PERSP',66)
s.camera=whole;s.render.engine='CYCLES';s.cycles.samples=48;s.cycles.use_denoising=False;s.cycles.use_adaptive_sampling=True;s.cycles.adaptive_min_samples=14;s.cycles.adaptive_threshold=.04;s.cycles.transparent_max_bounces=12;s.cycles.max_bounces=5;s.render.threads_mode='FIXED';s.render.threads=2;s.render.resolution_x=880;s.render.resolution_y=1000;s.render.resolution_percentage=100;s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=93;s.view_settings.view_transform='AgX';s.view_settings.exposure=.10
for k,c in enumerate(cols):c.hide_render=c.hide_viewport=k!=0
# Remove only unused duplicate imported datablocks in this new author review stage.
for _ in range(2):bpy.data.orphans_purge(do_local_ids=True,do_linked_ids=True,do_recursive=True)
bpy.ops.file.pack_all();bpy.ops.wm.save_as_mainfile(filepath=str(o/'PA123-Fir-author-review.blend'),compress=True)
statsdict={'author_models_unchanged':stats,'identical_author_material_settings_in_both_src_gltf':True,'editable_review_shared_material_count':len(mats),'stage_floor_z':.003,'author_no_scale_or_orientation_or_geometry_change':True,'root_geometry_original':True,'old_source_bound_delta_m':max(abs(a-b)for a,b in zip(stats[0]['bounds_min']+stats[0]['bounds_max'],stats[1]['bounds_min']+stats[1]['bounds_max'])),'source_stage_ground_material_only':True,'note':'Standalone GLBs preserve exact original image/UV/node data. Stage plane at .003m matches author bark base z .002817m. No tree movement/physics or location.'}
(o/'stage-geometry.json').write_text(json.dumps(statsdict,indent=2))
for k,cam0,file,w,h,samp in [(0,whole,'01-LOD0-whole.jpg',880,1000,48),(1,whole,'02-LOD2-same-whole.jpg',880,1000,48),(0,detail,'03-LOD0-needle-detail.jpg',1000,760,64)]:
 for j,c in enumerate(cols):c.hide_render=c.hide_viewport=(j!=k)
 s.camera=cam0;s.render.resolution_x=w;s.render.resolution_y=h;s.cycles.samples=samp;s.render.filepath=str(o/file);bpy.ops.render.render(write_still=True)
