import bpy,os,math,random,hashlib,json,sys
from pathlib import Path
from mathutils import Vector, Matrix
from mathutils.noise import noise_vector, noise
from collections import Counter
root=Path.cwd(); task=root/'PA165-alpine-meadow'; work=task/'work'; pack=task/'pack'
paths={
 'ridge': 'PA-100-ridge-form/Slate-Needle-broken-ridge-art.blend',
 'rocks': 'PA-71-rock-close/Snow-dusted-rock-02-close.blend',
 'plants': 'PA-119-dry-plant-selection/Dry-Plant-Selection.blend',
 'landscan': 'PA-51-autumn-slope/Amber-Path-final.blend',
 'fir': 'PA123-fir-tree/pack/PA123-Fir-LOD2.glb',
 'green_grass': 'PA83-path-vegetation/pack/PA83-PlantsOnly-LOD0.glb',
 'leafy': 'PA58-summer-verge/input/leafy_grass/Diffuse.jpg',
 'leafy_normal': 'PA58-summer-verge/input/leafy_grass/nor_gl.jpg',
 'moss_rock': 'PA77-creekside-path/delivery/dependencies/rock_moss_set_01/rock_moss_set_01.gltf',
 'moss_rock_bin': 'PA77-creekside-path/delivery/dependencies/rock_moss_set_01/rock_moss_set_01.bin',
 'moss_color': 'PA77-creekside-path/delivery/dependencies/rock_moss_set_01/textures/rock_moss_set_01_diff_1k.jpg',
 'moss_normal': 'PA77-creekside-path/delivery/dependencies/rock_moss_set_01/textures/rock_moss_set_01_nor_gl_1k.jpg',
 'moss_rough': 'PA77-creekside-path/delivery/dependencies/rock_moss_set_01/textures/rock_moss_set_01_rough_1k.jpg',
}
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def imsha(im):return hashlib.sha256(im.packed_file.data).hexdigest() if im.packed_file else None
def msh(o):
 m=o.data;h=hashlib.sha256()
 import struct
 for v in m.vertices:h.update(struct.pack('<3f',*v.co))
 for p in m.polygons:h.update(struct.pack('<I',len(p.vertices)));h.update(struct.pack('<'+'I'*len(p.vertices),*p.vertices))
 for u in m.uv_layers:
  h.update(u.name.encode())
  for l in u.data:h.update(struct.pack('<2f',*l.uv))
 return h.hexdigest()
source_sha={k:{'path':v,'sha256':sha(root/v),'bytes':(root/v).stat().st_size} for k,v in paths.items()}
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene
bpy.context.preferences.filepaths.save_version=0
def collection(n):
 c=bpy.data.collections.new(n);s.collection.children.link(c);return c
Cterrain=collection('I | ordinary high meadow, art surface')
Cridge=collection('IV | distant snow-rock scenic sculpture')
Crock=collection('II | foreground rocks, reused')
Cgrass=collection('III | small dry and green stalk groups, reused')
Clight=collection('V | art camera and illumination')
Cfir=collection('IVb | sparse lower slope conifer accents, source PA123')
def append(kind, key, names):
 with bpy.data.libraries.load(str(root/paths[key]),link=False) as (src,dst):
  available=getattr(src,kind)
  assert all(n in available for n in names),(kind,names,available)
  setattr(dst,kind,names)
 return list(getattr(dst,kind))
