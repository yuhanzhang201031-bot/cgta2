"""An independent ordinary fictional static art background layer for the exact PA155 scene."""
from pathlib import Path
import bpy,hashlib,json,math,struct,random
from mathutils import Matrix,Vector
P=Path(__file__).resolve().parent;R=P.parent;D=json.loads((P/'dependencies.json').read_text())
def fsha(p):
 with p.open('rb')as f:return hashlib.file_digest(f,'sha256').hexdigest()
base=R/D['base_file'];assert fsha(base)==D['base_sha']
for r in D['sources']:assert fsha(R/r['existing_file'])==r['member_sha256']
bpy.ops.wm.open_mainfile(filepath=str(base));s=bpy.context.scene;bpy.context.preferences.filepaths.save_version=0
oldobjs=list(s.objects);oldmats=list(bpy.data.materials);oldimgs=list(bpy.data.images)
def norm(x):
 if isinstance(x,(int,bool,str)):return x
 if isinstance(x,float):return round(x,8)
 try:return [norm(v)for v in x]
 except TypeError:return str(x)
def geom(o):
 h=hashlib.sha256()
 for v in o.data.vertices:h.update(struct.pack('<fff',*v.co))
 for p in o.data.polygons:h.update(struct.pack('<I',len(p.vertices)));h.update(struct.pack('<'+'I'*len(p.vertices),*p.vertices));h.update(struct.pack('<I',p.material_index))
 for u in o.data.uv_layers:
  h.update(u.name.encode())
  for q in u.data:h.update(struct.pack('<ff',*q.uv))
 return h.hexdigest()
def mat_sig(m):
 nt=m.node_tree
 if nt is None:return None
 ns=[]
 for n in nt.nodes:
  v={'name':n.name,'type':n.bl_idname,'inputs':{sk.identifier:norm(sk.default_value)for sk in n.inputs if hasattr(sk,'default_value')}}
  if hasattr(n,'image')and n.image:v['image']=n.image.name
  if hasattr(n,'color_ramp'):v['ramp']=[(e.position,list(e.color))for e in n.color_ramp.elements]
  for k in ['operation','blend_type','interpolation','distribution','sky_type','extension','vector_type','offset','offset_frequency','squash','squash_frequency']:
   if hasattr(n,k):v[k]=norm(getattr(n,k))
  ns.append(v)
 return {'nodes':ns,'links':sorted([a.from_node.name,a.from_socket.identifier,a.to_node.name,a.to_socket.identifier]for a in nt.links)}
def ob_sig(o):
 d={'matrix':norm(o.matrix_world),'type':o.type,'hide_render':o.hide_render,'parent':o.parent.name if o.parent else None}
 if o.type=='MESH':d['geom']=geom(o);d['material_slots']=[m.name if m else None for m in o.data.materials]
 if o.type=='CAMERA':d['lens']=o.data.lens;d['sensor_width']=o.data.sensor_width;d['shift_xy']=[o.data.shift_x,o.data.shift_y]
 if o.type=='LIGHT':d['light']=[o.data.type,o.data.energy,list(o.data.color)]
 return d
def snapshot():
 return {'objs':{o.name:ob_sig(o)for o in oldobjs},'mats':{m.name:mat_sig(m)for m in oldmats},'imgs':{i.name:hashlib.sha256(i.packed_file.data).hexdigest()if i.packed_file else None for i in oldimgs if i.source=='FILE'},
 'world':[(q.name,[(sk.identifier,norm(sk.default_value))for sk in q.inputs if hasattr(sk,'default_value')])for q in s.world.node_tree.nodes],
 'settings':{'camera':s.camera.name,'x':s.render.resolution_x,'y':s.render.resolution_y,'samples':s.cycles.samples,'seed':s.cycles.seed,'exposure':s.view_settings.exposure}}
# fix comprehensions before execution
def digest(q):return hashlib.sha256(json.dumps(q,ensure_ascii=False,sort_keys=True).encode()).hexdigest()
oldstate=snapshot();pre=digest(oldstate)
c=bpy.data.collections.new('PA162 | removable civilian distant art only');s.collection.children.link(c)
def tocoll(o):
 for q in list(o.users_collection):q.objects.unlink(o)
 c.objects.link(o)
def bounds(obs):
 a=[o.matrix_world@v.co for o in obs if o.type=='MESH'for v in o.data.vertices]
 return [[min(v[i]for v in a)for i in range(3)],[max(v[i]for v in a)for i in range(3)]]
def T(x,y,z,yaw=0):return Matrix.Translation((x,y,z))@Matrix.Rotation(math.radians(yaw),4,'Z')
placement={'library':(-65.0,35.0,-.215,0),'meridian':(-75.0,-13.0,-.415,0),'marigold':(-46.0,3.5,-.155,15)}
proof=[]
for d in D['sources']:
 q=d['label'];old=set(s.objects);bpy.ops.import_scene.gltf(filepath=str(R/d['existing_file']));obs=list(set(s.objects)-old);bpy.context.view_layer.update()
 M=T(*placement[q]);meshes=[o for o in obs if o.type=='MESH'];orig={o:o.matrix_world.copy()for o in meshes};h={o:geom(o)for o in meshes};mats={o:[m.name for m in o.data.materials]for o in meshes}
 for o in meshes:o.parent=None;o.matrix_world=orig[o];tocoll(o)
 for o in obs:
  if o not in meshes:bpy.data.objects.remove(o,do_unlink=True)
 for o in meshes:o.name='PA162 far '+q+' | '+o.name;o.matrix_world=M@orig[o]
 bpy.context.view_layer.update()
 assert all(geom(o)==h[o]and [m.name for m in o.data.materials]==mats[o]for o in meshes)
 bb=bounds(meshes);assert bb[1][0]<-25.01
 tri=0
 for o in meshes:o.data.calc_loop_triangles();tri+=len(o.data.loop_triangles)
 proof.append({'source':q,'mesh_count':len(meshes),'triangles':tri,'source_member_sha':d['member_sha256'],'placed_bounds':bb,'source_meshes_unchanged':True,'placement_transform_only':True})
