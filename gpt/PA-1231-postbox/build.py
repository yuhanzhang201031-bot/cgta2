import bpy,pathlib,math,json,hashlib,struct
from mathutils import Vector
from math import sin,cos,pi
P=pathlib.Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.context.preferences.filepaths.save_version=0
s=bpy.context.scene
def mat(name,color,metal=0,rough=.5):
 m=bpy.data.materials.new(name);m.diffuse_color=(*color,1);m.use_nodes=True;b=m.node_tree.nodes.get('Principled BSDF');b.inputs['Base Color'].default_value=(*color,1);b.inputs['Metallic'].default_value=metal;b.inputs['Roughness'].default_value=rough;return m
paint=mat('Original weathered blue-green enamel',(.13,.27,.28),.46,.48)
m=paint;ns=m.node_tree.nodes;lk=m.node_tree.links;bs=ns.get('Principled BSDF');bs.inputs['Coat Weight'].default_value=.22;bs.inputs['Coat Roughness'].default_value=.35
for filename,socket in [('Original-weathered-enamel-color.png','Base Color'),('Original-weathered-enamel-roughness.png','Roughness'),('Original-enamel-faint-normal.png','Normal')]:
 image=bpy.data.images.load(str(P/'textures'/filename));image.pack()
 if socket!='Base Color':image.colorspace_settings.name='Non-Color'
 node=ns.new('ShaderNodeTexImage');node.image=image
 if socket=='Normal':
  n=ns.new('ShaderNodeNormalMap');n.inputs['Strength'].default_value=.25;lk.new(node.outputs['Color'],n.inputs['Color']);lk.new(n.outputs['Normal'],bs.inputs['Normal'])
 else:lk.new(node.outputs['Color'],bs.inputs[socket])
trim=mat('Dark satin cast trim',(.037,.052,.049),.56,.50)
metal=mat('Weathered satin nickel decorative rims',(.38,.39,.37),.79,.34)
warm=mat('Warm aged brass nameplate accents',(.39,.27,.12),.7,.43)
black=mat('Decorative dark shadow insets',(.012,.018,.017),.15,.88)
cream=mat('Warm white enamel lettering',(.72,.69,.57),.13,.54)
COL=None
def relocate(o,mat,n):
 for c in list(o.users_collection):c.objects.unlink(o)
 COL.objects.link(o);o.name=n;o.data.materials.append(mat);return o
def shade(o):
 for f in o.data.polygons:f.use_smooth=True
def box(name,loc,size,material,bevel=0,seg=2):
 bpy.ops.mesh.primitive_cube_add(size=1,location=loc);o=relocate(bpy.context.object,material,name);o.dimensions=size;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 if bevel:
  m=o.modifiers.new('Rounded art edges','BEVEL');m.width=bevel;m.segments=seg;bpy.ops.object.modifier_apply(modifier=m.name)
  m=o.modifiers.new('Weighted surface normals','WEIGHTED_NORMAL');m.keep_sharp=True;bpy.ops.object.modifier_apply(modifier=m.name)
 return o
def mesh(name,verts,faces,material,smooth=False,uv_axis='cyl'):
 m=bpy.data.meshes.new(name);m.from_pydata(verts,[],faces);m.update();o=bpy.data.objects.new(name,m);COL.objects.link(o);m.materials.append(material)
 # Stable, directly exportable UVs
 uv=m.uv_layers.new(name='UVMap')
 for f in m.polygons:
  for li in f.loop_indices:
   v=m.vertices[m.loops[li].vertex_index].co
   if uv_axis=='cyl': u=(math.atan2(v.y/.22,v.x/.30)+pi)/(2*pi);w=v.z/1.35
   else:u=v.x+.5;w=v.z/1.35
   uv.data[li].uv=(u,w)
 if smooth:shade(o)
 return o
def contour(w,d,r,steps):
 a=[]
 for x,y,t in [(w/2-r,d/2-r,0),(-w/2+r,d/2-r,pi/2),(-w/2+r,-d/2+r,pi),(w/2-r,-d/2+r,3*pi/2)]:
  for j in range(steps+1):
   ang=t+(pi/2)*j/steps;a.append((x+r*cos(ang),y+r*sin(ang)))
 return a
def rings(name,spec,mat,steps=8):
 V=[(x,y,z) for w,d,r,z in spec for x,y in contour(w,d,r,steps)]
 n=4*(steps+1);F=[]
 for j in range(len(spec)-1):
  for i in range(n):F.append((j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i))
 F+= [tuple(reversed(range(n))),tuple((len(spec)-1)*n+i for i in range(n))]
 o=mesh(name,V,F,mat,True)
 # Shade crisp top/bottom caps, curved walls.
 for f in list(o.data.polygons)[-2:]:f.use_smooth=False
 return o
def tube(n,a,b,r,mat,verts=16):
 a=Vector(a);b=Vector(b);v=b-a
 bpy.ops.mesh.primitive_cylinder_add(vertices=verts,radius=r,depth=v.length,location=(a+b)/2)
 o=relocate(bpy.context.object,mat,n);o.rotation_euler=v.to_track_quat('Z','Y').to_euler();shade(o);return o
