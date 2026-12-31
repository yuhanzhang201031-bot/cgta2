"""Local independent static civilian visual background replacement. No real-world layout, construction, vehicle, combat, game or deployment."""
from pathlib import Path
import bpy,bmesh,json,numpy as np,hashlib,collections,copy,math
from mathutils import Vector,Matrix
R=Path(__file__).resolve().parent;ROOT=R.parent;P=ROOT/'PA-1231-parking-composition/PA154-parked-street-art.blend'
PA154='71453165300878ab43f3bd587578217ccc88ed2b5fba5ee38653d5a8bfad3523';PA31='4c4ababb099a246b35b1c9a283118c0b8713f9eac1cab7bffba72f4d361f4be9';sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest();assert sha(P)==PA154
base=ROOT/'PA-1231-block-opt/Morrow-Folio-Arcstep-batched.blend';assert sha(base)==PA31
A=ROOT/'PA-1231-RowShops-v2/near';expected={'Rill':'777cc71bba013585a888c87e6e79441c2e0bda35645b879aef0c0ef1fa2686f0','Loom':'97b9fb89a655b1b0238ec8a0f9b23c63429c405922c72380aa900ec0ee6b20ad','Aster':'c6bf0ccca4763e4f90165c8b6b0fd7c4c1220672813fe3794349049cdfbca766','Harbor':'dcc7ca8adb64d1e27fada3748210a820b26bdf0b1914deaaba0096d214f54d16'}
for n,h in expected.items():assert sha(A/(n+'.glb'))==h
bpy.ops.wm.open_mainfile(filepath=str(P));bpy.context.preferences.filepaths.save_version=0;S=bpy.context.scene;S.frame_set(1);bpy.context.view_layer.update()
source=json.loads((R/'source-art-islands.json').read_text())
# Precisely identify four linked old background art shell islands; do not select any street surface.
targets={
 0:{'old_id':20,'new':'Rill','zscale':.96},
 1:{'old_id':4,'new':'Harbor','zscale':1.10},
 2:{'old_id':4,'new':'Loom','zscale':1.25},
 3:{'old_id':4,'new':'Aster','zscale':.95},
}
for i,k in targets.items():
 name=f'ROAD | Distant streetscape / Facade {i}';rec=next(x for x in source[name]['groups'] if x['id']==k['old_id']);lo=np.array(rec['lo']);hi=np.array(rec['hi'])
 assert hi[0]<-30 and lo[1]>9 and hi[1]<19 and rec['n_faces']==6
 k.update({'old_shell_object':name,'old_bbox':[lo.tolist(),hi.tolist()],'old_ids':rec['poly_ids']})
# Old neighbor roof and window details only inside precisely bounded obsolete four shells.
rem={}
for name,r in source.items():
 if any(k['old_shell_object']==name for k in targets.values()):
  k=next(k for k in targets.values() if k['old_shell_object']==name);rem[name]={'faces':k['old_ids'],'parts':[{'type':'shell','target':k['new'],'id':k['old_id']}]};continue
 if not name.startswith('ROAD | Distant streetscape / ') or not any(t in name for t in ['Roof and slab flashing','Recessed glass']):continue
 faces=[];parts=[]
 for g in r['groups']:
  l=np.array(g['lo']);h=np.array(g['hi'])
  for i,k in targets.items():
   lo,hi=np.array(k['old_bbox']);inside=(l[0]>=lo[0]-.16 and h[0]<=hi[0]+.16 and l[1]>=lo[1]-.18 and h[1]<=hi[1]+.18 and l[2]>=-.1 and h[2]<=hi[2]+.25)
   # Strict shape types: roof slab at upper bound or window at front plane; never other surfaces.
   is_roof='Roof and slab' in name and l[2]>hi[2]-.08
   is_front='Recessed glass' in name and h[1]<lo[1]+.04 and l[1]>lo[1]-.18
   if inside and (is_roof or is_front):
    faces+=g['poly_ids'];parts.append({'type':'roof' if is_roof else 'glass','target':k['new'],'id':g['id']});break
 if faces:rem[name]={'faces':sorted(faces),'parts':parts}
