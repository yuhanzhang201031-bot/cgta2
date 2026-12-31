import bpy,shutil
from pathlib import Path
w=Path(__file__).resolve().parent;out=w.parent
p=out/'Northglass-Cape-deliver.blend';bpy.ops.wm.open_mainfile(filepath=str(p));s=bpy.context.scene
for ob in [o for o in s.objects if o.type=='MESH']:
 if ob.name.startswith('Northglass |'):asset='coastal_cliff_01'
 elif ob.name.startswith('West Reed |'):asset='coastal_cliff_02'
 else:continue
 for node in ob.data.materials[0].node_tree.nodes:
  if node.type!='TEX_IMAGE' or not node.image:continue
  n=node.image.name.lower()
  typ='Diffuse' if '_diff' in n else 'nor_gl' if '_nor_gl' in n else None
  if typ is None:continue
  q=w/'assets'/asset/(typ+'-2k-optimized.jpg');old=node.image
  node.image=bpy.data.images.load(str(q),check_existing=False);node.image.colorspace_settings.name=old.colorspace_settings.name;node.image.name=asset+'_'+typ+'_2K';node.image.pack();node.image.filepath='//packed/'+asset+'_'+typ+'_2K.jpg'
  print('UPGRADE',asset,typ,tuple(node.image.size))
for _ in range(2):bpy.ops.outliner.orphans_purge(do_local_ids=True,do_linked_ids=True,do_recursive=True)
bpy.ops.file.pack_all();bpy.context.preferences.filepaths.save_version=0
s.render.filepath='//Northglass-frames/day.jpg';bpy.ops.wm.save_as_mainfile(filepath=str(p),compress=True)
bpy.ops.export_scene.gltf(filepath=str(out/'Northglass-Cape.glb'),export_format='GLB',export_texcoords=True,export_normals=True,export_yup=True,export_cameras=False,export_lights=False,export_animations=False)
primary=s.camera;cc=next(o for o in s.objects if o.type=='CAMERA' and 'layered cliff' in o.name)
for camera,world,tag in [(primary,'01-Daybreaks','day'),(primary,'02-Overcast','overcast'),(cc,'01-Daybreaks','rock-detail')]:
 s.camera=camera;s.world=bpy.data.worlds[world];s.render.filepath=str(out/(tag+'.jpg'));bpy.ops.render.render(write_still=True);print('RENDER_DONE_2K',tag,flush=True)
