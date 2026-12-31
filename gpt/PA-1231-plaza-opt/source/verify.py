"""Re-open both PA40 and PA45 scenes and compare real triangle corners, UVs, normals, materials and packed images."""
import bpy,sys,math,numpy as np,json,hashlib,collections,traceback
from pathlib import Path
root=Path(__file__).resolve().parent.parent;orig=root.parent/'PA-1231-plaza-composition/Amber-Court.blend';opt=root/'Amber-Court-optimized.blend'
if '--' in sys.argv:orig=Path(sys.argv[sys.argv.index('--')+1]).resolve()
oldhash='caa301b21838aca93fcc8f432f72072ba544b9b3646a761e367366aee4d461bc';assert hashlib.sha256(orig.read_bytes()).hexdigest()==oldhash
groups=json.loads((root/'merge-groups.json').read_text());mapping={n:g['result'] for g in groups for n in g['source_objects']}
def simple(v):
 if isinstance(v,(str,bool,int,float)):return v
 try:return [simple(x) for x in v]
 except: return str(v)
def sha(v):return hashlib.sha256(json.dumps(v,ensure_ascii=False,sort_keys=True,separators=(',',':')).encode()).hexdigest()
def snapshot_material(m):
 result={'name':m.name,'use_nodes':m.use_nodes,'props':{k:simple(getattr(m,k)) for k in ['diffuse_color','surface_render_method','use_backface_culling','alpha_threshold','metallic','roughness'] if hasattr(m,k)}}
 if not m.use_nodes:return result
 nt=m.node_tree;nodes=[]
 for n in nt.nodes:
  row={'name':n.name,'idname':n.bl_idname,'inputs':{f'{i}:{sock.name}':simple(sock.default_value) for i,sock in enumerate(n.inputs) if hasattr(sock,'default_value')}}
  for k in ['operation','blend_type','data_type','distribution','subsurface_method','interpolation','extension','projection','projection_blend','space','vector_type','noise_dimensions','normalize','gradient_type','component','color_space','wave_type','wave_profile','bands_direction','ring_direction','musgrave_type','feature','distance','noise_type']:
   if hasattr(n,k):row[k]=simple(getattr(n,k))
  if hasattr(n,'image') and n.image:row['image']=n.image.name
  if hasattr(n,'color_ramp'):row['color_ramp']={'interpolation':n.color_ramp.interpolation,'color_mode':n.color_ramp.color_mode,'elements':[(x.position,list(x.color)) for x in n.color_ramp.elements]}
  nodes.append(row)
 result['nodes']=sorted(nodes,key=lambda q:q['name'])
 result['links']=sorted([(l.from_node.name,l.from_socket.identifier,l.to_node.name,l.to_socket.identifier) for l in nt.links])
 return result
def scene_state():
 s=bpy.context.scene;materials={}
 used=set(m.name for o in s.objects if o.type=='MESH' for m in o.data.materials if m)
 for fr in [1,2]:
  s.frame_set(fr)
  materials[str(fr)]={n:sha(snapshot_material(bpy.data.materials[n])) for n in sorted(used)}
 images={}
 for im in bpy.data.images:
  if im.packed_file:
   images[im.name]={'sha256':hashlib.sha256(bytes(im.packed_file.data)).hexdigest(),'size':list(im.size),'colorspace':im.colorspace_settings.name,'alpha_mode':im.alpha_mode}
 external=[im.name for im in bpy.data.images if im.source=='FILE' and im.filepath and not im.packed_file]
 states={}
 for fr in [1,2]:
  s.frame_set(fr);bg=s.world.node_tree.nodes.get('Background');names=['Camera','Light']
  lights={o.name:{'world':simple(o.matrix_world),'type':o.data.type,'energy':o.data.energy,'color':list(o.data.color),'radius':getattr(o.data,'shadow_soft_size',None),'size':getattr(o.data,'size',None),'angle':getattr(o.data,'angle',None)} for o in s.objects if o.type=='LIGHT'}
  cams={o.name:{'world':simple(o.matrix_world),'type':o.data.type,'lens':o.data.lens,'ortho_scale':o.data.ortho_scale} for o in s.objects if o.type=='CAMERA'}
  states[str(fr)]={'world':{k:simple(bg.inputs[k].default_value) for k in ['Color','Strength']},'lights':lights,'cameras':cams}
 s.frame_set(1)
 roots={o.name:simple(o.matrix_world) for o in s.objects if o.type=='EMPTY'}
 return {'materialsSHAByFrame':materials,'images':images,'externalImages':external,'lightingAndCameras':states,'rootsWorld':roots}
