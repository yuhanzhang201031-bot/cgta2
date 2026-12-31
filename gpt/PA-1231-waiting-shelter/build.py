"""Original small fictional civilian passenger waiting-hall facade art.
No airport layout, real location, traffic/navigation, game or operational logic.
"""
from pathlib import Path
import bpy,math,json,hashlib,numpy as np
from mathutils import Vector,Matrix
R=Path(__file__).resolve().parent;SOURCES=R/'sources';T=R/'texture';MODEL=R/'models'
def reset():
 bpy.ops.wm.read_factory_settings(use_empty=True);bpy.context.preferences.filepaths.save_version=0
def make_material(n,color,rough=.45,metal=0,tex=None,normal=None,alpha=1,emit=0):
 m=bpy.data.materials.new(n);m.use_nodes=True;m.diffuse_color=(*color,alpha);ns=m.node_tree.nodes;ls=m.node_tree.links;b=ns.get('Principled BSDF');b.inputs['Base Color'].default_value=(*color,1);b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal;b.inputs['Alpha'].default_value=alpha
 if alpha<1:b.inputs['Coat Weight'].default_value=.45;b.inputs['Coat Roughness'].default_value=.12
 if tex:
  u=ns.new('ShaderNodeUVMap');u.uv_map='SurfaceArt';im=bpy.data.images.load(str(T/tex),check_existing=True);im.pack();t=ns.new('ShaderNodeTexImage');t.image=im;t.interpolation='Linear';t.extension='REPEAT';ls.new(u.outputs['UV'],t.inputs['Vector']);ls.new(t.outputs['Color'],b.inputs['Base Color'])
 if normal:
  im=bpy.data.images.load(str(T/normal),check_existing=True);im.colorspace_settings.name='Non-Color';im.pack();t=ns.new('ShaderNodeTexImage');t.image=im;norm=ns.new('ShaderNodeNormalMap');norm.inputs['Strength'].default_value=.32;norm.uv_map='SurfaceArt';u=ns.new('ShaderNodeUVMap');u.uv_map='SurfaceArt';ls.new(u.outputs['UV'],t.inputs['Vector']);ls.new(t.outputs['Color'],norm.inputs['Color']);ls.new(norm.outputs['Normal'],b.inputs['Normal'])
 if emit:
  b.inputs['Emission Color'].default_value=(*color,1);b.inputs['Emission Strength'].default_value=emit
 return m
def uv_project(o,scale=.9):
 me=o.data;uv=me.uv_layers.get('SurfaceArt') or me.uv_layers.new(name='SurfaceArt')
 for p in me.polygons:
  n=o.matrix_world.to_3x3()@p.normal;axis=max(range(3),key=lambda i:abs(n[i]));cols=[i for i in range(3) if i!=axis]
  for i in p.loop_indices:
   v=o.matrix_world@me.vertices[me.loops[i].vertex_index].co;uv.data[i].uv=(v[cols[0]]/scale,v[cols[1]]/scale)
def box(n,l,sz,m,b=.015,segs=2,uvscale=.85):
 bpy.ops.mesh.primitive_cube_add(size=1,location=l);o=bpy.context.object;o.name=n;o.dimensions=sz;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);o.data.materials.append(m)
 if b>0:
  mod=o.modifiers.new('Visual edge chamfer','BEVEL');mod.width=min(b,min(sz)*.27);mod.segments=segs;mod.limit_method='ANGLE';bpy.ops.object.modifier_apply(modifier=mod.name)
 uv_project(o,uvscale);return o
def cyl(n,l,r,depth,m,vertices=20):
 bpy.ops.mesh.primitive_cylinder_add(vertices=vertices,radius=r,depth=depth,location=l);o=bpy.context.object;o.name=n;o.data.materials.append(m)
 for f in o.data.polygons:f.use_smooth=True
 return o
def source(asset,n,center,bottom,dimensions,materials,rotate=0):
 sc=bpy.context.scene;before=set(sc.objects);bpy.ops.import_scene.gltf(filepath=str(SOURCES/(asset+'.glb')));news=set(sc.objects)-before;obs=[o for o in news if o.type=='MESH'];assert len(obs)==1
 o=obs[0];w=o.matrix_world.copy();o.parent=None;o.matrix_world=w
 for x in news:
  if x!=o:bpy.data.objects.remove(x,do_unlink=True)
 coords=np.array([tuple(o.matrix_world@v.co) for v in o.data.vertices]);lo=coords.min(0);hi=coords.max(0);scale=np.array(dimensions)/(hi-lo)
 M=Matrix.Translation(Vector((center[0],center[1],bottom)))@Matrix.Rotation(math.radians(rotate),4,'Z')@Matrix.Diagonal((*scale,1))@Matrix.Translation(Vector((-(lo[0]+hi[0])/2,-(lo[1]+hi[1])/2,-lo[2])))
 o.matrix_world=M@o.matrix_world;o.name=n
 for j,m in enumerate(o.data.materials):
  o.data.materials[j]=materials.get(m.name.split('.')[0],materials.get('*'))
 bpy.context.view_layer.update();uv_project(o,.85)
 return o
