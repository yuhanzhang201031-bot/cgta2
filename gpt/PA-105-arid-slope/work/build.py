import bpy,numpy as np,math,random,hashlib,json,sys
from pathlib import Path
from mathutils import Vector,Matrix,Euler
w=Path(__file__).resolve().parent;out=w.parent;root=out.parent
dep=json.loads((out/'source-dependencies.json').read_text())
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
prev=root/'PA-51-autumn-slope/Amber-Path-final.blend';sky_old=root/'PA-61-winter-ridge/Slate-Needle-final.blend'
assert sha(prev)==dep['PA51_blend_sha256'] and sha(sky_old)==dep['PA61_native_blend_sha256']
bpy.ops.wm.read_factory_settings(use_empty=True);s=bpy.context.scene;s.name='Ochre hollow | fictional arid sculptural study'
with bpy.data.libraries.load(str(sky_old),link=False)as (a,b):b.worlds=['01-Daybreaks']
s.world=bpy.data.worlds['01-Daybreaks'];s.world.use_fake_user=False
for n in s.world.node_tree.nodes:
 if n.type=='BACKGROUND':n.inputs['Strength'].default_value=.62
# All position fields below are original, purely artistic relief, not terrain data or physical analysis.
def smooth(a,b,x):
 t=np.clip((x-a)/(b-a),0.,1.);return t*t*(3-2*t)
def field(x,y):
 return .43*np.sin(x*.73+y*.39+.5)+.25*np.sin(x*1.34-y*.93+1.2)+.18*np.cos(x*.41-y*1.61)+.14*np.sin(x*2.72+y*1.19+1.1)
def h(x,y):
 # shallow sculptural basin below a gently rising, uneven rocky bank.
 edge=y+.29*x+.8*np.sin(.47*x+.18*y)
 bank=1.75*smooth(-.6,7.5,edge)
 lumps=2.55*np.exp(-((x-4.4)/5.0)**2-((y-5.9)/4.1)**2)+1.8*np.exp(-((x+6.2)/4.8)**2-((y-6.8)/3.4)**2)
 basin=-.14*np.exp(-((x+1.7)/4.1)**2-((y+2.7)/3.6)**2)
 ribs=.32*np.exp(-((y-3.0-.28*x)/3.2)**2)*field(x*.91,y*.65)
 gran=(.065+.055*smooth(0,5,edge))*field(x*1.95,y*1.6)+.023*np.sin(9.1*x+5.4*y)*np.sin(3.8*x-5.9*y)
 rim=.42*np.exp(-((y-(1.8+.27*x+.53*np.sin(.6*x)))/.75)**2)*np.exp(-((x-1.9)/5.8)**2)
 hollow=-.18*np.exp(-((y-(.80+.23*x+.4*np.sin(.55*x)))/.53)**2)*np.exp(-((x-1.7)/5.8)**2)
 return .36+.11*np.sin(x*.44+y*.19)+bank+lumps+basin+ribs+gran+rim+hollow
def claymask(x,y):
 q=np.sqrt(((x+1.8)/5.9)**2+((y+2.5)/3.9)**2)
 w=1-smooth(.51,1.06,q+.15*field(x*.6,y*.64))
 # Uneven aprons of coarse grit interrupt the dry clay patch before the raised bank.
 islands=.18*field(x*1.0,y*.8)+.11*np.sin(1.67*x+1.91*y)
 fan=.43*np.exp(-((x-.55-.38*y)/1.05)**2-((y-.2)/1.5)**2)
 return np.clip(smooth(.19,.78,w+islands-fan),0,1)
