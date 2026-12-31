"""True render of exported GLB assets, art display lighting only."""
import bpy,math,json,hashlib
from pathlib import Path
from mathutils import Vector
import os
R=Path.cwd();W=R/'PA191-celandine-bay/work';P=R/'PA191-celandine-bay/pack'
sha=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
def import_tier(tier):
 bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(P/f'CelandineBay-{tier}.glb'))
 s=bpy.context.scene;meshes=[o for o in s.objects if o.type=='MESH'];bpy.context.view_layer.update()
 for o in meshes:o.data.calc_loop_triangles()
 allv=[o.matrix_world@v.co for o in meshes for v in o.data.vertices]
 bounds=[[min(p[i]for p in allv)for i in range(3)],[max(p[i]for p in allv)for i in range(3)]]
 mats=set(m for o in meshes for m in o.data.materials if m)
 stats={'tier':tier,'glb_sha':sha(P/f'CelandineBay-{tier}.glb'),'mesh_count':len(meshes),'actual_triangles':sum(len(o.data.loop_triangles)for o in meshes),'world_bounds':bounds,'packed_images':{im.name:{'size':list(im.size),'sha':hashlib.sha256(im.packed_file.data).hexdigest()if im.packed_file else None}for im in bpy.data.images if im.type=='IMAGE'},'emissive_materials':[m.name for m in mats if m.node_tree and any(n.type=='BSDF_PRINCIPLED'and n.inputs['Emission Strength'].default_value>.01 for n in m.node_tree.nodes)]}
 # Verify all 14 exterior glazing elevation bands from actual GLB vertices.
 g=[]
 for o in meshes:
  if 'Recessed exterior glazing panels' in o.name:
   for p in o.data.polygons:
    g.extend((o.matrix_world@o.data.vertices[v].co).z for v in p.vertices)
 stats['window_layers_z_bottom']=[sum(1 for z in g if abs(z-(4.45+i*2.96+.59))<.008)for i in range(14)]
 assert all(q>0 for q in stats['window_layers_z_bottom']),stats
 (W/f'import-{tier}.json').write_text(json.dumps(stats,indent=2))
 return s,bounds
def setup(tier,preview=False):
 s,bounds=import_tier(tier); s.render.engine='CYCLES';s.cycles.device='CPU';s.cycles.samples=12 if preview else 54;s.cycles.seed=191;s.cycles.use_denoising=False;s.cycles.max_bounces=5;s.cycles.use_adaptive_sampling=True;s.cycles.adaptive_threshold=.018
 s.render.threads_mode='FIXED';s.render.threads=2;s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=92;s.render.resolution_x=800;s.render.resolution_y=1000;s.render.resolution_percentage=67 if preview else 100
 s.view_settings.view_transform='AgX';s.view_settings.exposure=.25
 # neutral art display, no geography or actual building context
 bpy.ops.mesh.primitive_plane_add(size=1900,location=(0,0,-.018));ground=bpy.context.object;gm=bpy.data.materials.new('Neutral display floor');gm.use_nodes=True;pr=gm.node_tree.nodes.get('Principled BSDF');pr.inputs['Base Color'].default_value=(.21,.23,.224,1);pr.inputs['Roughness'].default_value=.86;ground.data.materials.append(gm)
 def camera(name,loc,target,lens=None,ortho=None):
  d=bpy.data.cameras.new(name);o=bpy.data.objects.new(name,d);s.collection.objects.link(o);o.location=loc;o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler();d.clip_end=1200
  if ortho:d.type='ORTHO';d.ortho_scale=ortho
  else:d.lens=lens
  return o
 c1=camera('Overview three quarter art display',(48,-82,61),(0,-.1,24),ortho=55.0)
 c2=camera('Entrance corner texture review',(8,-27.0,8.3),(-2.5,-4.2,6.1),lens=42)
 c3=camera('Upper corner terrace and roof',(38,-42,66),(0,-.3,42.4),lens=74)
 def sun():
  d=bpy.data.lights.new('Directional art sun','SUN');o=bpy.data.objects.new('Directional art sun',d);s.collection.objects.link(o);o.rotation_euler=(math.radians(31),math.radians(-41),math.radians(-30));d.angle=math.radians(7);d.energy=2.2;return o
 sol=sun()
 def area(name,loc,target,power,size,col):
  d=bpy.data.lights.new(name,'AREA');o=bpy.data.objects.new(name,d);s.collection.objects.link(o);o.location=loc;o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler();d.energy=power;d.size=size;d.color=col;return o
 fill=area('Soft architectural photo fill',(25,-34,40),(0,0,23),18000,27,(.83,.89,1))
 rim=area('Warm side wall reflection',(-21,-18,40),(0,0,23),11500,23,(1,.86,.70))
 w=bpy.data.worlds.new('art studio daylight');w.use_nodes=True;s.world=w;bg=w.node_tree.nodes.get('Background')
 return s,c1,c2,c3,sol,fill,rim,ground,bg
