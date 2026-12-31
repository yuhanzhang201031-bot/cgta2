"""PA96 static independent visual tree-pit detail. No old scene object edits."""
from pathlib import Path
import bpy,math,random,json,hashlib,os,struct
import numpy as np
from mathutils import Vector,Matrix
from mathutils.bvhtree import BVHTree
r=Path.cwd();p=r.parent;out=r/'pack';deps=r/'dependencies';meta=json.loads((out/'inputs.json').read_text());base=Path(os.environ.get('PA96_BASE_BLEND',str(p/'PA-1231-wetstreet-v2/Rainline-Row-v2.blend')))
def sha(f):return hashlib.sha256(f.read_bytes()).hexdigest()
assert sha(base)==meta['previous_sources']['PA-1231-wetstreet-v2/Rainline-Row-v2.blend']['sha256']
for a,x in meta['materials'].items():
 for rel,rec in x.get('adapted_files',x.get('files',{})).items():assert sha(deps/rel)==rec['sha256']
bpy.ops.wm.open_mainfile(filepath=str(base));bpy.context.preferences.filepaths.save_version=0;s=bpy.context.scene;s.frame_set(2);bpy.context.view_layer.update()
def fingerprint(o):
 arr=[str(tuple(tuple(x)for x in o.matrix_world)).encode(),o.type.encode(),str(o.parent.name if o.parent else '').encode()]
 if o.type=='MESH':
  m=o.data;v=np.empty(len(m.vertices)*3,np.float32);m.vertices.foreach_get('co',v);lo=np.empty(len(m.loops),np.int32);m.loops.foreach_get('vertex_index',lo);arr.extend([v.tobytes(),lo.tobytes()])
  for u in m.uv_layers:
   a=np.empty(len(u.data)*2,np.float32);u.data.foreach_get('uv',a);arr.append(a.tobytes())
  arr.append(str([a.material.name if a.material else ''for a in o.material_slots]).encode())
 return hashlib.sha256(b''.join(arr)).hexdigest()
orig={o.name:fingerprint(o)for o in bpy.data.objects}
cx,cy=-16.,-19.2;west=bpy.data.collections['Maple street tree west'];root=next(o for o in west.objects if 'RootButtress' in o.name);wood=next(o for o in west.objects if 'Wood' in o.name)
root_geo=BVHTree.FromPolygons([v.co.copy()for v in root.data.vertices],[list(q.vertices)for q in root.data.polygons],all_triangles=False)
wood_geo=BVHTree.FromPolygons([v.co.copy()for v in wood.data.vertices],[list(q.vertices)for q in wood.data.polygons],all_triangles=False)
def treehit(x,y,ob,bv):
 mt=ob.matrix_world;iv=mt.inverted();P=Vector((cx+x,cy+y,.9));D=Vector((0,0,-1));v,_,_,_=bv.ray_cast(iv@P,iv.to_3x3()@D)
 if v is None:return None
 q=mt@v
 return float(q.z) if q.z<=.90 else None
def avoid_root(x,y,r):
 pts=[(x,y)]+[(x+r*math.cos(a),y+r*math.sin(a))for a in [i*math.tau/8 for i in range(8)]]
 return any((treehit(x,y,root,root_geo)or -9)>.202 or (treehit(x,y,wood,wood_geo)or -9)>.202 for x,y in pts)
def avoid_grate(x,y,rr):
 return min(max(abs(x-(-.9+.36*i))-.1,abs(y+.88)-.11)for i in range(6))<rr+.014
