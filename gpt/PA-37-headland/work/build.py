import bpy,math,random,json
from math import sin,cos,pi,exp,sqrt,atan2
from pathlib import Path
from mathutils import Vector,Matrix,noise
from mathutils.kdtree import KDTree
w=Path(__file__).resolve().parent;out=w.parent;root=out.parent
bpy.ops.wm.read_factory_settings(use_empty=True);s=bpy.context.scene;s.name='Northglass Cape | shoreline study'
world_src=root/'PA-1231-sky'/'pack'/'Stillwater-SkyRig.blend'
with bpy.data.libraries.load(str(world_src),link=False) as (a,b):b.worlds=[n for n in a.worlds if n in ('01-Daybreaks','02-Overcast')]
for o in bpy.data.worlds:o.use_fake_user=True
s.world=bpy.data.worlds['01-Daybreaks']
random.seed(37)
def mesh(name,vs,fs,material,uvfunc=None):
 m=bpy.data.meshes.new(name);m.from_pydata(vs,[],fs);m.update();o=bpy.data.objects.new(name,m);s.collection.objects.link(o);o.data.materials.append(material)
 if uvfunc:
  uv=m.uv_layers.new()
  for loop in m.loops:uv.data[loop.index].uv=uvfunc(vs[loop.vertex_index])
 for p in m.polygons:p.use_smooth=True
 return o
def mat_tex(name,albedo,norm,roughmap=None,rough=.8,nstr=.55):
 m=bpy.data.materials.new(name);m.use_nodes=True;nt=m.node_tree;bs=nt.nodes.get('Principled BSDF');bs.inputs['Roughness'].default_value=rough
 def image(n,non=False):
  i=nt.nodes.new('ShaderNodeTexImage');i.image=bpy.data.images.load(str(n),check_existing=True)
  if non:i.image.colorspace_settings.name='Non-Color'
  return i
 a=image(albedo);nt.links.new(a.outputs['Color'],bs.inputs['Base Color'])
 if norm:
  nor=image(norm,True);nn=nt.nodes.new('ShaderNodeNormalMap');nn.inputs['Strength'].default_value=nstr;nt.links.new(nor.outputs['Color'],nn.inputs['Color']);nt.links.new(nn.outputs['Normal'],bs.inputs['Normal'])
 if roughmap:
  r=image(roughmap,True);nt.links.new(r.outputs['Color'],bs.inputs['Roughness'])
 return m
