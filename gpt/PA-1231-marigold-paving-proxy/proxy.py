import bpy,json,struct,hashlib
from pathlib import Path
from mathutils import Vector,Matrix
P=Path(__file__).resolve().parent;R=P.parent;OLD=R/'PA-1231-marigold-courtyard'
h=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
oldfiles=[OLD/'Marigold-Courtyard-linked.blend',OLD/'FlagstoneCourtyard-ArtOnly.glb',OLD/'PA-106-Marigold-Courtyard.zip',OLD/'stones.json',OLD/'01-Old-Courtyard-near.jpg',OLD/'02-Old-Courtyard-bluehour.jpg']+list(sorted((OLD/'sources').glob('*')))
A=json.loads((OLD/'assembly.json').read_text());deps=[R/v['path'] for v in A['sources'].values()]
inputs={str(p.relative_to(R)):h(p) for p in oldfiles+deps}
bpy.ops.wm.open_mainfile(filepath=str(OLD/'Marigold-Courtyard-linked.blend'));bpy.context.preferences.filepaths.save_version=0;sc=bpy.context.scene
near=bpy.data.collections['PA106 original irregular courtyard stonework'];far=bpy.data.collections.new('PA112 reduced irregular stone exterior art');sc.collection.children.link(far)
record={'old_and_dependency_sha_before':inputs,'tile_count':0,'near_top_coordinate_uv_sha':{},'far_top_coordinate_uv_sha':{},'groups':{},'texture_resources':{}}
for i in bpy.data.images:
 if i.library is None and i.packed_file and any(i.name.startswith(s) for s in ['old-flagstone','flagstone-normal']):
  record['texture_resources'][i.name]={'sha256':hashlib.sha256(i.packed_file.data).hexdigest(),'size':len(i.packed_file.data),'resolution':list(i.size)}
assert len(record['texture_resources'])==6
def tris(o):
 o.data.calc_loop_triangles();return len(o.data.loop_triangles)
def bounds(objs):
 p=[o.matrix_world@Vector(c) for o in objs for c in o.bound_box]
 return [[min(v[j] for v in p) for j in range(3)],[max(v[j] for v in p) for j in range(3)]]
def tupbytes(co):return struct.pack('<fff',*co)
def uvbytes(co):return struct.pack('<ff',*co)
for src in near.objects:
 m=src.data
 if src.name=='Recessed common courtyard visual base':
  o=bpy.data.objects.new('PA112 unchanged courtyard visual base',m.copy());far.objects.link(o);o.matrix_world=src.matrix_world.copy()
  record['groups'][src.name]={'old_triangles':tris(src),'new_triangles':tris(o),'tile_count':0,'unchanged_base':True}
  continue
 assert src.name.startswith('Individual irregular beveled flagstones') and m.uv_layers.active is not None
 V=[];F=[];UV=[];source_top=hashlib.sha256();dst_top=hashlib.sha256();ix=0;voff=0;nc=0;lowered=0
 uv=m.uv_layers.active
 while ix<len(m.polygons):
  p0=m.polygons[ix];p1=m.polygons[ix+1];n=len(p0.vertices)
  assert n>=3 and len(p1.vertices)==n
  assert list(p0.vertices)==list(range(voff+n-1,voff-1,-1)) and list(p1.vertices)==list(range(voff+2*n,voff+3*n))
  assert ix+2+2*n<=len(m.polygons)
  off=len(V)
  # Original top points and UV are kept exactly. Outer bevel X/Y unchanged; lower its former
  # small vertical edge to meet the prior grout plane where needed (open mesh, underside hidden).
  for j in range(n):
   co=m.vertices[voff+n+j].co;z=min(co.z,-.017)
   if z<co.z-1e-9:lowered+=1
   V.append((co.x,co.y,z))
  for j in range(n):
   co=m.vertices[voff+2*n+j].co;V.append(tuple(co));source_top.update(tupbytes(co));dst_top.update(tupbytes(V[-1]))
  F.append(tuple(range(off+n,off+2*n)));uvs=[tuple(uv.data[li].uv) for li in p1.loop_indices];UV.append(uvs)
  for a in uvs:source_top.update(uvbytes(a));dst_top.update(uvbytes(a))
  for j in range(n):
   p=m.polygons[ix+2+n+j];k=(j+1)%n
   assert list(p.vertices)==[voff+n+j,voff+n+k,voff+2*n+k,voff+2*n+j]
   F.append((off+j,off+k,off+n+k,off+n+j));UV.append([tuple(uv.data[li].uv) for li in p.loop_indices])
  ix+=2+2*n;voff+=3*n;nc+=1
 assert ix==len(m.polygons) and voff==len(m.vertices)
 me=bpy.data.meshes.new('PA112 reduced bevel / '+src.name);me.from_pydata(V,[],F);me.update()
 ob=bpy.data.objects.new('PA112 visual proxy / '+src.name,me);far.objects.link(ob);ob.matrix_world=src.matrix_world.copy();me.materials.append(m.materials[0])
 layer=me.uv_layers.new(name=uv.name)
 for j,p in enumerate(me.polygons):
  for li,a in zip(p.loop_indices,UV[j]):layer.data[li].uv=a
 # Recompute from final mesh rather than trusting construction lists.
 top_check=hashlib.sha256()
 ix2=0;v2=0
 for j in range(nc):
  p=me.polygons[ix2];n=len(p.vertices)
  for i2 in p.vertices:top_check.update(tupbytes(me.vertices[i2].co))
  for li in p.loop_indices:top_check.update(uvbytes(layer.data[li].uv))
  ix2+=1+n;v2+=2*n
 assert ix2==len(me.polygons) and v2==len(me.vertices) and top_check.hexdigest()==source_top.hexdigest()==dst_top.hexdigest()
 record['near_top_coordinate_uv_sha'][src.name]=source_top.hexdigest();record['far_top_coordinate_uv_sha'][src.name]=top_check.hexdigest()
 record['groups'][src.name]={'old_triangles':tris(src),'new_triangles':tris(ob),'tile_count':nc,'outer_vertices_lowered_to_existing_joint_surface':lowered,'old_vertices':len(m.vertices),'new_vertices':len(me.vertices)}
 record['tile_count']+=nc
