import bpy,time,json,hashlib
from pathlib import Path
from mathutils import Vector
P=Path(__file__).resolve().parent;B=P.parent/'PA-1231-rainline-curb'
src=B/'Rainline-Curb-PA82.blend';z=B/'PA-82-Rainline-Curb.zip'
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
oldsha=sha(src);assert oldsha=='35bfbcbbf054c7337fa2297d866ed843ffa411efa40e363fcc40aa5cee42e074'
oldzip=sha(z);assert oldzip=='405dbb533c8dd24f2be4bf473ff7154a9340c853a4e780cada1cba0fc38dd2c2'
bpy.ops.wm.open_mainfile(filepath=str(src));s=bpy.context.scene;s.frame_set(2);bpy.context.view_layer.update()
# Exact temporary close camera used in PA82 finish.py; no material, lighting, geometry, feature or project modification.
c=bpy.data.cameras.new('PA92 unchanged PA82 grate art view');ob=bpy.data.objects.new('PA92 unchanged PA82 grate art view',c);s.collection.objects.link(ob);ob.location=(22.65,-12.82,1.12);ob.rotation_euler=(Vector((21.20,-14.18,.13))-ob.location).to_track_quat('-Z','Y').to_euler();c.lens=36;s.camera=ob;bpy.context.view_layer.update()
s.render.resolution_x=1120;s.render.resolution_y=760;s.render.resolution_percentage=100;s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGB';s.render.image_settings.color_depth='8';s.render.threads_mode='FIXED';s.render.threads=4
s.cycles.device='CPU';s.cycles.use_denoising=False # This Blender build exposes no supported denoising option.
opts=[{'name':'A-20spp-baseline','samples':20,'threshold':.01},{'name':'B-32spp-light','samples':32,'threshold':.01}];r={'scope':'PA82 static fictional street-art render quality test only; no game or runtime performance benchmark','source_blend':str(src.name),'source_blend_SHA256':oldsha,'source_zip_SHA256':oldzip,'Blender':bpy.app.version_string,'frame':s.frame_current,'camera_position':list(ob.location),'camera_matrix':[[float(v) for v in a] for a in ob.matrix_world],'camera_lens':c.lens,'camera_sensor_width':c.sensor_width,'render_resolution':[s.render.resolution_x,s.render.resolution_y],'file_format':'PNG RGB8 (lossless encoding for comparison, same visual scene as previous JPEG)','threads':4,'denoiser_enum_available':[e.identifier for e in s.cycles.bl_rna.properties['denoiser'].enum_items],'color_management':{'view_transform':s.view_settings.view_transform,'look':s.view_settings.look,'exposure':s.view_settings.exposure,'gamma':s.view_settings.gamma},'preserved_render_settings':{n:getattr(s.cycles,n) for n in ['device','use_adaptive_sampling','adaptive_min_samples','use_animated_seed','seed','max_bounces','diffuse_bounces','glossy_bounces','transparent_max_bounces','sample_clamp_indirect','sampling_pattern']},'runs':[]}
for q in opts:
 s.cycles.samples=q['samples'];s.cycles.adaptive_threshold=q['threshold'];s.render.filepath=str(P/(q['name']+'.png'));t=time.perf_counter();bpy.ops.render.render(write_still=True);sec=time.perf_counter()-t
 v={**q,'actual_wall_clock_render_and_write_seconds':sec,'file':q['name']+'.png','bytes':(P/(q['name']+'.png')).stat().st_size,'sha256':sha(P/(q['name']+'.png'))};r['runs'].append(v);(P/'settings.json').write_text(json.dumps(r,indent=2)+'\n')
 assert sha(src)==oldsha and sha(z)==oldzip
print(json.dumps(r,indent=2))
