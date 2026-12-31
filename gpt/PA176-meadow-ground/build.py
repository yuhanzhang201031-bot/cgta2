"""One optional visual local surface and grass accent over prior ordinary static art. No real location or environment mechanics."""
import bpy,hashlib,json,random,math,zipfile,os,tempfile
from pathlib import Path
import numpy as np
from mathutils import Vector,Matrix
from mathutils.bvhtree import BVHTree
from mathutils.noise import noise
R=Path.cwd();T=R/'PA176-meadow-ground';P=T/'pack'
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def geom(mesh):
 v=np.empty(len(mesh.vertices)*3,np.float32);mesh.vertices.foreach_get('co',v)
 l=np.empty(len(mesh.loops),np.int32);mesh.loops.foreach_get('vertex_index',l)
 q=[v.tobytes(),l.tobytes()]
 for u in mesh.uv_layers:
  a=np.empty(len(u.data)*2,np.float32);u.data.foreach_get('uv',a);q.append(a.tobytes())
 for a in mesh.color_attributes:
  if a.data_type=='FLOAT_COLOR':
   x=np.empty(len(a.data)*4,np.float32);a.data.foreach_get('color',x);q.append(x.tobytes())
 return hashlib.sha256(b''.join(q)).hexdigest()
def obj(o):return (o.type,tuple(tuple(x)for x in o.matrix_world),o.hide_render,o.data.name if o.data else None,tuple(x.material.name for x in o.material_slots))
def mat(m):
 def norm(v):
  if isinstance(v,(float,int,str,bool)):return repr(v)
  try:return repr(tuple(v))
  except:return type(v).__name__
 return hashlib.sha256(repr((m.name,[(n.name,n.type,n.image.name if n.type=='TEX_IMAGE' and n.image else None,[(x.name,norm(x.default_value)if hasattr(x,'default_value')else None)for x in n.inputs])for n in m.node_tree.nodes],sorted((l.from_node.name,l.from_socket.name,l.to_node.name,l.to_socket.name)for l in m.node_tree.links))).encode()).hexdigest()
arc=R/'PA165-alpine-meadow/PA165-AlpineMeadow-LayerReference.zip';assert sha(arc)=='1b4114719ff8023f023ffb7b14b3cfdb4d60f738633bb93e5e74fdcad3bcb88b'
member='PA165-AlpineMeadow-editable.blend';baseSHA='5ecaea9b2dbca82642f348f550e7a97f5b9000d20ebea21b2c3c2eeaf232d4a8'
fd,path=tempfile.mkstemp(suffix='.blend',prefix='PA176-source-')
os.close(fd);base=Path(path)
with zipfile.ZipFile(arc) as z:base.write_bytes(z.read(member))
assert sha(base)==baseSHA
bpy.ops.wm.open_mainfile(filepath=str(base));base.unlink()
bpy.context.preferences.filepaths.save_version=0;s=bpy.context.scene;bpy.context.view_layer.update()
oldobj={o.name:obj(o)for o in s.objects};oldgeom={o.data.name:geom(o.data)for o in s.objects if o.type=='MESH'}
oldmat={m.name:mat(m)for m in bpy.data.materials if m.use_nodes}
oldimg={im.name:hashlib.sha256(im.packed_file.data).hexdigest()for im in bpy.data.images if im.packed_file}
g=bpy.data.objects['Alpine grass verge | single decorative slope'];gm=g.data
bv=BVHTree.FromPolygons([g.matrix_world@v.co for v in gm.vertices],[list(f.vertices)for f in gm.polygons])
def gz(x,y):
 p=bv.ray_cast(Vector((x,y,1000)),Vector((0,0,-1)),2000)[0];assert p is not None
 return p.z
