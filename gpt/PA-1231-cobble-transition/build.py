import bpy,math,random,json,hashlib,struct,os
from pathlib import Path
from mathutils import Vector
from math import sin,cos,pi
P=Path(__file__).resolve().parent;R=P.parent
A=R/'PA-1231-marigold-courtyard';B=R/'PA-1231-small-cobble'
inputs=[A/'Marigold-Courtyard-linked.blend',A/'FlagstoneCourtyard-ArtOnly.glb',A/'PA-106-Marigold-Courtyard.zip',B/'PA117-WetCobble-editable.blend',B/'PA117-WetCobble-SingleTile.glb',B/'PA-117-Damp-Rounded-Cobbles.zip',B/'source-manifest.json',A/'SHA256SUMS.txt']+sorted((A/'sources').glob('*'))+[B/'sources'/s for s in ['diffuse.jpg','normal-gl.jpg','roughness.jpg','displacement.png','mirror-LICENSE']]+sorted((B/'derived').glob('*'))
sha=lambda f:hashlib.sha256(f.read_bytes()).hexdigest()
old={str(f.relative_to(R)):sha(f) for f in inputs};rng=random.Random(124)
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.context.preferences.filepaths.save_version=0;sc=bpy.context.scene
def co(n):c=bpy.data.collections.new(n);sc.collection.children.link(c);return c
def link_col(p,n):
 with bpy.data.libraries.load(str(p),link=True,relative=False) as (from_,to_):
  assert n in from_.collections;to_.collections=[n]
 return to_.collections[0]
slab_source=link_col(A/'Marigold-Courtyard-linked.blend','PA106 original irregular courtyard stonework')
pebble_source=link_col(B/'PA117-WetCobble-editable.blend','Reusable single 1.8m decorative tile')
large=co('PA124 selected existing flagstone cells - local geometry subset')
small=co('PA124 selected existing rounded pebble tile pieces - local geometry subset')
basecoll=co('PA124 compact art-only substrate')
sourcebase=next(o for o in slab_source.objects if 'Recessed common courtyard visual base' in o.name)
base_orig=sourcebase.data.materials[0]
base=base_orig.copy();base.name='PA124 local quiet joint earth';bp=base.node_tree.nodes.get('Principled BSDF');bp.inputs['Base Color'].default_value=(.133,.113,.083,1);bp.inputs['Roughness'].default_value=.78
def slab_edge(x):return -.42+.21*sin(x*1.86+.25)+.10*sin(4.10*x+.4)
def pebble_edge(x):return .29+.13*sin(x*1.86+.25)+.06*sin(4.10*x+.4)
# Linked image references are used directly; local preview shader copies adjust lighting appearance only here.
def put_link(nt,output,inp):
 for l in list(inp.links):nt.links.remove(l)
 nt.links.new(output,inp)
def node_math(nt,op,values):
 t=nt.nodes.new('ShaderNodeMath');t.operation=op
 for i,v in enumerate(values):
  if isinstance(v,(int,float)):t.inputs[i].default_value=v
  else:nt.links.new(v,t.inputs[i])
 return t.outputs[0]
def common_noise(nt,scale=1.1):
 geom=nt.nodes.new('ShaderNodeNewGeometry');noise=nt.nodes.new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=scale;noise.inputs['Detail'].default_value=2.1;noise.inputs['Roughness'].default_value=.56
 nt.links.new(geom.outputs['Position'],noise.inputs['Vector']);return geom,noise.outputs['Fac']
def blend_col(nt,fac,one,two):
 t=nt.nodes.new('ShaderNodeMixRGB');t.blend_type='MIX';nt.links.new(fac,t.inputs[0])
 for slot,v in [(1,one),(2,two)]:
  if isinstance(v,(list,tuple)):t.inputs[slot].default_value=v
  else:nt.links.new(v,t.inputs[slot])
 return t.outputs[0]
def mult_col(nt,color,factor):
 t=nt.nodes.new('ShaderNodeMixRGB');t.blend_type='MULTIPLY';t.inputs[0].default_value=1;nt.links.new(color,t.inputs[1]);nt.links.new(factor,t.inputs[2]);return t.outputs[0]
