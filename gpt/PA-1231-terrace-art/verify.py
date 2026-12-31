"""Independent editable art scene reopen and retained old source mesh fingerprints; read-only original sources."""
from pathlib import Path
import bpy,json,hashlib,struct
P=Path(__file__).resolve().parent;R=P.parent
A=json.loads((P/'assembly.json').read_text());D=json.loads((P/'dependencies.json').read_text());ref=json.loads((P/'refinement.json').read_text())
def fsha(p):
 with p.open('rb')as f:return hashlib.file_digest(f,'sha256').hexdigest()
for v in D:assert fsha(R/v['existing_source_path'])==v['member_sha256'] and fsha(R/v['archive'])==v['archive_sha256']
out=P/'Terrace-Courtyard-PA155-deliver.blend';bpy.ops.wm.open_mainfile(filepath=str(out));s=bpy.context.scene
def hmesh(o):
 h=hashlib.sha256()
 for v in o.data.vertices:h.update(struct.pack('<fff',*v.co))
 for f in o.data.polygons:h.update(struct.pack('<I',len(f.vertices)));h.update(struct.pack('<'+'I'*len(f.vertices),*f.vertices));h.update(struct.pack('<I',f.material_index))
 for u in o.data.uv_layers:
  h.update(u.name.encode())
  for v in u.data:h.update(struct.pack('<ff',*v.uv))
 return h.hexdigest()
def bounds(obs):
 q=[o.matrix_world@v.co for o in obs if o.type=='MESH'for v in o.data.vertices]
 return [[min(v[i]for v in q)for i in range(3)],[max(v[i]for v in q)for i in range(3)]]
checks=[]
for group in A['source_instances']:
 objs=[s.objects[n]for n in group['geometry_fingerprints']]
 assert all(hmesh(o)==group['geometry_fingerprints'][o.name] for o in objs)
 bb=bounds(objs);err=max(abs(a-b)for q,r in zip(bb,group['placed_bounds'])for a,b in zip(q,r));assert err<1e-5
 tri=0
 for o in objs:o.data.calc_loop_triangles();tri+=len(o.data.loop_triangles)
 assert tri==group['triangles']
 checks.append({'source':group['label'],'triangle_instances':tri,'source_meshes_exact':len(objs),'placement_bounds_error':err})
images=[]
for i in bpy.data.images:
 if i.source=='FILE' and i.users:
  assert i.packed_file and i.size[0]>0 and not i.is_missing and i.library is None
  images.append({'name':i.name,'dimensions':list(i.size),'packed_sha256':hashlib.sha256(i.packed_file.data).hexdigest()})
assert images and len(bpy.data.libraries)==0
# Explicit ensure the three original CC0 scan images embedded byte-for-byte.
for q in D:
 if q['label'].startswith('Existing upper terrace'):
  assert q['member_sha256'] in {v['packed_sha256']for v in images}
# Same old source decorative threshold top meets the two new terrace visual surfaces.
threshold=next(o for o in s.objects if 'Source Bridge near art | J' in o.name)
top=bounds([threshold])[1][2];st=A['upper_bridge_threshold_plane_and_shelf_top']
assert abs(top-st)<1e-5
# Source art shop groups separated in placement; no unintended intersecting building envelopes.
shop=[r for r in A['source_instances']if 'shop' in r['label']]
def overlaps(a,b):
 return min(a[1][0],b[1][0])>max(a[0][0],b[0][0])+1e-5 and min(a[1][1],b[1][1])>max(a[0][1],b[0][1])+1e-5
for i,q in enumerate(shop):
 for r in shop[i+1:]:assert not overlaps(q['placed_bounds'],r['placed_bounds'])
# Distinct old source geometry remains canonical, all new visible scene accents can be hidden as a group.
c=s.collection.children['PA155 • new ordinary scenic layers'];old=s.collection.children['PA155 • exact previously licensed source art instances']
all_mesh=[o for o in s.objects if o.type=='MESH'];n=0
for o in all_mesh:o.data.calc_loop_triangles();n+=len(o.data.loop_triangles)
foot=[o for o in c.objects if o.name.startswith('Small worn stone foot-scene accent')];cap=[o for o in c.objects if o.name.startswith('Stained wood shadow seam artwork')]
assert len(foot)==24 and len(cap)==6
bg=[o for o in c.objects if o.name.startswith(('North-west ordinary planting |','North-east ordinary planting |'))]
assert len(bg)==4
assert all(o.data in {r.data for r in old.objects if r.type=='MESH'}for o in bg)
report={'blender':bpy.app.version_string,'editable_bytes':out.stat().st_size,'editable_sha256':fsha(out),'source_original_archive_members_rechecked':len(D),'source_model_mesh_and_UV_fingerprints_rechecked':sum(q['source_meshes_exact']for q in checks),'all_imported_meshes_unchanged':checks,'no_missing_external_library_or_bitmap':True,'packed_image_resources':images,'near_existing_bridge_geometry_preserved':True,'source_bridge_threshold_vs_art_shelf_height_difference':abs(top-st),'visually_new_stone_foot_detail_count':len(foot),'visually_new_shadow_seam_art_count':len(cap),'original_tree_mesh_pointers_reused_for_background':len(bg),'existing_shop_envelope_overlap':False,'scene_raw_mesh_triangle_instances':n,'scene_mesh_objects':len(all_mesh),'scene_cameras':sorted(o.name for o in s.objects if o.type=='CAMERA'),'limitations':'Only static art geometry and source/placement checks; no engineering, load, navigation, collision, traffic, or runtime performance. Final day/evening visual evidence viewed independently; shadows may be noisy.'}
(P/'verify.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
print('verified',report['source_model_mesh_and_UV_fingerprints_rechecked'],'original meshes',len(images),'packed images',len(foot),len(cap),'new art contact pieces')
