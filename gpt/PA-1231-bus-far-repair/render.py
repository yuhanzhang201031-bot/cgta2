from pathlib import Path
import bpy,hashlib,json,os
from mathutils import Vector
R=Path(__file__).resolve().parent;out=R/'renders';out.mkdir(exist_ok=True)
models={'old':R.parent/'PA-1231-transit-vehicles/models/Harbor-Teal-City-Bus-LOD1.glb','new':R/'Harbor-Teal-City-Bus-LOD1-PA136.glb','near':R.parent/'PA-1231-bus-wheel-occlusion/Harbor-Teal-City-Bus-LOD0-PA76.glb'}
rec=[]
def aim(o,p):o.rotation_euler=(Vector(p)-o.location).to_track_quat('-Z','Y').to_euler()
for key,src in models.items():
 if os.getenv('ONLY_TIER') and key!=os.getenv('ONLY_TIER'):continue
 bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene;bpy.ops.import_scene.gltf(filepath=str(src));bpy.context.view_layer.update();obs=[o for o in S.objects if o.type=='MESH'];assert len(obs)==6
 for o in obs:o.data.calc_loop_triangles()
 print(key,'triangles',sum(len(o.data.loop_triangles) for o in obs))
 bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.004));o=bpy.context.object
 m=bpy.data.materials.new('Neutral studio ground');m.use_nodes=True;b=m.node_tree.nodes.get('Principled BSDF');b.inputs['Base Color'].default_value=(.20,.215,.23,1);b.inputs['Roughness'].default_value=.87;o.data.materials.append(m)
 S.world=bpy.data.worlds.new('Neutral daylight');S.world.use_nodes=True;n=S.world.node_tree.nodes.get('Background');n.inputs['Color'].default_value=(.50,.59,.68,1);n.inputs['Strength'].default_value=.42
 def light(name,kind,loc,target,color,energy,size,sy=None):
  d=bpy.data.lights.new(name,kind);o=bpy.data.objects.new(name,d);S.collection.objects.link(o);o.location=loc;aim(o,target);d.energy=energy;d.color=color
  if kind=='SUN':d.angle=size
  else:d.shape='RECTANGLE' if sy else 'DISK';d.size=size
  if sy:d.size_y=sy
 light('Daylight','SUN',(-8,-18,25),(0,0,0),(1,.88,.75),2,.24)
 light('Front reflection','AREA',(-5,-15,12),(0,0,1),(.78,.87,1),2800,10,8)
 light('Rear reflection','AREA',(7,12,11),(0,0,1),(1,.9,.8),2500,12,7)
 d=bpy.data.cameras.new('Matched static camera');c=bpy.data.objects.new(d.name,d);S.collection.objects.link(c);S.camera=c;d.type='ORTHO';d.clip_start=.05
 S.render.engine='CYCLES';S.cycles.samples=36;S.cycles.seed=136;S.cycles.use_denoising=False;S.render.threads_mode='FIXED';S.render.threads=3;S.render.resolution_percentage=100;S.render.image_settings.file_format='PNG';S.render.image_settings.color_mode='RGB';S.view_settings.view_transform='AgX'
 views=[('front',(9,-17,7.3),(0,-.2,1.48),14.6,1120,700),('rear',(-9,17,6.7),(0,.3,1.5),14.6,1120,700),('left',(18,-.05,2.1),(0,0,1.28),13.2,1120,460),('right',(-18,.05,2.1),(0,0,1.28),13.2,1120,460),('front-detail',(4.8,-13,2.8),(0,-5.6,.66),3.6,920,520),('rear-detail',(-4.2,13,3.0),(0,5.87,1.48),3.4,920,520)]
 if key=='near': views=[x for x in views if x[0] in ['front-detail','rear-detail']]
 if os.getenv('DETAIL_ONLY')=='1':views=[x for x in views if 'detail' in x[0]]
 for label,p,t,scale,w,h in views:
  c.location=p;aim(c,t);d.ortho_scale=scale;S.render.resolution_x=w;S.render.resolution_y=h
  path=out/f'{key}-{label}.png';S.render.filepath=str(path);bpy.ops.render.render(write_still=True)
  rec.append({'file':path.name,'sha256':hashlib.sha256(path.read_bytes()).hexdigest(),'model_sha256':hashlib.sha256(src.read_bytes()).hexdigest(),'camera_position':p,'target':t,'ortho_scale':scale,'resolution':[w,h],'cycles_samples':S.cycles.samples})
(R/('render-records-'+(os.getenv('ONLY_TIER') or 'all')+'.json')).write_text(json.dumps(rec,indent=2))
print('RENDER_PASS')