assert len(rem)==9 and sum(r['parts'][0]['type']=='shell' for r in rem.values())==4,(len(rem),rem.keys())
print('Narrow linked replacement:',[(k,len(x['faces'])) for k,x in rem.items()])
# All pre-existing non-target object transforms/data/materials preserved. Store true hash for each.
def mesh_fingerprint(o):
 s=hashlib.sha256();s.update(np.array(o.matrix_world,dtype='<f4').tobytes())
 if o.type=='MESH':
  m=o.data;s.update(m.name.encode());a=np.empty(len(m.vertices)*3,np.float32);m.vertices.foreach_get('co',a);s.update(a.tobytes());s.update(str([tuple(p.vertices) for p in m.polygons]).encode());s.update(str([p.material_index for p in m.polygons]).encode());s.update(str([a.name if a else '' for a in m.materials]).encode())
 elif o.type=='CAMERA':s.update(str((o.data.lens,o.data.clip_start,o.data.clip_end,o.data.type)).encode())
 elif o.type=='LIGHT':s.update(str((o.data.energy,list(o.data.color),o.data.type)).encode())
 return s.hexdigest()
baseline={o.name:mesh_fingerprint(o) for o in S.objects};base_cam=S.camera.name;world=S.world.name
def face_sig(m,p):
 uv=m.uv_layers.active;v=[]
 for li in p.loop_indices:
  vert=m.vertices[m.loops[li].vertex_index].co
  coords=tuple(int(round(float(j)*1e7)) for j in vert)
  tex=tuple(int(round(float(j)*1e6)) for j in uv.data[li].uv) if uv else ()
  v.append((coords,tex))
 n=tuple(int(round(float(j)*1e5)) for j in p.normal)
 return (p.material_index,p.use_smooth,n,tuple(sorted(v)))
def make_col(name):
 c=bpy.data.collections.new(name);S.collection.children.link(c);return c
old_col=next(c for c in S.collection.children if c.name.startswith('01 • Morrow crossing'))
new_col=make_col('PA163 reversible / original road and retained distant objects')
copied=[]
for o in list(old_col.objects):
 if o.name not in rem:new_col.objects.link(o);continue
 drop=set(rem[o.name]['faces']);m=o.data
 assert 0<len(drop)<len(m.polygons)
 before=collections.Counter(face_sig(m,p) for p in m.polygons if p.index not in drop)
 m2=m.copy();m2.name='PA163 retained faces / '+m.name
 bm=bmesh.new();bm.from_mesh(m2);bm.faces.ensure_lookup_table();bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.index in drop],context='FACES')
 v=[x for x in bm.verts if not x.link_faces]
 if v:bmesh.ops.delete(bm,geom=v,context='VERTS')
 bm.to_mesh(m2);bm.free();m2.update()
 after=collections.Counter(face_sig(m2,p) for p in m2.polygons)
 assert before==after,(o.name,len(before-after),len(after-before))
 q=bpy.data.objects.new('PA163 retained / '+o.name,m2);new_col.objects.link(q);q.matrix_world=o.matrix_world.copy()
 copied.append({'old':o.name,'local_retained':q.name,'old_faces':len(m.polygons),'removed_faces':len(drop),'retained_faces':len(m2.polygons),'retained_position_uv_material_normal_multiset_equal':True,'removed_islands':rem[o.name]['parts']})
S.collection.children.unlink(old_col)
# Facade0's prior endwall appliques would otherwise float detached; omit only those targeted existing art pieces.
old_end=next(c for c in S.collection.children if c.name.startswith('09 • PA15v2 endwall'))
new_end=make_col('PA163 reversible / retained other endwall dressing')
omitted=[]
for o in old_end.objects:
 if o.name.startswith('EXT | W-side existing brown building') or o.name.startswith('BATCH | West background endwall'):
  omitted.append(o.name)
 else:new_end.objects.link(o)
S.collection.children.unlink(old_end)
assert len(omitted)==7,omitted
bpy.context.view_layer.update()
untargeted=set(baseline)-set(rem)-set(omitted)
assert all(bpy.context.scene.objects.get(n) is not None and mesh_fingerprint(S.objects[n])==baseline[n] for n in untargeted)
def points(obs):
 a=[]
 for o in obs:
  v=np.empty(len(o.data.vertices)*3,dtype=np.float64);o.data.vertices.foreach_get('co',v);v=v.reshape(-1,3);M=np.array(o.matrix_world);a.append(v@M[:3,:3].T+M[:3,3])
 return np.concatenate(a)
