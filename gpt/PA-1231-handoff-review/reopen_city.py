"""Only reopen an isolated, already built civilian art scene and optionally make a small proof still."""
import bpy,sys,json,hashlib
from pathlib import Path
p=Path(__file__).resolve().parent; d=Path(sys.argv[sys.argv.index('--')+1])
res={}
for key in ['PA91','PA99']:
 dir=d/key
 if not dir.exists():dir=d/('PA-91-CivicQuarter' if key=='PA91' else 'PA-99-street-backdrop')
 file=dir/'work'/('PA91-assembled-local.blend' if key=='PA91' else 'PA99-local-assembled.blend')
 bpy.ops.wm.open_mainfile(filepath=str(file));s=bpy.context.scene
 imgs=[i for i in bpy.data.images if i.source=='FILE' and i.users]
 assert imgs and all(i.packed_file and i.size[0]>0 for i in imgs),[(i.name,bool(i.packed_file),list(i.size))for i in imgs]
 before_mesh=sum(o.type=='MESH' for o in s.objects)
 q={'objects':len(s.objects),'mesh_objects':before_mesh,'used_images':len(imgs),'all_packed_and_resolved':True,'libraries':len(bpy.data.libraries),'bytes':file.stat().st_size,'rebuilt_sha256':hashlib.sha256(file.read_bytes()).hexdigest(),'camera_after_open':s.camera.name}
 assert q['libraries']==0
 assert len([o for o in s.objects if o.name.startswith('PA91 placement | ')])==7
 assert len([o for o in s.objects if o.name.startswith('PA99 backdrop placement | ')])==(4 if key=='PA99' else 0)
 res[key]=q
 if key=='PA99':
  s.camera=bpy.data.objects['PA91 pedestrian street view'];s.render.resolution_x=760;s.render.resolution_y=458;s.render.resolution_percentage=100;s.cycles.samples=12
  s.render.filepath=str(p/'01-Reopened-City.jpg');s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=91
  bpy.ops.render.render(write_still=True)
rec=json.loads((dir/'output/scene-proof.json').read_text())
expected=json.loads((dir/'base-visual-fingerprint.json').read_text())['sha256']
assert rec['base_visual_fingerprint']==rec['after_original_state_sha256']==rec['after_pack_old_state_sha256']==expected
res['PA99']['base_and_after_fingerprint_exact']=expected
res['blender']=bpy.app.version_string
(p/'city-rebuild.json').write_text(json.dumps(res,indent=2)+'\n')
