"""Read-only visual art comparison of three previously delivered civilian assets."""
from pathlib import Path
import bpy,json,os,math
from mathutils import Vector,Matrix
P=Path(__file__).resolve().parent;root=P.parent;out=P/'renders';out.mkdir(exist_ok=True)
audit=json.loads((P/'actual-model-audit.json').read_text())
models={
 'bus':{'near':root/'PA-1231-bus-wheel-occlusion/Harbor-Teal-City-Bus-LOD0-PA76.glb','far':root/'PA-1231-transit-vehicles/models/Harbor-Teal-City-Bus-LOD1.glb'},
 'cargo':{'near':root/'PA-1231-cargo-van/Slate-Parcel-LOD0.glb','far':root/'PA-1231-cargo-van/Slate-Parcel-LOD1.glb'},
 'micro':{'near':root/'PA-1231-transit-vehicles/models/Sage-Cream-Microvan-LOD0.glb','far':root/'PA-1231-transit-vehicles/models/Sage-Cream-Microvan-LOD1.glb'}}
preview=os.getenv('PA125_PREVIEW')=='1';lids=['near'] if preview else ['near','far']
xs={'bus':-7.3,'cargo':0,'micro':5.7};yline=-6.126142740249634
positions={k:[xs[k],yline-audit[k]['near']['geometry']['bounds'][0][1],0] for k in models}
records=[]
def aim(o,p):o.rotation_euler=(Vector(p)-o.location).to_track_quat('-Z','Y').to_euler()
for l in lids:
 bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene
 for k,x in models.items():
  before=set(sc.objects);bpy.ops.import_scene.gltf(filepath=str(x[l]));new=[o for o in sc.objects if o not in before];M=Matrix.Translation(Vector(positions[k]))
  for o in new:
   if o.parent not in new:o.matrix_world=M@o.matrix_world
  # No changes to materials or source art; this is a transient studio layout.
 sc.render.engine='CYCLES';sc.cycles.samples=12 if preview else 36;sc.cycles.use_denoising=False;sc.cycles.seed=1257;sc.render.threads_mode='FIXED';sc.render.threads=3
 sc.render.resolution_x=1000 if preview else 1920;sc.render.resolution_y=565 if preview else 1080;sc.render.resolution_percentage=100;sc.render.image_settings.file_format='JPEG';sc.render.image_settings.quality=95;sc.view_settings.view_transform='AgX'
 world=bpy.data.worlds.new('Neutral morning sky');world.use_nodes=True;sc.world=world;bg=world.node_tree.nodes.get('Background');bg.inputs[0].default_value=(.5,.59,.68,1);bg.inputs[1].default_value=.42
 def make_light(name,kind,loc,target,color,energy,size,sy=None):
  d=bpy.data.lights.new(name,kind);o=bpy.data.objects.new(name,d);sc.collection.objects.link(o);o.location=loc;aim(o,target);d.energy=energy;d.color=color
  if kind=='SUN':d.angle=size
  else:d.shape='RECTANGLE' if sy else 'DISK';d.size=size
  if sy:d.size_y=sy
 make_light('Daylight studio key','SUN',(-8,-18,25),(0,0,0),(1,.88,.75),2.0,.24)
 make_light('Broad soft reflection','AREA',(-5,-17,15),(0,-2,1.2),(.78,.87,1),5000,15,8)
 make_light('Back rim','AREA',(7,9,16),(0,-1,1.2),(1,.89,.75),3800,18,7)
 bpy.ops.mesh.primitive_plane_add(size=220,location=(0,0,-.004));plane=bpy.context.object;plane.name='Studio floor only (not actual city road)'
 m=bpy.data.materials.new('Neutral studio stone');m.use_nodes=True;bs=m.node_tree.nodes.get('Principled BSDF');bs.inputs['Base Color'].default_value=(.20,.215,.23,1);bs.inputs['Roughness'].default_value=.87;plane.data.materials.append(m)
 c=bpy.data.cameras.new('Matched orthographic camera');cam=bpy.data.objects.new('Matched orthographic camera',c);sc.collection.objects.link(cam);sc.camera=cam;c.type='ORTHO';c.ortho_scale=20.2
 for v,p in [('front',(10,-34,13)),('rear',(-10,34,13))]:
  if preview and v=='rear':continue
  cam.location=p;aim(cam,(-1.05,-1.2,1.4));fn=('preview-' if preview else '')+l+'-'+v+'.jpg';sc.render.filepath=str(out/fn);bpy.ops.render.render(write_still=True)
  records.append({'file':fn,'tier':l,'view':v,'orthographic_scale':20.2,'camera_position':list(p),'target':[-1.05,-1.2,1.4],'render_resolution':[sc.render.resolution_x,sc.render.resolution_y],'samples':sc.cycles.samples,'translations_art_units':positions,'front_edge_alignment_art_units':yline,'scale_multiplier_all_models':[1,1,1]})
if not preview:(P/'render-records.json').write_text(json.dumps(records,ensure_ascii=False,indent=2))
print('RENDER_PASS')
