import bpy,math,random,json,os
from pathlib import Path
from mathutils import Vector,Matrix
from math import sin,cos,exp,sqrt
wd=Path(__file__).resolve().parent; dst=wd.parent
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene;random.seed(407)
def shore(y):return 1.25*sin(.34*y)+.8*sin(.17*y+1.5)+.27*sin(.91*y)+.12*sin(y*1.8+.8)+.13*y
def ground(d,y):
 return .012-max(d,0)*.20+max(-d,0)*(.07+.004*sin(y))+.025*(1-exp(-abs(d)))*sin(y*.8+.5*d)+.13*max(0,(-d-3)/11)*sin(.24*y-.3*d)
def water(d,y):
 if d==0:return .022
 q=d+.31*sin(y*.71)+.27*sin(y*.29+2)
 z=.01+.040*sin(d*1.8+.4*sin(y*.5))+.014*sin(3.65*d+.68*y)+.023*sin(2*d-.42*y)
 for i,(ce,w,a) in enumerate([(1.2,.59,.09),(3.75,.9,.18),(7.3,1.05,.23),(12.7,.99,.27),(21,1.18,.32)]):
  t=q-ce-(.15+.11*i)*sin(.16*y+i*.9)-.24*sin(.41*y-i*1.2)-.12*sin(.92*y+i)
  z+=a*exp(-(t/(w*(.52 if t>0 else 1.05)))**2)
 return .025+min(1,d/1.2)*z
def setupmat(name,alb,nor,rough=.68,nstrength=.42):
 m=bpy.data.materials.new(name);m.use_nodes=True;nt=m.node_tree;bs=nt.nodes.get('Principled BSDF');bs.inputs['Roughness'].default_value=rough
 def tex(n,non=False):
  t=nt.nodes.new('ShaderNodeTexImage');t.image=bpy.data.images.load(str(wd/n),check_existing=True)
  if non:t.image.colorspace_settings.name='Non-Color'
  return t
 t=tex(alb);nt.links.new(t.outputs['Color'],bs.inputs['Base Color'])
 if nor:
  tn=tex(nor,True);nm=nt.nodes.new('ShaderNodeNormalMap');nm.inputs['Strength'].default_value=nstrength;nt.links.new(tn.outputs['Color'],nm.inputs['Color']);nt.links.new(nm.outputs['Normal'],bs.inputs['Normal'])
 return m,bs,tex
sand,sb,_=setupmat('CoastSand | dry shell shingle','sand_albedo_768.jpg','sand_normal_768.jpg',.82,.47)
# Pack a darkened wet variant, incl a small color gradient to avoid an abrupt tide mark. 
sea,wb,tex=setupmat('Tide | jade shoals, aerated breaker lace','surf_color.png','surf_normal.jpg',.24,.67);wb.inputs['IOR'].default_value=1.34
ct=next(n for n in sea.node_tree.nodes if n.type=='TEX_IMAGE' and n.image.name.startswith('surf_color'))
sea.node_tree.links.new(ct.outputs['Alpha'],wb.inputs['Alpha'])
rt=tex('surf_rough.jpg',True);sea.node_tree.links.new(rt.outputs['Color'],wb.inputs['Roughness'])
def surf(name,nx,ny,da,db,ya,yb,mat,level,uvfun):
 vv=[];uv=[];ff=[]
 for j in range(ny+1):
  y=ya+(yb-ya)*j/ny
  for i in range(nx+1):
   d=da+(db-da)*i/nx;x=shore(y)-d
   vv.append((x,y,level(d,y)));uv.append(uvfun(x,y,d))
 for j in range(ny):
  for i in range(nx):
   a=j*(nx+1)+i;ff.append((a,a+nx+1,a+nx+2,a+1))
 me=bpy.data.meshes.new(name);me.from_pydata(vv,[],ff);me.update();ob=bpy.data.objects.new(name,me);s.collection.objects.link(ob);layer=me.uv_layers.new(name='UV')
 for l in me.loops:layer.data[l.index].uv=uv[l.vertex_index]
 ob.data.materials.append(mat)
 for p in me.polygons:p.use_smooth=True
 return ob
beach=surf('01 | exposed shore and lower shelf',72,128,-23,15,-27,27,sand,ground,lambda x,y,d:(x/8,y/8))
col=beach.data.color_attributes.new(name='Tide dampness',type='FLOAT_COLOR',domain='POINT')
for i,v in enumerate(beach.data.vertices):
 x,y,z=v.co;d=shore(y)-x;k=min(1,max(0,(-d+.08+.09*sin(y*1.8))/2.35));k=k*k*(3-2*k);col.data[i].color=(.42+.58*k,.46+.54*k,.49+.51*k,1)
