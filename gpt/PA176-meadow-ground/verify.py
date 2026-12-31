from pathlib import Path
import bpy,hashlib,json,zipfile,os,tempfile
R=Path.cwd();P=R/'PA176-meadow-ground/pack';A=R/'PA165-alpine-meadow/PA165-AlpineMeadow-LayerReference.zip'
sha=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
proof=json.loads((P/'proof.json').read_text());assert sha(A)==proof['original_PA165_archive_sha']
fd,path=tempfile.mkstemp(suffix='.blend',prefix='PA176-reopen-');os.close(fd);b=Path(path)
with zipfile.ZipFile(A)as z:b.write_bytes(z.read('PA165-AlpineMeadow-editable.blend'))
assert sha(b)==proof['original_source_member_sha'];bpy.ops.wm.open_mainfile(filepath=str(b));b.unlink()
s=bpy.context.scene;old_obj=set(o.name for o in s.objects);old_images={im.name:hashlib.sha256(im.packed_file.data).hexdigest()for im in bpy.data.images if im.packed_file}
lib=P/'PA176-NearGroundAdditions.blend'
with bpy.data.libraries.load(str(lib),link=False)as(src,dst):
 assert src.collections==['PA176 optional near stone-and-meadow visual accents only'],src.collections
 dst.collections=src.collections
c=dst.collections[0];s.collection.children.link(c);bpy.context.view_layer.update()
added=[o for o in s.objects if o.name not in old_obj]
assert len(added)==1+proof['added_existing_grass_count'],len(added)
assert all(hashlib.sha256(bpy.data.images[k].packed_file.data).hexdigest()==v for k,v in old_images.items())
imgs={}
for o in added:
 for m in o.data.materials:
  for n in m.node_tree.nodes:
   if n.type=='TEX_IMAGE'and n.image:
    im=n.image;assert im.packed_file,im.name;imgs[im.name]={'sha256':hashlib.sha256(im.packed_file.data).hexdigest(),'size':list(im.size)}
for k,rec in proof['source_moss_rock'].items():
 assert any(x['sha256']==rec['sha256'] and x['size']==[2048,2048]for x in imgs.values())
assert all(any(x['sha256']==h for x in imgs.values())for h in proof['prior_leafy_inputs'].values())
res={'source_archive_SHA_verified':sha(A),'additive_library_SHA':sha(lib),'additive_library_bytes':lib.stat().st_size,'new_objects':len(added),'old_objects_still_present':all(k in s.objects for k in old_obj),'all_original_image_SHA_same':len(old_images),'actual_used_new_collection_images':imgs,'source_moss_three_original_channels_exact':True,'camera':s.camera.name,'old_source_member_extracted_temp_removed':True,'no_external_texture_dependency':True}
(P/'actual-append-check.json').write_text(json.dumps(res,ensure_ascii=False,indent=2));print(json.dumps(res,ensure_ascii=False,indent=2))