# All visual cells and their material groups retained; common visual footprint unchanged.
assert record['tile_count']==A['constructed_paving_polygons_including_grate_edge_clips']
record['original_triangles']=sum(tris(o) for o in near.objects);record['proxy_triangles']=sum(tris(o) for o in far.objects);record['reduction_percent']=100*(1-record['proxy_triangles']/record['original_triangles'])
record['original_bounds']=bounds(near.objects);record['proxy_bounds']=bounds(far.objects);assert record['original_bounds']==record['proxy_bounds'] and record['reduction_percent']>35
# Export selection only while source scene remains unchanged.
far.hide_render=False;far.hide_viewport=False;bpy.ops.object.select_all(action='DESELECT')
for o in far.objects:o.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(P/'FlagstoneCourtyard-PA112-LOD1.glb'),export_format='GLB',use_selection=True,export_texcoords=True,export_animations=False)
bpy.ops.object.select_all(action='DESELECT')
# Same fixed medium-equivalent camera, actual day / blue-hour paired renders.
cam=sc.camera;cam.data.lens=39;cam.location=(10,-23,5.7);cam.rotation_euler=(Vector((0,-2.9,3.1))-cam.location).to_track_quat('-Z','Y').to_euler()
sc.render.resolution_x=1180;sc.render.resolution_y=805;sc.render.resolution_percentage=100;sc.render.threads_mode='FIXED';sc.render.threads=4;sc.render.image_settings.file_format='JPEG';sc.render.image_settings.quality=94
bg=sc.world.node_tree.nodes.get('Background');sun=bpy.data.objects['Low warm afternoon sun'];fill=bpy.data.objects['Wide sky-tinted reflected light'];lamps=[o for o in sc.objects if o.type=='LIGHT' and o.name.startswith('Small warm wall-light preview')]
def cycle(night):
 sc.cycles.samples=32 if night else 24;sc.cycles.seed=112;sc.cycles.sample_clamp_indirect=2 if night else 0
 bg.inputs[0].default_value=(.32,.43,.66,1) if night else (.73,.79,.88,1);bg.inputs[1].default_value=.42 if night else .48
 sun.data.energy=.67 if night else 2.85;sun.data.color=(.98,.73,.55) if night else (1,.81,.64);fill.data.energy=280 if night else 1050
 for o in lamps:o.data.energy=7 if night else 0;o.data.size=.56 if night else .37
 for m in bpy.data.materials:
  if m.name.startswith('PA106 scene-only emission preview / '):m.node_tree.nodes.get('Principled BSDF').inputs['Emission Strength'].default_value=(1.25 if 'curtain' in m.name.lower() else 1.8) if night else .055
def show(which):
 near.hide_render=near.hide_viewport=which!=near;far.hide_render=far.hide_viewport=which!=far
for n,night,c in [('01-Near-day.jpg',False,near),('02-Proxy-day.jpg',False,far),('03-Near-dusk.jpg',True,near),('04-Proxy-dusk.jpg',True,far)]:
 show(c);cycle(night);sc.render.filepath=str(P/n);bpy.ops.render.render(write_still=True)
# Standalone editable proxy, deliberately isolated from old source scene and its linked heavy libraries.
# The .blend contains the six new reduced surfaces only, plus original packed materials; no duplicate near, houses or trees.
show(far)
new=bpy.data.scenes.new('PA112 standalone reduced flagstone art');new.collection.children.link(far)
bpy.context.window.scene=new
for s in list(bpy.data.scenes):
 if s!=new:bpy.data.scenes.remove(s)
# Remove every other collection/object and purge obsolete data; no source files modified.
keep=set(far.objects)
for o in list(bpy.data.objects):
 if o not in keep and o.library is None:bpy.data.objects.remove(o,do_unlink=True)
for c in list(bpy.data.collections):
 if c!=far and c.library is None:bpy.data.collections.remove(c,do_unlink=True)
bpy.data.orphans_purge(do_local_ids=True,do_linked_ids=True,do_recursive=True)
assert len([o for o in new.objects if o.type=='MESH'])==6
assert not [m for m in bpy.data.meshes if m.users and m.library]
far.hide_render=far.hide_viewport=False
bpy.ops.wm.save_as_mainfile(filepath=str(P/'FlagstoneCourtyard-PA112-LOD1.blend'),compress=True)
record['old_and_dependency_sha_after']={k:h(R/k) for k in inputs};assert record['old_and_dependency_sha_after']==inputs
record['render_camera']={'position':[10,-23,5.7],'look_at':[0,-2.9,3.1],'lens_mm':39,'resolution':[1180,805],'day_samples':24,'dusk_samples':32}
(P/'proxy-report.json').write_text(json.dumps(record,indent=2,ensure_ascii=False)+'\n')
print('RECORD',record['tile_count'],record['original_triangles'],record['proxy_triangles'],record['reduction_percent'])
