"""Independent Blender reimport / static review of original near and trunk-only far GLBs."""
import bpy,hashlib,struct,json,math
from pathlib import Path
from mathutils import Vector
r=Path.cwd();p=r.parent;o=r/'pack'
sourced=json.loads((o/'geometry-and-source-proof.json').read_text());h=lambda b:hashlib.sha256(b).hexdigest()
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.context.preferences.filepaths.save_version=0;s=bpy.context.scene
def col(n):a=bpy.data.collections.new(n);s.collection.children.link(a);return a
cols=[col('Original author Oak — exact near'),col('Adapted Oak — distant only')];stage=col('Neutral static art review')
def stats(obs):
 res={}
 for a in obs:
  a.data.calc_loop_triangles();v=[a.matrix_world@q.co for q in a.data.vertices]
  a0=[float(q)for x in a.data.vertices for q in x.co];vh=h(struct.pack('<%sf'%len(a0),*a0))
  tr=[x for f in a.data.loop_triangles for x in f.vertices];th=h(struct.pack('<%sI'%len(tr),*tr))
  uv=[float(x)for q in a.data.uv_layers[0].data for x in q.uv];uh=h(struct.pack('<%sf'%len(uv),*uv))
  imgs=[h(n.image.packed_file.data)for n in a.data.materials[0].node_tree.nodes if n.type=='TEX_IMAGE'and n.image.packed_file]
  k='trunk'if 'Oak_Bark' in a.data.materials[0].name else'leaves'
  res[k]={'vertices':len(v),'triangles_blender':len(tr)//3,'bounds_min':[min(q[i]for q in v)for i in range(3)],'bounds_max':[max(q[i]for q in v)for i in range(3)],'vertex_sha256':vh,'topology_sha256':th,'uv_sha256':uh,'packed_image_sha256s':sorted(imgs),'low_ground_root_coord_set':sorted(set(tuple(round(float(z),6)for z in q)for q in v if q.z<.03))}
 return res
S=[]
mats={}
for k,name in enumerate(['PA138-Oak-Author.glb','PA138-Oak-Distant.glb']):
 f=o/name
 assert h(f.read_bytes())==sourced[['author_glb_sha256','distant_glb_sha256'][k]]
 orig=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=str(f));obs=[a for a in bpy.data.objects if a not in orig]
 for a in obs:
  for c in list(a.users_collection):c.objects.unlink(a)
  cols[k].objects.link(a)
 bpy.context.view_layer.update()
 mesh=[a for a in obs if a.type=='MESH'];assert len(mesh)==2
 st0=stats(mesh);S.append(st0)
 for a in mesh:
  key='trunk'if 'Oak_Bark'in a.data.materials[0].name else'leaves'
  if k==0:mats[key]=a.data.materials[0]
  else:a.data.materials[0]=mats[key]
assert S[0]['leaves']==S[1]['leaves']
assert S[0]['trunk']['low_ground_root_coord_set']==S[1]['trunk']['low_ground_root_coord_set'],(len(S[0]['trunk']['low_ground_root_coord_set']),len(S[1]['trunk']['low_ground_root_coord_set']))
assert set(S[0]['trunk']['packed_image_sha256s']+S[0]['leaves']['packed_image_sha256s'])=={q['sha256']for q in sourced['original_encoded_images_unchanged']}
assert S[0]['trunk']['packed_image_sha256s']==S[1]['trunk']['packed_image_sha256s']
def bounds(stats):
 return [[min(x['bounds_min'][i]for x in stats.values())for i in range(3)],[max(x['bounds_max'][i]for x in stats.values())for i in range(3)]]
assert bounds(S[0])==bounds(S[1])
(o/'actual-standalone-reimport.json').write_text(json.dumps({'author':S[0],'distant':S[1],'whole_bounds_same':bounds(S[0]),'leaf_geometry_topology_uv_and_texture_exact':True,'root_coordinate_set_same':True,'root_coord_count':len(S[0]['trunk']['low_ground_root_coord_set']),'whole_scene_visual_only':True},indent=2))
# Existing CC0 neutral ground material only in review scene, not model files.
gdir=p/'PA-1231-understory/src/ground';grec=json.loads((p/'PA-1231-understory/pack/ground-reuse.json').read_text())
groundmat=bpy.data.materials.new('CC0 Forest Leaves 02 presentation ground only');groundmat.use_nodes=True;gn=groundmat.node_tree.nodes;gl=groundmat.node_tree.links;P=gn.get('Principled BSDF')
for f,k in [('Diffuse.jpg','Base Color'),('Rough.jpg','Roughness'),('nor_gl.jpg','Normal')]:
 path=gdir/f;assert h(path.read_bytes())==grec[f]['sha256'];a=gn.new('ShaderNodeTexImage');a.image=bpy.data.images.load(str(path));a.image.colorspace_settings.name='sRGB'if k=='Base Color'else'Non-Color'
 if k=='Normal':
  n=gn.new('ShaderNodeNormalMap');n.inputs['Strength'].default_value=.65;gl.new(a.outputs[0],n.inputs['Color']);gl.new(n.outputs['Normal'],P.inputs[k])
 else:gl.new(a.outputs[0],P.inputs[k])