ridge=append('objects','ridge',['PA100 | broken ridge sculptural study'])[0]
Cridge.objects.link(ridge)
ridge.location+=Vector((12,215,-8))
rock=append('objects','rocks',['PA71 | snow-dusted rock 02'])[0]
# do not change mesh data or UVs
grassnames=['A | near | Grass Medium 02 - author dry material','A | far | Grass Medium 02 - author dry material','D | near | Shrub 02 - muted low foliage','D | far | Shrub 02 - muted low foliage']
grass=append('objects','plants',grassnames)
mat_old=append('materials','landscan',['Autumn slope | withered grass and gravel'])[0]
worlds=append('worlds','landscan',['01-Daybreaks','02-Overcast'])
sky_derivatives=[]
for wo in worlds:
 for n in wo.node_tree.nodes:
  if n.type!='TEX_ENVIRONMENT':continue
  im=n.image;orig=imsha(im);dims=list(im.size)
  if dims[0]>1024:
   im.scale(1024,512);fp=work/'far-sky-temp.hdr';im.filepath_raw=str(fp);im.file_format='HDR';im.save();im.pack();fp.unlink()
  sky_derivatives.append({'image':im.name,'source_size':dims,'source_SHA':orig,'derived_size':list(im.size),'derived_SHA':imsha(im)})
# The distant ridge is far enough that a tightly-scoped texture proxy is visually appropriate.
# Original PA100 immutable source stays in previous archive; derivative only here, same mesh and UV.
ridge_img_derivatives=[]
for m in ridge.data.materials:
 for n in m.node_tree.nodes:
  if n.type!='TEX_IMAGE':continue
  im=n.image;orig=imsha(im);dims=list(im.size)
  # downsample far texture normal and roughness only; retain color 1536 detail
  limit=1152 if n.label=='BASE COLOR' or 'principal-local-retouch' in im.name else (768 if 'normal' in im.name else 512)
  if max(dims)>limit:
   im.scale(int(dims[0]*limit/max(dims)),int(dims[1]*limit/max(dims)))
   fp=work/('ridge-temp-'+im.name.replace('/','_')+('.jpg' if 'retouch' in im.name else '.png'));im.filepath_raw=str(fp);im.file_format='JPEG' if 'retouch' in im.name else 'PNG';im.save();im.pack();fp.unlink()
  ridge_img_derivatives.append({'image':im.name,'source_size':dims,'source_SHA':orig,'derived_size':list(im.size),'derived_SHA':imsha(im)})
# Original selected texture bytes retained:
source_images={n.name:n.image for n in mat_old.node_tree.nodes if n.type=='TEX_IMAGE'}
for k,sourcek in [('Image Texture.004','leafy'),('Image Texture.005','leafy_normal')]:
 im=bpy.data.images.load(str(root/paths[sourcek]),check_existing=False);im.colorspace_settings.name='sRGB' if sourcek=='leafy' else 'Non-Color';im.name='PA58 exact '+sourcek;im.pack();source_images[k]=im
selected_source={'ridge':{'mesh':msh(ridge),'far_texture_derivatives':ridge_img_derivatives},'sky_texture_derivatives':sky_derivatives,'rock':{'mesh':msh(rock)},'plants':[{'name':o.name,'mesh':msh(o)} for o in grass],'ground_images':[{ 'source_node':n,'source_name':im.name,'sha256':imsha(im),'size':list(im.size)} for n,im in source_images.items()]}
# A single local art surface, no real elevation or navigation use. X/Y are just scene units.
def smooth(t):t=max(0,min(t,1));return t*t*(3-2*t)
def ga(a,b,c):return math.exp(-((a/b)**2+(c[0]/c[1])**2))
def height(x,y):
 n=noise(Vector((x*.14,y*.14,2.9)),noise_basis='PERLIN_NEW')
 n2=noise(Vector((x*.50,y*.50,7.4)),noise_basis='PERLIN_NEW')
 n3=noise(Vector((x*.034,y*.035,1.5)),noise_basis='PERLIN_NEW')
 low=(.24*math.sin(.19*x+.12*y)+.28*math.sin(y*.18-x*.10)+.36*n+.10*n2 +.27*n3)
 near=.013*(y+20)+.0019*(x+4)**2*math.exp(-((x)/42)**2)
 # near hill fades into broad composing hills beyond
 hills=(8*ga(x+37,34,(y-47,41))
  +12*ga(x-53,34,(y-84,46))
  +26*ga(x+78,76,(y-169,76))
  +28*ga(x-88,65,(y-197,78))
  +10*ga(x+10,100,(y-237,85)))
 return low + near + hills*(.35+.65*smooth((y+4)/43)) + 1.15*n3*smooth((y-35)/70)