coll=bpy.data.collections.new('PA176 optional near stone-and-meadow visual accents only');s.collection.children.link(coll)
# Existing source color/normal/roughness exact from PA64, with natural fine rocky color and original photo grain.
scan=R/'PA64-earth-materials/src/mossy_rock';source=json.loads((scan/'sources.json').read_text())
imgs={}
for k in ('color','normal','roughness'):
 rec=source['files'][k];f=scan/rec['file'];assert sha(f)==rec['sha256'];im=bpy.data.images.load(str(f),check_existing=False);im.name='PA176 raw CC0 mossy rock '+k;im.colorspace_settings.name='sRGB'if k=='color'else 'Non-Color';im.pack();imgs[k]=im
# Prior original Leafy Grass retained, no artificial paint replacement. Use new material only for localized stone and soil edges.
leaf_img=bpy.data.images['PA58 exact leafy'];leaf_nor=bpy.data.images['PA58 exact leafy_normal']
assert oldimg[leaf_img.name]=='cfa40bc9d9417d1852db8753a8d5917f110c40101179f63543c382e39bc05e4a'
assert oldimg[leaf_nor.name]=='832328216adc0a7e1f70a31d5ee48c9ab7f2152d83816122736cf42ac4b2ebd6'
m=bpy.data.materials.new('PA176 local lichen and grass print-through CC0 photo scans');m.use_nodes=True
nt=m.node_tree;n=nt.nodes;l=nt.links;n.clear()
def N(t,name):q=n.new(t);q.name=name;return q
def L(a,x,b,y):l.new(a.outputs[x],b.inputs[y])
tc=N('ShaderNodeTexCoord','Art surface UV and local coordinates')
def img_node(im,scale,name):
 q=N('ShaderNodeTexImage',name);q.image=im;q.extension='REPEAT'
 v=N('ShaderNodeVectorMath',name+' art scale');v.operation='MULTIPLY';v.inputs[1].default_value=(scale,scale,1);L(tc,'UV',v,0);L(v,'Vector',q,'Vector');return q
col=img_node(imgs['color'],1.,'CC0 actual stone color');nor=img_node(imgs['normal'],1.,'CC0 actual stone normal');rough=img_node(imgs['roughness'],1.,'CC0 actual stone rough')
gc=img_node(leaf_img,2.45,'Actual old Leafy Grass color');gn=img_node(leaf_nor,2.45,'Actual old Leafy Grass normal')
tint=N('ShaderNodeMixRGB','Muted warm olive photo-scan tint');tint.blend_type='MULTIPLY';tint.inputs[0].default_value=.55;tint.inputs[2].default_value=(.49,.62,.36,1);L(gc,'Color',tint,1)
mask=N('ShaderNodeTexNoise','Broken irregular stone and grass visual patches');mask.inputs['Scale'].default_value=2.2;mask.inputs['Detail'].default_value=4;mask.inputs['Roughness'].default_value=.72;L(tc,'Object',mask,'Vector')
mix=N('ShaderNodeValToRGB','Lichen blend shapes');cr=mix.color_ramp;cr.elements[0].position=.32;cr.elements[0].color=(.12,.12,.12,1);cr.elements[1].position=.67;cr.elements[1].color=(.92,.92,.92,1);cr.interpolation='EASE';L(mask,'Fac',mix,'Fac')
def blend(a,b,name):
 q=N('ShaderNodeMixRGB',name);L(mix,'Color',q,0);L(a,'Color',q,1);L(b,'Color',q,2);return q
