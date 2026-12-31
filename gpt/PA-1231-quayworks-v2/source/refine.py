"""PA54-v2: revise only two existing meshes + their own materials; static civilian art, no hydrology/geodata."""
from pathlib import Path
from mathutils import Vector,noise
import bpy,sys,math,json,hashlib
from math import sin,cos,pi,exp
P=Path(__file__).resolve().parent.parent;root=P.parent
old=root/'PA-1231-quayworks/Blue-Kiln-Quayside.blend';hillsrc=root/'PA-1231-hillside-v2/out/Hillside-v2.blend'
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
assert sha(old)=='9195a18276d3a6387f6d3fce94b339ed508ffcf7c304d687be4ec673f69cf3a0'
bpy.ops.wm.open_mainfile(filepath=str(old));bpy.context.preferences.filepaths.save_version=0;s=bpy.context.scene
hill=next(o for o in s.objects if o.name.startswith('Distant layered hillside visual'));sea=s.objects['One continuous visual water surface'];old_hill=hill.data;old_sea=sea.data
def triangles(m):m.calc_loop_triangles();return len(m.loop_triangles)
before={'hill_triangles':triangles(old_hill),'water_triangles':triangles(old_sea),'hill_name':hill.name,'sea_name':sea.name,'source_scene':sha(old),'source_hillside':sha(hillsrc)}
# Reuse verified original packed PA9-v2 material and grain. PA9's authored rock props / site etc not imported.
with bpy.data.libraries.load(str(hillsrc),link=False) as (src,dst):dst.materials=['Peaks | silvery gullies']
hm=bpy.data.materials['Peaks | silvery gullies'];hm.name='PA54-v2 | reused PA9-v2 mineral grain with new tint terrain'
grain=next(n.image for n in hm.node_tree.nodes if n.type=='TEX_IMAGE');grain_hash=hashlib.sha256(grain.packed_file.data).hexdigest();assert grain.packed_file
# Authored continuous terrain field: irregular crest points with varied saddles, broad branches, rough shoulder cuts and separate depth.
def clamp(x):return max(0,min(1,x))
def ease(a,b,x):t=clamp((x-a)/(b-a));return t*t*(3-2*t)
def mix(a,b,t):return tuple(x+(y-x)*t for x,y in zip(a,b))
def n(x,y,k):return noise.noise(Vector((x,y,k)),noise_basis='PERLIN_ORIGINAL')
def prof(points,x):
 if x<=points[0][0]:return points[0][1]
 if x>=points[-1][0]:return points[-1][1]
 i=next((i for i in range(len(points)-1) if points[i][0]<=x<points[i+1][0]),len(points)-2)
 p0,p1,p2,p3=[points[j] for j in (max(0,i-1),i,i+1,min(len(points)-1,i+2))];d=p2[0]-p1[0];t=(x-p1[0])/d
 m1=.50*(p2[1]-p0[1])/(p2[0]-p0[0])*d;m2=.50*(p3[1]-p1[1])/(p3[0]-p1[0])*d
 return (2*t**3-3*t*t+1)*p1[1]+(t**3-2*t*t+t)*m1+(-2*t**3+3*t*t)*p2[1]+(t**3-t*t)*m2