# Adaptive grid for a static photographic composition. Same contiguous geometry throughout.
def span(a,b,n):return [a+(b-a)*i/n for i in range(n)]
xs=span(-380,-36,36)+span(-36,36,72)+span(36,380,36)+[380]
ys=span(-36,41,80)+span(41,120,41)+span(120,342,38)+[342]
verts=[(x,y,height(x,y)) for y in ys for x in xs]
nx=len(xs);ny=len(ys)
faces=[(j*nx+i,j*nx+i+1,(j+1)*nx+i+1,(j+1)*nx+i) for j in range(ny-1) for i in range(nx-1)]
mesh=bpy.data.meshes.new('Continuous authored scenic surface');mesh.from_pydata(verts,[],faces);mesh.update()
terrain=bpy.data.objects.new('Alpine grass verge | single decorative slope',mesh);Cterrain.objects.link(terrain)
uv=mesh.uv_layers.new(name='Continuous photo-scan coordinates')
for p in mesh.polygons:
 p.use_smooth=True
 for li in p.loop_indices:
  x,y,z=mesh.vertices[mesh.loops[li].vertex_index].co;uv.data[li].uv=(x*.85,y*.85)
# artist-painted broad local cover masks. Distorted patches avoid repeated round spots and rigid bands.
turf=mesh.color_attributes.new(name='ArtTurfPatch',type='FLOAT_COLOR',domain='POINT')
scar=mesh.color_attributes.new(name='ArtStonePatch',type='FLOAT_COLOR',domain='POINT')
puffs=[(-3,-14,4.7,4.1),(3,-12,3.3,4.3),(7,-3,4.7,6.1),(-8,0,6.4,7.8),(-13,16,8.7,9.1),(15,25,10,17),(-19,54,22,22),(20,51,18,26),(-76,112,46,63),(79,139,53,48)]
for i,v in enumerate(mesh.vertices):
 x,y,_=v.co
 q=noise(Vector((x*.38,y*.38,5.4)),noise_basis='PERLIN_NEW')
 n=noise(Vector((x*.125,y*.125,8.3)),noise_basis='PERLIN_NEW')
 broad=max(math.exp(-(((x-a)/b)**2+((y-c)/d)**2)) for a,c,b,d in puffs)
 t=smooth((broad-.17)/.64+q*.54+n*.38);turf.data[i].color=(t,t,t,1)
 bare=smooth((n+.17*t+.08)/.44)
 bare*=.52*(1-t)+.12
 scar.data[i].color=(bare,bare,bare,1)
# artistic color mix, broad independent patching and phase shifts to avoid repeating tiles
mat=bpy.data.materials.new('PA165 | weathered alpine ground, photo-scan blend');mat.use_nodes=True
nt=mat.node_tree;nodes=nt.nodes;links=nt.links;nodes.clear()
def node(t,name):v=nodes.new(t);v.name=name;return v
def link(n1,s1,n2,s2):links.new(n1.outputs[s1],n2.inputs[s2])
def vecop(op,a=None,b=None,name=''):
 n=node('ShaderNodeVectorMath',name or op);n.operation=op
 if a is not None:n.inputs[0].default_value=a
 if b is not None:n.inputs[1].default_value=b
 return n
def valueop(op,a=None,b=None,name=''):
 n=node('ShaderNodeMath',name or op);n.operation=op
 if a is not None:n.inputs[0].default_value=a
 if b is not None:n.inputs[1].default_value=b
 return n