c=blend(col,tint,'Actual rocky moss with old leaf ground');nv=blend(nor,gn,'Actual normal photo scans')
nm=N('ShaderNodeNormalMap','Static photo grain not a physical displacement');nm.inputs['Strength'].default_value=.84;L(nv,'Color',nm,'Color')
b=N('ShaderNodeBsdfPrincipled','Ordinary non-glossy rock vegetation surface');L(c,'Color',b,'Base Color');L(nm,'Normal',b,'Normal');L(rough,'Color',b,'Roughness')
a=N('ShaderNodeAttribute','Optional soft visual boundary');a.attribute_name='PA176_visual_opacity'
tr=N('ShaderNodeBsdfTransparent','Leave existing ground visible at patch boundary')
mx=N('ShaderNodeMixShader','Optional art blend');L(a,'Fac',mx,0);L(tr,0,mx,1);L(b,0,mx,2)
out=N('ShaderNodeOutputMaterial','Optional surface only');L(mx,0,out,'Surface')
# Local near rocks and a second scattered patch, no elongated path or repeated stripe. Keep the scene and old geometry unchanged.
patches=[(-1.82,-14.9,2.25,1.55,.37,.84),(-4.1,-12.2,1.70,1.19,-.51,.74),(1.90,-13.1,1.42,1.12,.82,.70),(-.45,-9.8,1.55,1.20,-.84,.55)]
def smooth(v):v=max(0,min(1,v));return v*v*(3-2*v)
def wt(x,y):
 ret=0
 for i,(cx,cy,rx,ry,ang,str_) in enumerate(patches):
  dx=x-cx;dy=y-cy;X=dx*math.cos(ang)+dy*math.sin(ang);Y=-dx*math.sin(ang)+dy*math.cos(ang)
  r=math.sqrt((X/rx)**2+(Y/ry)**2);pert=noise(Vector((x*1.8,y*1.8,2.6+i)),noise_basis='PERLIN_NEW')*.24+.10*math.sin(x*4+y*2+i*1.7)
  ret=max(ret,smooth((1.04-r+pert)/.47)*str_)
 return ret
# exact old slope quads subdivide in the optional layer using real interpolated old surface z to create organic soft boundary
# rect small, surface is static artwork only. 0.12m apparent local art sampling; no landscape map or collision.
xs=[-6.2+i*.12 for i in range(87)];ys=[-17.3+i*.12 for i in range(80)]
V=[];weights=[]
for y in ys:
 for x in xs:V.append((x,y,gz(x,y)+.010));weights.append(wt(x,y))
F=[];nx=len(xs)
for j in range(len(ys)-1):
 for i in range(nx-1):
  face=(j*nx+i,j*nx+i+1,(j+1)*nx+i+1,(j+1)*nx+i)
  if any(weights[k]>.002 for k in face):F.append(face)
ids=sorted(set(i for f in F for i in f));look={k:i for i,k in enumerate(ids)}
mesh=bpy.data.meshes.new('PA176 local thin visual material layer');mesh.from_pydata([V[k]for k in ids],[],[[look[k]for k in f]for f in F]);mesh.materials.append(m);mesh.update()
a=mesh.color_attributes.new(name='PA176_visual_opacity',type='FLOAT_COLOR',domain='POINT')
for i,k in enumerate(ids):w=weights[k];a.data[i].color=(w,w,w,1)
uv=mesh.uv_layers.new(name='Natural varied camera-scale photo substrate')
for loop in mesh.loops:
 x,y,z=mesh.vertices[loop.vertex_index].co;rot=.47
 u=(math.cos(rot)*x+math.sin(rot)*y)*.39+.06*math.sin(x*1.25+y*.61)
 v=(-math.sin(rot)*x+math.cos(rot)*y)*.39+.07*math.cos(y*1.1-x*.53)
 uv.data[loop.index].uv=(u,v)