def support(x,y):
 D=bpy.context.evaluated_depsgraph_get();hit,p,n,i,o,M=S.ray_cast(D,Vector((x,y,4.0)),Vector((0,0,-1)),distance=6)
 return (float(p.z),o.name) if hit else (None,None)
art=make_col('PA163 new four distinct existing RowShops / removable')
placement=[]
for i,k in targets.items():
 n=k['new'];prev=set(S.objects);bpy.ops.import_scene.gltf(filepath=str(A/(n+'.glb')));bpy.context.view_layer.update();new=[o for o in S.objects if o not in prev];obs=[o for o in new if o.type=='MESH']
 a=points(obs);lo0=a.min(0);hi0=a.max(0);lo,hi=np.array(k['old_bbox'])
 assert abs((hi0[0]-lo0[0])-6.8)<1e-4,(n,lo0,hi0)
 sx=(hi[0]-lo[0]-.38)/(hi0[0]-lo0[0]);sy=(hi[1]-lo[1]-.38)/(hi0[1]-lo0[1]);sz=k['zscale']
 X=(lo[0]+hi[0])*.5;Y=lo[1]+.14
 # Art base is original static distant pavement top, verified after omission of old shell.
 samples=[support(float(x),float(y)) for x in np.linspace(lo[0]+.5,hi[0]-.5,3) for y in np.linspace(lo[1]+.25,hi[1]-.25,3)]
 h=[q[0] for q in samples if q[0] is not None and q[0]<.3]
 z0=.125 if not h else float(np.median(h))
 assert all(q[0] is None or q[0]<.3 for q in samples),(n,samples)
 z0=max(0,min(.15,z0))
 T=Matrix.Translation(Vector((X-sx*(lo0[0]+hi0[0])*.5,Y-sy*lo0[1],z0-sz*lo0[2])))@Matrix.Diagonal((sx,sy,sz,1.))
 root=bpy.data.objects.new('PA163 root / '+n,None);art.objects.link(root);root.matrix_world=T
 W={o.name:o.matrix_world.copy() for o in obs}
 for o in obs:
  w=W[o.name];o.parent=root;o.matrix_parent_inverse=Matrix.Identity(4);o.matrix_basis=w
  for c in list(o.users_collection):c.objects.unlink(o)
  art.objects.link(o);o.name='PA163 '+n+' | '+o.name
 for o in new:
  if o not in obs:bpy.data.objects.remove(o,do_unlink=True)
 bpy.context.view_layer.update();b=points(obs);pred=a@np.array(T)[:3,:3].T+np.array(T)[:3,3];err=float(np.max(np.abs(b-pred)));assert err<1e-5,(n,err)
 B=np.array([b.min(0),b.max(0)]);assert all(B[0,:2]>lo[:2]-.01) and all(B[1,:2]<hi[:2]+.01),(n,B,lo,hi)
 for o in obs:o.data.calc_loop_triangles()
 placement.append({'name':n,'source_sha256':expected[n],'source':str((A/(n+'.glb')).relative_to(ROOT)),'original_obsolete_bbox':[lo.tolist(),hi.tolist()],'actual_new_bbox':B.tolist(),'source_triangles':sum(len(o.data.loop_triangles) for o in obs),'source_mesh_count':len(obs),'world_transform':list(map(list,T)),'source_transform_only':True,'scale_visual_only':[sx,sy,sz],'underlying_pavement_samples':samples,'transform_delta':err,'parent':root.name})
# Optional warm, shallow decorative treatment of existing Kiln right side.
# Entire main store source geometry stays. Only local visual veneer on exposed side; no new aperture.
side=make_col('PA163 removable / Kiln right-side decorative masonry art')
def material_named(n):
 m=next((m for m in bpy.data.materials if m.name==n and m.library),None);assert m is not None,n;return m
clay=material_named('Apricot clay body');stone=material_named('Limestone dressed')
def art_color(name,mult):
 m=bpy.data.materials.new(name);m.use_nodes=True
 b=m.node_tree.nodes.get('Principled BSDF');orig=clay.node_tree.nodes.get('Principled BSDF') if clay.use_nodes else None
 rgb=list(orig.inputs['Base Color'].default_value[:3]) if orig else list(clay.diffuse_color[:3]);rgb=[min(.99,max(.01,c*mult)) for c in rgb];b.inputs['Base Color'].default_value=(*rgb,1);b.inputs['Roughness'].default_value=.74;m.diffuse_color=(*rgb,1);return m