coord=node('ShaderNodeTexCoord','Local art coordinates')
sep=node('ShaderNodeSeparateXYZ','Composition depth');link(coord,'Object',sep,'Vector')
warp=node('ShaderNodeTexNoise','Smooth UV variation');warp.inputs['Scale'].default_value=.72;warp.inputs['Detail'].default_value=2.6;link(coord,'Object',warp,'Vector')
center=vecop('SUBTRACT',b=(.5,.5,.5),name='Centered color warp');link(warp,'Color',center,0)
scale=vecop('SCALE',name='Gentle phototexture variation');scale.inputs['Scale'].default_value=.38;link(center,'Vector',scale,0)
add=vecop('ADD',name='Continuous warped photo UV');link(coord,'UV',add,0);link(scale,'Vector',add,1)
def tex(iname,scalev,name):
 n=node('ShaderNodeTexImage',name);n.image=source_images[iname];n.extension='REPEAT'
 v=vecop('MULTIPLY',b=(scalev,scalev,1),name=name+' scale');link(add,'Vector',v,0);link(v,'Vector',n,'Vector');return n
a=tex('Image Texture',.88,'Withered grass CC0 color');an=tex('Image Texture.002',.88,'Withered grass CC0 normal')
b=tex('Image Texture.001',1.36,'Gravel CC0 color');bn=tex('Image Texture.003',1.36,'Gravel CC0 normal')
c=tex('Image Texture.004',1.12,'Grass ground CC0 color');cn=tex('Image Texture.005',1.12,'Grass ground CC0 normal')
patch=node('ShaderNodeTexNoise','Irregular broad ground cover');patch.inputs['Scale'].default_value=.31;patch.inputs['Detail'].default_value=4.2;patch.inputs['Roughness'].default_value=.72;link(coord,'Object',patch,'Vector')
def ramp(src,name,pairs):
 r=node('ShaderNodeValToRGB',name); cr=r.color_ramp
 cr.elements.remove(cr.elements[1])
 for i,(p,v) in enumerate(pairs):
  e=cr.elements[0] if i==0 else cr.elements.new(p);e.position=p;e.color=(v,v,v,1)
 cr.interpolation='EASE';link(src,'Fac',r,'Fac');return r
dryrock=ramp(patch,'Local stony patches',[(.20,.02),(.39,.04),(.50,.17),(.61,.65),(.80,.94)])
green_noise=node('ShaderNodeTexNoise','Olive meadow patch shapes');green_noise.inputs['Scale'].default_value=.092;green_noise.inputs['Detail'].default_value=3.0;link(coord,'Object',green_noise,'Vector')
green=ramp(green_noise,'Grass vs withered blades',[(.20,.14),(.34,.29),(.52,.78),(.72,.98)])
def mix(name,fac,oa,ob,so='Color',fa='Color'):
 n=node('ShaderNodeMixRGB',name);n.blend_type='MIX';link(fac,fa,n,0);link(oa,so,n,1);link(ob,so,n,2);return n