def dot(n,x,y,z,r,mat,seg=12):
 # Shallow ornamental fastener heads only, no real fastener mechanism.
 bpy.ops.mesh.primitive_uv_sphere_add(segments=seg,ring_count=max(4,seg//2),radius=r,location=(x,y,z))
 o=relocate(bpy.context.object,mat,n);o.scale.y=.36;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);shade(o);return o
def letters(name,text,loc,size,mat,depth,steps):
 cu=bpy.data.curves.new(name,'FONT');cu.body=text;cu.align_x='CENTER';cu.align_y='CENTER';cu.size=size;cu.extrude=depth;cu.resolution_u=steps;cu.bevel_depth=.0004 if depth else 0
 o=bpy.data.objects.new(name,cu);COL.objects.link(o);o.location=loc;o.rotation_euler=(pi/2,0,0);o.data.materials.append(mat);bpy.context.view_layer.objects.active=o;o.select_set(True);bpy.ops.object.convert(target='MESH');o.select_set(False);return o
def form(near):
 global COL
 COL=bpy.data.collections.new(('Near' if near else 'Far')+' | static mail-box artwork');s.collection.children.link(COL);steps=12 if near else 4;seg=4 if near else 1
 # Body is a closed art shell. No real mechanism, compartment, opening or installation specification.
 rings('Broad softened lower cast plinth',[(.57,.465,.045,0.0),(.595,.49,.058,.012),(.595,.49,.058,.043),(.57,.465,.045,.06)],trim,steps)
 rings('Narrow bevel above dark base',[(.555,.447,.07,.058),(.58,.465,.07,.072),(.582,.467,.07,.085),(.555,.447,.07,.098)],metal,steps)
 rings('Closed enamel body',[(.54,.432,.06,.09),(.552,.44,.07,.11),(.552,.44,.07,.986),(.54,.432,.070,1.01)],paint,steps)
 rings('Curved cap edge cast trim',[(.55,.44,.072,1.01),(.59,.476,.075,1.021),(.59,.476,.075,1.047),(.56,.45,.075,1.057)],trim,steps)
 rings('Sculpted curved cap',[ (.565,.452,.08,1.05),(.556,.447,.08,1.09),(.528,.429,.083,1.126),(.478,.387,.082,1.16),(.39,.316,.075,1.19),(.27,.217,.055,1.21),(.105,.085,.03,1.22)],paint,steps)
 # Distinct, slightly inset-looking exterior face trim; appears dark on closed exterior; no actual access.
 box('Narrow shadow perimeter', (0,-.220,.452),(.414,.014,.64),black,.023,seg)
 box('Inset green enamel display panel', (0,-.232,.452),(.397,.014,.62),paint,.019,seg)
 box('Satin nickel narrow ornamental shadow lip', (0,-.244,.147),(.325,.009,.018),metal,.007,seg)
 box('Decorative letter-slot surround (sealed)', (0,-.226,.865),(.378,.048,.118),metal,.025,seg)
 box('Matte dark slot image plane (nonopening)', (0,-.252,.870),(.306,.012,.051),black,.012,seg)
 box('Top brow / highlight line', (0,-.254,.900),(.328,.014,.016),metal,.006,seg)
 box('Front embossed brass label backing', (0,-.247,.688),(.245,.012,.101),warm,.012,seg)
 box('Smaller dark inset plaque', (0,-.255,.688),(.226,.010,.084),trim,.010,seg)
 letters('Original generic embossed POST lettering','POST',(0,-.264,.701),.040,cream,.0009,5 if near else 2)
 if near:letters('Original generic small LETTERS lettering','LETTERS',(0,-.263,.672),.015,cream,.0003,4)
 # Plain envelope decorative icon beneath name plate; simple raised strokes.
 for a,b in [((-.061,-.249,.530),(.061,-.249,.530)),((-.061,-.249,.530),(-.061,-.249,.595)),((.061,-.249,.530),(.061,-.249,.595)),((-.061,-.249,.595),(.061,-.249,.595)),((-.061,-.249,.595),(0,-.249,.55)),((.061,-.249,.595),(0,-.249,.55))]:
  tube('Plain envelope symbol decorative stroke',a,b,.0024,cream,12 if near else 5)
 # Exterior side-panel trim gives reflections and geometry instead of flat graphic.
 for k in (-1,1):
  box('Side enamel trim panel',(k*.277,0,.51),(.012,.280,.50),paint,.019,seg)
  box('Side thin raised black lower trim',(k*.283,0,.253),(.008,.246,.017),trim,.006,seg)
 if near:
  for x in (-.182,.182):
   for z in (.166,.738):dot('Shallow ornamental head',x,-.241,z,.008,metal,16)
  for x in (-.100,.100):dot('Plaque decorative head',x,-.263,.689,.0035,metal,12)
  for x in (-.218,.218):
   for y in (-.172,.172):
    # visual caps on top of cast base -- no structural or mechanical spec.
    bpy.ops.mesh.primitive_uv_sphere_add(segments=12,ring_count=7,radius=.016,location=(x,y,.050))
    o=relocate(bpy.context.object,metal,'Low decorative base bead');o.scale.z=.30;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);shade(o)
 return COL