pals=[art_color(f'PA163 clay side tone {j}',q) for j,q in enumerate([.89,.95,1.0,1.06,1.11])]
# Simple boxes batched by decorative color, not actual construction components.
verts_by=collections.defaultdict(list);faces_by=collections.defaultdict(list);side_bounds=[]
def box_art(mat,x0,x1,y0,y1,z0,z1):
 v=verts_by[mat];f=faces_by[mat];n=len(v);v.extend([(x0,y0,z0),(x1,y0,z0),(x1,y1,z0),(x0,y1,z0),(x0,y0,z1),(x1,y0,z1),(x1,y1,z1),(x0,y1,z1)])
 f.extend(tuple(n+i for i in q) for q in [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)])
 side_bounds.append([[x0,y0,z0],[x1,y1,z1]])
# Source wall right plane x=-11.4, y≈8.07..12.37, z=.164..5.604. Decor mounted just on side.
# Continuous neutral back and subtle separated relief obscures hard black lines, keeps original front/roof intact.
box_art(pals[1],-11.391,-11.347,8.145,12.39,.30,5.52)
for j in range(26):
 z=.37+j*.192;zz=min(z+.180,5.47)
 if zz<=z:continue
 # existing side is compact; staggered rows as art, don't pretend functional masonry.
 left=8.26;right=12.25;w=.53;y=left-(.265 if j%2 else 0);i=0
 while y<right:
  a=max(left,y+.012);b=min(right,y+w-.012)
  if b>a+.045:box_art(pals[(j*7+i*3)%len(pals)],-11.347,-11.327,a,b,z,zz)
  y+=w;i+=1
# Slim pale side visual trim covers old front/end dark hard strip plus middle line; does not touch store front panel.
box_art(stone,-11.37,-11.311,8.13,8.27,.31,5.50)
box_art(stone,-11.37,-11.311,12.24,12.41,.31,5.50)
for a,b in [(.31,.43),(3.25,3.41),(5.42,5.52)]:box_art(stone,-11.37,-11.306,8.15,12.39,a,b)
for j,(mat,v) in enumerate(verts_by.items()):
 m=bpy.data.meshes.new('PA163 decorative side mesh '+str(j));m.from_pydata(v,[],faces_by[mat]);m.update();m.materials.append(mat)
 o=bpy.data.objects.new('PA163 Kiln side art / '+mat.name,m);side.objects.link(o)
bpy.context.view_layer.update();art_bbox=np.array(side_bounds).reshape(-1,3);print('KILN SIDE ART',art_bbox.min(0),art_bbox.max(0))
# Original main shop and vehicle meshes/camera/light/world are unchanged, no original deletion beyond local selection.
assert S.camera.name==base_cam and S.world.name==world
assert all(S.objects.get(n) is not None and mesh_fingerprint(S.objects[n])==baseline[n] for n in untargeted)
for k in rem:assert S.objects.get(k) is None
for n in omitted:assert S.objects.get(n) is None
bpy.ops.file.pack_all();F=R/'PA163-facade-background-local.blend';bpy.ops.wm.save_as_mainfile(filepath=str(F),compress=True);bpy.ops.file.make_paths_relative();bpy.ops.wm.save_as_mainfile(filepath=str(F),compress=True)
proof={'PA154_sha256':PA154,'PA31_sha256':PA31,'background_link':bpy.data.libraries[0].filepath,'source_camera':base_cam,'world_unchanged':world,'unchanged_original_object_fingerprints':len(untargeted),'unchanged_main_vehicle_camera_light_and_road':True,'retained_partial_old_meshes':copied,'omitted_old_endwall_attached_art_objects':omitted,'new_distinct_replacement_storefronts':placement,'kiln_veneer':{'bounds':[art_bbox.min(0).tolist(),art_bbox.max(0).tolist()],'scope':'thin local visible side dressing only, original store retained. Intended visual overlap with old side art, no altered front','decorative_piece_count':len(side_bounds),'source_materials':['Apricot clay body','Limestone dressed'],'removable_collection':side.name},'no_new_building_design_count':True,'static_art_only':True}
(R/'reversible-art-patch-proof.json').write_text(json.dumps(proof,indent=2,ensure_ascii=False));print('PATCH_PASS',len(untargeted),[x['name'] for x in placement],len(copied),len(omitted))
