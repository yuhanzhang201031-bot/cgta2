import bpy,math,json,hashlib,struct
from pathlib import Path
from mathutils import Vector
from math import sin,cos,pi
P=Path(__file__).resolve().parent;OLD=P.parent/'PA-1231-marigoldclose'
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
original_paths=['MarigoldClose.blend','MarigoldClose-LOD0.glb','MarigoldClose-LOD1.glb','PA-97-MarigoldClose.zip','06-Entry-detail.jpg']+[str(f.relative_to(OLD)) for f in sorted((OLD/'sources').iterdir()) if f.is_file()]
before_paths={s:sha(OLD/s) for s in original_paths}
bpy.ops.wm.open_mainfile(filepath=str(OLD/'MarigoldClose.blend'));bpy.context.preferences.filepaths.save_version=0;sc=bpy.context.scene
c0=bpy.data.collections['LOD0 / Marigold Close'];c1=bpy.data.collections['LOD1 / Marigold Close']
def fingerprint(o):
 m=o.data;m.calc_loop_triangles();h=hashlib.sha256()
 def packnums(x):h.update(struct.pack('<'+'d'*len(x),*x))
 for v in m.vertices:packnums(tuple(v.co))
 for p in m.polygons:
  h.update(struct.pack('<I',len(p.vertices)));h.update(struct.pack('<'+'I'*len(p.vertices),*p.vertices));h.update(struct.pack('<I',p.material_index))
 for uv in m.uv_layers:
  h.update(uv.name.encode())
  for x in uv.data:packnums(tuple(x.uv))
 for ma in m.materials:h.update(ma.name.encode())
 for row in o.matrix_world:packnums(tuple(row))
 return h.hexdigest()
def fp(col):return {o.name:fingerprint(o) for o in col.objects if o.type=='MESH'}
base0=fp(c0);base1=fp(c1)
materials={m.name:hashlib.sha256(repr([(n.bl_idname,n.name,[(i.name,str(getattr(i,'default_value',''))) for i in n.inputs]) for n in m.node_tree.nodes]).encode()).hexdigest() for m in bpy.data.materials if m.use_nodes and m.node_tree}
images={i.name:hashlib.sha256(i.packed_file.data).hexdigest() for i in bpy.data.images if i.packed_file}
record={'old_assets_before':before_paths,'near_before_fingerprints':base0,'far_before_fingerprints':base1,'base_materials':materials,'packed_image_sha':images}
# Actual fixed source camera; preserve the editable studio wide camera after proof renders.
cam=sc.camera;oldmatrix=cam.matrix_world.copy();oldtype=cam.data.type;oldlens=cam.data.lens;oldscale=cam.data.ortho_scale;oldres=(sc.render.resolution_x,sc.render.resolution_y);oldsamples=sc.cycles.samples
cam.data.type='PERSP';cam.data.lens=44;cam.location=(4.8,-13.0,3.65);cam.rotation_euler=(Vector((.3,-3.1,3.1))-cam.location).to_track_quat('-Z','Y').to_euler();sc.render.resolution_x=1170;sc.render.resolution_y=850;sc.render.resolution_percentage=100;sc.cycles.samples=28
sc.render.threads_mode='FIXED';sc.render.threads=4;c0.hide_render=c0.hide_viewport=False;c1.hide_render=c1.hide_viewport=True
sc.render.filepath=str(P/'01-Original-local.jpg');
if not (P/'01-Original-local.jpg').exists():bpy.ops.render.render(write_still=True)
trim=bpy.data.materials['Warm locally rubbed stone'];stone=bpy.data.materials['Worn ashlar limestone'];iron=bpy.data.materials['Blackened old wrought metal'];dark=bpy.data.materials['Neutral studio floor']
# Existing central front opening geometry was measured from the authored model, not a real doorway.
front=-3.31;spring=2.8368;hi=3.1468;L=.665
keystone=bpy.data.objects['L0 / Old slightly proud carved door keystone']
record['replaced_near_object']=keystone.name
# The old rectangular square overlay overhung below the arch crown. A restrained beveled tapered wedge:
# lower outline does not fill any portion of the actual arch opening.
outline=[(-.084,hi+.005),(.084,hi+.005),(.122,hi+.129),(.101,hi+.139),(-.101,hi+.139),(-.122,hi+.129)]
centerz=hi+.074;N=len(outline);vs=[]
for dep,fac in [(.260,1.),(.282,1.),(.295,.86)]:
 for x,z in outline:vs.append((x*fac,front-dep,centerz+(z-centerz)*fac))
faces=[tuple(range(N-1,-1,-1)),tuple(range(2*N,3*N))]
for j in range(2):
 for k in range(N):faces.append((j*N+k,j*N+(k+1)%N,(j+1)*N+(k+1)%N,(j+1)*N+k))
m=keystone.data;m.clear_geometry();m.from_pydata(vs,[],faces);m.update();assert len(m.materials)==1 and m.materials[0]==trim
# Local patch meshes, preserving all original geometry besides the one stone.
G={}
def add(n,vs,fs,m):
 V,F=G.setdefault((n,m.name),([],[]));k=len(V);V.extend(vs);F.extend([tuple(k+i for i in f) for f in fs])
def box(n,p,s,m):
 x,y,z=p;a,b,c=[i/2 for i in s];v=[(x+i*a,y+j*b,z+k*c) for k in(-1,1) for j in(-1,1) for i in(-1,1)];add(n,v,[(0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),(0,4,6,2),(1,3,7,5)],m)