def wet_slab(m):
 o=m.copy();o.name='PA124 damp interface-only slab / '+m.name;nt=o.node_tree;p=nt.nodes.get('Principled BSDF');g,no=common_noise(nt,.97)
 # Varied local moisture. No editing upstream materials or source maps.
 fac=node_math(nt,'MULTIPLY_ADD',[no,.16,.73]);orig=p.inputs['Base Color'].links[0].from_socket
 put_link(nt,mult_col(nt,orig,fac),p.inputs['Base Color'])
 rough=node_math(nt,'MULTIPLY_ADD',[no,.17,.54]);put_link(nt,rough,p.inputs['Roughness'])
 return o
def wet_pebble(m):
 o=m.copy();o.name='PA124 scene-only cobble edge shade';nt=o.node_tree;p=nt.nodes.get('Principled BSDF');g,no=common_noise(nt,.73)
 color=p.inputs['Base Color'].links[0].from_socket;rough=p.inputs['Roughness'].links[0].from_socket
 c=mult_col(nt,color,node_math(nt,'MULTIPLY_ADD',[no,.095,.93]))
 nr=node_math(nt,'MULTIPLY',[rough,node_math(nt,'MULTIPLY_ADD',[no,.22,.90])])
 # Subtle irregular fade on the *high* side tucked under the flagstones only. Dark joint tone continues in hairline gaps.
 sep=nt.nodes.new('ShaderNodeSeparateXYZ');nt.links.new(g.outputs['Position'],sep.inputs[0]);x=sep.outputs['X'];y=sep.outputs['Y']
 wave1=node_math(nt,'MULTIPLY',[node_math(nt,'SINE',[node_math(nt,'MULTIPLY_ADD',[x,1.86,.25])]),.13])
 wave2=node_math(nt,'MULTIPLY',[node_math(nt,'SINE',[node_math(nt,'MULTIPLY_ADD',[x,4.10,.4])]),.06])
 boundary=node_math(nt,'ADD',[node_math(nt,'ADD',[wave1,wave2]),.29])
 toward=node_math(nt,'SUBTRACT',[y,boundary]);toward=node_math(nt,'ADD',[toward,.21]);toward=node_math(nt,'DIVIDE',[toward,.20]);toward=node_math(nt,'MAXIMUM',[toward,0.]);fade=node_math(nt,'MINIMUM',[toward,.88]);fade=node_math(nt,'MULTIPLY',[fade,.70])
 put_link(nt,blend_col(nt,fade,c,(.133,.113,.083,1)),p.inputs['Base Color'])
 # The high-side fade subtly damps pore shine in the hidden seam region. Main pebble area stays source damp.
 r=node_math(nt,'MULTIPLY',[nr,node_math(nt,'SUBTRACT',[1.,fade])]);r=node_math(nt,'ADD',[r,node_math(nt,'MULTIPLY',[fade,.78])]);put_link(nt,r,p.inputs['Roughness'])
 return o
# Use a compact excerpt of original selected individual geometries, without changing a vertex or texture coordinate
# relative to its selected rigid translation. Keep distinct natural stone-edge contour via whole cells.
record={'original_source_hashes':old,'large_stone_selected_cells':0,'large_stone_groups':{},'slab_origin_translation':[0,5.9,0],'slab_edge_sampler':'centroids near an irregular sine boundary; keep full source cell, never arbitrary rectangle slicing at interface','source_libraries':[]}
zlo=999
for source in slab_source.objects:
 if not source.name.startswith('Individual irregular beveled flagstones'):continue
 m=source.data;uv=m.uv_layers.active
 vs=[];fs=[];uvs=[];i=0;voff=0;count=0
 while i<len(m.polygons):
  bottom=m.polygons[i];top=m.polygons[i+1];N=len(bottom.vertices);assert list(bottom.vertices)==list(range(voff+N-1,voff-1,-1)) and list(top.vertices)==list(range(voff+2*N,voff+3*N))
  points=[m.vertices[j].co for j in top.vertices];cx=sum(v.x for v in points)/N;cy=sum(v.y for v in points)/N+5.90
  # Local visual transition: full irregular cells are selected above a softly varying line.
  # A sparse smaller paving interruption on the pebble side keeps the border from reading as a painted stripe.
  near= slab_edge(cx)
  include=(-2.55<cx<2.55 and near<cy<1.45)
  if include:
   k=len(vs)
   for j in range(voff,voff+3*N):
    v=m.vertices[j].co;vs.append((v.x,v.y+5.90,v.z))
   for j in range(i,i+2+2*N):
    p=m.polygons[j];fs.append(tuple(k+v-voff for v in p.vertices));uvs.append([tuple(uv.data[li].uv) for li in p.loop_indices])
   count+=1
   zlo=min(zlo,min(v.z for v in points))
  i+=2+2*N;voff+=3*N
 assert voff==len(m.vertices)
 if count:
  me=bpy.data.meshes.new('Selected flagstone / '+str(len(large.objects)));me.from_pydata(vs,[],fs);me.update();o=bpy.data.objects.new('PA124 existing complete stone cells '+str(len(large.objects)),me);large.objects.link(o);me.materials.append(wet_slab(m.materials[0]))
  lay=me.uv_layers.new(name=uv.name)
  for j,p in enumerate(me.polygons):
   for li,v in zip(p.loop_indices,uvs[j]):lay.data[li].uv=v
  record['large_stone_selected_cells']+=count;record['large_stone_groups'][m.materials[0].name]={'cells':count,'source_mesh':m.name,'source_texture_uv_unchanged':True}