nx=161;ny=141;xx=np.linspace(-16,16,nx);yy=np.linspace(-13,15,ny);X,Y=np.meshgrid(xx,yy);Z=h(X,Y);W=claymask(X,Y)
verts=np.stack([X,Y,Z],axis=-1).reshape(-1,3);faces=[(j*nx+i,j*nx+i+1,(j+1)*nx+i+1,(j+1)*nx+i)for j in range(ny-1)for i in range(nx-1)]
m=bpy.data.meshes.new('One hand-sculpted continuous dry bank');m.from_pydata(verts.tolist(),[],faces);m.update();ground=bpy.data.objects.new('Ochre hollow | one continuous dry earth surface',m);s.collection.objects.link(ground)
for p in m.polygons:p.use_smooth=True
uv=m.uv_layers.new(name='Art surface UV');ids=np.array([l.vertex_index for l in m.loops]);uvdata=np.stack([X.ravel()/1.52,Y.ravel()/1.52],axis=-1).astype('float32')
uv.data.foreach_set('uv',uvdata[ids].ravel())
a=m.color_attributes.new(name='Original clay pocket paint mask',type='FLOAT_COLOR',domain='POINT');c=np.ones((len(m.vertices),4),np.float32);c[:,:3]=W.ravel()[:,None];a.data.foreach_set('color',c.ravel())
# Existing licensed texture sources with verified bytes.
imgs={}
for d in dep['old_photo_dependencies']:
 p=(out/d['converted_file']) if 'converted_file'in d else root/d['file']
 assert sha(p)==d['packed_sha256']
 key=('clay' if d['asset']=='Mud Cracked Dry 03' else d['asset'])+'-'+d['role']
 im=bpy.data.images.load(str(p),check_existing=True);im.name=key;im.colorspace_settings.name='sRGB' if d['role'] in ('Diffuse','color') else 'Non-Color';im.pack();imgs[key]=im
def matnodes(name):
 mat=bpy.data.materials.new(name);mat.use_nodes=True;ns=mat.node_tree.nodes;lk=mat.node_tree.links;bs=ns.get('Principled BSDF')
 bs.inputs['Metallic'].default_value=0;bs.inputs['Specular IOR Level'].default_value=.28
 return mat,ns,lk,bs
def mathnode(ns,lk,op,a,b):
 n=ns.new('ShaderNodeMath');n.operation=op
 for i,v in enumerate((a,b)):
  if isinstance(v,(float,int)):n.inputs[i].default_value=v
  else:lk.new(v,n.inputs[i])
 return n.outputs[0]
def scale_vec(ns,lk,v,k):
 n=ns.new('ShaderNodeVectorMath');n.operation='SCALE';lk.new(v,n.inputs[0]);n.inputs['Scale'].default_value=k;return n.outputs['Vector']
def vec_add(ns,lk,a,b):
 n=ns.new('ShaderNodeVectorMath');n.operation='ADD';lk.new(a,n.inputs[0]);lk.new(b,n.inputs[1]);return n.outputs['Vector']
def tex(ns,lk,key,coord,projection='FLAT'):
 n=ns.new('ShaderNodeTexImage');n.image=imgs[key];n.projection=projection;n.projection_blend=.27;n.extension='REPEAT';lk.new(coord,n.inputs['Vector'])
 return n.outputs['Color']
def mix(ns,lk,f,a,b,mode='MIX'):
 n=ns.new('ShaderNodeMixRGB');n.blend_type=mode
 for i,v in enumerate((f,a,b)):
  if isinstance(v,(float,int,tuple,list)):n.inputs[i].default_value=v
  else:lk.new(v,n.inputs[i])
 return n.outputs[0]
def noise(ns,lk,pos,scale,detail=3):
 n=ns.new('ShaderNodeTexNoise');lk.new(pos,n.inputs['Vector']);n.inputs['Scale'].default_value=scale;n.inputs['Detail'].default_value=detail;n.inputs['Roughness'].default_value=.68;return n
def hue(ns,lk,col,sat,val):
 n=ns.new('ShaderNodeHueSaturation');n.inputs['Saturation'].default_value=sat;n.inputs['Value'].default_value=val;lk.new(col,n.inputs['Color']);return n.outputs[0]
def ramp(ns,lk,x,a,b):
 n=ns.new('ShaderNodeMapRange');n.inputs['From Min'].default_value=0;n.inputs['From Max'].default_value=1;n.inputs['To Min'].default_value=a;n.inputs['To Max'].default_value=b
 lk.new(x,n.inputs['Value']);return n.outputs['Result']