# Narrow warm mortar lying 27 mm behind visible stone face. Do not flatten normal dark interior reveal.
# Annular backing excludes the opening and visual outside rim.
for j in range(24):
 a=j*pi/24;b=(j+1)*pi/24
 q=[(L+.012,.31+.012),(L+.107,.31+.107)]
 v=[]
 for dep in [.210,.239]:
  for t in [a,b]:
   for xx,zz in q:v.append((xx*cos(t),front-dep,spring+zz*sin(t)))
 add('Local recessed curved mortar behind arch blocks',v,[(4,5,7,6),(0,2,3,1),(0,1,5,4),(2,6,7,3),(0,4,6,2),(1,3,7,5)],trim)
# Original jamb visible stone face d=.295; mortar is recessed 54 mm. Shadow return remains intact.
for q in [-1,1]:
 box('Local recessed mortar backing at central stone jamb',(q*(L+.035),front-.222,(spring+.12)*.5),(.115,.038,spring-.12),trim)
# Natural visual dark joint is intentionally retained. Reduce black void between original ivory/sage facade shells
# with a subdued mineral seam backing recessed 70mm from their visible front surface.
box('Recessed muted mineral backing inside existing visible wall joint',(2.91,-3.348,3.29),(.104,.084,6.56),dark)
# Reconstruct the missing decorative left rail return on two central balconies.
# Match original rail cross-section and endpoints, and keep a circular anchor visible near the wall.
def tube(n,p,q,r,m,N=8):
 p,q=Vector(p),Vector(q);d=q-p
 if d.length<1e-8:return
 d.normalize();a=d.cross(Vector((0,0,1)))
 if a.length<.001:a=d.cross(Vector((1,0,0)))
 a.normalize();b=d.cross(a);v=[tuple(c+r*(cos(j*2*pi/N)*a+sin(j*2*pi/N)*b)) for c in (p,q) for j in range(N)]
 add(n,v,[(i,(i+1)%N,N+(i+1)%N,N+i) for i in range(N)]+[tuple(range(N-1,-1,-1)),tuple(range(N,2*N))],m)
span=(5.72-.30)/3;z=7.32*.49;dep=.82;width=1.27+.52
for u in [-span,span]:
 xx=u-width/2;yr=front-(dep*.58-.025)
 for h in [z+.23,z+.98]:
  tube('Rounded continuous balcony rail short side return',(xx,yr+.007,h),(xx,front-.163,h),.031,iron)
  # Decorative near-wall circular anchor. Existing rail reaches this; neither window opening nor silhouette grows.
  tube('Small circular iron rail terminal rose',(xx,front-.164,h),(xx,front-.139,h),.052,iron,14)
  xxright=u+width/2
  tube('Small circular opposite iron rail terminal rose',(xxright,front-.168,h),(xxright,front-.142,h),.052,iron,14)
 # A single discreet left end infill return picket; avoid duplicate coincident post at old endpoints.
 yy=(yr+front-.163)/2
 tube('One fine return-side iron picket',(xx,yy,z+.23),(xx,yy,z+.98),.015,iron,6)
for (n,mn),(vs,fs) in G.items():
 me=bpy.data.meshes.new('PA101 '+n);me.from_pydata(vs,[],fs);me.update();o=bpy.data.objects.new('PA101 '+n,me);c0.objects.link(o);me.materials.append(bpy.data.materials[mn])
after0=fp(c0);after1=fp(c1)
assert after1==base1 and all(after0[n]==h for n,h in base0.items() if n!=keystone.name)
assert len(after0)>len(base0)
record['new_near_objects']=sorted(set(after0)-set(base0))
record['preserved_near_mesh_fingerprints']=len(base0)-1
record['preserved_far_mesh_fingerprints']=len(base1)
record['near_after_fingerprints']=after0
record['far_after_fingerprints']=after1
for i in bpy.data.images:
 if i.packed_file:assert hashlib.sha256(i.packed_file.data).hexdigest()==images[i.name]
sc.render.filepath=str(P/'02-Revised-local.jpg');bpy.ops.render.render(write_still=True)
# Keep original wide inspection camera unchanged in delivered editable. Export only revised near; no far GLB duplicate.
cam.matrix_world=oldmatrix;cam.data.type=oldtype;cam.data.lens=oldlens;cam.data.ortho_scale=oldscale;sc.render.resolution_x,sc.render.resolution_y=oldres;sc.cycles.samples=oldsamples
bpy.ops.object.select_all(action='DESELECT')
for o in c0.objects:o.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(P/'MarigoldClose-LOD0-PA101.glb'),export_format='GLB',use_selection=True,export_texcoords=True,export_extras=True,export_animations=False)
bpy.ops.object.select_all(action='DESELECT');sc.render.filepath='//03-Wide-optional.jpg';bpy.ops.wm.save_as_mainfile(filepath=str(P/'MarigoldClose-PA101.blend'),compress=True)
record['old_assets_after']={s:sha(OLD/s) for s in original_paths};assert record['old_assets_after']==before_paths
record['recorded_camera']={'location':[4.8,-13.,3.65],'look_at':[.3,-3.1,3.1],'lens_mm':44,'resolution':[1170,850],'cycles_samples':28}
(P/'retention.json').write_text(json.dumps(record,indent=2)+'\n')
print('preserved near',record['preserved_near_mesh_fingerprints'],'far',record['preserved_far_mesh_fingerprints'],'new',record['new_near_objects'])