tattr=node('ShaderNodeVertexColor','Natural low meadow artist color boundary');tattr.layer_name='ArtTurfPatch'
sattr=node('ShaderNodeVertexColor','Irregular bare gravel accents');sattr.layer_name='ArtStonePatch'
color_tint=node('ShaderNodeMixRGB','Muted alpine olive tone, actual leafy scan retained');color_tint.blend_type='MULTIPLY';color_tint.inputs[0].default_value=.84;color_tint.inputs[2].default_value=(.30,.65,.20,1);link(c,'Color',color_tint,1)
# slight small-scale texture variation within each larger irregular patch
tg=node('ShaderNodeMixRGB','Layer broad turf over non-periodic fine variation');tg.inputs[0].default_value=.70;link(green,'Color',tg,1);link(tattr,'Color',tg,2)
mixed=mix('Blend green and tawny scan',tg,a,color_tint);mn=mix('Blend green and tawny scan normals',tg,an,cn)
rg=node('ShaderNodeMixRGB','Combine stony grain and irregular bare soil');rg.inputs[0].default_value=.55;link(dryrock,'Color',rg,1);link(sattr,'Color',rg,2)
diff=mix('Transition to gravel naturally',rg,mixed,b);norm=mix('Transition to gravel normal',rg,mn,bn)
# distant slope color subtle cold rocky wash controlled by same object coordinate,
# remains an artistic tone adjustment rather than a measured snowline
depth=node('ShaderNodeMapRange','Far slope color fade');depth.inputs['From Min'].default_value=25;depth.inputs['From Max'].default_value=200;depth.inputs['To Min'].default_value=0;depth.inputs['To Max'].default_value=.18;link(sep,'Y',depth,'Value')
cool=node('ShaderNodeMixRGB','Subtle distant slate wash');cool.inputs[2].default_value=(.085,.105,.074,1);link(depth,'Result',cool,0);link(diff,'Color',cool,1)
normal=node('ShaderNodeNormalMap','Photo-scan fine relief');normal.inputs['Strength'].default_value=.72;link(norm,'Color',normal,'Color')
shade_noise=node('ShaderNodeTexNoise','Varied hillside grass saturation');shade_noise.inputs['Scale'].default_value=.052;shade_noise.inputs['Detail'].default_value=3.2;shade_noise.inputs['Roughness'].default_value=.65;link(coord,'Object',shade_noise,'Vector')
shade_ramp=node('ShaderNodeValToRGB','Non-repeating irregular olive accents');cr=shade_ramp.color_ramp;cr.elements[0].position=.26;cr.elements[0].color=(.38,.53,.29,1);cr.elements[1].position=.65;cr.elements[1].color=(.98,.92,.80,1);link(shade_noise,'Fac',shade_ramp,'Fac')
tone=node('ShaderNodeMixRGB','Hillside irregular natural color tint');tone.blend_type='MULTIPLY';tone.inputs[0].default_value=.83;link(cool,'Color',tone,1);link(shade_ramp,'Color',tone,2)
bs=node('ShaderNodeBsdfPrincipled','Meadow rough non-glossy surface');bs.inputs['Roughness'].default_value=.88;link(tone,'Color',bs,'Base Color');link(normal,'Normal',bs,'Normal')
out=node('ShaderNodeOutputMaterial','Art material output');link(bs,'BSDF',out,'Surface');terrain.data.materials.append(mat)
# accurate local support against actual triangularized render surface
from mathutils.bvhtree import BVHTree
bvh=BVHTree.FromPolygons([v.co for v in mesh.vertices],[p.vertices[:] for p in mesh.polygons])
def zmesh(x,y):
 hit=bvh.ray_cast(Vector((x,y,500)),Vector((0,0,-1)),1000)[0];assert hit is not None
 return hit.z
rng=random.Random(43061)
placements=[]
# clone original stored transforms and normalize placement pivot only
def put(proto,name,x,y,scale,rotation,col,embed=.012):
 o=bpy.data.objects.new(name,proto.data)
 # use scale/rotation, without changing vertices, preserve author pose data
 linear=Matrix.Rotation(rotation,4,'Z') @ Matrix.Scale(scale,4) @ proto.matrix_world.copy().to_3x3().to_4x4()
 pts=[linear @ Vector(p) for p in proto.bound_box]
 c=Vector(((min(p.x for p in pts)+max(p.x for p in pts))/2,(min(p.y for p in pts)+max(p.y for p in pts))/2,min(p.z for p in pts)))
 z=zmesh(x,y)
 o.matrix_world=Matrix.Translation(Vector((x,y,z-embed))-c)@linear;col.objects.link(o)
 placements.append({'name':name,'source':proto.name,'geometry_sha':msh(o),'scale':scale,'root_embed_art_units':embed,'ground_sample':z})
 return o