near=form(True);far=form(False)
def met(c):
 objs=[o for o in c.objects if o.type=='MESH'];bpy.context.view_layer.update()
 for o in objs:o.data.calc_loop_triangles()
 p=[o.matrix_world@Vector(v) for o in objs for v in o.bound_box]
 return {'meshes':len(objs),'triangles':sum(len(o.data.loop_triangles) for o in objs),'bounds':[[min(v[i] for v in p) for i in range(3)],[max(v[i] for v in p) for i in range(3)]]}
def export(c,tag):
 cc=bpy.data.collections.new('Temporary material batches');s.collection.children.link(cc);groups={}
 for o in c.objects:
  if o.type=='MESH':groups.setdefault(tuple(m.name for m in o.data.materials),[]).append(o)
 for sig,objs in groups.items():
  bpy.ops.object.select_all(action='DESELECT');cop=[]
  for o in objs:
   d=o.copy();d.data=o.data.copy();cc.objects.link(d);d.select_set(True);cop.append(d)
  bpy.context.view_layer.objects.active=cop[0]
  if len(cop)>1:bpy.ops.object.join()
  bpy.context.view_layer.objects.active.name='Decorative static '+sig[0]
 bpy.ops.object.select_all(action='DESELECT')
 for o in cc.objects:o.select_set(True)
 bpy.context.view_layer.objects.active=list(cc.objects)[0]
 metrics=met(cc);fn=P/('Stillpost-'+tag+'.glb')
 bpy.ops.export_scene.gltf(filepath=str(fn),use_selection=True,export_format='GLB',export_animations=False,export_skins=False,export_draco_mesh_compression_enable=False)
 for o in list(cc.objects):bpy.data.objects.remove(o,do_unlink=True)
 bpy.data.collections.remove(cc);return metrics
stats={}
for c,tag in [(near,'near'),(far,'far')]:stats[tag]={'editable':met(c),'export':export(c,tag)}
(P/'metrics.json').write_text(json.dumps(stats,indent=2));print('METRICS',json.dumps(stats))
far.hide_render=True;far.hide_viewport=True
COL=bpy.data.collections.new('Studio proof-only');s.collection.children.link(COL)
ground=mat('Art proof matte floor',(.18,.19,.18),0,.85)
# Studio sweep is only photographic evidence: continuous floor to curved wall, excluded from GLBs.
profile=[(-12,-.01),(4,-.01)]+[(4+3*sin(pi/2*i/24),-.01+3*(1-cos(pi/2*i/24))) for i in range(1,25)]+[(7,12)]
verts=[(x,y,z) for y,z in profile for x in (-18,18)]
faces=[(2*i,2*i+1,2*i+3,2*i+2) for i in range(len(profile)-1)]
mesh('Neutral seamless studio sweep only',verts,faces,ground,True,uv_axis='planar')
s.world=bpy.data.worlds.new('Neutral art lighting');s.world.use_nodes=True;s.world.node_tree.nodes['Background'].inputs[0].default_value=(.7,.78,.84,1);s.world.node_tree.nodes['Background'].inputs[1].default_value=.43
def light(n,pos,e,sz,col):
 d=bpy.data.lights.new(n,'AREA');d.energy=e;d.size=sz;d.color=col;o=bpy.data.objects.new(n,d);COL.objects.link(o);o.location=pos;o.rotation_euler=(Vector((0,0,.61))-o.location).to_track_quat('-Z','Y').to_euler()
light('Warm neutral key',(-2,-3,3.55),300,2.0,(1,.87,.68));light('Soft window reflection',(2,-1,2.7),200,2.1,(.82,.92,1));light('Rim',(1.2,2,2.8),240,2.4,(.77,.86,1))
def camera(n,pos,targ,lens):
 d=bpy.data.cameras.new(n);o=bpy.data.objects.new(n,d);COL.objects.link(o);o.location=pos;o.rotation_euler=(Vector(targ)-o.location).to_track_quat('-Z','Y').to_euler();d.lens=lens;return o
c0=camera('Near proof',(1.4,-2.65,1.42),(0,0,.66),48);c1=camera('Far proof',(-2.3,-4.2,1.75),(0,0,.62),48)
s.camera=c0;s.render.engine='CYCLES';s.cycles.samples=56;s.cycles.use_denoising=False;s.cycles.max_bounces=6;s.render.threads_mode='FIXED';s.render.threads=4;s.render.resolution_x=1040;s.render.resolution_y=780;s.render.resolution_percentage=100;s.render.image_settings.file_format='PNG';s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast'
bpy.ops.wm.save_as_mainfile(filepath=str(P/'Stillpost.blend'),compress=True)
s.render.filepath=str(P/'01-near.png');bpy.ops.render.render(write_still=True)
near.hide_render=True;near.hide_viewport=True;far.hide_render=False;far.hide_viewport=False;s.camera=c1;s.cycles.samples=40;s.render.filepath=str(P/'02-far.png');bpy.ops.render.render(write_still=True)
print('DONE')
