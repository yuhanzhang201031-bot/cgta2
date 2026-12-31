"""Isolate and trim only decorative interior mesh islands visibly occluding tires.
No mechanical design, rig, interaction, physics, or game implementation.
"""
from pathlib import Path
import bpy,bmesh,numpy as np,collections,json,math,hashlib
from mathutils import Vector
R=Path(__file__).resolve().parent;P=R.parent/'PA-1231-transit-vehicles/models/Harbor-Teal-City-Bus-LOD1.glb'
assert hashlib.sha256(P.read_bytes()).hexdigest()=='2c9dc1f2f877656fa24fdde65a5d7fbc2f3c3abcd68e34c658d262e4d64d2f9f'
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.context.preferences.filepaths.save_version=0;bpy.ops.import_scene.gltf(filepath=str(P));bpy.context.view_layer.update()
S=bpy.context.scene;o=next(o for o in S.objects if o.name.endswith(' | cabin'));m=o.data;mat=list(m.materials)
v=np.array([tuple(o.matrix_world@p.co) for p in m.vertices]);q=np.round(v/1e-5).astype(np.int64);_,inv=np.unique(q,axis=0,return_inverse=True);par=np.arange(len(np.unique(inv)),dtype=np.int32)
def find(i):
 while par[i]!=i:par[i]=par[par[i]];i=par[i]
 return i
def union(i,j):
 a=find(i);b=find(j)
 if a!=b:par[b]=a
for f in m.polygons:
 ids=inv[list(f.vertices)];a=ids[0]
 for b in ids[1:]:union(a,b)
groups=collections.defaultdict(list)
for f in m.polygons:groups[find(inv[f.vertices[0]])].append(f.index)
# Art-space silhouette envelopes derived from actual imported static tire vertices.
# These are simply cutout for viewing, not actual vehicle mechanical dimensions.
wheels=[w for w in S.objects if w.type=='MESH' and 'wheel_' in w.name]
cutter_params=[]
for w in wheels:
 a=np.array([tuple(w.matrix_world@p.co) for p in w.data.vertices]);lo=a.min(0);hi=a.max(0);side=1 if (lo[0]+hi[0])>0 else -1
 outer=max(abs(lo[0]),abs(hi[0]));start=side*(outer-.311);outside=1.35*side
 center=((start+outside)/2,(lo[1]+hi[1])/2,(lo[2]+hi[2])/2)
 radius=max((hi[1]-lo[1])/2,(hi[2]-lo[2])/2)+.092
 cutter_params.append({'wheel':w.name,'center':center,'radius':float(radius),'depth':abs(outside-start),'xlim':[float(min(start,outside)),float(max(start,outside))]})
def touches(lo,hi,c):
 x0,x1=c['xlim'];cx,cy,cz=c['center'];r=c['radius']
 if hi[0]<=x0+1e-5 or lo[0]>=x1-1e-5:return False
 return math.hypot(max(lo[1]-cy,cy-hi[1],0),max(lo[2]-cz,cz-hi[2],0))<r
candidates=[]
for k,ps in groups.items():
 ids=np.unique(np.concatenate([np.array(m.polygons[i].vertices[:]) for i in ps]));a=v[ids];lo=a.min(0);hi=a.max(0)
 hits=[c for c in cutter_params if touches(lo,hi,c)]
 if hits:candidates.append((k,ps,hits,lo,hi))
print('candidate components',len(candidates),[(k,len(p),[x['wheel'].split('|')[-1] for x in h]) for k,p,h,lo,hi in candidates])
# Only the known localized source intersections are expected: one full floor
# decorative slab and 16 adjoining seat/seat-support islands. Stop if not.
assert all(all(mat[m.polygons[i].material_index].name.split(' | ')[1] in ('bus_floor','bus_seat','bus_seat_top','powder_black','plastic_black') for i in ps) for _,ps,_,_,_ in candidates), 'Unexpected component outside seat/floor trim scope'
black_idx=next(i for i,a in enumerate(mat) if a.name.endswith(' | powder_black'))
def edge_counts(mesh):
 a=np.array([tuple(x.co) for x in mesh.vertices]);q=np.round(a/1e-5).astype(np.int64);_,iv=np.unique(q,axis=0,return_inverse=True)
 ct=collections.Counter()
 for f in mesh.polygons:
  ids=iv[list(f.vertices)]
  for i,j in zip(ids,np.roll(ids,-1)):
   if i!=j:ct[tuple(sorted((int(i),int(j))))]+=1
 return {'boundary':sum(n==1 for n in ct.values()),'nonmanifold':sum(n>2 for n in ct.values()),'degenerate':sum(len(set(iv[list(f.vertices)]))<3 for f in mesh.polygons)}