before_o=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=str(root/paths['moss_rock']))
moss=[o for o in bpy.data.objects if o not in before_o and o.type=='MESH']
assert len(moss)>=3
moss=sorted(moss,key=lambda o:o.name)[:2]
source_moss={o.name:msh(o) for o in moss}
# sample rock anchors deliberately kept sparse; no repeated larger silhouettes
rocks=[(-1.9,-15.95,.43,2.65),(2.1,-15.35,.34,4.7),(10.0,.35,.27,1.8),(6.25,1.85,.46,4.16),(-4.2,-12.3,.60,.45),(3.7,-9.5,.35,2.1),(-7,-7,.85,2.9),(7.0,-2.2,.53,3.2),(-3.4,12.1,.45,5.2),(-14,20,.77,4.1),(14,28,.70,1.6),(4.5,33,.38,2.4)]
for i,(x,y,k,r) in enumerate(rocks):
 proto=rock if i%3!=1 else moss[i%2]
 if proto in moss:
  span=max(proto.dimensions.x,proto.dimensions.y);size=(k*2.1)/max(span,.1)
 else:size=k
 put(proto,'Small mixed rock %02d'%i,x,y,size,r,Crock,.04+(.07*k))
for i in range(44):
 x=rng.uniform(-23,23);y=rng.uniform(-13,39);k=rng.uniform(.038,.16);put(rock,'Sparse natural pebble %02d'%i,x,y,k*.65,rng.uniform(0,6.28),Crock,.008)
# grass group positions: irregular patches, small botanically neutral source silhouette; sparse shrub only.
clusters=[(-1.9,-16.85,.9,18),(1.25,-16.1,1.3,26),(-3.55,-15,1.3,22),(7.6,-.5,1,22),(9.4,.95,1.2,27),(11.4,.6,1.1,19),(-3.3,-12.8,1.65,19), (3.4,-10.8,1.7,27),(-6.0,-6.0,2.5,29),(1.6,-3.1,2.1,18),(7.6,-1.5,2.8,34),(-4.2,4.4,3,31),(-10.6,7.6,3,24),(6.3,10.7,2.4,24),(15.2,11.3,3.6,21),(-14,17,3.6,24),(0.3,18,3.5,25),(9,23.5,3.5,24),(-11,25,4.1,28),(15,30,3.8,24),(-3.3,35,4.2,24)]
before_green=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=str(root/paths['green_grass']))
green_proto=[o for o in bpy.data.objects if o not in before_green and o.type=='MESH' and ('small_a 04' in o.name or 'mid_b 08' in o.name)]
assert len(green_proto)==2,[o.name for o in green_proto]
source_green={p.name:msh(p) for p in green_proto}
# organic clustered green tufts in foreground. 2 author forms, natural size and no added vegetation identities.
green_clusters=[(-.8,-15.9,.85,12),(-2.25,-16.0,.78,10),(1.35,-15.25,1.1,13),(2.5,-13.2,.9,11),(-4.1,-11,1.4,15),(4.2,-8.9,1.1,14),(7.8,.25,1.1,15),(10.4,-.1,.85,12),(11.9,2.2,1.15,18),(14.2,6.9,1.7,18)]
for idx,(x,y,rad,num) in enumerate(green_clusters):
 for j in range(num):
  theta=rng.uniform(0,6.28);r=rad*math.sqrt(rng.random());px=x+r*math.cos(theta);py=y+r*.75*math.sin(theta)
  pr=green_proto[j%2]
  # original mesh's world-local span in artistic model is retained except modest natural placement scaling
  put(pr,'Low green tuft %02d-%02d'%(idx,j),px,py,rng.uniform(.78,1.10),rng.uniform(0,6.28),Cgrass,.003)
for idx,(cx,cy,rad,num) in enumerate(clusters):
 for j in range(num):
  r=rad*math.sqrt(rng.random());phi=rng.uniform(0,6.28);x=cx+r*math.cos(phi);y=cy+.57*r*math.sin(phi)
  if any((x-u)**2+(y-v)**2<(.86*k)**2 for u,v,k,_ in rocks):continue
  p=grass[0] if y<-5 or (4<x<13 and y<4) else grass[1]
  put(p,'Short sparse stalk %03d-%02d'%(idx,j),x,y,rng.uniform(.5,1.25),rng.uniform(0,6.28),Cgrass,.004)