assert len(large.objects)>0
# Existing round-pebble mesh is reused as a partial surface: select existing faces from 3x2 translated tiles, 
# the under-slab cutoff follows a gently irregular art envelope and its visible edge is softly toned.
src=next(o for o in pebble_source.objects if o.type=='MESH');me=src.data;uv=me.uv_layers.active;vs=[];fs=[];uvs=[];norms=[];L=1.8;Z=-.019;tile_count=0
vertex_norm={}
for p in me.polygons:
 for li in p.loop_indices:vertex_norm[me.loops[li].vertex_index]=tuple(me.corner_normals[li].vector)
for i,x in enumerate([-2.7,-.9,.9]):
 for j,y in enumerate([-1.8,0]):
  ids={};nfaces=0
  for p in me.polygons:
   pp=[me.vertices[k].co for k in p.vertices];cx=sum(v.x for v in pp)/len(pp)+x;cy=sum(v.y for v in pp)/len(pp)+y
   if cy>pebble_edge(cx):continue
   ppnew=[]
   for k in p.vertices:
    if k not in ids:
     ids[k]=len(vs);v=me.vertices[k].co;vs.append((v.x+x,v.y+y,v.z+Z));norms.append(vertex_norm[k])
    ppnew.append(ids[k])
   fs.append(tuple(ppnew));uvs.append([tuple(uv.data[li].uv) for li in p.loop_indices]);nfaces+=1
  if nfaces:tile_count+=1
mp=bpy.data.meshes.new('PA124 partial six original tile repeat geometry');mp.from_pydata(vs,[],fs);mp.update();muv=mp.uv_layers.new(name=uv.name)
for j,p in enumerate(mp.polygons):
 p.use_smooth=True
 for li,u in zip(p.loop_indices,uvs[j]):muv.data[li].uv=u
mp.normals_split_custom_set_from_vertices(norms);po=bpy.data.objects.new('PA124 narrow damp rounded-cobble band',mp);small.objects.link(po);mp.materials.append(wet_pebble(me.materials[0]))
# Quiet mineral base just below decorative surfaces, not a construction layer specification.
def cube(n,col,p,s,mat):
 x,y,z=p;a,b,c=[k*.5 for k in s];v=[(x+i*a,y+j*b,z+k*c) for k in(-1,1) for j in(-1,1) for i in(-1,1)];f=[(0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),(0,4,6,2),(1,3,7,5)]
 m=bpy.data.meshes.new(n);m.from_pydata(v,[],f);m.update();o=bpy.data.objects.new(n,m);col.objects.link(o);m.materials.append(mat);return o