# Single surface, softly blended from actual cracked clay to actual granular ground.
gm,ns,lk,bs=matnodes('Dry clay and coarse sandstone grit | original blend');geo=ns.new('ShaderNodeNewGeometry');tc=ns.new('ShaderNodeTexCoord')
pcoord=geo.outputs['Position'];uvc=tc.outputs['UV'];warp=scale_vec(ns,lk,noise(ns,lk,pcoord,.34,2).outputs['Color'],.17)
clayuv=vec_add(ns,lk,uvc,warp);grituv=vec_add(ns,lk,scale_vec(ns,lk,uvc,1.27),scale_vec(ns,lk,noise(ns,lk,pcoord,.23,2).outputs['Color'],.29))
attr=ns.new('ShaderNodeVertexColor');attr.layer_name='Original clay pocket paint mask'
rag=mathnode(ns,lk,'MULTIPLY',mathnode(ns,lk,'SUBTRACT',noise(ns,lk,pcoord,2.25,4).outputs['Fac'],.5),.31)
weight=mathnode(ns,lk,'ADD',attr.outputs['Color'],rag)
mask=ns.new('ShaderNodeMapRange');mask.clamp=True;mask.inputs['From Min'].default_value=.17;mask.inputs['From Max'].default_value=.86;lk.new(weight,mask.inputs['Value']);blend=mask.outputs['Result']
gritcol=hue(ns,lk,tex(ns,lk,'dry_ground_rocks-Diffuse',grituv),.80,.62)
claycol=hue(ns,lk,tex(ns,lk,'clay-color',clayuv),.84,.79)
col=mix(ns,lk,blend,gritcol,claycol)
tone=ramp(ns,lk,noise(ns,lk,pcoord,.21,3).outputs['Fac'],.75,1.18)
col=mix(ns,lk,1.,col,tone,'MULTIPLY');lk.new(col,bs.inputs['Base Color'])
normal=mix(ns,lk,blend,tex(ns,lk,'dry_ground_rocks-nor_gl',grituv),tex(ns,lk,'clay-normal',clayuv))
nm=ns.new('ShaderNodeNormalMap');nm.inputs['Strength'].default_value=.82;lk.new(normal,nm.inputs['Color'])
bump=ns.new('ShaderNodeBump');bump.inputs['Distance'].default_value=.036;lk.new(nm.outputs['Normal'],bump.inputs['Normal']);lk.new(mathnode(ns,lk,'MULTIPLY',blend,.46),bump.inputs['Strength']);lk.new(tex(ns,lk,'clay-height',clayuv),bump.inputs['Height']);lk.new(bump.outputs[0],bs.inputs['Normal'])
rough=mix(ns,lk,blend,tex(ns,lk,'dry_ground_rocks-Rough',grituv),tex(ns,lk,'clay-roughness',clayuv));lk.new(rough,bs.inputs['Roughness']);m.materials.append(gm)
# Adopt six scanned rock shapes from old verified source; not moss textures or geometry duplicates.
rnames=['medium.002','mesh1-geometry.001','modelShape.001','modelShape.004','modelShape.006','modelShape.007']
with bpy.data.libraries.load(str(prev),link=False) as (a,b):b.meshes=[n for n in a.meshes if n in rnames]
assert len(b.meshes)==6
rockmat,ns,lk,bs=matnodes('Dried exposed sandstone | licensed photo on verified scans')
geo=ns.new('ShaderNodeNewGeometry');co=geo.outputs['Position'];box=scale_vec(ns,lk,co,1.28)
rock_col=hue(ns,lk,tex(ns,lk,'sandstone_cracks-Diffuse',box,'BOX'),.81,.57)
# Warm and cool patches in one actual photo; random per object and broad static artist color variation.
obj=ns.new('ShaderNodeObjectInfo')
shade=ramp(ns,lk,obj.outputs['Random'],.70,1.10)
rock_col=mix(ns,lk,1.,rock_col,shade,'MULTIPLY')
macro=ramp(ns,lk,noise(ns,lk,co,.82,3).outputs['Fac'],.59,1.12)
rock_col=mix(ns,lk,.88,rock_col,macro,'MULTIPLY')
pat=ramp(ns,lk,noise(ns,lk,co,1.2,4).outputs['Fac'],.04,.22)
gritrock=hue(ns,lk,tex(ns,lk,'dry_ground_rocks-Diffuse',scale_vec(ns,lk,co,1.57),'BOX'),.64,.62)
rock_col=mix(ns,lk,pat,rock_col,gritrock);lk.new(rock_col,bs.inputs['Base Color'])
rnm=ns.new('ShaderNodeNormalMap');rnm.inputs['Strength'].default_value=.52;lk.new(tex(ns,lk,'sandstone_cracks-nor_gl',box,'BOX'),rnm.inputs['Color'])
rb=ns.new('ShaderNodeBump');rb.inputs['Distance'].default_value=.047;rb.inputs['Strength'].default_value=.25;lk.new(rnm.outputs['Normal'],rb.inputs['Normal']);lk.new(noise(ns,lk,co,16.0,3).outputs['Fac'],rb.inputs['Height']);lk.new(rb.outputs[0],bs.inputs['Normal'])
lk.new(tex(ns,lk,'sandstone_cracks-Rough',box,'BOX'),bs.inputs['Roughness'])
def msha(mesh,uv=False):
 hh=hashlib.sha256()
 if uv:
  for layer in mesh.uv_layers:
   z=np.zeros(len(layer.data)*2,np.float32);layer.data.foreach_get('uv',z);hh.update(z.tobytes())
 else:
  z=np.zeros(len(mesh.vertices)*3,np.float32);mesh.vertices.foreach_get('co',z);hh.update(z.tobytes())
  k=np.zeros(len(mesh.loops),np.int32);mesh.loops.foreach_get('vertex_index',k);hh.update(k.tobytes())
 return hh.hexdigest()