def lighting(s,sol,fill,rim,g,bg,dusk):
 pr=g.data.materials[0].node_tree.nodes.get('Principled BSDF')
 if dusk:
  bg.inputs['Color'].default_value=(.075,.12,.21,1);bg.inputs['Strength'].default_value=.35
  pr.inputs['Base Color'].default_value=(.125,.145,.165,1);sol.data.energy=.20;sol.data.color=(.28,.43,.82);fill.data.energy=5300;fill.data.color=(.40,.56,1);rim.data.energy=7400;rim.data.color=(1,.52,.24);s.view_settings.exposure=.48
 else:
  bg.inputs['Color'].default_value=(.57,.65,.74,1);bg.inputs['Strength'].default_value=.48
  pr.inputs['Base Color'].default_value=(.24,.27,.273,1);sol.data.energy=2.05;sol.data.color=(1,.89,.75);fill.data.energy=18000;fill.data.color=(.83,.89,1);rim.data.energy=11500;rim.data.color=(1,.86,.70);s.view_settings.exposure=.10
def render_cam(s,c,name,out):
 s.camera=c;s.render.filepath=str(out/name);bpy.ops.render.render(write_still=True)
 return {'file':name,'sha256':sha(out/name),'cam':c.name,'pos':list(c.location),'rot':list(c.rotation_euler),'projection':c.data.type,'ortho_scale':c.data.ortho_scale if c.data.type=='ORTHO'else None,'focal_length':c.data.lens,'samples':s.cycles.samples,'size':[int(s.render.resolution_x*s.render.resolution_percentage/100),int(s.render.resolution_y*s.render.resolution_percentage/100)]}
preview=os.environ.get('PA191_PREVIEW')=='1';frames=[]
for tier in ('Near',)if preview else ('Near','Far'):
 s,c1,c2,c3,sol,fill,rim,g,bg=setup(tier,preview)
 for tag,dusk in [('day',False),('dusk',True)]:
  lighting(s,sol,fill,rim,g,bg,dusk)
  for c,ctag in ([(c1,'full'),(c2,'entrance')]+([] if dusk else [(c3,'roof')])) if (tier=='Near' and not preview) else [(c1,'full'),(c2,'entrance')]if preview else [(c1,'full')]:
   if (c==c2 or c==c3) and not preview:
    s.render.resolution_x=920;s.render.resolution_y=700
   else:s.render.resolution_x=800;s.render.resolution_y=1000
   f=render_cam(s,c,f'{tier.lower()}-{tag}-{ctag}.jpg',W if preview else P);f['tier']=tier;f['dusk']=dusk;frames.append(f)
   if preview and tag=='day' and c==c2:break
  if preview:break
 if not preview:
  # actual silhouette render, no fake masks. Ground removed, same camera transform and projection.
  s.camera=c1;g.hide_render=True;s.render.film_transparent=True;s.cycles.samples=12;s.cycles.use_denoising=False;s.render.resolution_x=400;s.render.resolution_y=500;s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGBA';s.render.image_settings.compression=60
  s.render.filepath=str(P/f'{tier.lower()}-actual-coverage.png');bpy.ops.render.render(write_still=True)
 (W if preview else P).joinpath('actual-render-frames.json').write_text(json.dumps(frames,ensure_ascii=False,indent=2))
