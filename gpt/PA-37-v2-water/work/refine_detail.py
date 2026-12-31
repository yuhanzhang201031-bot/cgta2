import bpy
from pathlib import Path
w=Path(__file__).resolve().parent;out=w.parent
p=out/'Northglass-Cape-water-v2.blend';bpy.ops.wm.open_mainfile(filepath=str(p));s=bpy.context.scene
ob=next(o for o in s.objects if o.type=='MESH' and o.name.startswith('Sea |'));nt=ob.data.materials[0].node_tree
n=next(n for n in nt.nodes if n.type=='TEX_IMAGE' and n.image.name.startswith('Sea-unique-normal'))
n.image=bpy.data.images.load(str(w/'Sea-unique-normal.jpg'),check_existing=False);n.image.colorspace_settings.name='Non-Color';n.image.pack();n.image.filepath='//packed/Sea-unique-normal.jpg'
next(n for n in nt.nodes if n.type=='NORMAL_MAP').inputs['Strength'].default_value=.93
# No changes to any other material, projection, geometry or environment.
for _ in range(2):bpy.ops.outliner.orphans_purge(do_local_ids=True,do_linked_ids=True,do_recursive=True)
bpy.ops.file.pack_all();bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(p),compress=True)
s.render.resolution_percentage=70;s.cycles.samples=16;s.render.filepath=str(w/'day-quick2.jpg');bpy.ops.render.render(write_still=True)
