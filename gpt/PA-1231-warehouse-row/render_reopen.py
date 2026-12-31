"""Actual Blender CPU Cycles renders plus independent moved-file verification."""
from pathlib import Path
import bpy,hashlib,json,math,time,sys
from mathutils import Vector
P=Path(__file__).resolve().parent
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
src=Path(args[0]) if args else P/'Rivet-Northfold-art.blend'
bpy.ops.wm.open_mainfile(filepath=str(src));s=bpy.context.scene
def sha(p):
 with p.open('rb')as f:return hashlib.file_digest(f,'sha256').hexdigest()
source_sha=sha(src)
def bounds(obs):
 q=[o.matrix_world@Vector(v)for o in obs for v in o.bound_box if o.type=='MESH']
 return [[min(v[i]for v in q)for i in range(3)],[max(v[i]for v in q)for i in range(3)]]
def tri(obs):
 t=0
 for o in obs:o.data.calc_loop_triangles();t+=len(o.data.loop_triangles)
 return t
bpy.context.view_layer.update()
orig=json.loads((P/'assembly.json').read_text())
used={n.image for m in bpy.data.materials if m.use_nodes for n in m.node_tree.nodes if hasattr(n,'image')and n.image and n.image.source=='FILE'}
assert len(used)==orig['packed_used_images'] and all(i.packed_file for i in used)
assert len(bpy.data.libraries)==0
errors=[]
for q in orig['source_groups']:
 c=bpy.data.collections[q['label']];obs=[o for o in c.objects if o.type=='MESH']
 if len(obs)!=q['mesh_count'] or tri(obs)!=q['triangles']:errors.append(q['label']+' mesh/triangle count')
 b=bounds(obs)
 if max(abs(b[i][j]-q['bounds'][i][j])for i in range(2)for j in range(3))>1e-5:errors.append(q['label']+' bound')
assert not errors,errors
N=[o for o in s.objects if o.name.startswith('NorthFold exterior portrait |')]
Q=[o for o in s.objects if o.name.startswith('RivetWorks converted gallery portrait |')]
V=[o for o in s.objects if o.name.endswith('_Tyre')]
def z_top(name,obs):
 return bounds([o for o in obs if name in o.name])[1][2]
# In the moved source independently inspect the root-contact world bounds.
zN=z_top('Yard apron',N);zR=z_top('Forecourt pavers',Q);tz=[bounds([o])[0][2]for o in V]
assert len(tz)==4 and max(abs(z+.16)for z in tz)<1e-5 and abs(zN)<1e-5 and abs(zR)<1e-5
# Re-check actual pair boxes for foreground separate static art groups.
n=len(orig['source_groups']);pairs=[]
for i,a in enumerate(orig['source_groups']):
 b1=bounds(bpy.data.collections[a['label']].objects)
 for b in orig['source_groups'][i+1:]:
  if 'silhouette' in a['label'] and 'silhouette' in b['label']:continue
  b2=bounds(bpy.data.collections[b['label']].objects)
  sep=max(max(b1[0][j]-b2[1][j],b2[0][j]-b1[1][j])for j in range(3))
  assert sep>0,(a,b,sep);pairs.append(sep)
report={'opened_independent_moved_copy':src.resolve().parent!=P.resolve(),'source_sha':source_sha,'blender':bpy.app.version_string,'scene_objects':len(s.objects),'mesh_objects':sum(o.type=='MESH'for o in s.objects),'scene_triangles':tri([o for o in s.objects if o.type=='MESH']),'source_group_checks':n,'group_count_triangle_bound_errors':errors,'external_libs':0,'packed_used_images':len(used),'external_used_images':0,'separate_foreground_pair_count':len(pairs),'nearest_positive_aabb_gap':min(pairs),'tyre_zs':tz,'road_z':-.16,'apron_tops':[zN,zR],'adjacent_pavers_z':0.0}
(P/'independent-proof.json').write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n')
if len(args)>1 and args[1]=='verify-only':sys.exit(0)
su=bpy.data.objects['Low artistic sunlight'];key=bpy.data.objects['Soft art photographic fill'];edge=bpy.data.objects['Roof soft horizon accent'];light=[o for o in s.objects if o.type=='LIGHT' and o.name.startswith('Ordinary lamp photography glow')]
world=s.world.node_tree.nodes;bg=world.get('Background');sky=next(x for x in world if x.bl_idname=='ShaderNodeTexSky')
s.render.resolution_x=1440;s.render.resolution_y=810;s.cycles.samples=55;s.cycles.use_denoising=False
s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=95
def settings(phase):
 if phase=='day':
  su.data.energy=3.25;su.data.color=(1,.92,.79);su.rotation_euler=(Vector((-5,12,2))-Vector((-35,-42,35))).to_track_quat('-Z','Y').to_euler()
  sky.sun_elevation=math.radians(39);sky.sun_rotation=math.radians(130);bg.inputs['Strength'].default_value=.16
  key.data.energy=2100;edge.data.energy=7200
  for l in light:l.data.energy=0
  s.view_settings.exposure=0.0;s.cycles.samples=52
 else:
  su.data.energy=.60;su.data.color=(1,.53,.29);su.rotation_euler=(Vector((0,12,2))-Vector((-46,-20,11))).to_track_quat('-Z','Y').to_euler()
  sky.sun_elevation=math.radians(8);sky.sun_rotation=math.radians(115);bg.inputs['Strength'].default_value=.080
  key.data.energy=950;edge.data.energy=2800
  for l in light:l.data.energy=150
  s.view_settings.exposure=.10;s.cycles.samples=62
rows=[]
for phase in ('day','evening'):
 settings(phase)
 for i,name in enumerate(['01 two facades wide','02 lower oblique facade'],1):
  s.camera=bpy.data.objects[name]
  path=P/f'{i:02d}-{phase}.jpg';s.render.filepath=str(path);start=time.monotonic();bpy.ops.render.render(write_still=True);secs=time.monotonic()-start
  rows.append(dict(file=path.name,sha=sha(path),actual_seconds=round(secs,3),width=s.render.resolution_x,height=s.render.resolution_y,samples=s.cycles.samples,phase=phase,camera=name,location=list(s.camera.location),rotation=list(s.camera.rotation_euler),lens=s.camera.data.lens))
  (P/'render-evidence.json').write_text(json.dumps(rows,indent=2)+'\n')