a=w/'assets'/'rocky_terrain_02';ground=mat_tex('Headland top | rocky turf',a/'Diffuse.jpg',a/'nor_gl.jpg',a/'Rough.jpg',rough=.88,nstr=.5)
shore_pts=[];records=[]
def variant(asset,name,cx,cy,R,arc,rot,height,phase,budget):
 bpy.ops.import_scene.gltf(filepath=str(w/'assets'/asset/(asset+'.gltf')))
 ob=next(o for o in bpy.context.selected_objects if o.type=='MESH');data=ob.data;data.transform(ob.matrix_world);ob.matrix_world=Matrix.Identity(4)
 before=len(data.polygons);r0=min(v.co.x for v in data.vertices);r1=max(v.co.x for v in data.vertices);mid=(r1+r0)/2;half=(r1-r0)/2
 # Bend existing cliff photographs into a fictional cape; uneven top preserves a broken silhouette without exposing scan back.
 for v in data.vertices:
  x,y,z=v.co;t=(x-mid)/half*arc;aa=t+rot
  rr=R-y+.62*sin(4.8*t+phase)+.41*sin(11.2*t+phase*.7)
  fac=height*(.94+.16*sin(3.3*t+phase)+.11*sin(7.7*t-.56)+.06*sin(15*t+1.0));zz=z*fac-.24
  v.co=(cx+rr*sin(aa),cy-rr*cos(aa),zz)
  if (-.48 < zz < .62) and v.index%7==0:shore_pts.append((v.co.x,v.co.y,0))
 ob.name=name;data.name=name+' mesh'
 bpy.context.view_layer.objects.active=ob;mod=ob.modifiers.new('Retain silhouette / static budget','DECIMATE');mod.ratio=min(1,budget/before);bpy.ops.object.modifier_apply(modifier=mod.name)
 for p in ob.data.polygons:p.use_smooth=True
 records.append({'asset':asset,'before_triangles':before,'after_faces':len(ob.data.polygons),'dimensions':[round(x,3) for x in ob.dimensions]})
 # Irregular filled slope behind cliff: stepped radial skirt deliberately inside original photograph, crest varies with azimuth.
 N=136;M=39;vs=[(cx,cy,10.4*height)];faces=[]
 for j in range(1,M+1):
  u=j/M
  for i in range(N):
   ang=2*pi*i/N+rot;t=atan2(sin(ang-rot),cos(ang-rot))
   rad=(R-2.3)*(1+.055*sin(5*t+phase)+.034*sin(12*t-.5)+.026*sin(17*t+1));x=cx+u*rad*sin(ang);y=cy-u*rad*cos(ang)
   ztop=(9.0+.8*sin(3.0*t+phase)+.65*sin(6.6*t-.5)+.42*sin(13*t+1))*height
   # Low inside rim meets the sculpted cliff, inland ridge rises irregularly, skirt falls just behind the scan.
   f=(.62+.38*exp(-((u-.78)/.45)**2))
   ridge=height*(3.0*exp(-((u-.30)/.42)**2)+1.9*sin(2.6*t+.3)*u*(1-u))
   rim=(6.95+.65*sin(4*t+.5)+.6*sin(10*t))*height
   z=(ztop*f+ridge)*(1-u**6)+rim*u**6
   z+=height*.27*noise.fractal(Vector((.24*x,.24*y,phase)),.9,2,4)*u
   if j==M:z=-.48
   vs.append((x,y,z))
 def idx(j,i):return 1+(j-1)*N+i%N
 for i in range(N):faces.append((0,idx(1,i),idx(1,i+1)))
 for j in range(1,M):
  for i in range(N):faces.append((idx(j,i),idx(j+1,i),idx(j+1,i+1),idx(j,i+1)))
 return ob,mesh(name+' | backfill ridge',vs,faces,ground,lambda v:(v[0]/6.5,v[1]/6.5))
main,mainfill=variant('coastal_cliff_01','Northglass | curved geological scarp',8,25,29,1.38,.17,1.15,1.2,68000)
# Smaller differently oriented outcrop behind main, not a duplicate scan.
side,sidefill=variant('coastal_cliff_02','West Reed | detached cliff point',-39,60,16,1.44,-.24,.86,3.4,48000)
# Broad inland headland ridge behind the shoreline. Separate sculpted piece, no location reference.
def ridge(name,cx,cy,rx,ry,zmax,seed):
 N=120;M=28;vs=[(cx,cy,zmax)];faces=[]
 for j in range(1,M+1):
  u=j/M
  for i in range(N):
   t=2*pi*i/N;r=1+.085*sin(3*t+seed)+.07*sin(6*t-.7)+.045*sin(13*t+seed);x=cx+rx*u*r*cos(t);y=cy+ry*u*r*sin(t)
   z=zmax*(1-u*u)**.70+.7*sin(t*5+u*7+seed)*u*(1-u)+.42*noise.fractal(Vector((x*.13,y*.13,seed)),.95,2,4)*(1-u)+(-1.5)*u**4
   vs.append((x,y,z))
 def ix(j,i):return 1+(j-1)*N+i%N
 for i in range(N):faces.append((0,ix(1,i),ix(1,i+1)))
 for j in range(1,M):
  for i in range(N):faces.append((ix(j,i),ix(j+1,i),ix(j+1,i+1),ix(j,i+1)))
 return mesh(name,vs,faces,ground,lambda v:(v[0]/7,v[1]/7))