# Ordinary landscaping artwork behind existing staged foreground, no roads or functional routes.
def mesh(name,v,f,mat):
 m=bpy.data.meshes.new(name);m.from_pydata(v,[],f);m.update();o=bpy.data.objects.new(name,m);c.objects.link(o);m.materials.append(mat);return o
def box(name,a,b,mat):
 x,y,z=a;X,Y,Z=b
 return mesh(name,[(x,y,z),(X,y,z),(X,Y,z),(x,Y,z),(x,y,Z),(X,y,Z),(X,Y,Z),(x,Y,Z)],[(0,3,2,1),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,6,7)],mat)
turf=bpy.data.materials['Quiet mottled olive scenery outside courtyard']
stone=bpy.data.materials['Weathered cut limestone — ordinary surface']
# Background only, source foreground plane remains in place.
mesh('PA162 ordinary quiet distant scene backing',[(-105,-72,-.426),(-25.025,-72,-.426),(-25.025,72,-.426),(-105,72,-.426)],[(0,1,2,3)],turf)
# A lightly weathered apron / foliage backdrop and a low scenic stone trim, placed far from front entrances.
def ringedbed(name,x,y,rx,ry):
 n=54
 def ell(a,b,zz):return [(x+a*math.cos(2*math.pi*i/n),y+b*math.sin(2*math.pi*i/n),zz)for i in range(n)]
 v=ell(rx,ry,-.415)+ell(rx,ry,-.265)+ell(rx-.16,ry-.16,-.245)+ell(rx-.19,ry-.19,-.31)
 f=[]
 for j in range(3):f +=[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i)for i in range(n)]
 o=mesh(name,v,f,stone)
 q=mesh(name+' planting',ell(rx-.18,ry-.18,-.27),[tuple(range(n))],turf)
 return [o,q]
root=[o for o in oldobjs if o.name.startswith('Source Existing tree visual accents | Park_Oak__')]
assert len(root)==2
trees=[]
# Place only beyond the existing visible quarter. All new assets have x<-25 and are farther than every preserved foreground asset.
for j,(x,y,rx,ry,angle,scale) in enumerate([(-31.2,9.3,2.3,1.6,22,.83),(-31.7,15.9,2.5,1.65,73,.76),(-32.6,-9.0,2.2,1.5,-31,.72),(-38.1,22.4,2.5,1.75,154,.83)]):
 ringedbed('PA162 low planted stone border detail '+str(j+1),x,y,rx,ry)
 M=Matrix.Translation((x,y,-.25))@Matrix.Rotation(math.radians(angle),4,'Z')@Matrix.Scale(scale,4)@Matrix.Translation((-7.0,2.8,-.305))
 obs=[]
 for a in root:
  o=a.copy();o.data=a.data;o.name='PA162 licensed original tree scenery '+str(j+1)+' | '+a.name.split('| ')[-1];c.objects.link(o);o.matrix_world=M@a.matrix_world;obs.append(o)
 bb=bounds(obs);assert bb[1][0]<-25.01
 trees.append({'placement':j+1,'source_mesh_pointers_reused':all(o.data==a.data for o,a in zip(obs,root)),'bounds':bb})
# Moderate low decorative wall/green screen behind lower courtyard, not a navigable street or engineering form.
# Use small separate stone borders only, no functional physical systems.
for k in range(6):
 # gentle offset decorative stone edge behind earlier tree clusters
 y=8.2+k*1.15
 box('PA162 low scenic separated stone edge',(-30.1,y,-.415),(-29.8,y+1.05,-.03),stone)
bpy.context.view_layer.update();assert digest(snapshot())==pre
# Pack additional imported images (old source images already packed, untouched).
bpy.ops.file.pack_all();assert digest(snapshot())==pre
(P/'initial-proof.json').write_text(json.dumps({'old_source_sha':fsha(base),'source_before_after_exact':pre,'old_objects':len(oldobjs),'old_mesh_count':sum(o.type=='MESH' for o in oldobjs),'old_materials':len(oldmats),'old_images':len(oldimgs),'new_art_source_groups':proof,'new_tree_instance_groups':trees,'new_designs':0},ensure_ascii=False,indent=2)+'\n')
# Write only the new independent collection and its packed data, not the entire PA155 scene.
bpy.data.libraries.write(filepath=str(P/'PA162-Distant-Art-Layer.blend'),datablocks={c},fake_user=True,compress=True)
# Low-sample actual visual test of both fixed original cameras; source settings remain unchanged until render.
import sys
if '--no-preview' in sys.argv:sys.exit(0)
for j,name in enumerate(['01 Art courtyard overview','02 Art lower courtyard eye-level'],1):
 s.camera=bpy.data.objects[name];s.render.resolution_x=860;s.render.resolution_y=578;s.cycles.samples=10;s.render.filepath=str(P/f'preview-{j}.jpg')
 bpy.ops.render.render(write_still=True)
