import bpy,pathlib,sys,hashlib,json,statistics,math
from mathutils import Vector,Matrix
from mathutils.bvhtree import BVHTree
P=pathlib.Path(__file__).resolve().parent
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
scene_file=pathlib.Path(args[0]).resolve() if len(args)>0 else P.parent/'PA-1231-quayworks-lod'/'Blue-Kiln-Quayside-MidFar.blend'
ferry_file=pathlib.Path(args[1]).resolve() if len(args)>1 else P.parent/'PA-1231-ferry'/'Oriel-ferry.blend'
dest=pathlib.Path(args[2]).resolve() if len(args)>2 else P
dest.mkdir(parents=True,exist_ok=True)
expected={'coast':'12d3a2deb458a6400cb8c7329d1ff6115b28e81cf47004b91228c82415423440','ferry':'0260e415ea1434c5b50ea8d860f05c80150f3a4d80f2b30a0b13f97d12382a2a'}
for k,p in [('coast',scene_file),('ferry',ferry_file)]:
 v=hashlib.sha256(p.read_bytes()).hexdigest()
 if v!=expected[k]:raise RuntimeError(f'Dependency mismatch: {p.name}: {v}')
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
s=bpy.context.scene;s.name='PA95 Oriel at Blue Kiln — static linked visual'
with bpy.data.libraries.load(str(scene_file),link=True) as (a,b):
 b.collections=list(a.collections);b.worlds=['Art directed coastal light']
coast_cols=[c for c in b.collections if c]
for c in coast_cols:s.collection.children.link(c)
s.world=b.worlds[0]
with bpy.data.libraries.load(str(ferry_file),link=True) as (a,b):
 b.collections=['L0 | Ferry decorative close artwork']
boat_collection=b.collections[0]
assert boat_collection.library and all(c.library for c in coast_cols)
# Independent transform of a linked scenic artwork instance, not real transport/engineering.
c=bpy.data.collections.new('PA95 | static visual placement and proof cameras');s.collection.children.link(c)
o=bpy.data.objects.new('Oriel static art instance',None);c.objects.link(o);o.instance_type='COLLECTION';o.instance_collection=boat_collection
o.rotation_euler[2]=math.radians(-7);o.location=(-6.8,-21.6,0.0)
bpy.context.view_layer.update()
water=bpy.data.objects.get('One continuous visual water surface')
assert water and water.library
g=bpy.context.evaluated_depsgraph_get();tree=BVHTree.FromObject(water,g)
uv=[]
# Visual contact sampling on the existing static artistic surface, not water dynamics.
for x in [-4.5,-3.2,-1.7,0,1.6,3.2,4.8]:
 for y in [-.8,-.4,0,.4,.8]:
  w=o.matrix_world@Vector((x,y,0));pos=water.matrix_world.inverted()@Vector((w.x,w.y,12))
  d=water.matrix_world.inverted().to_3x3()@Vector((0,0,-1));hit,normal,index,distance=tree.ray_cast(pos,d,30)
  if hit is not None:uv.append((w.x,w.y,(water.matrix_world@hit).z))