nt=sand.node_tree;al=next(n for n in nt.nodes if n.type=='TEX_IMAGE' and n.image.name.startswith('sand_albedo'));vc=nt.nodes.new('ShaderNodeVertexColor');vc.layer_name=col.name;mx=nt.nodes.new('ShaderNodeMixRGB');mx.blend_type='MULTIPLY';mx.inputs[0].default_value=1;nt.links.new(al.outputs['Color'],mx.inputs[1]);nt.links.new(vc.outputs['Color'],mx.inputs[2]);nt.links.new(mx.outputs[0],sb.inputs['Base Color'])
surf('02 | breakers and run-up',150,200,0,33,-27,27,sea,water,lambda x,y,d:(d/33,(y+27)/54))
# Verified photographic source model adapted into linked low-cost editable shore boulders.
bpy.ops.import_scene.gltf(filepath=str(wd/'upstream'/'boulder.gltf'));master=next(o for o in bpy.context.selected_objects if o.type=='MESH')
# Remove source node transform, centre and normalize to 1 unit across footprint.
me=master.data.copy();me.transform(master.matrix_world)
pts=[v.co.copy() for v in me.vertices];mi=Vector(tuple(min(v[i] for v in pts) for i in range(3)));ma=Vector(tuple(max(v[i] for v in pts) for i in range(3)));span=max(ma.x-mi.x,ma.y-mi.y)
me.transform(Matrix.Scale(1/span,4)@Matrix.Translation(-Vector(((mi.x+ma.x)/2,(mi.y+ma.y)/2,mi.z))))
master.data=me;master.matrix_world.identity();master.matrix_world=Matrix.Identity(4)
bpy.context.view_layer.objects.active=master;mod=master.modifiers.new('Static cluster budget','DECIMATE');mod.ratio=min(1,1700/max(1,len(me.polygons)));bpy.ops.object.modifier_apply(modifier=mod.name)
for im in list(bpy.data.images):
 if 'namaqualand_' in im.name and im.filepath:
  p=Path(bpy.path.abspath(im.filepath));alt=p.with_name(p.stem+'_768.jpg')
  if alt.exists(): im.filepath=str(alt);im.reload()
rockmesh=master.data;rockmesh.name='03 | CC0 scanned boulder - linked instances'
# Distinct silhouette clusters: one near the foot of the tide shelf, two offshore breaks, offshore stones.
clusters=[(-4.1,-5.1,2.7,7),(-8.5,3.0,2.2,8),(-2.7,11,3.80,9),(1.9,9.1,1.35,6),(-4.6,-14,1.6,7),(-12.4,-1.2,1.0,5),(3.5,-9,.85,4)]
placements=[]
for X,Y,scale,n in clusters:
 placements.append((X,Y,scale))
 for _ in range(n):
  ang=random.random()*6.28;r=random.uniform(.4,1.4)*scale;placements.append((X+r*cos(ang),Y+r*sin(ang),scale*random.uniform(.12,.50)))
for i in range(33):
 y=random.uniform(-19,21); d=random.uniform(-4,.7);placements.append((shore(y)-d,y,random.uniform(.05,.19)))
for i,(x,y,k) in enumerate(placements):
 ob=master if i==0 else bpy.data.objects.new('stone',rockmesh)
 if i:s.collection.objects.link(ob)
 ob.name=f'03 | boulder {i+1:02d}'; d=shore(y)-x
 ob.location=(x,y, min(.025,ground(d,y))-.12*k if d>0 else ground(d,y)-.11*k)
 if d>2 and k>1:ob.location.z=-.21*k
 ob.scale=(k*random.uniform(.79,1.21),k*random.uniform(.77,1.12),k*random.uniform(.55,1.21));ob.rotation_euler=(random.uniform(-.45,.49),random.uniform(-.58,.51),random.uniform(0,6.28))
 if d>.5 and k<.25 and ob.location.z<-.35:ob.location.z=-.17*k
world=bpy.data.worlds.new('Cove diffuse sky');s.world=world;world.use_nodes=True
bg=world.node_tree.nodes['Background']
bpy.ops.object.camera_add(location=(8.3,-14.0,15.6));cam=bpy.context.object;cam.name='Camera | intertidal transect';cam.rotation_euler=(Vector((-2.7,1.9,.12))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.lens=44;s.camera=cam
bpy.ops.object.light_add(type='SUN');sun=bpy.context.object;sun.name='Time of day'
def lighting(which):
 if which=='day':
  sun.data.energy=3.15;sun.data.color=(1,.88,.72);sun.data.angle=math.radians(9);sun.rotation_euler=Vector((.69,-.35,-.76)).to_track_quat('-Z','Y').to_euler();bg.inputs[0].default_value=(.58,.76,.89,1);bg.inputs[1].default_value=.48
 else:
  sun.data.energy=2.05;sun.data.color=(1,.57,.30);sun.data.angle=math.radians(6);sun.rotation_euler=Vector((.62,.74,-.28)).to_track_quat('-Z','Y').to_euler();bg.inputs[0].default_value=(.44,.58,.81,1);bg.inputs[1].default_value=.42
s.render.engine='CYCLES';s.cycles.samples=24;s.cycles.use_denoising=False;s.cycles.max_bounces=3;s.render.resolution_x=960;s.render.resolution_y=630;s.render.resolution_percentage=100;s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=95;s.view_settings.view_transform='AgX'
lighting('day');bpy.ops.file.pack_all()
# Remove unused imported and intermediate datablocks before serialising the workfile.
for i in range(3):bpy.ops.outliner.orphans_purge(do_local_ids=True,do_linked_ids=True,do_recursive=True)
for im in bpy.data.images:
 if im.packed_file:im.filepath='//packed/'+Path(im.filepath).name
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(dst/'Intertidal.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(dst/'Intertidal.glb'),export_format='GLB',export_texcoords=True,export_normals=True,export_yup=True,export_cameras=False,export_lights=False,export_animations=False)
for tag in ('day','evening'):
 lighting(tag);s.render.filepath=str(dst/(tag+'.jpg'));bpy.ops.render.render(write_still=True)
