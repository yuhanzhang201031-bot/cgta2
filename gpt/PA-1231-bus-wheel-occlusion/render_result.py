"""Photographic static art comparison. Reuses already verified PA72 exact matched before image."""
from pathlib import Path
import bpy,hashlib,json
from mathutils import Vector
R=Path(__file__).resolve().parent;P=R/'Harbor-Teal-City-Bus-LOD0-PA76.glb'
assert hashlib.sha256(P.read_bytes()).hexdigest()=='154efc0a05ef216e862cda7ecccbd8568205269865d653c1d6b0e66b2820f773'
bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene
bpy.ops.import_scene.gltf(filepath=str(P));bpy.context.view_layer.update();obs=[o for o in S.objects if o.type=='MESH'];assert len(obs)==6
for o in obs:o.data.calc_loop_triangles()
assert sum(len(o.data.loop_triangles) for o in obs)==160432
bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.004));o=bpy.context.object
m=bpy.data.materials.new('Neutral photo backdrop only');m.diffuse_color=(.145,.151,.155,1);m.use_nodes=True;b=m.node_tree.nodes.get('Principled BSDF');b.inputs['Base Color'].default_value=(.145,.151,.155,1);b.inputs['Roughness'].default_value=.83;o.data.materials.append(m)
S.world=bpy.data.worlds.new('Neutral sky');S.world.use_nodes=True;n=S.world.node_tree.nodes.get('Background');n.inputs['Color'].default_value=(.32,.37,.43,1);n.inputs['Strength'].default_value=.55
def area(n,p,t,en,size):
 l=bpy.data.lights.new(n,'AREA');l.energy=en;l.shape='DISK';l.size=size;o=bpy.data.objects.new(n,l);S.collection.objects.link(o);o.location=p;o.rotation_euler=(Vector(t)-o.location).to_track_quat('-Z','Y').to_euler();return o
area('Soft photographic key',(4.8,-1.8,4.5),(1.15,-3.15,.65),500,5)
area('Soft photographic fill',(4.0,-6.5,1.95),(1.15,-3.15,.6),165,3.5)
d=bpy.data.cameras.new('Locked static wheel photographic angle');d.lens=58;d.clip_start=.05;c=bpy.data.objects.new(d.name,d);S.collection.objects.link(c);c.location=(3.95,-4.35,1.05);c.rotation_euler=(Vector((1.05,-3.12,.59))-c.location).to_track_quat('-Z','Y').to_euler();S.camera=c
S.render.engine='CYCLES';S.cycles.samples=48;S.cycles.seed=72;S.cycles.use_animated_seed=False;S.cycles.use_denoising=False;S.cycles.max_bounces=6;S.cycles.sample_clamp_indirect=2.0;S.render.resolution_x=900;S.render.resolution_y=600;S.render.resolution_percentage=100;S.render.image_settings.file_format='PNG';S.render.image_settings.color_mode='RGB'
rec={}
def render(fn):
 S.render.filepath=str(R/fn);bpy.ops.render.render(write_still=True);p=R/fn
 rec[fn]={'bytes':p.stat().st_size,'sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'dimensions':[S.render.resolution_x,S.render.resolution_y],'samples':S.cycles.samples,'camera_location':list(c.location),'camera_euler':list(c.rotation_euler),'lens':d.lens}
render('PA76-修订近档-轮组实渲.png')
# Additional genuine whole-model front three-quarter shot, still no game view.
c.location=(9.0,-12.4,5.25);c.rotation_euler=(Vector((0,-.05,1.45))-c.location).to_track_quat('-Z','Y').to_euler();d.lens=42
area('Large upper photograph highlight',(4,3.5,8.5),(0,0,1),1250,9)
S.render.resolution_x=1120;S.render.resolution_y=700;S.cycles.samples=40;render('PA76-整车实渲.png')
# Rear wheel further visual check with a different close photograph, no
# matched before claim for it.
c.location=(4.25,4.25,1.12);c.rotation_euler=(Vector((1.05,2.96,.6))-c.location).to_track_quat('-Z','Y').to_euler();d.lens=58;S.render.resolution_x=900;S.render.resolution_y=600;S.cycles.samples=32;render('PA76-后轮局部实渲.png')
(R/'实渲记录.json').write_text(json.dumps(rec,indent=2,ensure_ascii=False))