assert len(uv)==35
med=statistics.median([q[2] for q in uv]);o.location.z=med-.32 # aligns visual water line from user's existing PA87 scenic proof
bpy.context.view_layer.update()
pts=[o.matrix_world@ob.matrix_world@Vector(v) for ob in boat_collection.all_objects if ob.type=='MESH' for v in ob.bound_box]
bounds=[[min(v[i] for v in pts) for i in range(3)],[max(v[i] for v in pts) for i in range(3)]]
quay=bpy.data.objects['Continuous quay solid substrate']
quay_y=min((quay.matrix_world@Vector(v)).y for v in quay.bound_box)
minw,maxw=min(q[2] for q in uv),max(q[2] for q in uv)
assert bounds[0][2]<minw<maxw<bounds[1][2]
assert bounds[1][1]<quay_y # static visual envelopes don't cross shoreline geometry
metrics={
 'dependencies':{'coast':{'file':scene_file.name,'sha256':expected['coast'],'bytes':scene_file.stat().st_size},'ferry':{'file':ferry_file.name,'sha256':expected['ferry'],'bytes':ferry_file.stat().st_size}},
 'linked_background_collections':len(coast_cols), 'linked_background_mesh_objects':sum(1 for c in coast_cols for ob in c.objects if ob.type=='MESH'), 'linked_ferry_mesh_objects':sum(1 for ob in boat_collection.all_objects if ob.type=='MESH'),
 'new_geometry_objects':0,'new_art_instances':1,'source_links_only':True,
 'visual_contact':{'samples_requested':35,'samples_hit':len(uv),'surface_height_min':minw,'median':med,'max':maxw,'fictional_visual_waterline_anchor':o.location.z+.32,'lowest_art_envelope_below_min_surface':minw-bounds[0][2], 'plan_view_envelope_gap_from_quay_art_edge':quay_y-bounds[1][1],'method':'Static vertical ray intersections on the source art mesh; no geodata, no hydrodynamic simulation or functioning craft.'},
 'visual_pose_only':{'scale':list(o.scale),'xyz':list(o.location),'yaw_degrees':-7,'world_bounds':bounds},
 'water_samples':uv
}
def camera(n,loc,target,lens):
 d=bpy.data.cameras.new(n);cam=bpy.data.objects.new(n,d);c.objects.link(cam)
 d.lens=lens;d.clip_end=480;cam.location=loc;cam.rotation_euler=(Vector(target)-cam.location).to_track_quat('-Z','Y').to_euler()
 return cam
ori=bpy.data.objects.get('Viewfinder')
overall=bpy.data.objects.new('02 | Overall harbor artwork composition',ori.data.copy());c.objects.link(overall);overall.matrix_world=ori.matrix_world.copy()
close=camera('01 | Ferry and shore closer scenic view',(6.1,-36.0,5.7),(-6.6,-19.8,1.35),44)
s.camera=close;s.frame_set(1)
s.render.engine='CYCLES';s.cycles.samples=80;s.cycles.use_denoising=False;s.cycles.max_bounces=6;s.render.resolution_x=1280;s.render.resolution_y=760;s.render.resolution_percentage=100;s.render.threads_mode='FIXED';s.render.threads=4;s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast';s.view_settings.exposure=0;s.render.image_settings.file_format='PNG'
# Libraries stay external. Use relative path names so the original files can live beside the archived template.
import os
for lib in bpy.data.libraries:
 absolute=pathlib.Path(bpy.path.abspath(lib.filepath)).resolve()
 lib.filepath='//'+os.path.relpath(absolute,dest).replace(os.sep,'/')
metrics['relative_library_paths']=[lib.filepath for lib in bpy.data.libraries]
metrics['local_mesh_data_count']=sum(1 for x in bpy.data.meshes if x.library is None)
metrics['local_image_data_count']=sum(1 for x in bpy.data.images if x.library is None and x.source=='FILE')
assert metrics['local_mesh_data_count']==0
# Save only current composition/reference/cameras, not a second full coastline asset.
bpy.ops.wm.save_as_mainfile(filepath=str(dest/'Oriel-at-Blue-Kiln.linked.blend'),compress=True,relative_remap=False)
metrics['template_bytes']=(dest/'Oriel-at-Blue-Kiln.linked.blend').stat().st_size
(dest/'composition-check.json').write_text(json.dumps(metrics,indent=2))
print('METRICS',json.dumps(metrics))
s.render.filepath=str(dest/'01-close.png');bpy.ops.render.render(write_still=True)
s.camera=overall;s.cycles.samples=48;s.render.filepath=str(dest/'02-overall.png');bpy.ops.render.render(write_still=True)
print('DONE')
