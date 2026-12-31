import bpy,pathlib,math,random,json,hashlib
from mathutils import Vector
P=pathlib.Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.context.preferences.filepaths.save_version=0
rng=random.Random(12931)
s=bpy.context.scene
c=bpy.data.collections.new('PA129 | Tideline removable artwork cladding');s.collection.children.link(c)
src=P/'textures/Original-market-timber.png';assert hashlib.sha256(src.read_bytes()).hexdigest()=='7b7f00dbb029272389e7e00b6a52a7eb6456bd61635a7b11bae0a90a98ba10b8'
def mat(n,texture,color,rough=.82):
 m=bpy.data.materials.new(n);m.diffuse_color=(*color,1);m.use_nodes=True;nd=m.node_tree.nodes;lk=m.node_tree.links;b=nd.get('Principled BSDF');b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=0
 i=bpy.data.images.get(texture) or bpy.data.images.load(str(P/'textures'/texture));i.name=texture
 if not i.packed_file:i.pack()
 t=nd.new('ShaderNodeTexImage');t.image=i;t.extension='REPEAT';lk.new(t.outputs['Color'],b.inputs['Base Color'])
 normal=bpy.data.images.get('Cedar-grain-normal.png') or bpy.data.images.load(str(P/'textures/Cedar-grain-normal.png'));normal.name='Cedar-grain-normal.png';normal.colorspace_settings.name='Non-Color'
 if not normal.packed_file:normal.pack()
 nt=nd.new('ShaderNodeTexImage');nt.image=normal;nt.extension='REPEAT';nn=nd.new('ShaderNodeNormalMap');nn.inputs['Strength'].default_value=.28;lk.new(nt.outputs['Color'],nn.inputs['Color']);lk.new(nn.outputs['Normal'],b.inputs['Normal']);return m
paint=[mat(n,n+'.png',color) for n,color in [('Cedar-painted-soft',(.245,.34,.30)),('Cedar-painted-light',(.287,.385,.339)),('Cedar-painted-deep',(.215,.30,.266))]]
dark=mat('Cedar-dark-foot','Cedar-dark-foot.png',(.065,.11,.09))
warm=mat('Original project cedar (exact prior source bitmap)','Original-market-timber.png',(.25,.17,.09),.8)
shadow=bpy.data.materials.new('Soft shadow accents');shadow.diffuse_color=(.038,.051,.045,1);shadow.use_nodes=True;b=shadow.node_tree.nodes.get('Principled BSDF');b.inputs['Base Color'].default_value=shadow.diffuse_color;b.inputs['Roughness'].default_value=.92
def block(name,y0,y1,z0,z1,front0,front1,material,inner=-.003,orient='h',bevel=.0025):
 V=[(inner,y0,z0),(inner,y1,z0),(inner,y1,z1),(inner,y0,z1),(front0,y0,z0),(front0,y1,z0),(front1,y1,z1),(front1,y0,z1)]
 F=[(0,1,2,3),(4,7,6,5),(0,3,7,4),(1,5,6,2),(0,4,5,1),(3,2,6,7)]
 m=bpy.data.meshes.new(name);m.from_pydata(V,[],F);m.update();o=bpy.data.objects.new(name,m);c.objects.link(o);m.materials.append(material);uv=m.uv_layers.new(name='UVMap');ou=rng.random()*3;ov=rng.random()*3
 for f in m.polygons:
  for li in f.loop_indices:
   x,y,z=m.vertices[m.loops[li].vertex_index].co
   if orient=='h':u=(y-y0)/1.5+ou;v=(z-z0)/.17+ov
   else:u=(z-z0)/1.65+ou;v=(y-y0)/.15+ov
   uv.data[li].uv=(u,v)
 if bevel>0:
  bpy.context.view_layer.objects.active=o;m=o.modifiers.new('Small visual edge softness','BEVEL');m.width=bevel;m.segments=1;bpy.ops.object.modifier_apply(modifier=m.name);m=o.modifiers.new('Surface normals','WEIGHTED_NORMAL');m.keep_sharp=True;bpy.ops.object.modifier_apply(modifier=m.name)
 return o
# Local overlay matches the original blank left shell ONLY.
# This is a thin visual veneer behind no working components, not wall/structural design.
W=5.08;H=3.12
# Lower dark painted wainscot and narrow upper accent to visually ground the existing frontage.
for j in range(10):
 y0=.13+(W-.26)*j/10+.004;y1=.13+(W-.26)*(j+1)/10-.004
 block('Dark lower decorative panel %02d'%j,y0,y1,.013,.236,-.027,-.027,dark,orient='v')