me=bpy.data.meshes.new('Neutral ground swatch');me.from_pydata([(-45,-45,-.005),(45,-45,-.005),(45,45,-.005),(-45,45,-.005)],[],[(0,1,2,3)]);me.materials.append(groundmat);me.update();uv=me.uv_layers.new();uv.data.foreach_set('uv',[0.,0.,28.,0.,28.,28.,0.,28.]);ground=bpy.data.objects.new('Ordinary art-stage terrain swatch',me);stage.objects.link(ground)
(o/'review-ground-source.json').write_text(json.dumps({'title':'Forest Leaves 02','author':'Rob Tuytel','license':'CC0','url':'https://polyhaven.com/a/forest_leaves_02','scope':'review stage only; not inside GLBs','source_files':{q:grec[q]for q in ['Diffuse.jpg','Rough.jpg','nor_gl.jpg']}},indent=2))
s.world=bpy.data.worlds.new('Neutral soft daylight');s.world.use_nodes=True;s.world.node_tree.nodes['Background'].inputs[0].default_value=(.72,.81,.97,1);s.world.node_tree.nodes['Background'].inputs[1].default_value=.72
def lamp(n,t,loc,target,energy,size,color):
 d=bpy.data.lights.new(n,t);d.energy=energy;d.color=color
 if t=='SUN':d.angle=size
 else:d.shape='DISK';d.size=size
 q=bpy.data.objects.new(n,d);stage.objects.link(q);q.location=loc;q.rotation_euler=(Vector(target)-q.location).to_track_quat('-Z','Y').to_euler()
lamp('Daylight soft','SUN',(-13,-12,16),(0,0,5),2.8,.20,(1,.95,.85))
lamp('Soft frontal fill','AREA',(12,-15,12),(0,0,5),4000,16,(.90,.95,1))
lamp('Gentle opposite fill','AREA',(-16,10,12),(0,0,6),2700,15,(1,.98,.9))
def cam(n,loc,aim,scale):
 d=bpy.data.cameras.new(n);d.type='ORTHO';d.ortho_scale=scale;q=bpy.data.objects.new(n,d);stage.objects.link(q);q.location=loc;q.rotation_euler=(Vector(aim)-q.location).to_track_quat('-Z','Y').to_euler();return q
whole=cam('Matched whole view',(19,-22,10),(.1,0,5.4),15.8);distant=cam('Matched distant-scale view',(55,-63,19),(.1,0,5.4),34.0)
s.camera=whole;s.render.engine='CYCLES';s.cycles.samples=42;s.cycles.use_denoising=False;s.cycles.use_adaptive_sampling=True;s.cycles.adaptive_min_samples=14;s.cycles.adaptive_threshold=.045;s.cycles.transparent_max_bounces=14;s.cycles.max_bounces=5;s.render.threads_mode='FIXED';s.render.threads=2;s.render.resolution_x=900;s.render.resolution_y=820;s.render.resolution_percentage=100;s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=93;s.view_settings.view_transform='AgX';s.view_settings.exposure=.08
for i,c in enumerate(cols):c.hide_render=c.hide_viewport=i!=0
for _ in range(2):bpy.data.orphans_purge(do_local_ids=True,do_linked_ids=True,do_recursive=True)
bpy.ops.file.pack_all();bpy.ops.wm.save_as_mainfile(filepath=str(o/'PA138-Oak-review.blend'),compress=True)
for i,c,file,w,hx,samp in [(0,whole,'01-original-whole.jpg',900,820,42),(1,whole,'02-distant-LOD-same-whole.jpg',900,820,42),(0,distant,'03-original-distant-camera.jpg',860,660,36),(1,distant,'04-distant-LOD-same-camera.jpg',860,660,36)]:
 for k,cl in enumerate(cols):cl.hide_render=cl.hide_viewport=k!=i
 s.camera=c;s.render.resolution_x=w;s.render.resolution_y=hx;s.cycles.samples=samp;s.render.filepath=str(o/file);bpy.ops.render.render(write_still=True)
