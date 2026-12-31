import bpy, math, json, hashlib
from pathlib import Path
from mathutils import Euler
w=Path(__file__).resolve().parent;o=w.parent;root=o.parent;base=root/'PA-86-summer-sky';src=base/'Northglass-Cape-summer-sky.blend';ref=json.loads((base/'QA.json').read_text());sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
assert sha(src)==ref['candidate_sha256']
bpy.ops.wm.open_mainfile(filepath=str(src));s=bpy.context.scene;fixed=s.camera
assert s.world.name=='PA86 | summer cloud opening - camera only'
pose=[list(r) for r in fixed.matrix_world];lens=fixed.data.lens
# Remove geography from a local in-memory copy; source remains untouched.
for q in list(s.objects):
 if q!=fixed:bpy.data.objects.remove(q,do_unlink=True)
assert len(list(s.objects))==1 and fixed.type=='CAMERA'
# Preserve only the original day photograph and existing sky branch; unused overcast HDR not needed in this board source.
for ww in list(bpy.data.worlds):
 if ww.name not in [s.world.name,'01-Daybreaks']:bpy.data.worlds.remove(ww,do_unlink=True)
bpy.ops.outliner.orphans_purge(do_local_ids=True,do_linked_ids=True,do_recursive=True)
imgs=[im for im in bpy.data.images if im.type=='IMAGE' and im.packed_file];assert len(imgs)==1
im=imgs[0];assert hashlib.sha256(im.packed_file.data).hexdigest()==ref['source_sky_art']['source_HDR_sha256']
s.render.resolution_x=1120;s.render.resolution_y=720;s.render.resolution_percentage=100;s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGB';s.render.image_settings.color_depth='8';s.render.image_settings.compression=20;s.render.film_transparent=False
s.render.filepath='//sky-visual-board/'
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(o/'PA90-Summer-Sky-board.blend'),compress=True)
for name,x,y in [('fixed-sky-reference',1120,720),('fixed-sky-board',2240,1440)]:
 s.camera=fixed;s.render.resolution_x=x;s.render.resolution_y=y;s.render.filepath=str(o/(name+'.png'));bpy.ops.render.render(write_still=True);print('ACTUAL_RENDER',name,x,y,flush=True)
# Test an actual equirectangular visual panorama; not automatically designated a deliverable.
cd=bpy.data.cameras.new('PA90 panorama test');cd.type='PANO';cd.panorama_type='EQUIRECTANGULAR';cd.longitude_min=-math.pi;cd.longitude_max=math.pi;cd.latitude_min=-math.pi/2;cd.latitude_max=math.pi/2
cam=bpy.data.objects.new('PA90 panorama inspection camera',cd);s.collection.objects.link(cam);cam.location=fixed.location;cam.rotation_euler=Euler((math.pi/2,0,0),'XYZ');s.camera=cam
s.render.resolution_x=2048;s.render.resolution_y=1024;s.render.filepath=str(w/'panorama-actual-test.png');bpy.ops.render.render(write_still=True);print('ACTUAL_PANORAMA_TEST',flush=True)
record={'source_PA86_sha256':sha(src),'original_photographic_HDR_sha256':hashlib.sha256(im.packed_file.data).hexdigest(),'source_camera_matrix':pose,'fixed_camera_lens':lens,'fixed_board_resolution':[2240,1440],'reference_same_camera_reference_resolution':[1120,720],'render_type':'Blender Cycles stereo-free fixed and test equirectangular visual background; no geometry except camera','cycles_samples':s.cycles.samples,'cycles_seed':s.cycles.seed,'view_transform':s.view_settings.view_transform,'look':s.view_settings.look,'exposure':s.view_settings.exposure,'source_sky_photo_dimensions':list(im.size),'sky_only_blend_sha':sha(o/'PA90-Summer-Sky-board.blend'),'sky_only_source_packed_images':len(imgs),'output_transfer':'PNG RGB 8-bit display-referred (AgX), not HDR illumination'}
(o/'render-proof.json').write_text(json.dumps(record,indent=2))