def glass_pane(n,c,s,mat):
 return box(n,c,s,mat,0,1)
def sign_plane(n,center,width,height,m):
 x,y,z=center;me=bpy.data.meshes.new(n);me.from_pydata([(x-width/2,y,z-height/2),(x+width/2,y,z-height/2),(x+width/2,y,z+height/2),(x-width/2,y,z+height/2)],[],[(0,1,2,3)]);me.update();uv=me.uv_layers.new(name='SurfaceArt')
 for l,v in zip(uv.data,[(0,0),(1,0),(1,1),(0,1)]):l.uv=v
 o=bpy.data.objects.new(n,me);bpy.context.scene.collection.objects.link(o);me.materials.append(m)
 return o
def build(lod):
 reset();sc=bpy.context.scene;near=lod==0;seg=2 if near else 1;b=.013 if near else .005
 mats={
 'base':make_material('01 warm porcelain stone',(.54,.53,.48),.68,0,'porcelain-stone.jpg'),
 'floor':make_material('02 lightly weathered tiled surface',(.31,.33,.32),.75,0,'paver.jpg','paver-normal.png'),
 'frame':make_material('03 charcoal blue-green powder coat',(.035,.063,.073),.35,.34,'charcoal-powdercoat.jpg'),
 'dark':make_material('04 graphite roof fascia',(.055,.076,.083),.40,.24),
 'trim':make_material('05 warm brushed aluminium',(.43,.31,.18),.34,.62),
 'glass':make_material('06 cool clear decorative glazing',(.065,.14,.17),.12,.08,alpha=.19),
 'timber':make_material('07 mellow timber',(.39,.23,.1),.53,0,'warm-timber.jpg'),
 'light':make_material('08 warm interior light diffusers',(.84,.66,.43),.30,0,emit=.65),
 'steel':make_material('09 brushed metal details',(.51,.53,.52),.28,.73),
 'seal':make_material('10 rubber glazing seals',(.018,.022,.023),.68),
 'sign':make_material('11 original fictional hall lettering',(.28,.30,.30),.45,0,'mistline-sign.png'),
 'pavement':make_material('12 dark narrow joint surface',(.055,.062,.060),.80),
 }
 def bx(n,l,sz,m,bv=None,scale=.85):return box(n,l,sz,m,b if bv is None else bv,seg,scale)
 # Single decorative building-sized asset base, not a real terminal layout.
 bx('MISTLINE independent base at ground',(0,-.43,.07),(9.72,5.38,.14),mats['base'],.022)
 bx('Paved continuous frontage',(0,-.48,.151),(9.58,5.22,.022),mats['floor'],.004,.48)
 bx('Interior flush floor',(0,0,.192),(8.72,3.34,.061),mats['floor'],.006,.64)
 # Roof and columns use existing verified CC0 source models; rest is original art.
 source('SM_Roof_Flat_4m','CC0 roof deck from ModKit',(0,.04),3.42,(9.20,3.83,.25),{'*':mats['dark']})
 source('SM_Doorframe','CC0 scaled entry doorframe',(0,-1.67),.222,(2.92,.20,2.77),{'*':mats['frame']})
 for x in [-4.04,4.04]:
  source('SM_Pillar_3m',f'CC0 shelter-front pillar {x:+.2f}',(x,-2.63),.162,(.34,.34,3.23),{'*':mats['frame']})
 source('SM_Beam_4m','CC0 visible roof edge beam',(0,-2.84),3.18,(9.38,.235,.29),{'*':mats['frame']})
 bx('Cantilever front roof weather face',(0,-2.26,3.455),(9.48,1.70,.17),mats['dark'],.023)
 bx('Warm canopy edge lip',(0,-3.09,3.514),(9.48,.04,.034),mats['trim'],.006)
 bx('Dark shallow roof fascia frontal',(0,-3.06,3.67),(9.48,.14,.33),mats['dark'],.018)
 bx('Small fascia illumination backing',(0,-3.139,3.66),(4.50,.035,.242),mats['frame'],.006)
 sign_plane('Original fictional hall sign',(0,-3.159,3.66),4.27,.244,mats['sign'])
 bx('Timber canopy soffit',(0,-2.32,3.319),(9.18,1.40,.045),mats['timber'],.009)
 if near:
  for i in range(35):
   x=-4.45+i*.255;bx('Fine canopy slat seam',(x,-2.32,3.292),(.012,1.41,.014),mats['seal'],.002)
  for i in range(5):
   x=-3.5+i*1.75;bx('Narrow protected warm canopy diffuser',(x,-2.48,3.285),(.54,.047,.025),mats['light'],.006)
 else:
  for i in range(3):
   x=-3+i*3;bx('Far simplified canopy diffuser',(x,-2.48,3.285),(1.1,.045,.025),mats['light'],.004)
 # Continuous rear enclosure and partial low stone walls.
 bx('Rear exterior ceramic wall',(0,1.65,1.82),(8.62,.18,3.19),mats['base'],.012)
 bx('Rear warm interior wainscot',(0,1.525,.80),(8.36,.045,1.16),mats['timber'],.008)
 bx('Rear high interior finish',(0,1.535,2.30),(8.38,.035,1.81),mats['base'],.008)
 if near:
  for i in range(32):
   x=-4.02+i*.255;bx('Rear subtle timber slat',(x,1.489,1.39),(.022,.025,2.31),mats['timber'],.003)
 for x in [-4.31,4.31]:
  bx(f'Exterior corner stone pier {x}',(x,1.55,1.82),(.23,.28,3.20),mats['base'],.014)
  bx(f'Low side stone plinth {x}',(x,.0,.38),(.20,3.10,.32),mats['base'],.016)
  bx(f'Corner front finish {x}',(x,-1.59,1.82),(.20,.24,3.20),mats['base'],.015)
  bx(f'Side glazing sill {x}',(x,.0,.555),(.22,3.13,.085),mats['frame'],.008)
  bx(f'Side glazing head {x}',(x,.0,3.29),(.22,3.12,.16),mats['frame'],.009)
  for y in [-1.50,-.50,.50,1.50]:
   bx('Side vertical window mullion',(x,y,1.93),(.18,.072,2.76),mats['frame'],.007)
   if near:bx('Side glazing trim',(x+(.10 if x>0 else -.10),y,1.93),(.014,.094,2.68),mats['seal'],.002)
  for y in [-1.0,0.,1.0]:
   glass_pane('Side glazed reveal',(x,y,1.907),(.021,.91,2.62),mats['glass'])
 # Front glazed bays (closed static entrance leaves; no movement/control).
 for side in [-1,1]:
  xc=side*2.91
  bx('Front raised stone sill',(xc,-1.67,.38),(2.71,.22,.32),mats['base'],.016)
  bx('Front glazed sill',(xc,-1.67,.55),(2.73,.22,.075),mats['frame'],.007)
  bx('Front glazing head',(xc,-1.67,3.28),(2.73,.21,.16),mats['frame'],.007)
  for dx in [-1.31,-.44,.44,1.31]:
   x=xc+dx;bx('Front bay vertical mullion',(x,-1.67,1.93),(.072,.18,2.70),mats['frame'],.008)
   if near:bx('Front bay seal',(x,-1.773,1.93),(.093,.016,2.60),mats['seal'],.002)
  for dx in [-.88,0,.88]:
   glass_pane('Tall front glazed bay',(xc+dx,-1.67,1.91),(.78,.022,2.65),mats['glass'])
 bx('Entry lower transom rail',(0,-1.67,3.025),(2.92,.20,.070),mats['frame'],.007)
 bx('Entry upper transom rail',(0,-1.67,3.30),(2.92,.20,.085),mats['frame'],.008)
 for x in [-1.41,1.41]:bx('Entry transom side jamb',(x,-1.67,3.16),(.09,.19,.28),mats['frame'],.006)
 glass_pane('Entry overhead narrow pane',(0,-1.67,3.158),(2.74,.02,.215),mats['glass'])
 for side in [-1,1]:
  xc=side*.67
  glass_pane('Static entry glazed leaf',(xc,-1.684,1.58),(1.24,.035,2.60),mats['glass'])
  for dx in [-.62,.62]:bx('Static leaf metal stile',(xc+dx,-1.688,1.58),(.045,.082,2.60),mats['frame'],.006)
  for z in [.28,2.88]:bx('Static leaf edge trim',(xc,-1.688,z),(1.28,.083,.08),mats['frame'],.008)
  if near:
   cyl('Fixed decorative brushed handle',(side*.13,-1.80,1.35),.023,.56,mats['steel'],24)
   for z in [1.12,1.58]:bx('Handle visual fixing',(side*.13,-1.754,z),(.052,.10,.045),mats['steel'],.012)
  else:bx('Far decorative handle',(side*.13,-1.78,1.35),(.037,.047,.56),mats['steel'],.004)
 bx('Entry low flat decorative threshold',(0,-1.67,.201),(2.82,.30,.036),mats['steel'],.006)
 # Actual source bench assets, adapted for inside passenger waiting area.
 for x in [-2.17,2.17]:
  source('banco_praca',f'CC0 adapted indoor waiting bench {x:+.2f}',(x,.76),.224,(2.36,.65,1.03),{'escuro':mats['frame'],'madeira':mats['timber'],'*':mats['frame']},rotate=180)
 # Small wall-side table/shelf, not actual transport system.
 bx('Interior short central standing ledge',(0,1.22,.95),(1.02,.38,.065),mats['timber'],.012)
 for x in [-.38,.38]:bx('Ledge visual support',(x,1.22,.585),(.062,.25,.72),mats['frame'],.009)
 bx('Continuous warm interior ceiling',(0,.02,3.37),(8.43,3.17,.055),mats['timber'],.008)
 for x in [-2.7,0,2.7]:bx('Interior slim diffuse ceiling strip',(x,.0,3.327),(1.16,.07,.024),mats['light'],.006)
 # Ground seams and weathered visible edging, no actual routes.
 if near:
  for i in range(20):
   x=-4.58+i*.48;bx('Front paver separation line',(x,-2.46,.163),(.008,1.32,.004),mats['pavement'],.001)
  for y in [-2.98,-2.52,-2.05]:
   bx('Paved horizontal separation',(0,y,.163),(9.24,.008,.004),mats['pavement'],.001)
  for x in [-4.04,4.04]:
   for dy in [-.11,.11]:
    for dx in [-.11,.11]:
     cyl('Visual footplate fastener',(x+dx,-2.63+dy,.180),.018,.018,mats['steel'],12)
 # Mark actual source geometry objects and preserved support points in metadata.
 bpy.context.view_layer.update()
 return sc,mats

