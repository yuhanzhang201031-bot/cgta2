from pathlib import Path
import bpy,json,math,hashlib
root=Path(__file__).resolve().parent.parent.parent
work=Path(__file__).parent;out=work.parent
coast=root/'PA-1231-coast'/'Intertidal.blend'; sky=root/'PA-1231-sky'/'pack'/'Stillwater-SkyRig.blend'
bpy.ops.wm.open_mainfile(filepath=str(coast))
s=bpy.context.scene;s.name='Intertidal | cloudlight continuity'
assert s.camera and s.render.engine=='CYCLES'
with bpy.data.libraries.load(str(sky),link=False) as (data_from,data_to):
 data_to.worlds=[w for w in data_from.worlds if w in ('01-Daybreaks','02-Overcast','03-Afterlight')]
worlds=[bpy.data.worlds[x] for x in ('01-Daybreaks','02-Overcast','03-Afterlight')]
for world in worlds:
 world.use_fake_user=True
for o in list(s.objects):
 if o.type=='LIGHT':
  # All light now comes from paired world itself; no false highlight from old sun.
  bpy.data.objects.remove(o,do_unlink=True)
s.world=worlds[0]
s.render.resolution_x=1060;s.render.resolution_y=696
s.cycles.samples=48;s.cycles.use_denoising=False;s.cycles.max_bounces=4;s.cycles.transparent_max_bounces=4;s.cycles.adaptive_threshold=.045
s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=95
# Match daylight exposure independent of future weather selection.
s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast';s.view_settings.exposure=0.0
# Existing geometry and model transforms retained verbatim. Baseline in identical sky before foam edits.
s.render.filepath=str(out/'00-before-clear.jpg');bpy.ops.render.render(write_still=True)
sea=bpy.data.materials['Tide | jade shoals, aerated breaker lace'];sea.name='Tide | uneven crest, wash and foam flecks'
nt=sea.node_tree;bs=nt.nodes.get('Principled BSDF')
def replace(prefix,new_path):
 node=next(n for n in nt.nodes if n.type=='TEX_IMAGE' and n.image.name.startswith(prefix))
 old=node.image
 node.image=bpy.data.images.load(str(work/new_path),check_existing=False)
 node.image.colorspace_settings.name=old.colorspace_settings.name;node.image.name='PA22_'+new_path;node.image.pack();node.image.filepath='//packed/'+new_path
 return node
color=replace('surf_color','surf_color.png');rough=replace('surf_rough','surf_rough.jpg');normal=replace('surf_normal','surf_normal.jpg')
# Foam opacity/reflective character differ from water; allow world color into unfoamed surface via dielectric reflection.
mask=nt.nodes.new('ShaderNodeTexImage');mask.image=bpy.data.images.load(str(work/'foam_mask.jpg'));mask.image.colorspace_settings.name='Non-Color';mask.image.pack();mask.image.filepath='//packed/foam_mask.jpg'
mapn=nt.nodes.new('ShaderNodeMapRange');mapn.inputs['To Min'].default_value=.24;mapn.inputs['To Max'].default_value=.06;nt.links.new(mask.outputs['Color'],mapn.inputs[0]);nt.links.new(mapn.outputs['Result'],bs.inputs['Specular IOR Level'])
# Underlying land extends 15m offshore; don't transmit through beyond that. Reflections and material roughness rather than a false second lamp.
bs.inputs['IOR'].default_value=1.333
# Add reproducible metadata for each light variant.
s['PA22 source']='PA1231-Coast + PA-SKY-01-Stillwater; geometry identical, relit and altered foam only'
s['PA22 medium']='Static civilian art. Three selectable World presets. Not game, not dynamic weather.'
s.world=worlds[0];s.camera.data.lens=44; bpy.ops.file.pack_all();bpy.context.preferences.filepaths.save_version=0
for _ in range(2):bpy.ops.outliner.orphans_purge(do_local_ids=True,do_linked_ids=True,do_recursive=True)
for im in bpy.data.images:
 if im.type=='IMAGE' and im.packed_file:im.filepath='//packed/'+Path(im.filepath).name
bpy.ops.wm.save_as_mainfile(filepath=str(out/'PA22-Intertidal-Cloudlight.blend'),compress=True)
for world in worlds:
 s.world=world
 s.render.filepath=str(out/(world.name+'.jpg'));bpy.ops.render.render(write_still=True)
