import bpy,pathlib,json,hashlib
from mathutils import Vector
p=pathlib.Path(bpy.data.filepath);s=bpy.context.scene
assert s.objects['Oriel static art instance'].instance_collection.library
assert all(x.library is not None for x in bpy.data.meshes)
cam=s.objects['01 | Ferry and shore closer scenic view']
cam.data.lens=44
cam.rotation_euler=(Vector((-6.6,-19.8,1.35))-cam.location).to_track_quat('-Z','Y').to_euler()
s.camera=cam;s.cycles.samples=80
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(p),compress=True,relative_remap=False)
r=json.load(open(p.parent/'composition-check.json'))
r['template_bytes']=p.stat().st_size
r['final_photo_settings']={'close':{'lens':44,'samples':80,'target':[-6.6,-19.8,1.35]},'overall':{'lens':31,'samples':48}}
r['close_adjustment']='Only changed local close proof camera/lens and samples after observing lower frame clipping on first near proof. No source asset, linked scene or static boat pose altered.'
(p.parent/'composition-check.json').write_text(json.dumps(r,indent=2))
s.render.filepath=str(p.parent/'01-close.png');bpy.ops.render.render(write_still=True)