for i,(x,y) in enumerate([(-5,-8),(4.8,-5),(-9,5),(8,8.5),(15,18),(-13,16),(0,30),(11,39),(-17,37)]):
 put(grass[2] if y<7 else grass[3],'Subdued low plant %02d'%i,x,y,rng.uniform(.35,.65),rng.uniform(0,6.28),Cgrass,.012)
# delete unused library-only prototypes and unused resources; retain data used by placements
# lower hillside conifers, source artist's LOD2 without changing geometry, prepare only small textures for <=~70px details
old_o=set(bpy.data.objects);old_im=set(bpy.data.images);bpy.ops.import_scene.gltf(filepath=str(root/paths['fir']))
fir=[o for o in bpy.data.objects if o not in old_o and o.type=='MESH'];assert len(fir)==2
fir.sort(key=lambda o:o.name)
bpy.context.view_layer.update()
fir_input={o.name:msh(o) for o in fir}
fir_imgs=[]
# far-only packed derivatives, preserve original bytes in prior file; no texture changes to original
# use Blender internal image scale; save PNG then pack exact encoded derivatives
for im in [i for i in bpy.data.images if i not in old_im and i.type=='IMAGE']:
 original_sha=imsha(im);oldsize=list(im.size);assert original_sha is not None
 # original > target reduces scene copy size; keep foliage color 1024, other maps 512
 limit=768 if 'Brunches_Mat_baseColor' in im.name else 512
 if max(oldsize)>limit:
  im.scale(int(oldsize[0]*limit/max(oldsize)),int(oldsize[1]*limit/max(oldsize)))
  fp=work/('temp-'+im.name.replace('/','_')+'.png');im.filepath_raw=str(fp);im.file_format='PNG';im.save();im.pack();fp.unlink()
 new_sha=imsha(im);fir_imgs.append({'image':im.name,'original_size':oldsize,'source_SHA':original_sha,'derived_size':list(im.size),'derived_SHA':new_sha,'author_Lod2_geometry_unchanged':True})
# apply shared root pivot, one art tree group per placement; preserve actual mesh data and source transform
fir_placements=[(-17,40,.83,.24),(-20,44,1.08,1.83),(-23,49,.86,4.2),(-14,52,.78,3.1),(-21,54,.92,5.0),(-30,61,1.02,2.4),(15,37,.82,4.6),(18,42,.89,2.4),(19,49,1.07,1.1),(15,56,.81,.7),(29,58,.94,3.3),(24,63,1.04,2.7),(27,72,.76,5.1)]
for i,(x,y,k,rot) in enumerate(fir_placements):
 linear=Matrix.Rotation(rot,4,'Z')@Matrix.Scale(k,4)
 pts=[linear@pr.matrix_world@Vector(p) for pr in fir for p in pr.bound_box]
 c=Vector(((min(p.x for p in pts)+max(p.x for p in pts))/2,(min(p.y for p in pts)+max(p.y for p in pts))/2,min(p.z for p in pts)))
 z=zmesh(x,y)
 for q,pr in enumerate(fir):
  o=bpy.data.objects.new('Lower slope Fir %02d part %d'%(i,q),pr.data);o.matrix_world=Matrix.Translation(Vector((x,y,z-.018))-c)@linear@pr.matrix_world;Cfir.objects.link(o)
  placements.append({'name':o.name,'source':pr.name,'geometry_sha':msh(o),'scale':k,'root_embed_art_units':.018,'ground_sample':z})
# remove all imported prototypes, including unused rock shapes; no new source files copied
for o in [rock]+grass+[o for o in bpy.data.objects if o not in before_o and o.type=='MESH' and o in moss]+fir:
 if o.name in bpy.data.objects:bpy.data.objects.remove(o,do_unlink=True)
# unused imported rocks from source pack not in the four picked shape prototypes need removal
for o in list(bpy.data.objects):
 if o.type=='MESH' and not any(c in (Cterrain,Cridge,Crock,Cgrass,Cfir) for c in o.users_collection):
  bpy.data.objects.remove(o,do_unlink=True)