block('Continuous dark base coping',.018,W-.018,.006,.073,-.044,-.038,dark,bevel=.003)
block('Natural darkened wooden skirting ledge',.11,W-.11,.219,.272,-.057,-.042,warm,bevel=.004)
# Staggered seams and small changes in plank length, material, lap grade and UV sample.
N=17
zstart=.272;zend=3.020;dz=(zend-zstart)/N
for i in range(N):
 z0=zstart+i*dz;z1=z0+dz-.005-rng.uniform(0,.002)
 # Vary cut positions, with no repeating regular vertical offset pattern.
 if i%5==0:breaks=[.114,1.67+rng.uniform(-.13,.13),3.59+rng.uniform(-.14,.14),W-.114]
 elif i%5==1:breaks=[.114,1.04+rng.uniform(-.1,.1),2.71+rng.uniform(-.11,.11),4.22+rng.uniform(-.09,.09),W-.114]
 elif i%5==2:breaks=[.114,1.94+rng.uniform(-.15,.15),3.79+rng.uniform(-.12,.12),W-.114]
 elif i%5==3:breaks=[.114,.94+rng.uniform(-.10,.1),2.42+rng.uniform(-.12,.12),4.04+rng.uniform(-.13,.13),W-.114]
 else:breaks=[.114,1.38+rng.uniform(-.12,.12),2.98+rng.uniform(-.08,.08),W-.114]
 for j,(a,b) in enumerate(zip(breaks,breaks[1:])):
  tone=rng.choices(paint,weights=(.72,.16,.12))[0]
  # no perfect repeated seam lines, slight relief variation among individual boards
  off=rng.uniform(-.0018,.0018)
  block('Paint-washed cedar board %02d-%02d'%(i,j),a+(.005 if j else 0),b-(.004 if j<len(breaks)-2 else 0),z0,z1,-.037+off,-.016+off,tone)
# Original wood matches the existing front columns; tidy edge below original roof and sides.
block('Near side warm cedar finishing strip',.005,.122,.008,H-.01,-.052,-.052,warm,orient='v',bevel=.004)
block('Back side warm cedar finishing strip',W-.122,W-.005,.007,H-.01,-.052,-.052,warm,orient='v',bevel=.004)
block('Top side subtle warm cedar coping',.116,W-.116,H-.098,H-.009,-.047,-.047,warm,bevel=.004)
# A few decoratively dark tiny shade marks below boards to suggest weathered paint, not functional fasteners.
for i in [3,7,10,14]:
 y=rng.uniform(.24,W-.24);z=zstart+i*dz+.025
 block('Minute irregular old paint grain accent',y,y+.015,z,z+.004,-.039,-.039,shadow,inner=-.037,bevel=0)
def met(c):
 O=[o for o in c.objects if o.type=='MESH'];bpy.context.view_layer.update()
 for o in O:o.data.calc_loop_triangles()
 V=[o.matrix_world@Vector(v) for o in O for v in o.bound_box]
 return {'meshes':len(O),'triangles':sum(len(o.data.loop_triangles) for o in O),'bounds':[[min(v[i] for v in V) for i in range(3)],[max(v[i] for v in V) for i in range(3)]]}
r={'editable':met(c),'source_wood_sha256':hashlib.sha256(src.read_bytes()).hexdigest(),'board_count':sum(o.name.startswith('Paint-washed cedar board') for o in c.objects),'lower_panel_count':10}
# Attach locally and independently editable. Save before batching external proof asset.
out=P/'Tideline-left-side-decor.blend';bpy.ops.wm.save_as_mainfile(filepath=str(out),compress=True)
cc=bpy.data.collections.new('Temporary export mesh batches');s.collection.children.link(cc);groups={}
for o in c.objects:groups.setdefault(tuple(m.name for m in o.data.materials),[]).append(o)
for sig,os in groups.items():
 bpy.ops.object.select_all(action='DESELECT');copies=[]
 for o in os:
  d=o.copy();d.data=o.data.copy();cc.objects.link(d);d.select_set(True);copies.append(d)
 bpy.context.view_layer.objects.active=copies[0]
 if len(copies)>1:bpy.ops.object.join()
 bpy.context.view_layer.objects.active.name='PA129 visual '+sig[0]
bpy.ops.object.select_all(action='DESELECT')
for o in cc.objects:o.select_set(True)
bpy.context.view_layer.objects.active=list(cc.objects)[0]
r['export']=met(cc)
bpy.ops.export_scene.gltf(filepath=str(P/'Tideline-left-side-decor.glb'),use_selection=True,export_format='GLB',export_draco_mesh_compression_enable=False,export_animations=False,export_skins=False)
(P/'patch-metrics.json').write_text(json.dumps(r,indent=2));print('METRICS',r)
