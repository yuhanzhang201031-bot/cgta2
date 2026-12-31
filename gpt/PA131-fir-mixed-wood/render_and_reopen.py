import bpy,hashlib,json
from pathlib import Path
r=Path.cwd();p=r.parent;pack=r/'pack'
sha=lambda f:hashlib.sha256(f.read_bytes()).hexdigest()
old=p/'PA114-forest-boundary/work/PA114-review-stage.blend';layer=pack/'PA131-one-fir-placement.blend'
audit=json.loads((pack/'composition.json').read_text())
assert sha(old)==audit['source_stage_sha256']
bpy.ops.wm.open_mainfile(filepath=str(old));s=bpy.context.scene
oldnames=set(bpy.data.objects.keys());old_mats=set(bpy.data.materials.keys());old_images=set(bpy.data.images.keys())
assert (len(oldnames),len(old_mats))==(audit['old_objects_exact'],audit['old_materials_exact'])
with bpy.data.libraries.load(str(layer),link=False) as (f,t):
 assert 'PA131 licensed young fir accent — presentation only' in f.collections
 t.collections=['PA131 licensed young fir accent — presentation only']
col=t.collections[0];s.collection.children.link(col);bpy.context.view_layer.update()
assert len(col.objects)==2 and len(set(bpy.data.objects.keys())-oldnames)==2
n=sum(len(o.data.loop_triangles)for o in col.objects if o.data.calc_loop_triangles() is None);assert n==6813
m={o.data.materials[0]for o in col.objects};assert len(m)==2
imgs={hashlib.sha256(n.image.packed_file.data).hexdigest()for v in m for n in v.node_tree.nodes if n.type=='TEX_IMAGE'and n.image.packed_file}
assert imgs==set(audit['source_exact_embedded_original_image_hashes'])
assert s.camera.name=='Wet woodland ground view' and s.cycles.samples==44 and s.render.resolution_x==1000 and s.render.resolution_y==650
(pack/'append-verification.json').write_text(json.dumps({'standalone_library_sha256':sha(layer),'base_sha256':sha(old),'original_scene_reloaded':True,'appended_collection_new_object_count':len(col.objects),'original_object_names_retained':len(oldnames),'triangles':n,'packed_source_texture_identity':sorted(imgs),'camera':s.camera.name,'resolution':[1000,650],'samples':44,'note':'Same-camera actual full render from fresh source + standalone author-packed additive layer. Original source not saved or modified.'},indent=2))
s.render.filepath=str(pack/'02-with-fir-actual.jpg');bpy.ops.render.render(write_still=True)
