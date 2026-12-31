from pathlib import Path
import bpy,json,struct
p=Path(__file__).resolve().parent
j=json.loads((p/'output/patch-geometry-proof.json').read_text())
bpy.ops.wm.open_mainfile(filepath=str(p/'output/Rill-Sidewall-Near-Decor.blend'))
obs=[o for o in bpy.context.scene.objects if o.type=='MESH'];assert len(obs)==j['mesh_count']
lo=[1e8]*3;hi=[-1e8]*3;t=0
for o in obs:
 o.data.calc_loop_triangles();t+=len(o.data.loop_triangles)
 for v in o.data.vertices:
  a=o.matrix_world@v.co
  for i in range(3):lo[i]=min(lo[i],a[i]);hi[i]=max(hi[i],a[i])
assert t==j['triangles'] and max(abs(a-b)for x,y in zip([lo,hi],j['patch_bounds_blender'])for a,b in zip(x,y))<1e-5
b=(p/'output/Rill-Sidewall-Near-Decor.glb').read_bytes();n,t0=struct.unpack_from('<II',b,12);assert t0==0x4e4f534a
doc=json.loads(b[20:20+n].decode());assert not any('uri'in im for im in doc.get('images',[])) and not any('uri'in q for q in doc['buffers'])
(p/'output/editable-reopen.json').write_text(json.dumps({'editable_mesh_count':len(obs),'editable_triangles':t,'editable_bounds':[lo,hi],'all_objects_patch_only':all(o.name.startswith('PA107')for o in obs),'glb_image_count':len(doc.get('images',[])),'glb_uri_count':0,'glb_embedded_bin_count':len(doc['buffers']),'glb_material_count':len(doc.get('materials',[])),'blender':bpy.app.version_string},indent=2))
print('Editable re-open verified',len(obs),t,'GLB no external resources')