near=[(-280,6),(-138,11),(-115,11),(-96,21),(-78,19),(-66,28),(-57,25),(-49,19),(-38,17),(-22,9),(-10,15),(0,17),(12,23),(22,20),(36,27),(46,25),(52,19),(65,16),(75,21),(91,28),(100,25),(123,18),(155,11),(280,7)]
far=[(-280,15),(-190,28),(-134,23),(-116,31),(-93,34),(-79,31),(-66,37),(-58,33),(-46,40),(-38,37),(-25,41),(-18,37),(-7,31),(4,29),(14,36),(26,40),(34,35),(42,39),(49,32),(62,28),(71,35),(86,39),(99,36),(107,31),(118,28),(137,23),(280,14)]
footh=[(-280,1),(-140,5),(-100,8),(-82,9),(-67,6),(-53,10),(-38,6),(-18,7),(-4,9),(12,8),(23,10),(36,6),(50,8),(66,11),(89,7),(115,8),(150,5),(280,2)]
def ridge_value(points,x,y,cy,w,offset):
 center=cy+6.0*sin(x*.038+offset)+4.6*n(x*.034,offset,.42)
 # asymmetric cross-ridge profile with pronounced but softened shoulders.
 v=(y-center)/(w*(.83 if y<center else 1.12))
 envelope=exp(-abs(v)**1.65)
 branch=n(x*.057+1.4*n(x*.025,y*.022,offset),y*.037,offset+1.)
 ribs=(3.35*n(x*.113,y*.063,offset+9)+1.25*n(x*.23,y*.132,offset+11)+.55*n(x*.52,y*.31,offset+14))
 gully=(1-ease(.03,.28,abs(branch)))*3.3*ease(.05,.53,envelope)*(1-.66*ease(.72,1,envelope))
 roughcrest=(1.10*n(x*.25,offset,.23)+.50*n(x*.52,offset,.56))*ease(.45,.92,envelope)
 return max(0,(prof(points,x)+ribs+roughcrest)*envelope-gully),gully
def h(x,y):
 fade=ease(48.0,61.0,y)
 if fade<=0:return .005
 a,ga=ridge_value(footh,x,y,67,23,8.0)
 b,gb=ridge_value(near,x,y,97,31,14.1)
 c,gc=ridge_value(far,x,y,171,48,19.8)
 # smoothly blend neighboring mountain masses, no overlapping strips or disconnected ridge edge.
 u=max(a,b,c)+.16*(a+b+c-max(a,b,c))
 fine=1.0*n(x*.24,y*.19,22.7)+.50*n(x*.51,y*.43,4.6)
 return .005+fade*max(0,u+fine*ease(.5,7,u))
# Preserve prior terrain footprint, finely sample visually relevant central ridge and farther coarse fringes.
X=[-280+i*2 for i in range(281)]
Y=[28+i*2.0 for i in range(176)]+[379] # same old 28..379 exactly enough; extend far tail not visible
Y[-1]=379
v=[];colors=[]
for y in Y:
 for x in X:v.append((x,y,h(x,y)))
for j,y in enumerate(Y):
 for i,x in enumerate(X):
  k=j*len(X)+i;z=v[k][2]
  left=v[j*len(X)+max(0,i-1)][2];right=v[j*len(X)+min(len(X)-1,i+1)][2]
  down=v[max(0,j-1)*len(X)+i][2];up=v[min(len(Y)-1,j+1)*len(X)+i][2]
  slope=math.sqrt(((right-left)/4.0)**2+((up-down)/4.0)**2)
  b=clamp(.47+.48*n(x*.035,y*.037,14.7)+.32*n(x*.13,y*.11,8.2)+.16*n(x*.31,y*.27,26.6))
  meadow=mix((.035,.081,.024),(.148,.192,.083),b)
  # weathered rock and ochre/heath patches exposed on steeper shoulders
  fleck=.5+.5*n(x*.27+1.7*n(x*.06,y*.06,6.8),y*.17,8.1)
  heather=mix((.116,.123,.059),(.195,.171,.088),fleck)
  green=mix(meadow,heather,.48*ease(.30,.82,n(x*.069,y*.051,9.2)*.6+.52))
  shale=ease(.21,.75,slope)*(.50+.50*ease(.27,.77,fleck))*ease(5.5,13.5,z)
  stratum=.54+.46*sin(z*1.15+.09*x+.12*y+1.9*n(x*.041,y*.056,3.8))
  rock=mix((.117,.123,.105),(.29,.265,.215),stratum)
  col=mix(green,rock,shale*.87)
  # Artistic depth coloration, not meteorology; hide no original buildings and keep lower tree line green.
  dist=ease(100,180,y);col=mix(col,(.14,.208,.244),.43*dist);colors.append((*col,1))
f=[]
for j in range(len(Y)-1):
 for i in range(len(X)-1):
  k=j*len(X)+i
  # triangulated, alternating orientation removes long smooth regular grid directional bias.
  f.extend(((k,k+1,k+len(X)),(k+1,k+len(X)+1,k+len(X))) if (i+j)%2 else ((k,k+1,k+len(X)+1),(k,k+len(X)+1,k+len(X))))