def geo(o):
 m=o.data;m.calc_loop_triangles();n=len(m.loop_triangles)
 vi=np.empty(n*3,np.int32);m.loop_triangles.foreach_get('vertices',vi);vi=vi.reshape(n,3)
 li=np.empty(n*3,np.int32);m.loop_triangles.foreach_get('loops',li);li=li.reshape(n,3)
 verts=np.empty(len(m.vertices)*3,np.float32);m.vertices.foreach_get('co',verts);verts=verts.reshape(-1,3).astype(np.float64)
 T=np.array(o.matrix_world,dtype=np.float64);verts=verts@T[:3,:3].T+T[:3,3]
 p=verts[vi]
 normals=np.empty(len(m.loops)*3,np.float32);m.corner_normals.foreach_get('vector',normals);normals=normals.reshape(-1,3).astype(np.float64);N=np.linalg.inv(T[:3,:3]).T;normals=normals@N.T;normals/=np.maximum(1e-12,np.linalg.norm(normals,axis=1,keepdims=True));nn=normals[li]
 # Retain actual UVs for every available layer. Original has at most one layer per static object.
 assert len(m.uv_layers)<=1
 if m.uv_layers:
  uv=np.empty(len(m.loops)*2,np.float32);m.uv_layers[0].data.foreach_get('uv',uv);uv=uv.reshape(-1,2).astype(np.float64);uv=uv[li];uvflag=np.ones((n,3,1))
 else:uv=np.zeros((n,3,2));uvflag=np.zeros((n,3,1))
 # Material name stable per polygon, even for untouched multi-material meshes.
 mids=np.empty(n,np.int32);m.loop_triangles.foreach_get('material_index',mids)
 materialcodes=np.array([int(hashlib.sha256(m.name.encode()).hexdigest()[:8],16) for m in m.materials],np.float64)
 mids=materialcodes[mids];mids=np.broadcast_to(mids[:,None,None],(n,3,1))
 # Sort corners lexicographically on quantized values: independent of polygon and object ordering.
 arr=np.concatenate([p,uv,nn,uvflag,mids],axis=2)
 sort=np.rint(arr*1e5).astype(np.int64)
 idx=np.lexsort(tuple(sort[:,:,k] for k in reversed(range(sort.shape[2]))),axis=1)
 ordered=np.take_along_axis(arr,idx[:,:,None],axis=1).reshape(n,-1)
 # Actual signed vertex normals are preserved separately in arr; area checks compare triangle surfaces.
 area=float(np.sum(np.linalg.norm(np.cross(p[:,1]-p[:,0],p[:,2]-p[:,0]),axis=1)*.5))
 return ordered,area
def then_sorted(a):
 q=np.rint(a*1e5).astype(np.int64)
 idx=np.lexsort(tuple(q[:,k] for k in reversed(range(q.shape[1]))))
 return a[idx],q[idx]
def snapshot(before):
 s=bpy.context.scene;s.frame_set(1);records=collections.defaultdict(list);meshes=[o for o in s.objects if o.type=='MESH'];area=0
 collectionstats=collections.defaultdict(lambda: {'objects':0,'triangles':0,'polygons':0})
 tri=0;poly=0;pts=[]
 for o in meshes:
  a,ar=geo(o);k=mapping.get(o.name,o.name) if before else o.name;records[k].append(a);area+=ar;tri+=len(a);poly+=len(o.data.polygons)
  c=o.users_collection[0].name;collectionstats[c]['objects']+=1;collectionstats[c]['triangles']+=len(a);collectionstats[c]['polygons']+=len(o.data.polygons)
  pts.extend([o.matrix_world@Vector(p) for p in o.bound_box]) if False else None
 rows={}
 for k,v in records.items():rows[k]=then_sorted(np.concatenate(v,axis=0))
 return rows,{'meshObjects':len(meshes),'triangles':tri,'polygons':poly,'world_triangle_area':area,'collections':dict(collectionstats)},scene_state()
bpy.ops.wm.open_mainfile(filepath=str(orig));A,counts0,state0=snapshot(True)
bpy.ops.wm.open_mainfile(filepath=str(opt));B,counts1,state1=snapshot(False)
assert set(A)==set(B),(set(A)-set(B),set(B)-set(A))
assert counts0['triangles']==counts1['triangles'] and counts0['polygons']==counts1['polygons']
changes={};quantmatch=0;topmax={'worldPosition':0.0,'UV':0.0,'worldCornerNormal':0.0};fail=[]
for k in A:
 a,qa=A[k];b,qb=B[k];assert a.shape==b.shape
 if np.array_equal(qa,qb):quantmatch+=1
 # exact sorted records; material code & UV presence included.
 xyz=np.array([0,1,2,10,11,12,20,21,22]);uv=np.array([3,4,13,14,23,24]);norm=np.array([5,6,7,15,16,17,25,26,27]);ident=np.array([8,9,18,19,28,29])
 assert np.array_equal(a[:,ident],b[:,ident])
 diff={'worldPosition':float(np.max(np.abs(a[:,xyz]-b[:,xyz]))),'UV':float(np.max(np.abs(a[:,uv]-b[:,uv]))),'worldCornerNormal':float(np.max(np.abs(a[:,norm]-b[:,norm])))}
 for n in topmax:topmax[n]=max(topmax[n],diff[n])
 if max(diff.values())>1e-6:changes[k]=diff
 if diff['worldPosition']>0.0002 or diff['UV']>0.0001 or diff['worldCornerNormal']>0.002:fail.append((k,diff))
checks={'input_sha256':hashlib.sha256(orig.read_bytes()).hexdigest(),'optimized_sha256':hashlib.sha256(opt.read_bytes()).hexdigest(),'before':counts0,'after':counts1,'mergeGroupCount':len(groups),'groupCountQuantizedGeometryExact':quantmatch,'groupCountTotal':len(A),'maxTriangleCornerDelta':topmax,'groupsWithNontrivialFloatDelta':changes,'mismatchedGroups':fail,'materialSHAByFrameExact':state0['materialsSHAByFrame']==state1['materialsSHAByFrame'],'imageSHAExact':state0['images']==state1['images'],'lightingAndCamerasExact':state0['lightingAndCameras']==state1['lightingAndCameras'],'rootTransformsExact':state0['rootsWorld']==state1['rootsWorld'],'packedImageCount':len(state0['images']),'externalImagesBefore':state0['externalImages'],'externalImagesAfter':state1['externalImages'],'materialSHAByFrame':state0['materialsSHAByFrame'],'packedImageSHA':state0['images'],'areaDelta':counts1['world_triangle_area']-counts0['world_triangle_area']}
(root/'verification.json').write_text(json.dumps(checks,ensure_ascii=False,indent=2))
assert not fail,fail
assert all(checks[k] for k in ['materialSHAByFrameExact','imageSHAExact','lightingAndCamerasExact','rootTransformsExact'])