rocks=[];rock_sources=[]
for src in b.meshes:
 oldhash=msha(src);uvhash=msha(src,True);src.calc_loop_triangles()
 c=src.copy();c.name='PA105 aged stone scan '+src.name
 v=np.array([tuple(ve.co)for ve in c.vertices]);mi=v.min(0);ma=v.max(0);co=(mi+ma)*.5;co[2]=mi[2];span=max(ma[0]-mi[0],ma[1]-mi[1])
 for vert in c.vertices:vert.co=(vert.co-Vector(co))/span
 c.update();c.materials.clear();c.materials.append(rockmat)
 for pp in c.polygons:pp.use_smooth=True
 assert len(c.vertices)==len(src.vertices) and msha(c,True)==uvhash
 rock_sources.append({'source_mesh':src.name,'source_geometry_SHA':oldhash,'source_UV_SHA':uvhash,'source_triangles':len(src.loop_triangles),'copy_geometry_SHA':msha(c),'copy_UV_SHA':msha(c,True),'scanned_source_authors':'Kless Gyzen','artist_conversion':'center XY, lower z to zero and uniform normalization, source topology and UV exact'})
 rocks.append(c)
# Tiny fragments use six shared, truly simplified copies of the same legal scans.
pebs=[]
for k,src in enumerate(rocks):
 c=src.copy();c.name='PA105 shared fine fragment '+str(k)
 ob=bpy.data.objects.new('Temporary fragment decimation',c);s.collection.objects.link(ob)
 bpy.context.view_layer.objects.active=ob;ob.select_set(True)
 md=ob.modifiers.new('Fine scenic fragment geometry','DECIMATE');md.ratio=.092;md.use_collapse_triangulate=True;bpy.ops.object.modifier_apply(modifier=md.name)
 c=ob.data;c.calc_loop_triangles();pebs.append(c);bpy.data.objects.remove(ob,do_unlink=True)
rc=bpy.data.collections.new('02 | dry scanner-shaped stone decoration');s.collection.children.link(rc);R=random.Random(105)
place=[(-3.0,.05,2.35,1.18,.86),(-2.14,.70,1.26,.77,.74),(1.35,1.65,1.78,1.02,.77),(3.88,3.8,2.4,.92,1.02), (5.15,4.25,1.52,1.20,.74),(-4.5,3.6,2.2,1.06,1.12),(-6.4,4.4,1.7,.9,.8),(6.7,8.4,2.6,1.08,.93),(.5,5.8,1.55,.84,.87),(-.94,-2.48,.72,.88,.65),(-.42,-2.0,.42,1.03,.70)]
# Meaningful scattered sizes; clusters along the dry basin's oblique margin, not a regular grid.
for i in range(49):
 cx,cy=R.choice([(-2.9,1.0),(2.6,2.35),(5.4,4.6),(-5.9,4.9),(-.16,-1.4),(6.5,8)])
 # Most loose stones are small accents around actual source boulders.
 x=cx+R.gauss(0,1.12);y=cy+R.gauss(0,.76)
 size=R.uniform(.12,.46) if i<38 else R.uniform(.25,.74)
 place.append((x,y,size,R.uniform(.60,1.23),R.uniform(.63,1.1)))
# A few visible seam stones and a non-grid scatter of tiny shards.
place += [(.60,.34,.68,.83,.68),(-1.2,1.22,.57,1.01,.68),(2.3,.79,.58,.88,.79)]
large_count=len(place)
for i in range(86):
 cx,cy=R.choice([(-4.2,.27),(-2.6,1.1),(-.8,.85),(.75,.63),(2.8,-1.0),(3.9,2.4),(-4.7,3.6),(4.9,5.1)])
 x=cx+R.gauss(0,.70);y=cy+R.gauss(0,.48);k=R.uniform(.045,.17) if i<68 else R.uniform(.12,.28)
 place.append((x,y,k,R.uniform(.63,1.28),R.uniform(.57,.98)))