def art_stats(art):
 a=np.array([tuple(o.matrix_world@v.co) for o in art for v in o.data.vertices]);count=0
 for o in art:o.data.calc_loop_triangles();count+=len(o.data.loop_triangles)
 return {'objects':len(art),'triangles':count,'bbox':[a.min(0).tolist(),a.max(0).tolist()],'dimensions':(a.max(0)-a.min(0)).tolist()}
def export(lod):
 art=[o for o in bpy.context.scene.objects if o.type=='MESH'];before=art_stats(art)
 # Batch opaque one-material objects without changing visible faces/UVs; leave
 # each alpha panel separate for ordinary transparency sorting.
 groups={}
 for o in art:
  if len(o.data.materials)==1:
   m=o.data.materials[0]
   if m.name.startswith('06 '):continue
   groups.setdefault(m.name,[]).append(o)
 for name,obs in groups.items():
  if len(obs)<2:continue
  bpy.ops.object.select_all(action='DESELECT')
  for o in obs:o.select_set(True)
  bpy.context.view_layer.objects.active=obs[0];bpy.ops.object.join();bpy.context.object.name='Opaque batch | '+name
 art=[o for o in bpy.context.scene.objects if o.type=='MESH'];bpy.context.view_layer.update();after=art_stats(art)
 assert before['triangles']==after['triangles']
 for o in bpy.context.scene.objects:o.select_set(o in art)
 bpy.ops.export_scene.gltf(filepath=str(MODEL/f'Mistline-Waiting-Hall-LOD{lod}.glb'),export_format='GLB',use_selection=True,export_apply=True,export_cameras=False,export_lights=False,export_animations=False,export_vertex_color='MATERIAL')
 return {'before_batch':before,'after_batch':after}
out={}
for k in [0,1]:
 sc,m=build(k);bpy.ops.file.pack_all()
 if k==0:bpy.ops.wm.save_as_mainfile(filepath=str(R/'Mistline-Waiting-Hall-editable.blend'),compress=True)
 out[f'LOD{k}']=export(k)
(R/'build-stats.json').write_text(json.dumps(out,ensure_ascii=False,indent=2))
print('DONE',out)