for f in mesh.polygons:f.use_smooth=True
skin=bpy.data.objects.new('PA176 optional local rock-moss-grass visual layer',mesh);coll.objects.link(skin)
# limited authentic existing grass shapes, closer and localized (not a whole-scene vegetation count)
source_meshes=[next(o.data for o in s.objects if o.type=='MESH' and key in o.data.name) for key in ('grass_medium_01_small_a_PA83_near','grass_medium_01_mid_b_PA83_near')]
rng=random.Random(17631);plants=[]
for i,(cx,cy,rx,ry,ang,str_) in enumerate(patches[:3]):
 for j in range(11):
  q=rng.uniform(0,6.28);r=rng.uniform(.45,.89);x=cx+rx*r*math.cos(q);y=cy+ry*r*math.sin(q)
  if wt(x,y)<.15:continue
  # stay adjacent to rocky patch boundaries; never add grass above the central foreground rock.
  if (x+1.9)**2+(y+15.95)**2<.55:continue
  pr=source_meshes[(i+j)%2];rot=rng.uniform(0,6.28);k=rng.uniform(.92,1.23)
  R=Matrix.Rotation(rot,4,'Z')@Matrix.Scale(k,4);vs=[R@v.co for v in pr.vertices]
  lo=min(p.z for p in vs);hi=max(p.z for p in vs)
  center=Vector(((min(p.x for p in vs)+max(p.x for p in vs))/2,(min(p.y for p in vs)+max(p.y for p in vs))/2,lo))
  M=Matrix.Translation(Vector((x,y,gz(x,y)+.009))-center)@R
  points=[M@v.co for v in pr.vertices];p0=min(points,key=lambda p:p.z);M.translation.z+=gz(p0.x,p0.y)+.006-p0.z
  ob=bpy.data.objects.new(f'PA176 existing grass accent {len(plants):02}',pr);coll.objects.link(ob);ob.matrix_world=M
  plants.append({'name':ob.name,'mesh':pr.name,'same_geometry_uv_sha':geom(pr),'scale':k})
bpy.context.view_layer.update()
assert all(obj(bpy.data.objects[k])==v for k,v in oldobj.items())
assert all(geom(bpy.data.meshes[k])==v for k,v in oldgeom.items())
assert all(mat(bpy.data.materials[k])==v for k,v in oldmat.items())
assert all(hashlib.sha256(bpy.data.images[k].packed_file.data).hexdigest()==v for k,v in oldimg.items())
mesh.calc_loop_triangles()
all_added={q.data for q in coll.objects if q.type=='MESH'}
for me in all_added:me.calc_loop_triangles()
gap=[v.co.z-gz(v.co.x,v.co.y) for v in mesh.vertices]
proof={'original_PA165_archive_sha':sha(arc),'original_source_member_sha':baseSHA,'original_objects_exact':len(oldobj),'original_unique_mesh_geometry_UV_colors_exact':len(oldgeom),'original_material_graphs_exact':len(oldmat),'original_packed_bytes_exact':len(oldimg),'camera_and_light_preserved':True,'overlay_vertices':len(mesh.vertices),'overlay_triangles':len(mesh.loop_triangles),'vertex_visual_offset_range':[min(gap),max(gap)],'added_existing_grass_count':len(plants),'added_triangles':sum(len(q.data.loop_triangles)for q in coll.objects if q.type=='MESH'),'source_moss_rock':{k:v for k,v in source['files'].items()if k in imgs},'prior_leafy_inputs':{q.name:oldimg[q.name]for q in (leaf_img,leaf_nor)},'source_grass_meshes':plants,'new_asset_ids':0,'new_downloads':0}
(P/'proof.json').write_text(json.dumps(proof,ensure_ascii=False,indent=2))
bpy.data.libraries.write(filepath=str(P/'PA176-NearGroundAdditions.blend'),datablocks={coll},fake_user=True,compress=True)
# exact original C1 camera, render settings match original; actual source already opened from verified original.
assert s.camera.name=='C1 | layered meadow from grass'
s.render.engine='CYCLES';s.render.resolution_percentage=100;s.render.resolution_x=960;s.render.resolution_y=690;s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=92;s.render.threads_mode='FIXED';s.render.threads=2;s.cycles.samples=48;s.cycles.seed=654;s.cycles.use_adaptive_sampling=True;s.cycles.adaptive_threshold=.018;s.cycles.use_denoising=False
s.render.filepath=str(P/'after.jpg');bpy.ops.render.render(write_still=True)
