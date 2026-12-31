"""Read-only actual append test with relocated standalone civilian fir art library."""
from pathlib import Path
import bpy,sys,json,hashlib
P=Path(__file__).resolve().parent
path=Path(sys.argv[sys.argv.index('--')+1]).resolve()
base=Path(sys.argv[sys.argv.index('--')+2]).resolve() if len(sys.argv)>sys.argv.index('--')+2 else None
def sha(p):
 with p.open('rb')as f:return hashlib.file_digest(f,'sha256').hexdigest()
source='3c7c902effc95b7b3a87a3fd0e6dd83b02322e8188cecf3e8a49e12a3a60bc3c';assert sha(path)==source
expected_images={'226c0bf0ff97b8c63043c9b209af2add1a2bd62ef7e7ed4e6fd59ff2b9417d8d','61dfca1189c85f64877cd7bc49adc8116708be87b95fdc2156efe0f4901ba7df','6a206525182f1613b5e1560deae6ff5851159dbd5c0e6c092449e01f69d23b95','ae89681ac6bfdaf3c8551d61ad1f32dcdee479ef012b6913dfaed431f6944388','b9178771bc215d6e708b5068ebe9e5420246ab6e77175ab4d94b223856af2e71','de690e92730cb23e9b91217d86352edcab3fdbed5c873918679b077616bd97f7'}
results={}
for label,src in [('empty independent scene',None),('original known PA114 local review',base)]:
 if label!='empty independent scene' and src is None:continue
 if src:
  assert sha(src)=='7a4a36b2c93be7ab25e35fb5f27a11be1f07ab3d4ef09861644e1bef8e882ff3'
  bpy.ops.wm.open_mainfile(filepath=str(src))
 else:bpy.ops.wm.read_factory_settings(use_empty=True)
 s=bpy.context.scene;old_names=set(bpy.data.objects.keys())
 with bpy.data.libraries.load(str(path),link=False) as (f,t):
  name='PA131 licensed young fir accent — presentation only';assert name in f.collections
  t.collections=[name]
 col=t.collections[0];s.collection.children.link(col);bpy.context.view_layer.update()
 assert len(col.objects)==2 and len(set(bpy.data.objects.keys())-old_names)==2 and old_names.issubset(bpy.data.objects.keys())
 tr=0
 for o in col.objects:o.data.calc_loop_triangles();tr+=len(o.data.loop_triangles)
 assert tr==6813
 mats={o.data.materials[0] for o in col.objects};assert len(mats)==2
 im={n.image for m in mats for n in m.node_tree.nodes if n.type=='TEX_IMAGE' and n.image}
 h={hashlib.sha256(i.packed_file.data).hexdigest() for i in im if i.packed_file}
 assert h==expected_images and len(im)==6 and all(not i.library and not i.is_missing and i.size[0]>0 for i in im) and all(o.library is None and o.data.library is None for o in col.objects) and all(m.library is None for m in mats)
 results[label]={'previous_objects':len(old_names),'new_objects':2,'triangles':tr,'materials':2,'six_author_embedded_texture_sha256':sorted(h),'no_external_linked_dependencies':True,'old_names_retained':True}
 if src:
  assert s.camera.name=='Wet woodland ground view' and s.cycles.samples==44 and (s.render.resolution_x,s.render.resolution_y)==(1000,650)
  # In this second proof only, optional small still from old exact cached stage and newly extracted add-on.
  s.render.resolution_x=760;s.render.resolution_y=494;s.cycles.samples=12;s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=90;s.render.filepath=str(P/'03-PA131-迁移附件实际构图.jpg')
  bpy.ops.render.render(write_still=True)
  assert sha(src)=='7a4a36b2c93be7ab25e35fb5f27a11be1f07ab3d4ef09861644e1bef8e882ff3'
assert sha(path)==source
(P/'PA131-reopen.json').write_text(json.dumps({'blender':bpy.app.version_string,'old_archive_member_sha256':source,'results':results,'note':'The PA131 layer is proven directly appendable after move. The prior exact PA114 cached scene used for optional art proof is not included in PA131 ZIP; no full PA114 underlying archive rebuild claimed.'},indent=2)+'\n')