cube('Small neutral earth under this art sample',basecoll,(0,.05,-.094),(5.66,3.75,.122),base)
bpy.ops.mesh.primitive_plane_add(size=130,location=(0,0,-.160));bgplane=bpy.context.object;bgplane.name='Studio outside sample backdrop'
mat=bpy.data.materials.new('Quiet matte neutral studio backdrop');mat.use_nodes=True;mat.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.16,.16,.14,1);mat.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value=.92;bgplane.data.materials.append(mat)
record['round_pebble_tiles_partial_count']=tile_count;record['pebble_quads_selected']=len(fs);record['pebble_base_translation_z']=Z
record['original_sources_after']={str(f.relative_to(R)):sha(f) for f in inputs};assert record['original_sources_after']==old
record['source_texture_resources_are_linked_not_embedded_here']={i.name:{'library':i.library.name if i.library else None,'packed':bool(i.packed_file)} for i in bpy.data.images if i.users and i.source=='FILE'}
assert all(v['library'] for v in record['source_texture_resources_are_linked_not_embedded_here'].values())
def aims(o,p):o.rotation_euler=(Vector(p)-o.location).to_track_quat('-Z','Y').to_euler()
def light(n,k,loc,p,col,E,size):
 d=bpy.data.lights.new(n,k);o=bpy.data.objects.new(n,d);sc.collection.objects.link(o);o.location=loc;aims(o,p);d.color=col;d.energy=E
 if k=='SUN':d.angle=size
 else:d.shape='DISK';d.size=size
 return o
world=bpy.data.worlds.new('Soft damp old-stone studio world');world.use_nodes=True;sc.world=world;bg=world.node_tree.nodes.get('Background');bg.inputs[0].default_value=(.74,.80,.87,1);bg.inputs[1].default_value=.32
key=light('A soft late sky light grazing stone','AREA',(-.5,3.5,2.35),(0,-.2,0),(.90,.96,1),215,2.2)
fill=light('Warm subdued side fill','AREA',(3.5,-3.0,3),(0,0,0),(1,.85,.72),95,3)
sun=light('Soft broad sunlight','SUN',(-5,4,5),(0,0,0),(1,.90,.77),.52,.21)
cam=bpy.data.cameras.new('PA124 near and medium review camera');o=bpy.data.objects.new('PA124 near and medium review camera',cam);sc.collection.objects.link(o);sc.camera=o;cam.type='PERSP'
sc.render.engine='CYCLES';sc.cycles.samples=36;sc.cycles.seed=124;sc.cycles.use_denoising=False;sc.cycles.sample_clamp_indirect=2.5;sc.render.threads_mode='FIXED';sc.render.threads=4;sc.view_settings.view_transform='AgX';sc.view_settings.exposure=-.18;sc.render.image_settings.file_format='JPEG';sc.render.image_settings.quality=94;sc.render.resolution_x=1280;sc.render.resolution_y=850;sc.render.resolution_percentage=100
cam.lens=45;o.location=(-.72,-2.68,1.22);aims(o,(.05,.18,0));sc.render.filepath=str(P/'01-Transition-close.jpg')
# Linked dependency files remain external and exact. Save linked tiny supplement only.
bpy.ops.wm.save_as_mainfile(filepath=str(P/'PA124-StoneEdge-linked.blend'),compress=True)
for lib in bpy.data.libraries:
 p=Path(bpy.path.abspath(lib.filepath)).resolve()
 # Nested linked libraries do not belong to our edit; set only two direct library paths to this scene.
 if p in [A/'Marigold-Courtyard-linked.blend',B/'PA117-WetCobble-editable.blend']:
  lib.filepath='//'+os.path.relpath(p,P).replace(os.sep,'/')
bpy.ops.wm.save_as_mainfile(filepath=str(P/'PA124-StoneEdge-linked.blend'),compress=True)
bpy.ops.render.render(write_still=True)
cam.lens=39;o.location=(3.5,-5.4,4.2);aims(o,(0,.08,0));sc.render.resolution_x=1280;sc.render.resolution_y=840;sc.cycles.samples=32;sc.render.filepath=str(P/'02-Transition-medium.jpg');bpy.ops.render.render(write_still=True)
def tris(objs):
 t=0
 for o in objs:
  if o.type=='MESH':o.data.calc_loop_triangles();t+=len(o.data.loop_triangles)
 return t
record['scene_triangle_counts']={'whole_existing_slab_subset':tris(large.objects),'partial_original_pebbles':tris(small.objects),'art_only_substrate':tris(basecoll.objects)}
record['local_material_copies']=[m.name for m in bpy.data.materials if m.library is None and m.name.startswith('PA124')]
record['source_libraries']=[{'name':lib.name,'path':lib.filepath,'absolute':str(Path(bpy.path.abspath(lib.filepath)).resolve())} for lib in bpy.data.libraries]
(P/'assembly.json').write_text(json.dumps(record,indent=2,ensure_ascii=False)+'\n');print(record['large_stone_selected_cells'],record['round_pebble_tiles_partial_count'],record['scene_triangle_counts'])