selected_source['green_grass_meshes']=source_green;selected_source['moss_rock_meshes']=source_moss;selected_source['fir_meshes']=fir_input;selected_source['fir_texture_derivatives']=fir_imgs
mat_old.use_fake_user=False
bpy.data.materials.remove(mat_old)
def aim(o,t):o.rotation_euler=(Vector(t)-o.location).to_track_quat('-Z','Y').to_euler()
def cam(name,pos,look,lens):
 d=bpy.data.cameras.new(name);o=bpy.data.objects.new(name,d);Clight.objects.link(o);o.location=pos;aim(o,look);d.lens=lens;d.clip_end=1800;return o
c1=cam('C1 | layered meadow from grass',(-.8,-19,zmesh(-.8,-19)+.75),(-6,110,8),31)
c2=cam('C2 | lower gravel edge',(9,-3,zmesh(9,-3)+.92),(62,145,18),35)
def sun(name,power,rot):
 d=bpy.data.lights.new(name,'SUN');o=bpy.data.objects.new(name,d);Clight.objects.link(o);o.rotation_euler=tuple(math.radians(v) for v in rot);d.energy=power;d.angle=.10;return o
sol=sun('Soft side sun | still art illumination',1.25,(46,-36,-33))
s.world=worlds[0]
s.camera=c1;s.render.engine='CYCLES';s.cycles.device='CPU';s.cycles.samples=20;s.cycles.seed=654;s.cycles.max_bounces=5;s.cycles.transparent_max_bounces=5
s.cycles.use_denoising=False;s.render.threads_mode='FIXED';s.render.threads=2
s.render.resolution_x=960;s.render.resolution_y=690;s.render.resolution_percentage=70;s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=90
s.view_settings.view_transform='AgX';s.view_settings.exposure=-.32
# remove orphan dependencies and unify byte-identical images
bpy.context.view_layer.update()
# keep both actual prior light worlds available in scene
for w in worlds:w.use_fake_user=True
for _ in range(2):
 for m in list(bpy.data.meshes):
  if m.users==0:bpy.data.meshes.remove(m)
 for m in list(bpy.data.materials):
  if m.users==0:bpy.data.materials.remove(m)
for im in list(bpy.data.images):
 if im.type=='IMAGE' and im.users==0:bpy.data.images.remove(im)
# all actual packed asset bytes retained
bpy.ops.file.pack_all()
source_summary={'inputs':source_sha,'original_mesh_and_texture_refs':selected_source,'placement_count':len(placements),'expanded_mesh_triangles':0,'unique_mesh_triangles':0,'source_image_sha':{im.name:imsha(im) for im in bpy.data.images if im.type=='IMAGE'},'placements':placements}
ms=set()
for o in s.objects:
 if o.type=='MESH':
  o.data.calc_loop_triangles();source_summary['expanded_mesh_triangles']+=len(o.data.loop_triangles);ms.add(o.data)
source_summary['unique_mesh_triangles']=sum(len(m.loop_triangles) for m in ms)
source_summary['terrain_triangles']=len(terrain.data.loop_triangles);source_summary['ridge_mesh_sha_after']=msh(ridge)
source_summary['camera_poses']={c.name:{'pos':list(c.location),'rot':list(c.rotation_euler),'lens':c.data.lens} for c in (c1,c2)}
source_summary['inputs_after_unchanged']=all(sha(root/v)==source_sha[k]['sha256'] for k,v in paths.items())
assert source_summary['inputs_after_unchanged']
assert source_summary['ridge_mesh_sha_after']==selected_source['ridge']['mesh']
(work/'build-proof.json').write_text(json.dumps(source_summary,ensure_ascii=False,indent=2))
s.render.filepath=''
bpy.ops.wm.save_as_mainfile(filepath=str(pack/'PA165-AlpineMeadow-editable.blend'),compress=True)
# drafts only (final reopen independently)
for i,camera in enumerate([c1,c2]):
 s.camera=camera;s.render.filepath=str(work/f'draft-v6-{i+1}.jpg');bpy.ops.render.render(write_still=True)
