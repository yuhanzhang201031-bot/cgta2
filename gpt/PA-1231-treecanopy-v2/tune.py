import bpy,pathlib,json,math,struct,hashlib,random
from mathutils import Vector,Matrix
P=pathlib.Path(__file__).resolve().parent;O=P/'pack';sc=bpy.context.scene
lods=[bpy.data.collections[f'LOD{i} mature tree pair'] for i in range(3)]
for c in lods:c.hide_viewport=False;c.hide_render=False
bpy.context.view_layer.update()
def components(m):
 n=len(m.vertices);adj=[[] for _ in range(n)]
 for e in m.edges:a,b=e.vertices;adj[a].append(b);adj[b].append(a)
 done=set();res=[]
 for i in range(n):
  if i in done:continue
  seen={i};stack=[i]
  while stack:
   a=stack.pop()
   for j in adj[a]:
    if j not in seen:seen.add(j);stack.append(j)
  done.update(seen);res.append(seen)
 return res
def fingerprint(o):
 m=o.data;b=bytearray()
 for v in m.vertices:b.extend(struct.pack('<3f',*v.co))
 for v in m.loops:b.extend(struct.pack('<I',v.vertex_index))
 for uv in m.uv_layers:
  for x in uv.data:b.extend(struct.pack('<2f',*x.uv))
 for row in o.matrix_world:b.extend(struct.pack('<4f',*row))
 for mat in m.materials:
  b.extend(mat.name.encode())
  for node in mat.node_tree.nodes:
   if node.type=='TEX_IMAGE' and node.image and node.image.packed_file:b.extend(hashlib.sha256(node.image.packed_file.data).digest())
 return hashlib.sha256(b).hexdigest()
near_f={o.name:fingerprint(o) for c in lods[:2] for o in c.objects if o.type=='MESH'}
stats={}
for kind,maxenlarge in [('Maple',1.125),('Pine',1.22)]:
 near=bpy.data.objects[kind+'_LOD0_Foliage'];far=bpy.data.objects[kind+'_LOD2_Foliage'];far.data=far.data.copy();m=far.data
 nw=[near.matrix_world@v.co for v in near.data.vertices];lo=[min(v[i] for v in nw) for i in range(3)];hi=[max(v[i] for v in nw) for i in range(3)]
 center=Vector([(lo[i]+hi[i])*.5 for i in range(3)]);half=Vector([(hi[i]-lo[i])*.5 for i in range(3)])
 # Keep the fine silhouettes from actual 3D author cards; enlarge organic groups as a unit.
 verts=[v.co.copy() for v in m.vertices];comps=components(m);factors=[]
 for ids in comps:
  if not ids:continue
  cen=sum((verts[k] for k in ids),Vector())/len(ids);cw=far.matrix_world@cen
  edge=max(abs(cw.x-center.x)/half.x,abs(cw.y-center.y)/half.y,abs(cw.z-center.z)/half.z)
  factor=1+(maxenlarge-1)*(1-.42*max(0,min(1,edge))**1.8)
  # Uniform per-card limit: respect original near crown bounds plus very small geometric tolerance.
  limit=factor
  for idx in ids:
   w=far.matrix_world@verts[idx];d=w-cw
   for ax in range(3):
    pad=.022
    if d[ax]>1e-6:limit=min(limit,max(1,(hi[ax]+pad-cw[ax])/d[ax]))
    if d[ax]<-1e-6:limit=min(limit,max(1,(lo[ax]-pad-cw[ax])/d[ax]))
  factor=max(1,limit);factors.append(factor)
  for idx in ids:m.vertices[idx].co=cen+(verts[idx]-cen)*factor
 m.update();stats[kind]={'cards':len(comps),'mean_scale':sum(factors)/len(factors),'min_scale':min(factors),'max_scale':max(factors),'geometry_method':'uniform card component expansion around original centroid with near AABB limiting','near_bounds':[lo,hi]}
assert all(fingerprint(bpy.data.objects[n])==v for n,v in near_f.items())
(O/'geometry-adjustment.json').write_text(json.dumps({'near_middle_fingerprints':near_f,'near_middle_unchanged':True,'species':stats},indent=2))
# Save editable candidate with stage and usual LOD0 view, not transparency.
for i,c in enumerate(lods):c.hide_render=(i!=0);c.hide_viewport=(i!=0)
bpy.context.view_layer.update();bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(P/'candidate.blend'),compress=True)
# Same camera/mask settings used in PA41, before material balancing.
for i,c in enumerate(lods):c.hide_render=(i!=2);c.hide_viewport=(i!=2)
bpy.data.collections['Root beds / presentation'].hide_render=True
cam=sc.camera;cam.location=(0,-34,8);cam.rotation_euler=(Vector((0,0,8))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.type='ORTHO';cam.data.ortho_scale=25;cam.data.lens=40
sc.render.engine='CYCLES';sc.render.resolution_x=700;sc.render.resolution_y=500;sc.render.resolution_percentage=100;sc.render.film_transparent=True;sc.render.image_settings.file_format='PNG';sc.render.image_settings.color_mode='RGBA';sc.cycles.samples=6;sc.cycles.use_adaptive_sampling=False;sc.render.threads_mode='FIXED';sc.render.threads=4;sc.render.filepath=str(P/'pre-tint-mask.png');bpy.ops.render.render(write_still=True)
