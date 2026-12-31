import bpy,numpy as np,math,random,json
from pathlib import Path
from mathutils import Vector
from math import sin,cos,pi
w=Path(__file__).resolve().parent;out=w.parent;root=out.parent
bpy.ops.wm.read_factory_settings(use_empty=True);s=bpy.context.scene;s.name='Slate Needle | fictional winter mountain painting'
prev=root/'PA-51-autumn-slope'/'Amber-Path-final.blend'
with bpy.data.libraries.load(str(prev),link=False) as (a,b):b.worlds=[n for n in a.worlds if n in ('01-Daybreaks','02-Overcast')]
for ww in bpy.data.worlds:ww.use_fake_user=True
s.world=bpy.data.worlds['01-Daybreaks']
# Terrain geometry has no geospatial data or target functionality, only an artist-sculpted relief.
def newmesh(name,vs,fs,uv=None):
 m=bpy.data.meshes.new(name);m.from_pydata(vs,[],fs);m.update();ob=bpy.data.objects.new(name,m);s.collection.objects.link(ob)
 if uv is not None:
  u=m.uv_layers.new(name='Scenic UV')
  pp=np.zeros((len(m.loops),2),dtype='float32');l=np.empty(len(m.loops),dtype='int32');m.loops.foreach_get('vertex_index',l);pp[:]=uv[l];u.data.foreach_set('uv',pp.ravel())
 for p in m.polygons:p.use_smooth=True
 return ob
def attr(m,name,d):
 a=m.color_attributes.new(name=name,type='FLOAT_COLOR',domain='POINT')
 cc=np.ones((len(m.vertices),4),dtype='float32');cc[:,:3]=d.reshape(-1,1);a.data.foreach_set('color',cc.ravel());return a
