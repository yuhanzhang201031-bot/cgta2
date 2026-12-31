import bpy,random,math,pathlib,json
from mathutils import Vector
P=pathlib.Path(__file__).resolve().parent
r=random.Random(134);bpy.ops.wm.read_factory_settings(use_empty=True);bpy.context.preferences.filepaths.save_version=0
c=bpy.data.collections.new('PA134 | original curb visible-face decor only');bpy.context.scene.collection.children.link(c)
mats=[]
for n in ['Pale-stone','Slight-weathered-stone','Soft-ash-stone']:
 m=bpy.data.materials.new(n);m.diffuse_color=(.31,.305,.28,1);m.use_nodes=True;nd=m.node_tree.nodes;lk=m.node_tree.links;p=nd.get('Principled BSDF');p.inputs['Roughness'].default_value=.84
 x=nd.new('ShaderNodeTexImage');x.image=bpy.data.images.load(str(P/'textures'/(n+'.png')));x.image.pack();lk.new(x.outputs['Color'],p.inputs['Base Color']);mats.append(m)
# Only two rows with exact source-art coplanar evidence. Patch uses source-art world
# coordinates for a tiny decorative outer skin, not roadway geometry or design.
# Offset visible mesh face leaves the original two co-located faces intact beneath.
ranges=[(-66,-53),(-49,-42.20000076293945)]
count=0
for k,(a,b) in enumerate(ranges):
 n=math.ceil((b-a)/.88);ys=[a]+[a+(b-a)*i/n+r.uniform(-.07,.07) for i in range(1,n)]+[b]
 for i,(y0,y1) in enumerate(zip(ys,ys[1:])):
  y0+=.0005 if i==0 else .002;y1-=.0005 if i==n-1 else .002
  # front is +X, x behind and within tiny decorative margin off old source face.
  x0=-7.999;x1=-7.9955;z0=-.079;z1=.007
  V=[(x0,y0,z0),(x1,y0,z0),(x1,y1,z0),(x0,y1,z0),(x0,y0,z1),(x1,y0,z1),(x1,y1,z1),(x0,y1,z1)]
  F=[(0,3,2,1),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,6,7)]
  name=f'Visual coping face {k+1}-{i+1}'
  m=bpy.data.meshes.new(name);m.from_pydata(V,[],F);m.update();o=bpy.data.objects.new(name,m);c.objects.link(o);o.data.materials.append(r.choices(mats,weights=(.8,.1,.1))[0]);uv=m.uv_layers.new(name='UVMap')
  for f in m.polygons:
   for idx in f.loop_indices:
    x,y,z=m.vertices[m.loops[idx].vertex_index].co;uv.data[idx].uv=((y-y0)/(y1-y0),(z-z0)/(z1-z0))
  # Tiny bevel preserves highlight at close views; no physical structure or effect.
  bpy.context.view_layer.objects.active=o;md=o.modifiers.new('Decorative edge easing','BEVEL');md.width=.0007;md.segments=1;bpy.ops.object.modifier_apply(modifier=md.name);md=o.modifiers.new('Face shading','WEIGHTED_NORMAL');md.keep_sharp=True;bpy.ops.object.modifier_apply(modifier=md.name);count+=1
def met(q):
 O=list(q.objects)
 for o in O:o.data.calc_loop_triangles()
 p=[o.matrix_world@Vector(v) for o in O for v in o.bound_box];return {'objects':len(O),'triangles':sum(len(o.data.loop_triangles) for o in O),'bounds':[[min(v[i] for v in p) for i in range(3)],[max(v[i] for v in p) for i in range(3)]]}
stats={'editable':met(c),'decor_segments':count,'source_art_spans':ranges}
bpy.ops.wm.save_as_mainfile(filepath=str(P/'Stone-edge-face-patch.blend'),compress=True)
groups={}
for o in c.objects:groups.setdefault(o.data.materials[0].name,[]).append(o)
out=bpy.data.collections.new('Export batches');bpy.context.scene.collection.children.link(out)
for k,objs in groups.items():
 bpy.ops.object.select_all(action='DESELECT');cop=[]
 for ob in objs:
  q=ob.copy();q.data=ob.data.copy();out.objects.link(q);q.select_set(True);cop.append(q)
 bpy.context.view_layer.objects.active=cop[0]
 if len(cop)>1:bpy.ops.object.join()
 bpy.context.view_layer.objects.active.name='Stone visual finish | '+k
bpy.ops.object.select_all(action='DESELECT')
for o in out.objects:o.select_set(True)
bpy.context.view_layer.objects.active=list(out.objects)[0]
stats['export']=met(out)
bpy.ops.export_scene.gltf(filepath=str(P/'Stone-edge-face-patch.glb'),export_format='GLB',use_selection=True,export_animations=False,export_skins=False,export_draco_mesh_compression_enable=False)
(P/'patch-metrics.json').write_text(json.dumps(stats,indent=2));print(stats)
