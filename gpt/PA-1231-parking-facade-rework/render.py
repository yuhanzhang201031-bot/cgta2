"""Real Blender same-camera civilian streetscape comparison; original PA154 image retained byte-exact."""
from pathlib import Path
import bpy,os,hashlib,json
R=Path(__file__).resolve().parent;P=R/'PA163-facade-background-local.blend';bpy.ops.wm.open_mainfile(filepath=str(P));S=bpy.context.scene
preview=os.getenv('PA163_PREVIEW')=='1';S.camera=next(o for o in S.objects if o.type=='CAMERA' and o.name.startswith('PA154 01 '));S.render.resolution_x=900 if preview else 1480;S.render.resolution_y=560 if preview else 920;S.render.resolution_percentage=100
S.render.engine='CYCLES';S.cycles.samples=12 if preview else 52;S.cycles.use_denoising=False;S.cycles.seed=154;S.render.threads_mode='FIXED';S.render.threads=3;S.render.image_settings.file_format='JPEG';S.render.image_settings.quality=93
f=R/('preview.jpg' if preview else '02-after-same-camera.jpg');S.render.filepath=str(f);bpy.ops.render.render(write_still=True)
rec={'file':f.name,'sha256':hashlib.sha256(f.read_bytes()).hexdigest(),'samples':S.cycles.samples,'resolution':[S.render.resolution_x,S.render.resolution_y],'camera':S.camera.name,'position':list(S.camera.location),'rotation':list(S.camera.rotation_euler),'lens':S.camera.data.lens,'same_prior_seed':154,'actual_blender':True}
(R/('preview-record.json' if preview else 'after-render-record.json')).write_text(json.dumps(rec,indent=2));print('RENDER_PASS')