def material(name,rockid,rockscale,snowscale,mt_tint=.0,detail_mask=True,stone=False):
 mat=bpy.data.materials.new(name);mat.use_nodes=True;ns=mat.node_tree.nodes;lk=mat.node_tree.links;bs=ns.get('Principled BSDF')
 geo=ns.new('ShaderNodeNewGeometry')
 def mathnode(op,a,b):
  n=ns.new('ShaderNodeMath');n.operation=op
  for i,v in enumerate((a,b)):
   if isinstance(v,(float,int)):n.inputs[i].default_value=v
   else:lk.new(v,n.inputs[i])
  return n.outputs[0]
 def uv(scale):
  vec=ns.new('ShaderNodeVectorMath');vec.operation='SCALE';vec.inputs['Scale'].default_value=1/scale
  lk.new(geo.outputs['Position'],vec.inputs[0]);return vec.outputs[0]
 def tex(asset,typ,coords,non=False):
  im=bpy.data.images.load(str(w/'assets'/asset/('local-'+typ+'.jpg')),check_existing=True)
  if non:im.colorspace_settings.name='Non-Color'
  n=ns.new('ShaderNodeTexImage');n.image=im;n.projection='BOX';n.projection_blend=.23
  lk.new(coords,n.inputs['Vector']);return n.outputs['Color']
 def mix(mask,a,b):
  n=ns.new('ShaderNodeMixRGB');lk.new(mask,n.inputs[0]);lk.new(a,n.inputs[1]);lk.new(b,n.inputs[2]);return n.outputs[0]
 def rgbmix(mode,f,a,b):
  n=ns.new('ShaderNodeMixRGB');n.blend_type=mode;n.inputs[0].default_value=f
  lk.new(a,n.inputs[1]);n.inputs[2].default_value=b
  return n.outputs[0]
 def noise(scale,detail):
  n=ns.new('ShaderNodeTexNoise');n.inputs['Scale'].default_value=scale;n.inputs['Detail'].default_value=detail;n.inputs['Roughness'].default_value=.72
  lk.new(geo.outputs['Position'],n.inputs['Vector']);return n.outputs['Fac']
 cr=uv(rockscale);cs=uv(snowscale)
 if stone:
  normal=ns.new('ShaderNodeSeparateXYZ');lk.new(geo.outputs['Normal'],normal.inputs[0])
  signal=mathnode('ADD',normal.outputs['Z'],mathnode('MULTIPLY',mathnode('SUBTRACT',noise(3.2,4),.5),.9))
  white=ns.new('ShaderNodeMapRange');white.inputs['From Min'].default_value=.50;white.inputs['From Max'].default_value=.82;white.clamp=True;lk.new(signal,white.inputs['Value']);mask=white.outputs['Result']
 else:
  vertex=ns.new('ShaderNodeVertexColor');vertex.layer_name='Snow mantle'
  signal=mathnode('ADD',vertex.outputs['Color'],mathnode('MULTIPLY',mathnode('SUBTRACT',noise(.5 if rockscale>3 else 2.7,3),.5),.25))
  v=ns.new('ShaderNodeMapRange');v.inputs['From Min'].default_value=.17;v.inputs['From Max'].default_value=.86;v.clamp=True;lk.new(signal,v.inputs['Value']);mask=v.outputs['Result']
 rock=tex(rockid,'Diffuse',cr)
 sat=ns.new('ShaderNodeHueSaturation');sat.inputs['Saturation'].default_value=.22;sat.inputs['Value'].default_value=.40 if rockscale>3 else .59;lk.new(rock,sat.inputs['Color']);rock=sat.outputs[0]
 rock=rgbmix('MULTIPLY',.57,rock,(.85,.94,1.07,1))
 if rockscale>3:
  second=tex('rocks_ground_02','Diffuse',uv(rockscale*1.53));n=ns.new('ShaderNodeHueSaturation');n.inputs['Saturation'].default_value=.18;n.inputs['Value'].default_value=.40;lk.new(second,n.inputs['Color']);rock=mix(noise(.031,4),rock,n.outputs[0])
 snow=tex('snow_02','Diffuse',cs)
 snc=ns.new('ShaderNodeHueSaturation');snc.inputs['Saturation'].default_value=.55;snc.inputs['Value'].default_value=1.48;lk.new(snow,snc.inputs['Color']);snow=rgbmix('MULTIPLY',.31,snc.outputs[0],(.91,.97,1.04,1))
 color=mix(mask,rock,snow)
 if rockscale<=3 and not stone:
  # Real patchy winter scan is blended in the original artistic mask transition only.
  transition=mathnode('MULTIPLY',mathnode('MULTIPLY',mask,mathnode('SUBTRACT',1,mask)),1.35)
  field=tex('snow_field_aerial','Diffuse',uv(3.15))
  color=mix(transition,color,field)
 if not stone:
  tone=ns.new('ShaderNodeVertexColor');tone.layer_name='Rock and snow tone'
  nt=ns.new('ShaderNodeMixRGB');nt.blend_type='MULTIPLY';nt.inputs[0].default_value=.76;lk.new(color,nt.inputs[1]);lk.new(tone.outputs['Color'],nt.inputs[2]);color=nt.outputs[0]
 if mt_tint:
  # Deliberate cool painterly distant wash; not a real atmosphere model.
  pos=ns.new('ShaderNodeSeparateXYZ');lk.new(geo.outputs['Position'],pos.inputs[0]);rr=ns.new('ShaderNodeMapRange');rr.inputs['From Min'].default_value=150;rr.inputs['From Max'].default_value=520;rr.inputs['To Min'].default_value=mt_tint*.05;rr.inputs['To Max'].default_value=mt_tint;rr.clamp=True;lk.new(pos.outputs['Y'],rr.inputs['Value']);d=ns.new('ShaderNodeMixRGB');lk.new(rr.outputs['Result'],d.inputs[0]);lk.new(color,d.inputs[1]);d.inputs[2].default_value=(.32,.42,.54,1);color=d.outputs[0]
 lk.new(color,bs.inputs['Base Color'])
 rn=tex(rockid,'Rough',cr,True);sn=tex('snow_02','Rough',cs,True);rough=mix(mask,rn,sn)
 lk.new(rough,bs.inputs['Roughness'])
 rn=tex(rockid,'nor_gl',cr,True);sn=tex('snow_02','nor_gl',cs,True)
 normal=mix(mask,rn,sn);nm=ns.new('ShaderNodeNormalMap');nm.inputs['Strength'].default_value=.34 if rockscale>3 else .50;lk.new(normal,nm.inputs['Color']);lk.new(nm.outputs['Normal'],bs.inputs['Normal'])
 bs.inputs['Metallic'].default_value=0;bs.inputs['Specular IOR Level'].default_value=.28
 return mat
configs=[('far','Frosted distant silhouettes | airy blue-grey',29,17,.34,'aerial_rocks_02'),('main','Slate ridges | snow over broken rock',34,19,.11,'aerial_rocks_02'),('near','Near scree and granular snow bank',2.7,2.4,0,'rocks_ground_02')]
data={}
for tag,mname,rs,ss,tint,rid in configs:
 g=np.load(w/(tag+'.npz'));x,y,z,snow,tone=(g[k] for k in ('x','y','Z','snow','tone'))
 nx=len(x);ny=len(y);xx,yy=np.meshgrid(x,y)
 # small geometric relief from the hand-shaped snow blanket (not weather simulation).
 pz=z+snow*(.085 if tag=='near' else .32 if tag=='main' else .18)
 vs=np.stack([xx,yy,pz],axis=-1).reshape(-1,3)
 fs=[(j*nx+i,j*nx+i+1,(j+1)*nx+i+1,(j+1)*nx+i) for j in range(ny-1) for i in range(nx-1)]
 uv=np.stack([(xx-x[0])/(x[-1]-x[0]),(yy-y[0])/(y[-1]-y[0])],axis=-1).reshape(-1,2)
 ob=newmesh({'far':'Distant folded mountain silhouettes','main':'Slate Needle | principal carved ridge face','near':'Granular foreground snow bank'}[tag],vs.tolist(),fs,uv)
 attr(ob.data,'Snow mantle',snow);attr(ob.data,'Rock and snow tone',tone)
 mat=material(mname,rid,rs,ss,tint);ob.data.materials.append(mat);data[tag]=(ob,g)