ridge('Ragged back ridge',12,40,31,29,14.3,3.2)
ridge('Western tapered upland',-40,71,16.5,19.3,8.9,.8)
# Shoreline-inspired water colour; static artistic composition only.
sea=bpy.data.materials.new('Rainbreak sea | depth-colour artwork');sea.use_nodes=True;nt=sea.node_tree;bs=nt.nodes.get('Principled BSDF');bs.inputs['Roughness'].default_value=.24;bs.inputs['IOR'].default_value=1.333
vc=nt.nodes.new('ShaderNodeVertexColor');vc.layer_name='Tint';nt.links.new(vc.outputs['Color'],bs.inputs['Base Color'])
tn=nt.nodes.new('ShaderNodeTexImage');tn.image=bpy.data.images.load(str(w/'ripples.jpg'));tn.image.colorspace_settings.name='Non-Color';nm=nt.nodes.new('ShaderNodeNormalMap');nm.inputs['Strength'].default_value=.65;nt.links.new(tn.outputs['Color'],nm.inputs['Color']);nt.links.new(nm.outputs['Normal'],bs.inputs['Normal'])
kd=KDTree(len(shore_pts))
for i,p in enumerate(shore_pts):kd.insert(p,i)
kd.balance()
xgrid=sorted(set([float(-90+i) for i in range(181)]+[-135,-200,-320,-540,-900,135,200,320,540,900]))
ygrid=sorted(set([float(-80+i) for i in range(201)]+[-130,-210,-350,-600,-1000,170,230,350,600,1000]))
vv=[];col=[];faces=[];nx=len(xgrid);ny=len(ygrid)
def smooth(a,b,v):
 t=min(1,max(0,(v-a)/(b-a)));return t*t*(3-2*t)
for y in ygrid:
 for x in xgrid:
  _,_,d=kd.find((x,y,0));nn=noise.noise_vector(Vector((x*.11,y*.11,.37)));near=exp(-d/12)
  # Asymmetrical cyan shelf, very thin foam at selected cliff-foot patches.
  foam=(exp(-(d/1.16)**2)*(.30+.52*smooth(-.20,.5,nn.x+.4*sin(x*1.1+y*.9))))*.85
  deep=(.013,.077,.110);shoal=(.043,.235,.199);c=[deep[i]*(1-near)+shoal[i]*near for i in range(3)]
  q=foam*(.75+.25*sin(x*.91+y*.46));c=[v*(1-q)+([.66,.76,.71][i])*q for i,v in enumerate(c)]
  # Distant calm undulation and fine texture mapped separately.
  amp=(.014+.028*smooth(0,10,d))
  z=amp*(sin(.75*x+.32*y)+.50*sin(.42*x-.64*y)+.26*sin(1.18*x+.63*y))
  vv.append((x,y,z));col.append((*c,1))
for j in range(ny-1):
 for i in range(nx-1):
  a=j*nx+i;faces.append((a,a+1,a+nx+1,a+nx))
water=mesh('Sea | static irregular coastal coloration',vv,faces,sea,lambda v:(v[0]/7.5,v[1]/7.5))
layer=water.data.color_attributes.new(name='Tint',type='FLOAT_COLOR',domain='POINT')
for i,c in enumerate(col):layer.data[i].color=c
# Reframe toward front and keep backs and bounding edges out of view.
camd=bpy.data.cameras.new('Cape composition');cam=bpy.data.objects.new('Camera | from water level ridge',camd);s.collection.objects.link(cam);s.camera=cam
cam.location=(25,-60,16.5);cam.rotation_euler=(Vector((-4,26,7.8))-cam.location).to_track_quat('-Z','Y').to_euler();camd.lens=39;camd.clip_end=2200
s.render.engine='CYCLES';s.cycles.samples=10;s.cycles.use_denoising=False;s.cycles.max_bounces=3;s.cycles.adaptive_threshold=.15;s.render.resolution_x=950;s.render.resolution_y=620;s.render.resolution_percentage=100;s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=94;s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast'
for i in range(2):bpy.ops.outliner.orphans_purge(do_local_ids=True,do_linked_ids=True,do_recursive=True)
bpy.ops.file.pack_all();bpy.context.preferences.filepaths.save_version=0
(out/'mesh-record.json').write_text(json.dumps(records,indent=2))
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Northglass-Cape.blend'),compress=True)
s.render.resolution_percentage=58;s.render.filepath=str(w/'preview.jpg');bpy.ops.render.render(write_still=True)