# Existing source tree, original roots, original border and paving preserved. New presentation camera chosen
# after conservative foliage ray/occlusion checks; both before and after use identical frame, camera and lighting.
camcoll=bpy.data.collections.new('PA96 local inspection camera');s.collection.children.link(camcoll)
cd=bpy.data.cameras.new('PA96 tree pit detail');cam=bpy.data.objects.new('PA96 tree pit detail',cd);camcoll.objects.link(cam);cam.location=(cx+2.8,cy,1.45);cam.rotation_euler=(Vector((cx+.02,cy,.42))-cam.location).to_track_quat('-Z','Y').to_euler();cd.lens=33;cd.sensor_width=36;s.camera=cam
s.cycles.samples=48;s.cycles.use_denoising=False;s.render.threads_mode='FIXED';s.render.threads=2;s.render.resolution_x=1000;s.render.resolution_y=700;s.render.resolution_percentage=100;s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=93
s.render.filepath=str(out/'01-original-treepit.jpg');bpy.ops.render.render(write_still=True)
c=bpy.data.collections.new('PA96 · one existing pit optional visual additions');s.collection.children.link(c)
def newmesh(n,verts,faces,mat,uv=None):
 m=bpy.data.meshes.new(n+' mesh');m.from_pydata(verts,[],faces);m.materials.append(mat);m.update();o=bpy.data.objects.new(n,m);c.objects.link(o);o.location=(cx,cy,0)
 if uv is not None:
  ul=m.uv_layers.new(name='UVMap');ul.data.foreach_set('uv',[k for v in uv for k in v])
 return o
def zsurf(x,y):
 # restrained, below original curb: slightly lift the decorative leaf bed over flat original soil.
 # edge tapers under the original curb lip; existing root remains embedded, grate tops remain visible.
 ex=max(0,min((1.30-abs(x))/.20,(1.19-abs(y))/.18,1));ex=ex*ex*(3-2*ex)
 rr=math.exp(-((x+.015)/.65)**2-((y-.04)/.77)**2)
 return .178+.009*ex+.0045*rr*ex+.0027*ex*math.sin(12*x+5*y)*math.cos(8*y-3*x)
mat=bpy.data.materials.new('PA96 CC0 leaf litter tree-pit surface');mat.use_nodes=True;nd=mat.node_tree.nodes;li=mat.node_tree.links;bs=nd.get('Principled BSDF');tn={}
for k,f,cs in [('color','treepit-diffuse-wet.jpg','sRGB'),('normal','nor_gl.jpg','Non-Color'),('rough','Rough.jpg','Non-Color')]:
 t=nd.new('ShaderNodeTexImage');t.label='PA96 source '+k;t.image=bpy.data.images.load(str(deps/'forest_leaves_02'/f));t.image.colorspace_settings.name=cs;t.extension='EXTEND';tn[k]=t
li.new(tn['color'].outputs['Color'],bs.inputs['Base Color']);li.new(tn['rough'].outputs['Color'],bs.inputs['Roughness']);normal=nd.new('ShaderNodeNormalMap');normal.inputs['Strength'].default_value=.74;li.new(tn['normal'].outputs['Color'],normal.inputs['Color']);li.new(normal.outputs['Normal'],bs.inputs['Normal'])
nx,ny=56,50;v=[(-1.30+2.60*i/nx,-1.19+2.38*j/ny,zsurf(-1.30+2.60*i/nx,-1.19+2.38*j/ny))for i in range(nx+1)for j in range(ny+1)];f=[];uv=[]
for i in range(nx):
 for j in range(ny):
  a=i*(ny+1)+j;f.append((a,a+ny+1,a+ny+2,a+1));uv.extend([(i/nx,j/ny),((i+1)/nx,j/ny),((i+1)/nx,(j+1)/ny),(i/nx,(j+1)/ny)])
soil=newmesh('PA96 local non-tiled leaf bed',v,f,mat,uv)
for q in soil.data.polygons:q.use_smooth=True
bv=BVHTree.FromPolygons([Vector(x)for x in v],f,all_triangles=False)
def gz(x,y):
 q,_,_,_=bv.ray_cast(Vector((x,y,1.)),Vector((0,0,-1)),2.)
 return float(q.z) if q is not None else None
