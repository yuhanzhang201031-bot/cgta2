"""Matched photographic close-up of the existing static artwork, before and after one texture patch."""
from pathlib import Path
import bpy,hashlib,json
from mathutils import Vector
R=Path(__file__).resolve().parent;old=R.parent/'PA-1231-transit-vehicles/models/Harbor-Teal-City-Bus-LOD0.glb';new=R/'Harbor-Teal-City-Bus-LOD0-PA72.glb'
assert hashlib.sha256(old.read_bytes()).hexdigest()=='dff1d90157270b98dd541c63508a051e3e274bea73266fe4c2a2a643ddb4105a'
rec={}
def render(p,name):
 bpy.ops.wm.read_factory_settings(use_empty=True);bpy.context.preferences.filepaths.save_version=0;S=bpy.context.scene
 bpy.ops.import_scene.gltf(filepath=str(p));bpy.context.view_layer.update()
 obs=[o for o in S.objects if o.type=='MESH'];count=0
 for o in obs:o.data.calc_loop_triangles();count+=len(o.data.loop_triangles)
 assert len(obs)==6 and count==160978
 images=[i.name for i in bpy.data.images if i.users]
 bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.004));o=bpy.context.object
 m=bpy.data.materials.new('Neutral photo backdrop only');m.diffuse_color=(.145,.151,.155,1);m.use_nodes=True;b=m.node_tree.nodes.get('Principled BSDF');b.inputs['Base Color'].default_value=(.145,.151,.155,1);b.inputs['Roughness'].default_value=.83;o.data.materials.append(m)
 S.world=bpy.data.worlds.new('Neutral sky');S.world.use_nodes=True;n=S.world.node_tree.nodes.get('Background');n.inputs['Color'].default_value=(.32,.37,.43,1);n.inputs['Strength'].default_value=.55
 def area(n,p,t,en,size):
  l=bpy.data.lights.new(n,'AREA');l.energy=en;l.shape='DISK';l.size=size;o=bpy.data.objects.new(n,l);S.collection.objects.link(o);o.location=p;o.rotation_euler=(Vector(t)-o.location).to_track_quat('-Z','Y').to_euler()
 area('Soft photographic key',(4.8,-1.8,4.5),(1.15,-3.15,.65),500,5)
 area('Soft photographic fill',(4.0,-6.5,1.95),(1.15,-3.15,.6),165,3.5)
 d=bpy.data.cameras.new('Locked static wheel photographic angle');d.lens=58;d.clip_start=.05;c=bpy.data.objects.new(d.name,d);S.collection.objects.link(c);c.location=(3.95,-4.35,1.05);c.rotation_euler=(Vector((1.05,-3.12,.59))-c.location).to_track_quat('-Z','Y').to_euler();S.camera=c
 S.render.engine='CYCLES';S.cycles.samples=48;S.cycles.seed=72;S.cycles.use_animated_seed=False;S.cycles.use_denoising=False;S.cycles.max_bounces=6;S.cycles.sample_clamp_indirect=2.0;S.render.resolution_x=900;S.render.resolution_y=600;S.render.resolution_percentage=100;S.render.image_settings.file_format='PNG';S.render.image_settings.color_mode='RGB';S.render.filepath=str(R/name)
 bpy.ops.render.render(write_still=True)
 rec[name]={'object_count':len(obs),'triangles':count,'decoded_images':images,'model_sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'dimensions':[900,600],'samples':48,'seed':72,'camera':'exactly matched in both real static artwork renders'}
for p,n in [(old,'原近档-轮组实渲.png'),(new,'修订近档-轮组实渲.png')]:render(p,n)
(R/'实渲记录.json').write_text(json.dumps(rec,ensure_ascii=False,indent=2))
