import bpy,pathlib
from mathutils import Vector
P=pathlib.Path(__file__).resolve().parent;R=P/'masks';R.mkdir(exist_ok=True)
for label,path in [('near','Slate-Parcel-LOD0.glb'),('far','Slate-Parcel-LOD1.glb')]:
 bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene;bpy.ops.import_scene.gltf(filepath=str(P/path));sc.render.engine='CYCLES';sc.cycles.samples=8;sc.cycles.use_denoising=False;sc.cycles.seed=1161;sc.render.threads_mode='FIXED';sc.render.threads=2;sc.render.resolution_x=1200;sc.render.resolution_y=800;sc.render.resolution_percentage=100;sc.render.image_settings.file_format='PNG';sc.render.image_settings.color_mode='RGBA';sc.render.film_transparent=True
 m=bpy.data.materials.new('Static silhouette only');m.use_nodes=True;nt=m.node_tree;em=nt.nodes.new('ShaderNodeEmission');em.inputs['Color'].default_value=(1,1,1,1);nt.links.new(em.outputs[0],nt.nodes.get('Material Output').inputs['Surface']);sc.view_layers[0].material_override=m
 c=bpy.data.cameras.new('Fixed artwork view');o=bpy.data.objects.new('Fixed artwork view',c);sc.collection.objects.link(o);sc.camera=o;c.type='PERSP';c.lens=48
 for name,pos in [('front',(7.5,-9.5,4.6)),('rear',(-7.6,9.4,4.7))]:
  o.location=pos;o.rotation_euler=(Vector((0,0,1.34))-o.location).to_track_quat('-Z','Y').to_euler();sc.render.filepath=str(R/f'{label}-{name}.png');bpy.ops.render.render(write_still=True)
print('MASK_PASS')