mesh=bpy.data.meshes.new('PA54-v2 continuous ridges | editable');mesh.from_pydata(v,[],f);mesh.update();hill.data=mesh;mesh.materials.append(hm)
a=mesh.color_attributes.new(name='Tint',type='BYTE_COLOR',domain='POINT')
for rec,col in zip(a.data,colors):rec.color=col
mesh.color_attributes.active_color=a
uv=mesh.uv_layers.new(name='Mineral grain')
for l in mesh.loops:
 x,y,z=mesh.vertices[l.vertex_index].co;uv.data[l.index].uv=(x/7.7+.133*y/7.7,(y+.27*z)/7.7)
for p in mesh.polygons:p.use_smooth=True
# Adjust reused material bump slightly, preserve packed grain source bytes and vertex tint association.
hm.node_tree.nodes.get('Color Attribute').layer_name='Tint'
hm.node_tree.nodes.get('Bump').inputs['Strength'].default_value=.26;hm.node_tree.nodes.get('Bump').inputs['Distance'].default_value=.04
# Replace water plane with sculpted organic surface. Shape is static decorative displacement, no water/tide simulation.
wm=old_sea.materials[0]
# Camera-visible section receives the densest editable grid; outer same footprint coarse enough not inflate scene.
xx=[-170+i*5 for i in range(18)]+[-80+i*.68 for i in range(236)]+[85+i*5 for i in range(18)]
xx=sorted(set(round(x,5) for x in xx));xx[-1]=170
yy=[-155+i*5.0 for i in range(16)]+[-75+i*.43 for i in range(153)]+[-9.48]
yy=sorted(set(round(y,5) for y in yy if y<=-9.48));yy[-1]=-9.48
sv=[];sf=[]
for j,y in enumerate(yy):
 for i,x in enumerate(xx):
  # broad irregular patches of elongated, not aligned fine ripples. Edges remain level exactly.
  edge=ease(-170,-126,x)*(1-ease(119,170,x))*ease(-155,-109,y)*(1-ease(-12.5,-9.48,y))
  warp=n(x*.082,y*.065,9.8);warp2=n(x*.045,y*.057,14.6)
  wide=n(x*.115+warp*.43,y*.37+warp2*.37,23.2)
  med=n(x*.23+warp*.55,y*.86+warp2*.68,11.9)
  fine=n(x*.49+warp*.25,y*1.47+warp2*.26,5.7)
  # tiny displacements only, not physical parameters. Unique mapping over single field.
  z=-.71+edge*(.085*wide+.030*med+.010*fine)
  sv.append((x,y,z))
for j in range(len(yy)-1):
 for i in range(len(xx)-1):
  k=j*len(xx)+i;sf.append((k,k+1,k+len(xx)+1,k+len(xx)))
sm=bpy.data.meshes.new('PA54-v2 water art relief | editable');sm.from_pydata(sv,[],sf);sm.update();sea.data=sm;sm.materials.append(wm)
uv=sm.uv_layers.new(name='PA37 exact source art / single visible-domain fit')
for l in sm.loops:
 x,y,z=sm.vertices[l.vertex_index].co
 # prior artwork detail center maps onto actual broad view strip. Keep one unique sampling domain.
 uv.data[l.index].uv=((x*1.58+28+130)/290,(y*1.83-28+130)/330)
for p in sm.polygons:p.use_smooth=True
nt=wm.node_tree;b=nt.nodes.get('Principled BSDF');texs=[n for n in nt.nodes if n.type=='TEX_IMAGE'];water_hashes={}
for tx in texs:
 tx.extension='EXTEND';assert tx.image.packed_file;water_hashes[tx.image.name]=hashlib.sha256(tx.image.packed_file.data).hexdigest()