# Add existing CC0 actual rock-scan geometry. Reuse same local license from the older scene and change only art surface.
rnames=['medium.002','mesh1-geometry.001','modelShape.001','modelShape.004','modelShape.006','modelShape.007']
with bpy.data.libraries.load(str(prev),link=False) as (a,b):b.meshes=[n for n in a.meshes if n in rnames]
stone=material('Scanned scree | dusted irregular tops','aerial_rocks_02',2.4,1.2,0,stone=True)
rockmeshes=[]
for m in b.meshes:
 m=m.copy();m.name='Reused author rock scan '+m.name;m.materials.clear();m.materials.append(stone);rockmeshes.append(m)
assert len(rockmeshes)==6
co=bpy.data.collections.new('Frosted author scanned boulders');s.collection.children.link(co)
g=data['near'][1];xx=g['x'];yy=g['y'];zz=g['Z']+.085*g['snow']
def nearz(x,y):
 i=np.clip((x-xx[0])/(xx[-1]-xx[0])*(len(xx)-1),0,len(xx)-1);j=np.clip((y-yy[0])/(yy[-1]-yy[0])*(len(yy)-1),0,len(yy)-1)
 i0=int(i);j0=int(j);i1=min(i0+1,len(xx)-1);j1=min(j0+1,len(yy)-1);a=i-i0;b=j-j0
 return float(zz[j0,i0]*(1-a)*(1-b)+zz[j0,i1]*a*(1-b)+zz[j1,i0]*(1-a)*b+zz[j1,i1]*a*b)
R=random.Random(611)
fixed=[(-17,-30,5.1),(-12,-30,2.5),(-2,-23,2.8),(12,-27,3.7),(19,-16,3.5),(3,-6,1.7),(-25,-13,3.9),(-29,6,4.5),(23,5,3.8),(-2,-34,1.9),(1,-37,1.12),(-5,-36,.8),(9,-30,1.4),(-9,-29,1.2)]
place=fixed+[(R.uniform(-30,33),R.uniform(-35,47),R.uniform(.35,2.25)) for _ in range(48)]
for i,(x,y,k) in enumerate(place):
 o=bpy.data.objects.new('Snow-dusted loose rock %02d'%(i+1),R.choice(rockmeshes));co.objects.link(o);o.location=(x,y,nearz(x,y)-.16*k);o.rotation_euler=(R.uniform(-.15,.16),R.uniform(-.28,.28),R.uniform(0,2*pi));o.scale=(k,k*R.uniform(.8,1.4),k*R.uniform(.65,1.10))
# Set visual winter illumination and cold shadows. Reused CC0 HDR only.
sun_data=bpy.data.lights.new('Low winter light artistic','SUN');sun_data.energy=1.65;sun_data.angle=math.radians(9);sun_data.color=(1.0,.94,.84)
sun=bpy.data.objects.new('Low winter light artistic',sun_data);s.collection.objects.link(sun)
sun.rotation_euler=Vector((.55,.58,-.55)).to_track_quat('-Z','Y').to_euler()
camd=bpy.data.cameras.new('Mountain scenic lens');cam=bpy.data.objects.new('Camera | mountain scenic frame',camd);s.collection.objects.link(cam);s.camera=cam
cam.location=(-7.5,-47,nearz(-7.5,-47)+4.4);cam.rotation_euler=(Vector((10,268,70))-cam.location).to_track_quat('-Z','Y').to_euler();camd.lens=22.5;camd.clip_end=3000
s.render.engine='CYCLES';s.cycles.samples=14;s.cycles.use_denoising=False;s.cycles.max_bounces=4;s.cycles.adaptive_threshold=.13;s.cycles.seed=61;s.cycles.use_animated_seed=False;s.render.resolution_x=1280;s.render.resolution_y=760;s.render.resolution_percentage=100;s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=95;s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast';s.view_settings.exposure=.05
bpy.ops.outliner.orphans_purge(do_local_ids=True,do_linked_ids=True,do_recursive=True)
for img in bpy.data.images:
 if img.type=='IMAGE' and img.packed_file:img.filepath='//packed/'+Path(img.filepath).name
bpy.ops.file.pack_all();bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Slate-Needle.blend'),compress=True)
s.render.resolution_percentage=56;s.render.filepath=str(w/'preview.jpg');bpy.ops.render.render(write_still=True)