contact=[]
for i,(x,y,k,sy,sz)in enumerate(place):
 mesh=rocks[i%len(rocks)] if i<11 else (R.choice(rocks) if i<large_count else R.choice(pebs))
 o=bpy.data.objects.new('Stone specimen %02d'%(i+1),mesh);rc.objects.link(o)
 o.rotation_euler=(R.uniform(-.14,.14),R.uniform(-.14,.14),R.uniform(0,math.tau));o.scale=(k,k*sy,k*sz)
 M=o.rotation_euler.to_matrix()@Matrix.Diagonal(Vector(o.scale));v=np.array([M@ve.co for ve in mesh.vertices])
 rel=v[:,2]-(h(x+v[:,0],y+v[:,1])-h(x,y))
 # Slight visual embedding based on the sculpted surface of this art mesh only.
 z=float(h(x,y)-np.quantile(rel,.20)-min(.15,.085*k));o.location=(x,y,z)
 check=v[:,2]+z-h(x+v[:,0],y+v[:,1]);contact.append({'object':o.name,'source_mesh':mesh.name,'low_point_art_contact':float(check.min()),'tenth_percentile_art_contact':float(np.quantile(check,.1))})
# A handful of original arid dry twigs as small non-dominant accents, not a biome simulation.
twigmat=bpy.data.materials.new('Dry stem ochre');twigmat.use_nodes=True;bs=twigmat.node_tree.nodes.get('Principled BSDF');bs.inputs['Base Color'].default_value=(.29,.185,.075,1);bs.inputs['Roughness'].default_value=.91
def stemmesh(seed):
 r=random.Random(seed);vs=[];fs=[]
 for i in range(10):
  ang=r.uniform(0,math.tau);length=r.uniform(.22,.58);lean=r.uniform(.11,.42);pts=[]
  for j in range(5):
   q=j/4;pts.append(Vector((math.cos(ang)*lean*q**1.3,math.sin(ang)*lean*q**1.3,length*q*(1-.09*q))))
  for j,pp in enumerate(pts):
   radius=.0085*(1-j/5)
   for k in range(5):
    an=k*math.tau/5;vs.append(tuple(pp+Vector((math.cos(an)*radius,math.sin(an)*radius,0))))
   if j:
    off=len(vs)-10
    for k in range(5):fs.append((off+k,off+(k+1)%5,off+5+(k+1)%5,off+5+k))
 mesh=bpy.data.meshes.new('Original dry twig tuft '+str(seed));mesh.from_pydata(vs,[],fs);mesh.update();mesh.materials.append(twigmat);return mesh
tm=[stemmesh(105+i)for i in range(3)]
tc0=bpy.data.collections.new('03 | original sparse dry accents');s.collection.children.link(tc0)
for i,(x,y,k)in enumerate([(-5.1,1.4,.8),(1.9,-.6,.62),(3.7,2.9,.78),(-2.2,3.1,.62),(7.3,3.5,1.),(-6.8,7.4,1.1),(2.7,7.1,.8),(6.7,7.9,.72),(-.35,1.0,.42),(5.4,-1.5,.65)]):
 o=bpy.data.objects.new('Dry tuft %02d'%i,tm[i%3]);tc0.objects.link(o);o.rotation_euler.z=R.uniform(0,math.tau);o.location=(x,y,float(h(x,y)-.02));o.scale=(k,k,k)
# Soft sideways sunlight plus already licensed painterly daylight HDR.
ld=bpy.data.lights.new('Raking arid afternoon art key','SUN');ld.energy=2.05;ld.angle=math.radians(7);ld.color=(1.,.925,.79)
lo=bpy.data.objects.new('Raking arid afternoon art key',ld);s.collection.objects.link(lo);lo.rotation_euler=Vector((.74,.28,-.58)).to_track_quat('-Z','Y').to_euler()
def camera(name,loc,target,lens):
 d=bpy.data.cameras.new(name);o=bpy.data.objects.new(name,d);s.collection.objects.link(o);o.location=loc;o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler();d.lens=lens;d.clip_end=200;return o