# Sparse varied clumps: three uneven pockets, no row along all boundaries. Original roots remain a visual focal point.
spec={
'grass_medium_01':[
 ('small_a',.94,.68,1.03,.42),('mid_c',.78,.86,.82,1.78),('tiny_f',.59,.79,1.15,2.6),('small_b',.91,.39,.83,-.82),
 ('small_b',.99,-.55,.88,2.5),('tiny_e',.83,-.42,1.20,-1.6),('tiny_a',1.08,-.27,1.04,.22),
 ('mid_b',-.91,.67,.76,1.02),('tiny_d',-.79,.88,1.2,2.2),('small_a',-.96,.17,.88,-1.77),
 ('tiny_a',-.25,1.02,.99,1.9),('small_b',-.93,-.54,.78,.83),('tiny_c',-.75,-.61,1.3,-.51),
 ('tiny_e',.16,.97,.95,-.15),('tiny_d',.39,.87,.86,1.6)],
'shrub_sorrel_01':[
 ('b',.75,.65,1.52,1.43),('d',.70,.69,1.31,-.60),('a',.65,.61,1.36,2.37),('c',.91,.83,1.18,-1.1),('e',.89,.86,1.5,.88),
 ('b',.94,-.44,1.54,2.8),('e',.90,-.34,1.39,.93),('a',.85,-.36,1.41,-.45),('d',1.04,-.38,1.22,1.8),
 ('e',-.99,.31,1.47,.94),('d',-.85,.36,1.35,2.7),('b',-.90,.45,1.37,1.2),('a',-.96,-.42,1.35,.3),
 ('c',-.72,.99,1.03,-1.8),('f',-.67,.93,1.62,1.77),('a',.27,1.03,1.36,-.48)]
}
batches=[];placed=[];skipped=[]
for asset,choices in spec.items():
 pre=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=str(deps/asset/(asset+'_1k.gltf')));bpy.context.view_layer.update();inst=[o for o in bpy.data.objects if o not in pre];variants={}
 for o in inst:
  if o.type!='MESH':continue
  key=o.name.replace(asset+'_','').replace('_LOD0','');mm=o.data.copy();mm.transform(o.matrix_world);ps=[v.co.copy()for v in mm.vertices];lo=min(x.z for x in ps);h=max(x.z for x in ps)-lo
  stub=[x for x in ps if x.z<=lo+h*.14];cen=Vector((sum(x.x for x in stub)/len(stub),sum(x.y for x in stub)/len(stub),lo));mm.transform(Matrix.Translation(-cen));variants[key]=mm
 for o in inst:bpy.data.objects.remove(o,do_unlink=True)
 parts=[]
 for j,(key,x,y,sc,rot)in enumerate(choices):
  source=variants[key];ps=[v.co.copy()for v in source.vertices];hh=max(v.z for v in ps);M=Matrix.Rotation(rot,3,'Z');zscale=sc*(.92+.10*math.sin(2.39*j))
  ts=[M@Vector((v.x*sc,v.y*sc,v.z*zscale))for v in ps];rad=max(math.hypot(v.x,v.y)for v in ts)
  if any(abs(x+v.x)>1.27 or abs(y+v.y)>1.16 for v in ts)or avoid_root(x,y,min(rad,.13))or avoid_grate(x,y,rad):
   skipped.append([asset,key,x,y,'screened existing root/grate/rim contact']);continue
  su=[(gz(x+v.x,y+v.y),v.z)for v in ts if v.z<=hh*zscale*.14+.00001];su=[(a,b)for a,b in su if a is not None];assert su
  z=float(np.median([a-b for a,b in su]))-.0035
  m=source.copy();transform=(Matrix.Translation((x,y,z))@Matrix.Rotation(rot,4,'Z')@Matrix.Diagonal((sc,sc,zscale,1)));m.transform(transform);m.update()
  o=bpy.data.objects.new('PA96 temp '+asset+' '+str(j),m);c.objects.link(o);o.location=(cx,cy,0);parts.append(o)
  contact=[z+b-a for a,b in su];assert min(contact)<=.003
  m.calc_loop_triangles();placed.append({'plant':asset,'source_variant':key,'xy_local':[x,y],'scale':[sc,sc,zscale],'angle_rad':rot,'root_z':z,'root_support_samples':len(su),'root_clearance_min_m':min(contact),'root_clearance_median_m':float(np.median(contact)),'triangles':len(m.loop_triangles),'radius_m':rad})
 assert len(parts)>=4
 bpy.ops.object.select_all(action='DESELECT')
 for o in parts:o.select_set(True)
 bpy.context.view_layer.objects.active=parts[0];bpy.ops.object.join();ob=bpy.context.view_layer.objects.active;ob.name=('PA96 grass pockets'if asset=='grass_medium_01'else 'PA96 tiny sorrel leaves');batches.append(ob)
 for mm in variants.values():
  if mm.users==0:bpy.data.meshes.remove(mm)
