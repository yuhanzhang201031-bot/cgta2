"""Matched static appearance photography. No real vehicle design or gameplay."""
from pathlib import Path
import bpy,hashlib,json,numpy as np
from mathutils import Vector
R=Path(__file__).resolve().parent;out=R/'renders'
M={'before':R.parent/'PA-1231-transit-vehicles/models/Sage-Cream-Microvan-LOD0.glb','light':R/'Sage-Cream-Microvan-LOD0-cabinlight-PA144.glb'}
records=[k for k in json.loads((R/'rejected-A-render-records.json').read_text()) if k['file'].startswith('before-')];audit={}
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
def aim(o,p):o.rotation_euler=(Vector(p)-o.location).to_track_quat('-Z','Y').to_euler()
def verts(o):return np.array([tuple(o.matrix_world@x.co) for x in o.data.vertices])
for stage,src in M.items():
 bpy.ops.wm.read_factory_settings(use_empty=True);s=bpy.context.scene;bpy.ops.import_scene.gltf(filepath=str(src));bpy.context.view_layer.update();obs=[o for o in s.objects if o.type=='MESH'];assert len(obs)==6
 for o in obs:o.data.calc_loop_triangles()
 points=np.concatenate([verts(o) for o in obs]);bbox=[points.min(0).tolist(),points.max(0).tolist()]
 wheels={o.name:{'bounds':[verts(o).min(0).tolist(),verts(o).max(0).tolist()],'triangles':len(o.data.loop_triangles)} for o in obs if 'wheel_' in o.name}
 audit[stage]={'file':src.name,'sha256':sha(src),'triangles':sum(len(o.data.loop_triangles) for o in obs),'mesh_objects':len(obs),'bbox':bbox,'wheels':wheels}
 assert all(a['bounds'][0][2]<.0001 for a in wheels.values())
 if stage=='before':continue
 s.render.engine='CYCLES';s.cycles.samples=36;s.cycles.seed=144;s.cycles.use_denoising=False;s.cycles.use_adaptive_sampling=False;s.render.threads_mode='FIXED';s.render.threads=3;s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGB';s.view_settings.view_transform='AgX';s.render.resolution_percentage=100
 s.world=bpy.data.worlds.new('Fixed neutral sky');s.world.use_nodes=True;bg=s.world.node_tree.nodes.get('Background');bg.inputs['Color'].default_value=(.5,.59,.68,1);bg.inputs['Strength'].default_value=.42
 def light(name,kind,loc,tar,col,en,size,sy=None):
  l=bpy.data.lights.new(name,kind);o=bpy.data.objects.new(name,l);s.collection.objects.link(o);o.location=loc;aim(o,tar);l.energy=en;l.color=col
  if kind=='SUN':l.angle=size
  else:l.shape='RECTANGLE' if sy else 'DISK';l.size=size
  if sy:l.size_y=sy
 light('Daylight','SUN',(-8,-18,25),(0,0,0),(1,.88,.75),2,.24)
 light('Soft reflection','AREA',(-5,-17,15),(0,-2,1.2),(.78,.87,1),5000,15,8)
 light('Back rim','AREA',(7,9,16),(0,-1,1.2),(1,.89,.75),3800,18,7)
 bpy.ops.mesh.primitive_plane_add(size=220,location=(0,0,-.004));floor=bpy.context.object;m=bpy.data.materials.new('Gray studio ground');m.use_nodes=True;bs=m.node_tree.nodes.get('Principled BSDF');bs.inputs['Base Color'].default_value=(.20,.215,.23,1);bs.inputs['Roughness'].default_value=.87;floor.data.materials.append(m)
 d=bpy.data.cameras.new('matched art camera');c=bpy.data.objects.new(d.name,d);s.collection.objects.link(c);s.camera=c;d.type='ORTHO'
 views=[('front',(-9,-18,6),(0,0,.96),5.3,1060,760),('opening-side',(15,2,4.3),(0,0,.96),5.25,1060,680),('rear',(-8.95,35.2,11.6),(0,0,.99),5.25,1060,760)]
 for label,pos,t,scale,w,h in views:
  c.location=pos;aim(c,t);d.ortho_scale=scale;s.render.resolution_x=w;s.render.resolution_y=h
  f=out/f'{stage}-{label}.png';s.render.filepath=str(f);bpy.ops.render.render(write_still=True)
  records.append({'file':f.name,'model_sha256':sha(src),'image_sha256':sha(f),'resolution':[w,h],'camera':list(c.location),'target':t,'ortho_scale':scale,'samples':s.cycles.samples})
assert audit['before']['triangles']==366530 and audit['light']['triangles']==313428
assert audit['before']['wheels']==audit['light']['wheels']
audit['max_global_aabb_delta_art_units']=float(np.max(np.abs(np.array(audit['before']['bbox'])-np.array(audit['light']['bbox']))))
(R/'independent-blender-reimport.json').write_text(json.dumps(audit,indent=2));(R/'matched-reduction-renders.json').write_text(json.dumps(records,indent=2))
print('COMPARE_PASS',audit['max_global_aabb_delta_art_units'])
