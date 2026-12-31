import bpy,sys,json,hashlib
from pathlib import Path
P=Path(__file__).resolve().parent;root=Path(sys.argv[sys.argv.index('--')+1]).resolve()
path=root/'PA-1231-market-side/Tideline-left-side-composition.linked.blend'
bpy.ops.wm.open_mainfile(filepath=str(path));s=bpy.context.scene;bpy.context.view_layer.update()
libs=[];imgs=[]
for lib in bpy.data.libraries:
 p=Path(bpy.path.abspath(lib.filepath,library=lib.parent)).resolve()
 assert lib.filepath.startswith('//') and p.is_file() and p.is_relative_to(root) and not lib.is_missing
 libs.append({'stored':lib.filepath,'resolved_under_stage':str(p.relative_to(root)),'sha256':hashlib.sha256(p.read_bytes()).hexdigest()})
for i in bpy.data.images:
 if i.source=='FILE' and i.users:
  assert i.packed_file and not i.is_missing and i.size[0]>0,(i.name,i.filepath)
  imgs.append({'name':i.name,'dimensions':list(i.size),'packed_sha256':hashlib.sha256(i.packed_file.data).hexdigest()})
dg=bpy.context.evaluated_depsgraph_get();meshes=sum(x.object.type=='MESH' for x in dg.object_instances)
assert meshes==1171
assert len(libs)==5 and len([o for o in s.objects if o.type=='LIGHT' and o.library])==16
r={'scope':'Reopened existing PA129 after physical parent rename, artwork only','blender':bpy.app.version_string,'template_sha256':hashlib.sha256(path.read_bytes()).hexdigest(),'direct_sources':libs,'all_used_images_packed':imgs,'evaluated_mesh_instances':meshes,'camera':s.camera.name,'original_lights':16,'source_old_templates_PA118_and_PA126_not_required':True}
(P/'harbor-reopen.json').write_text(json.dumps(r,indent=2,ensure_ascii=False)+'\n')
# Independent low sample proof only, no new geometry or claim of changed source.
s.render.resolution_x=800;s.render.resolution_y=504;s.render.resolution_percentage=100;s.cycles.samples=12;s.render.filepath=str(P/'01-PA129-搬移实际重开.jpg');s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=90
bpy.ops.render.render(write_still=True)