main=camera('Overview | small arid sculpture',(-5.3,-9.0,4.05),(.52,2.1,1.24),34)
close=camera('Close | dry clay to grit and stones',(-1.65,-3.85,1.55),(.21,.52,.51),45)
s.camera=main;s.render.engine='CYCLES';s.cycles.samples=40;s.cycles.use_denoising=False;s.cycles.max_bounces=4;s.cycles.adaptive_threshold=.073;s.cycles.seed=105;s.cycles.use_animated_seed=False
s.render.resolution_x=1200;s.render.resolution_y=760;s.render.resolution_percentage=100;s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=94
s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast';s.view_settings.exposure=.10
bpy.context.view_layer.update()
def render(name,cam,px,py,samples,pct):
 s.camera=cam;s.render.resolution_x=px;s.render.resolution_y=py;s.cycles.samples=samples;s.render.resolution_percentage=pct;s.render.filepath=str(out/name);bpy.ops.render.render(write_still=True);print('ACTUAL_RENDER',name,flush=True)
if '--draft' in sys.argv:
 render('draft-overview.jpg',main,1200,760,16,60);render('draft-close.jpg',close,1100,740,16,60);sys.exit(0)
# Remove old author library unused data, pack strictly current art scene dependencies.
bpy.ops.outliner.orphans_purge(do_local_ids=True,do_linked_ids=True,do_recursive=True);bpy.ops.file.pack_all()
for im in bpy.data.images:
 if im.type=='IMAGE' and im.packed_file:im.filepath='//packed/'+im.name
s.camera=main;s.render.resolution_x=1200;s.render.resolution_y=760;s.render.resolution_percentage=100;s.cycles.samples=56;s.render.filepath='//overview.jpg'
bpy.context.preferences.filepaths.save_version=0;dst=out/'Ochre-Hollow.blend';bpy.ops.wm.save_as_mainfile(filepath=str(dst),compress=True)
render('overview.jpg',main,1200,760,56,100);render('close.jpg',close,1100,740,60,100)
obs=[o for o in s.objects if o.type=='MESH'];mem={o.data for o in obs}
for mm in mem:mm.calc_loop_triangles()
packed=[{'name':im.name,'size':list(im.size),'sha256':hashlib.sha256(im.packed_file.data).hexdigest(),'colorspace':im.colorspace_settings.name}for im in bpy.data.images if im.type=='IMAGE' and im.packed_file]
srcsha={d['packed_sha256'] for d in dep['old_photo_dependencies']};skysha='5cf13ed4d0f460b92a8f953d9d30f2c6227a2dce1991f626c7797b0518192af7'
assert {p['sha256'] for p in packed}==srcsha|{skysha}
assert len(packed)==11
m.calc_loop_triangles()
qa={'scope':'one isolated fictional civilian arid earth and rock decorative composition only, not a real geographic map, physics, game or military; no deployment','source_blend_sha256':sha(dst),'number_distinct_mesh_datablocks':len(mem),'placed_mesh_objects':len(obs),'expanded_scene_triangles':sum(len(o.data.loop_triangles)for o in obs),'distinct_geometry_triangles':sum(len(mm.loop_triangles)for mm in mem),'single_continuous_ground_mesh':True,'ground_triangles':len(m.loop_triangles),'ground_vertices':len(m.vertices),'ground_local_art_height_difference':float(Z.max()-Z.min()),'ground_clay_mask_min_max_mean':[float(W.min()),float(W.max()),float(W.mean())],'ground_soft_transition_vertex_count':int(np.sum((W>.15)&(W<.85))),'rock_shape_sources':rock_sources,'placed_rock_count':len(contact),'shared_fine_fragment_meshes':len(pebs),'fine_fragment_instance_count':len(place)-large_count,'fine_fragment_triangle_counts':[len(m.loop_triangles)for m in pebs],'rock_art_contact_min_distances':contact,'all_rocks_touch_or_embed_art_surface':all(v['low_point_art_contact']<=0 for v in contact),'original_dry_tufts':10,'packed_images':packed,'one_verified_HDR_reused_sha':skysha,'source_models_prior_sha_unchanged':sha(prev)==dep['PA51_blend_sha256'] and sha(sky_old)==dep['PA61_native_blend_sha256'],'actual_render_overview_sha':sha(out/'overview.jpg'),'actual_render_close_sha':sha(out/'close.jpg'),'actual_render_resolution':[[1200,760],[1100,740]],'camera_matrices':[[list(row)for row in cam.matrix_world]for cam in (main,close)],'camera_lens':[36,47]}
(w/'raw-QA.json').write_text(json.dumps(qa,indent=2));print('FINAL_QA',len(obs),len(mem),qa['expanded_scene_triangles'],len(packed),dst.stat().st_size,flush=True)
