import bpy,os,json
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree
root=Path.cwd();task=root/'PA165-alpine-meadow';pack=task/'pack';work=task/'work'
p=pack/'PA165-AlpineMeadow-editable.blend'
bpy.ops.wm.open_mainfile(filepath=str(p)); s=bpy.context.scene
bpy.context.preferences.filepaths.save_version=0
terr=bpy.data.objects['Alpine grass verge | single decorative slope'];m=terr.data
bvh=BVHTree.FromPolygons([v.co for v in m.vertices],[p.vertices[:] for p in m.polygons])
def zmesh(x,y):return bvh.ray_cast(Vector((x,y,500)),Vector((0,0,-1)),1000)[0].z
c2=bpy.data.objects['C2 | lower gravel edge'];c1=bpy.data.objects['C1 | layered meadow from grass']
c2.location=(-2.4,-19.6,zmesh(-2.4,-19.6)+1.10)
c2.rotation_euler=(Vector((-8,85,3.)) - c2.location).to_track_quat('-Z','Y').to_euler()
c2.data.lens=27
j=json.loads((work/'build-proof.json').read_text());j['camera_poses'][c2.name]={'pos':list(c2.location),'rot':list(c2.rotation_euler),'lens':c2.data.lens}
(work/'build-proof.json').write_text(json.dumps(j,ensure_ascii=False,indent=2))
s.camera=c1;s.render.resolution_percentage=100;s.cycles.samples=56;s.cycles.use_adaptive_sampling=True;s.cycles.adaptive_threshold=.018;s.render.image_settings.quality=92
s.render.filepath='';bpy.ops.wm.save_as_mainfile(filepath=str(p),compress=True)
s.camera=c2;s.render.resolution_percentage=70;s.cycles.samples=20;s.render.filepath=str(work/'draft-v8-close.jpg');bpy.ops.render.render(write_still=True)