bpy.context.view_layer.update();assert all(fingerprint(bpy.data.objects[k])==v for k,v in orig.items())
# Independent 3-mesh GLB: center on the same sample's local origin, then restore exact staged coordinates.
additions=[soil]+batches
for o in additions:o.location=(0,0,0)
bpy.context.view_layer.update();bpy.ops.object.select_all(action='DESELECT')
for o in additions:o.select_set(True)
gpath=out/'PA96-TreePit-VisualOnly.glb';bpy.ops.export_scene.gltf(filepath=str(gpath),export_format='GLB',use_selection=True,export_materials='EXPORT',export_yup=True,export_texcoords=True,export_extras=True)
# Preserve the prior source foliage material alpha MASK .45; no simulated behavior.
blob=gpath.read_bytes();jl,jt=struct.unpack_from('<II',blob,12);j=json.loads(blob[20:20+jl]);bl,bt=struct.unpack_from('<II',blob,20+jl);bvbuf=blob[28+jl:28+jl+bl]
for ma in j.get('materials',[]):
 if ma.get('alphaMode')=='BLEND' or ('grass_medium' in ma.get('name','').lower())or('sorrel' in ma.get('name','').lower()):
  if ma.get('pbrMetallicRoughness',{}).get('baseColorTexture'):
   ma['alphaMode']='MASK';ma['alphaCutoff']=.45;ma['doubleSided']=True
jb=json.dumps(j,separators=(',',':')).encode();jb+=b' '*((-len(jb))%4)
gpath.write_bytes(struct.pack('<4sII',b'glTF',2,12+8+len(jb)+8+len(bvbuf))+struct.pack('<II',len(jb),jt)+jb+struct.pack('<II',len(bvbuf),bt)+bvbuf)
for o in additions:o.location=(cx,cy,0)
bpy.context.view_layer.update();assert all(fingerprint(bpy.data.objects[k])==v for k,v in orig.items())
roots=[]
for ob in [root,wood]:
 ps=[ob.matrix_world@v.co for v in ob.data.vertices];low=min(p.z for p in ps);root_sample=[]
 for q in ps:
  if q.z>low+.12:continue
  h=gz(q.x-cx,q.y-cy)
  if h is not None:root_sample.append(q.z-h)
 roots.append({'name':ob.name,'original_world_min_z':low,'new_local_bed_min_z':min(x[2]for x in v),'visual_contact_samples':len(root_sample),'minimum_root_minus_bed_m':float(min(root_sample))if root_sample else None,'sample_vertices_below_bed':sum(a<=0 for a in root_sample)})
stats={'scope':'static fictional urban tree pit; only three new optional visible meshes, no new tree','base_objects_all_unchanged':len(orig),'base_hashes':orig,'existing_root_and_wood_contact':roots,'local_bed_bounds_m':[[-1.30,-1.19,min(x[2]for x in v)],[1.30,1.19,max(x[2]for x in v)]],'old_soil_top_m':.176,'old_curb_top_m':.265,'new_grate_overlap_avoided_for_plants':True,'new_objects':[],'plant_placements':placed,'screened_out':skipped}
for o in additions:o.data.calc_loop_triangles();stats['new_objects'].append({'name':o.name,'triangles':len(o.data.loop_triangles),'vertices':len(o.data.vertices),'materials':[m.name for m in o.data.materials]})
stats['plant_nearest_neighbor_m']=[min(math.dist(a['xy_local'],b['xy_local'])for b in placed if b is not a)for a in placed]
(out/'visual-contact.json').write_text(json.dumps(stats,indent=2))
# Save self-contained candidate, with existing tree and full street preserved.
bpy.ops.file.pack_all();bpy.ops.wm.save_as_mainfile(filepath=str(out/'PA96-TreePit-editable.blend'),compress=True)
s.render.filepath=str(out/'02-after-treepit.jpg');bpy.ops.render.render(write_still=True)
