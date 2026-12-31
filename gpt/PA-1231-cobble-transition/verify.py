import bpy,json,hashlib,struct,math
from pathlib import Path
P=Path(__file__).resolve().parent;R=P.parent
A=R/'PA-1231-marigold-courtyard';B=R/'PA-1231-small-cobble'
D=json.loads((P/'assembly.json').read_text());sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
assert all(sha(R/k)==v for k,v in D['original_source_hashes'].items()) and D['original_source_hashes']==D['original_sources_after']
bpy.ops.wm.open_mainfile(filepath=str(P/'PA124-StoneEdge-linked.blend'));sc=bpy.context.scene
def c(n):return next(x for x in bpy.data.collections if x.name.startswith(n[:44]))
large=c('PA124 selected existing flagstone cells - local geometry subset');small=c('PA124 selected existing rounded pebble tile pieces - local geometry subset')
def tri(obs):
 a=0
 for o in obs:
  o.data.calc_loop_triangles();a+=len(o.data.loop_triangles)
 return a
assert tri(large.objects)==D['scene_triangle_counts']['whole_existing_slab_subset'] and tri(small.objects)==D['scene_triangle_counts']['partial_original_pebbles']
# Reopen linked libraries and check all bitmap data is still referenced externally, not duplicated.
imgs={i.name:{'source_library':i.library.name if i.library else None,'packed_in_author_source':bool(i.packed_file)} for i in bpy.data.images if i.users and i.source=='FILE'}
print('IMAGE INSPECTION',imgs);assert set(imgs).issubset(set(D['source_texture_resources_are_linked_not_embedded_here'])) and len(imgs)==8 and all(a['source_library'] is not None for a in imgs.values())
libs={l.name:{'stored_path':l.filepath,'resolved':str(Path(bpy.path.abspath(l.filepath)).resolve())} for l in bpy.data.libraries}
expected={str((A/'Marigold-Courtyard-linked.blend').resolve()),str((B/'PA117-WetCobble-editable.blend').resolve())}
assert expected.issubset(set(x['resolved'] for x in libs.values()))
assert all(x['stored_path'].startswith('//') for x in libs.values() if x['resolved'] in expected)
def load(p,n):
 with bpy.data.libraries.load(str(p),link=True) as (f,t):t.collections=[n]
 return t.collections[0]
def fp(vs,fs,uvs):
 h=hashlib.sha256()
 for v in vs:h.update(struct.pack('<fff',*v))
 for f,u in zip(fs,uvs):
  h.update(struct.pack('<I',len(f)));h.update(struct.pack('<'+'I'*len(f),*f))
  for a in u:h.update(struct.pack('<ff',*a))
 return h.hexdigest()
def meshfp(m):
 uv=m.uv_layers.active
 return fp([tuple(v.co) for v in m.vertices],[tuple(p.vertices) for p in m.polygons],[[tuple(uv.data[li].uv) for li in p.loop_indices] for p in m.polygons])
full=load(A/'Marigold-Courtyard-linked.blend','PA106 original irregular courtyard stonework');tile=load(B/'PA117-WetCobble-editable.blend','Reusable single 1.8m decorative tile')
def slab_edge(x):return -.42+.21*math.sin(x*1.86+.25)+.10*math.sin(4.1*x+.4)
hits={};allcells=0;actuals={meshfp(o.data):o.name for o in large.objects}
for o in full.objects:
 if not o.name.startswith('Individual irregular beveled flagstones'):continue
 m=o.data;uv=m.uv_layers.active;vs=[];fs=[];us=[];i=0;v0=0;n=0;loz=9
 while i<len(m.polygons):
  p=m.polygons[i+1];N=len(p.vertices);pts=[m.vertices[k].co for k in p.vertices];x=sum(v.x for v in pts)/N;y=sum(v.y for v in pts)/N+5.90
  if -2.55<x<2.55 and slab_edge(x)<y<1.45:
   k=len(vs);vs.extend((m.vertices[j].co.x,m.vertices[j].co.y+5.90,m.vertices[j].co.z) for j in range(v0,v0+3*N))
   for j in range(i,i+2+N*2):
    p=m.polygons[j];fs.append(tuple(k+l-v0 for l in p.vertices));us.append([tuple(uv.data[li].uv) for li in p.loop_indices])
   n+=1;loz=min(loz,min(v.z for v in pts))
  i+=2+2*N;v0+=3*N
 if n:
  q=fp(vs,fs,us);assert q in actuals
  hits[o.name]={'exact_full_cell_geometry_and_original_UV_after_rigid_translation_sha':q,'matched_compact_subset_object':actuals[q],'cell_count':n,'lowest_visible_large_top_z':loz};allcells+=n
assert allcells==D['large_stone_selected_cells'] and len(hits)==len(large.objects)
o=next(o for o in tile.objects if o.type=='MESH');m=o.data;uv=m.uv_layers.active;vs=[];fs=[];us=[];Z=-.019
def edge(x):return .29+.13*math.sin(x*1.86+.25)+.06*math.sin(4.1*x+.4)
for x in [-2.7,-.9,.9]:
 for y in [-1.8,0]:
  ids={}
  for p in m.polygons:
   pp=[m.vertices[k].co for k in p.vertices];cx=sum(v.x for v in pp)/len(pp)+x;cy=sum(v.y for v in pp)/len(pp)+y
   if cy>edge(cx):continue
   face=[]
   for k in p.vertices:
    if k not in ids:
     ids[k]=len(vs);v=m.vertices[k].co;vs.append((v.x+x,v.y+y,v.z+Z))
    face.append(ids[k])
   fs.append(tuple(face));us.append([tuple(uv.data[li].uv) for li in p.loop_indices])
act=next(iter(small.objects));assert fp(vs,fs,us)==meshfp(act.data)
shift=float(D.get('revised_pebble_local_z_placement_shift',0));assert abs(act.location.z-shift)<1e-7
pebblemax=max(v[2] for v in vs)+shift;large_top_min=min(h['lowest_visible_large_top_z'] for h in hits.values())
r={'blender':bpy.app.version_string,'source_inputs_rechecked':len(D['original_source_hashes']),'linked_original_image_resources':imgs,'all_texture_images_linked_not_newly_packed_local':True,'linked_libraries':libs,'large_stone_exact_copied_subset':hits,'total_source_stone_cells_matched':allcells,'pebble_subset_face_count':len(fs),'pebble_vertex_uv_topology_sha':fp(vs,fs,us),'pebble_subset_matches_source_translated_faces':True,'highest_pebble_visual_surface_z':pebblemax,'lowest_selected_large_stone_top_z':large_top_min,'top_surface_clearance_in_original_art_units':large_top_min-pebblemax,'scene_triangles':D['scene_triangle_counts']}
assert large_top_min-pebblemax>0
(P/'verify.json').write_text(json.dumps(r,ensure_ascii=False,indent=2)+'\n');print(r)
