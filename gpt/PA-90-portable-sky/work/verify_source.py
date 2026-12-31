import bpy,math,hashlib,json
from pathlib import Path
from mathutils import Euler
w=Path(__file__).resolve().parent;o=w.parent;root=o.parent;base=root/'PA-86-summer-sky';src=base/'Northglass-Cape-summer-sky.blend';p=o/'PA90-Summer-Sky-board.blend';proof=json.loads((o/'render-proof.json').read_text());sha=lambda q:hashlib.sha256(q.read_bytes()).hexdigest()
assert sha(src)==proof['source_PA86_sha256'] and sha(p)==proof['sky_only_blend_sha']
bpy.ops.wm.open_mainfile(filepath=str(p));s=bpy.context.scene;fixed=s.camera
assert len(list(s.objects))==1 and fixed.type=='CAMERA'
assert [list(r) for r in fixed.matrix_world]==proof['source_camera_matrix'] and fixed.data.lens==proof['fixed_camera_lens']
# Preserve the real panoramic camera used for the controlled LDR visual test. Default remains fixed.
cd=bpy.data.cameras.new('PA90 equirectangular visual camera');cd.type='PANO';cd.panorama_type='EQUIRECTANGULAR';cd.longitude_min=-math.pi;cd.longitude_max=math.pi;cd.latitude_min=-math.pi/2;cd.latitude_max=math.pi/2
cam=bpy.data.objects.new('PA90 equirectangular visual camera',cd);s.collection.objects.link(cam);cam.location=fixed.location;cam.rotation_euler=Euler((math.pi/2,0,0),'XYZ');bpy.context.view_layer.update()
s.camera=fixed;s.render.resolution_x=1120;s.render.resolution_y=720;s.render.resolution_percentage=100;s.render.filepath='//sky-visual-board/'
bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(p),compress=True)
# Real second reopen, confirm absence of any scene or terrain mesh and one legal packed HDR.
bpy.ops.wm.open_mainfile(filepath=str(p));s=bpy.context.scene;fixed=s.camera
assert [list(r) for r in fixed.matrix_world]==proof['source_camera_matrix'] and fixed.data.lens==proof['fixed_camera_lens']
assert len(s.objects)==2 and all(ob.type=='CAMERA' for ob in s.objects)
ims=[i for i in bpy.data.images if i.type=='IMAGE' and i.packed_file];assert len(ims)==1 and hashlib.sha256(ims[0].packed_file.data).hexdigest()==proof['original_photographic_HDR_sha256']
nt=s.world.node_tree;mix=nt.nodes['PA86 camera-only artwork gate'];assert mix.inputs[0].links[0].from_socket.name=='Is Camera Ray'
pano=bpy.data.objects['PA90 equirectangular visual camera'];assert pano.data.type=='PANO' and pano.data.panorama_type=='EQUIRECTANGULAR'
proof['sky_only_blend_sha']=sha(p);proof['sky_only_blend_reopened_pass']=True;proof['zero_geometry_objects']=True;proof['two_cameras_only']=True;proof['pano_camera']={'matrix':[list(r) for r in pano.matrix_world],'type':pano.data.panorama_type,'longitude_range':[pano.data.longitude_min,pano.data.longitude_max],'latitude_range':[pano.data.latitude_min,pano.data.latitude_max]}
proof['packed_original_HDR_exact_verified']=True
(o/'render-proof.json').write_text(json.dumps(proof,indent=2))
print('SKY_SOURCE_REOPEN_PASS',len(s.objects),sha(p),p.stat().st_size,flush=True)
