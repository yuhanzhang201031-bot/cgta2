import bpy,sys,json,hashlib
from pathlib import Path
from array import array
w=Path(__file__).resolve().parent;out=w.parent;root=out.parent;base=root/'PA-61-winter-ridge'
tag=sys.argv[sys.argv.index('--')+1]
assert tag in ['old','pbr']
glb=base/'Slate-Needle-art-proxy.glb' if tag=='old' else out/'Slate-Needle-PBR-art.glb'
native=base/'Slate-Needle-final.blend';prior=json.loads((base/'QA.json').read_text())
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
assert sha(native)==prior['native_sha256']
bpy.ops.wm.open_mainfile(filepath=str(native));s=bpy.context.scene
for ob in list(s.objects):
 if ob.type=='MESH':bpy.data.objects.remove(ob,do_unlink=True)
bpy.ops.import_scene.gltf(filepath=str(glb));bpy.context.view_layer.update()
obs=[o for o in s.objects if o.type=='MESH'];mem={o.data for o in obs}
for m in mem:m.calc_loop_triangles()
tri=sum(len(o.data.loop_triangles) for o in obs)
assert len(obs)==prior['native_mesh_objects'] and tri==prior['native_expanded_triangle_count']
verts=[o.matrix_world@v.co for o in obs for v in o.data.vertices];bounds=[[min(v[k] for v in verts) for k in range(3)],[max(v[k] for v in verts) for k in range(3)]]
assert max(abs(a-b) for ra,rb in zip(bounds,prior['native_world_bounds']) for a,b in zip(ra,rb))<.001
mats={p for m in mem for p in m.materials}
def linked_image(node):
 if node.type=='TEX_IMAGE':return [node.image]
 got=[]
 for i in node.inputs:
  for l in i.links:got.extend(linked_image(l.from_node))
 return got
rec=[]
for m in sorted(mats,key=lambda m:m.name):
 nt=m.node_tree;bs=next(n for n in nt.nodes if n.type=='BSDF_PRINCIPLED')
 item={'material':m.name,'maps':{}}
 for role in ['Base Color','Normal','Roughness','Metallic']:
  images=[]
  for l in bs.inputs[role].links:images.extend(linked_image(l.from_node))
  item['maps'][role]=[{'image':im.name,'colorspace':im.colorspace_settings.name,'size_px':list(im.size),'packed':bool(im.packed_file),'sha256':hashlib.sha256(im.packed_file.data).hexdigest() if im.packed_file else None} for im in sorted(set(images),key=lambda im:im.name)]
 if tag=='pbr':
  assert len(item['maps']['Base Color'])==1 and item['maps']['Base Color'][0]['colorspace']=='sRGB'
  assert len(item['maps']['Normal'])==1 and item['maps']['Normal'][0]['colorspace']=='Non-Color' and item['maps']['Normal'][0]['packed']
  assert len(item['maps']['Roughness'])==1 and item['maps']['Roughness'][0]['colorspace']=='Non-Color' and item['maps']['Roughness'][0]['packed']
  nm=next(n for n in nt.nodes if n.type=='NORMAL_MAP');item['normal_strength']=nm.inputs['Strength'].default_value;item['normal_space']=nm.space
 rec.append(item)
maincam=bpy.data.objects['Camera | mountain scenic frame'];detail=bpy.data.objects['Camera | low scree and snowy rock detail']
s.camera=maincam;s.world=bpy.data.worlds['01-Daybreaks'];sun=bpy.data.objects['Low winter light artistic'];sun.data.energy=1.65
s.render.resolution_x=1280;s.render.resolution_y=760;s.render.resolution_percentage=100;s.cycles.samples=46;s.cycles.adaptive_threshold=.085;s.cycles.seed=61;s.cycles.use_animated_seed=False
saved=None
if tag=='pbr':
 # Independent editable import copy with packed new PBR textures and the exact old art light/camera rig.
 bpy.ops.outliner.orphans_purge(do_local_ids=True,do_linked_ids=True,do_recursive=True);bpy.ops.file.pack_all()
 for img in bpy.data.images:
  if img.type=='IMAGE' and img.packed_file:img.filepath='//packed/'+img.name
 s.render.filepath='//PBR-art-preview/'
 bpy.context.preferences.filepaths.save_version=0;saved=out/'Slate-Needle-PBR-editable.blend'
 bpy.ops.wm.save_as_mainfile(filepath=str(saved),compress=True)
proof={'version':tag,'glb_sha':sha(glb),'actual_reimported_objects':len(obs),'actual_reimported_triangles':tri,'actual_reimported_distinct_meshes':len(mem),'bounds':bounds,'native_bounds_match':True,'all_materials':rec,'primary_camera_matrix':[list(row) for row in maincam.matrix_world],'primary_lens':maincam.data.lens,'detail_camera_matrix':[list(row) for row in detail.matrix_world],'detail_lens':detail.data.lens,'editable_blend_sha':sha(saved) if saved else None}
(out/(tag+'-import-validation.json')).write_text(json.dumps(proof,indent=2))
print('MATERIAL_IMPORT_PROOF',tag,len(rec),tri,flush=True)
for key,cam,x,y,samples in [('overview',maincam,1280,760,46),('detail',detail,1120,700,38)]:
 s.camera=cam;s.render.resolution_x=x;s.render.resolution_y=y;s.cycles.samples=samples;s.render.filepath=str(out/(tag+'-'+key+'.jpg'));bpy.ops.render.render(write_still=True);print('ACTUAL_RENDER',tag,key,flush=True)