def make_cutter(param):
 bpy.ops.mesh.primitive_cylinder_add(vertices=32,radius=param['radius'],depth=param['depth'],location=param['center'],rotation=(0,math.pi/2,0));C=bpy.context.object;C.name='TEMP visual-only occlusion trim'
 for x in mat:C.data.materials.append(x)
 for f in C.data.polygons:f.material_index=black_idx
 return C
def make_component(k,ps):
 # Retain source component's local UV/material data. Welding here is only
 # on a decorative component selected by the wheel-silhouette audit.
 bm=bmesh.new();bm.from_mesh(m);bm.faces.ensure_lookup_table();keep=set(ps)
 bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.index not in keep],context='FACES')
 loose=[x for x in bm.verts if not x.link_faces]
 if loose:bmesh.ops.delete(bm,geom=loose,context='VERTS')
 bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=1e-5)
 bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
 mesh=bpy.data.meshes.new(f'Interior-art-trim-{k}');bm.to_mesh(mesh);bm.free()
 for x in mat:mesh.materials.append(x)
 O=bpy.data.objects.new(mesh.name,mesh);S.collection.objects.link(O);O.matrix_world=o.matrix_world.copy()
 return O
rec=[];corrected=[];removed_polygons=[]
for k,ps,hits,lo,hi in candidates:
 O=make_component(k,ps);before=edge_counts(O.data)
 assert before['boundary']==0 and before['nonmanifold']==0,(k,before)
 print('component',k,'faces',len(ps),'closed',before)
 for h in hits:
  C=make_cutter(h)
  bpy.context.view_layer.objects.active=O;O.select_set(True);C.select_set(False)
  mod=O.modifiers.new('Visual silhouette notch only','BOOLEAN');mod.operation='DIFFERENCE';mod.solver='EXACT';mod.object=C;mod.material_mode='INDEX'
  bpy.ops.object.modifier_apply(modifier=mod.name);bpy.data.objects.remove(C,do_unlink=True)
  if not len(O.data.polygons):break
 after=edge_counts(O.data) if len(O.data.polygons) else {'boundary':0,'nonmanifold':0,'degenerate':0}
 print('AFTER',k,len(O.data.polygons),after)
 if len(O.data.polygons):corrected.append(O)
 else:bpy.data.objects.remove(O,do_unlink=True)
 rec.append({'id':int(k),'original_faces':len(ps),'before_welded':before,'corrected_faces':len(O.data.polygons) if O in corrected else 0,'after_welded':after,'wheel_cutouts':[h['wheel'] for h in hits],'bounds_min':lo.tolist(),'bounds_max':hi.tolist()})
 removed_polygons.extend(ps)
# Append only these corrected component primitives to source original GLB;
# untouched source cabin indices will be filtered, not reconstructed.
assert corrected
for p in S.objects:p.select_set(p in corrected)
bpy.context.view_layer.objects.active=corrected[0]
bpy.ops.export_scene.gltf(filepath=str(R/'only-corrected-cabin-islands.glb'),export_format='GLB',use_selection=True,export_apply=True,export_animations=False,export_cameras=False,export_lights=False,export_vertex_color='MATERIAL')
(R/'cutout-geometry-audit.json').write_text(json.dumps({'cutter_art_bounds':cutter_params,'components':rec,'removed_source_polygon_ids':sorted(removed_polygons),'added_objects':len(corrected),'original_cabin_face_count':len(m.polygons),'scope':'Only mesh islands of decorative interior visible at exterior static tire cutouts; all other geometry will be kept via original GLB buffer data.'},indent=2,ensure_ascii=False))
print('CUT COMPONENTS',len(corrected),'REMOVED SOURCE FACES',len(removed_polygons))