normal=next(n for n in nt.nodes if n.type=='NORMAL_MAP');normal.inputs['Strength'].default_value=.98
# Replace overly smooth base with a subtle asymmetrical visual tint and layered spec response. Original packed inputs remain.
tc=next(n for n in nt.nodes if n.type=='TEX_COORD');links=nt.links;nodes=nt.nodes
old_micro=next(n for n in nodes if n.type=='BUMP');old_micro.inputs['Strength'].default_value=.46;old_micro.inputs['Distance'].default_value=.054
# Varied near-to-far color, source no repetition parameters. Material only influences decorative art surface.
vec=nodes.new('ShaderNodeVectorMath');vec.operation='MULTIPLY';vec.inputs[1].default_value=(.22,1.4,1);links.new(tc.outputs['Object'],vec.inputs[0])
noi=nodes.new('ShaderNodeTexNoise');noi.inputs['Scale'].default_value=.36;noi.inputs['Detail'].default_value=3.7;noi.inputs['Roughness'].default_value=.61;links.new(vec.outputs[0],noi.inputs['Vector'])
r=nodes.new('ShaderNodeValToRGB');r.color_ramp.elements[0].position=.15;r.color_ramp.elements[0].color=(.014,.055,.072,1);r.color_ramp.elements[1].position=.84;r.color_ramp.elements[1].color=(.052,.146,.143,1);e=r.color_ramp.elements.new(.5);e.color=(.025,.089,.105,1);links.new(noi.outputs['Fac'],r.inputs[0]);links.new(r.outputs[0],b.inputs['Base Color'])
# Roughness input from same packed image plus unique procedural relief; avoid fixed reflection band.
mr=next(n for n in nodes if n.type=='MAP_RANGE');mr.inputs['To Min'].default_value=.095;mr.inputs['To Max'].default_value=.48
mx=nodes.new('ShaderNodeMath');mx.operation='MULTIPLY_ADD';mx.inputs[1].default_value=.22;mx.inputs[2].default_value=.015;links.new(noi.outputs['Fac'],mx.inputs[0])
rough=nodes.new('ShaderNodeMath');rough.operation='ADD';links.new(mr.outputs['Result'],rough.inputs[0]);links.new(mx.outputs[0],rough.inputs[1]);fin=nodes.new('ShaderNodeMath');fin.operation='MULTIPLY';fin.inputs[1].default_value=.72;links.new(rough.outputs[0],fin.inputs[0]);links.new(fin.outputs[0],b.inputs['Roughness'])
b.inputs['Coat Weight'].default_value=.38;b.inputs['Coat Roughness'].default_value=.19
# Non-target geometry/lighting/cameras untouched. Park them in original scene and maintain same frame configuration.
# Keep old mesh datablocks in this local copy only if still used. Don't alter original on disk.
if old_hill.users==0:bpy.data.meshes.remove(old_hill)
if old_sea.users==0:bpy.data.meshes.remove(old_sea)
bpy.ops.file.pack_all();s.frame_set(1);bpy.ops.wm.save_as_mainfile(filepath=str(P/'Blue-Kiln-Quayside-v2.blend'),compress=True)
after={'hill_triangles':triangles(mesh),'water_triangles':triangles(sm),'hill_bounds':[[min(v.co[j] for v in mesh.vertices) for j in range(3)],[max(v.co[j] for v in mesh.vertices) for j in range(3)]],'water_bounds':[[min(v.co[j] for v in sm.vertices) for j in range(3)],[max(v.co[j] for v in sm.vertices) for j in range(3)]],'reused_PA9_image':{'name':grain.name,'sha256':grain_hash,'size':list(grain.size)},'retained_PA37_images':water_hashes,'hill_min_z_front_through_y48':min(v.co.z for v in mesh.vertices if v.co.y<=48),'hill_max_z_front_through_y48':max(v.co.z for v in mesh.vertices if v.co.y<=48),'water_edge_max_z':max(v.co.z for v in sm.vertices if abs(v.co.y+9.48)<.001)}
(P/'change-record.json').write_text(json.dumps({'before':before,'after':after,'changed_mesh_names':[hill.name,sea.name],'new_buildings':0},indent=2,ensure_ascii=False)+'\n')
# Same original camera, lighting, size, samples, color management. Two actual matched views.
for fr,name in [(1,'02-after-day.jpg'),(2,'04-after-dusk.jpg')]:
 s.frame_set(fr);s.render.filepath=str(P/'renders'/name);bpy.ops.render.render(write_still=True)
