"""Independent exact non-target geometry/material/lighting audit for PA54-v2."""
import bpy,json,hashlib,numpy as np,sys
from pathlib import Path
from mathutils import Vector
r=Path(__file__).resolve().parent.parent;old=r.parent/'PA-1231-quayworks/Blue-Kiln-Quayside.blend';new=r/'Blue-Kiln-Quayside-v2.blend'
if '--' in sys.argv:old=Path(sys.argv[sys.argv.index('--')+1]).resolve()
old_sha=hashlib.sha256(old.read_bytes()).hexdigest();assert old_sha=='9195a18276d3a6387f6d3fce94b339ed508ffcf7c304d687be4ec673f69cf3a0'
change=json.loads((r/'change-record.json').read_text());targets=set(change['changed_mesh_names'])
def serialize(x):
 if isinstance(x,(str,bool,int,float)):return x
 try:return [serialize(i) for i in x]
 except:return str(x)
def jhash(v):return hashlib.sha256(json.dumps(v,sort_keys=True,ensure_ascii=False,separators=(',',':')).encode()).hexdigest()
def meshhash(m):
 m.calc_loop_triangles();h=hashlib.sha256()
 for seq,key,n,typ in [(m.vertices,'co',3,np.float32),(m.loops,'vertex_index',1,np.int32),(m.polygons,'loop_start',1,np.int32),(m.polygons,'loop_total',1,np.int32),(m.polygons,'material_index',1,np.int32),(m.loop_triangles,'vertices',3,np.int32),(m.corner_normals,'vector',3,np.float32)]:
  a=np.empty(len(seq)*n,typ);seq.foreach_get(key,a);h.update(key.encode());h.update(a.tobytes())
 for layer in m.uv_layers:
  a=np.empty(len(layer.data)*2,np.float32);layer.data.foreach_get('uv',a);h.update(layer.name.encode());h.update(a.tobytes())
 h.update('\0'.join(x.name if x else '' for x in m.materials).encode())
 return h.hexdigest(),len(m.loop_triangles),len(m.polygons)
def materialstate(m):
 d={'nd':[],'links':[],'flag':{k:serialize(getattr(m,k)) for k in ['diffuse_color','surface_render_method','use_backface_culling','alpha_threshold'] if hasattr(m,k)}}
 if m.use_nodes:
  for n in m.node_tree.nodes:
   q={'name':n.name,'type':n.bl_idname,'inputs':{str(i)+':'+x.name:serialize(x.default_value) for i,x in enumerate(n.inputs) if hasattr(x,'default_value')}}
   for k in ['operation','blend_type','noise_dimensions','interpolation','extension','projection','distribution','space','vector_type']:
    if hasattr(n,k):q[k]=serialize(getattr(n,k))
   if hasattr(n,'image') and n.image:q['image']=n.image.name
   if hasattr(n,'color_ramp'):q['ramp']={'elements':[(e.position,list(e.color)) for e in n.color_ramp.elements],'interpolation':n.color_ramp.interpolation}
   d['nd'].append(q)
  d['nd'].sort(key=lambda q:q['name'])
  d['links']=sorted([(l.from_node.name,l.from_socket.identifier,l.to_node.name,l.to_socket.identifier) for l in m.node_tree.links])
 return jhash(d)
def snapshot(path,required=None,matset=None,imageset=None):
 bpy.ops.wm.open_mainfile(filepath=str(path));s=bpy.context.scene;s.frame_set(1)
 obs={o.name:o for o in s.objects if o.name not in targets and (required is None or o.name in required)}
 mesh={n:meshhash(o.data) for n,o in obs.items() if o.type=='MESH'}
 mats=sorted({m.name for o in obs.values() if o.type=='MESH' for m in o.data.materials if m}) if matset is None else matset
 images={im.name:{'sha256':hashlib.sha256(bytes(im.packed_file.data)).hexdigest(),'size':list(im.size),'colorspace':im.colorspace_settings.name} for im in bpy.data.images if im.packed_file and (imageset is None or im.name in imageset)}
 state={}
 for fr in [1,2,3]:
  s.frame_set(fr);cam={};lights={}
  transforms={n:{'world':serialize(o.matrix_world),'hide_render':o.hide_render,'hide_viewport':o.hide_viewport,'shadow':o.visible_shadow} for n,o in obs.items()}
  for n,o in obs.items():
   if o.type=='CAMERA':cam[n]={'lens':o.data.lens,'sensor_width':o.data.sensor_width,'type':o.data.type,'ortho_scale':o.data.ortho_scale}
   if o.type=='LIGHT':lights[n]={'energy':o.data.energy,'color':list(o.data.color),'shadowSize':getattr(o.data,'shadow_soft_size',None),'angle':getattr(o.data,'angle',None),'size':getattr(o.data,'size',None)}
  bg=s.world.node_tree.nodes['Background'];state[fr]={'objectTransforms':jhash(transforms),'materials':{n:materialstate(bpy.data.materials[n]) for n in mats},'cameras':cam,'lights':lights,'worldColor':serialize(bg.inputs['Color'].default_value),'worldStrength':bg.inputs['Strength'].default_value,'worldGraph':materialstate(s.world),'render':{'engine':s.render.engine,'samples':s.cycles.samples,'seed':s.cycles.seed,'size':[s.render.resolution_x,s.render.resolution_y,s.render.resolution_percentage],'view_transform':s.view_settings.view_transform,'look':s.view_settings.look,'exposure':s.view_settings.exposure,'gamma':s.view_settings.gamma}}
 ext=[im.name for im in bpy.data.images if im.source=='FILE' and im.filepath and not im.packed_file]
 return {'objects':list(obs),'meshes':mesh,'images':images,'materials':mats,'frames':state,'externalImages':ext,'allMeshCount':sum(o.type=='MESH' for o in s.objects),'allObjectCount':len(s.objects)}
A=snapshot(old);B=snapshot(new,set(A['objects']),A['materials'],set(A['images']))
assert set(A['objects'])==set(B['objects'])
assert A['meshes']==B['meshes'];assert A['frames']==B['frames'];assert A['images']==B['images']
s=bpy.context.scene;s.frame_set(1)
def bounds(o):
 pts=[o.matrix_world@v.co for v in o.data.vertices]
 return [[f(p[i] for p in pts) for i in range(3)] for f in [min,max]]
target_facts={}
# Since two new meshes are single-valued heightfields, exact XY uniqueness, projected positive face normals,
# and monotonic contiguous row cells exclude folded/overlapping/self-crossing patches.
for name in sorted(targets):
 o=s.objects[name];m=o.data;xy=[(round(float(v.co.x),5),round(float(v.co.y),5)) for v in m.vertices];assert len(set(xy))==len(xy)
 xs=sorted({p[0] for p in xy});ys=sorted({p[1] for p in xy});assert len(xs)*len(ys)==len(xy)
 xyid={p:i for i,p in enumerate(xy)};xindex={x:i for i,x in enumerate(xs)};yindex={y:i for i,y in enumerate(ys)}
 for po in m.polygons:
  p=[xy[k] for k in po.vertices];sx=sum(p[i][0]*p[(i+1)%len(p)][1]-p[(i+1)%len(p)][0]*p[i][1] for i in range(len(p)));assert sx>0
  xx={x for x,y in p};yy={y for x,y in p};assert len(xx)==len(yy)==2
  assert xindex[max(xx)]-xindex[min(xx)]==1 and yindex[max(yy)]-yindex[min(yy)]==1
 m.calc_loop_triangles()
 target_facts[name]={'vertices':len(m.vertices),'triangles':len(m.loop_triangles),'bounds':bounds(o),'xy_unique_contiguous_grid':True,'projected_positive_face_area_and_single_valued':True}
hill=s.objects[change['before']['hill_name']];sea=s.objects[change['before']['sea_name']]
hillb=bounds(hill);seab=bounds(sea)
# No hill rise in street/tree-root region. Source tree center records are below y=48.
previous=json.loads((r.parent/'PA-1231-quayworks/composition.json').read_text());last_tree=max(x['position'][1] for x in previous['tree_placements']);assert last_tree<48
last_bldg=max(x['bounds'][1][1] for x in previous['asset_placements'].values())
assert last_bldg<hillb[0][1]
assert max(v.co.z for v in hill.data.vertices if v.co.y<=48)-min(v.co.z for v in hill.data.vertices if v.co.y<=48)<.00001
# New surface bounds stay at old edge under coping. Their closest opposing faces are not overlapping.
wall=[o for o in s.objects if o.name.startswith('Staggered aged stone face') and o.type=='MESH']
wall_min_y=min(bounds(o)[0][1] for o in wall);assert seab[1][1]<wall_min_y
copings=[o for o in s.objects if o.name.startswith('Overhanging coping') and o.type=='MESH'];coping_min_z=min(bounds(o)[0][2] for o in copings);assert seab[1][2]<coping_min_z
old_source=root=r.parent/'PA-1231-quayworks/PA-54-蓝窑民用岸线街景.zip';archive_sha=hashlib.sha256(old_source.read_bytes()).hexdigest();assert archive_sha=='77d809d27c3a34bd95dc275b8a5a85c239c9414245b6ec8d0dba40c464865fe6'
for name,shaold in change['after']['retained_PA37_images'].items():assert B['images'][name]['sha256']==shaold
grain=bpy.data.images[change['after']['reused_PA9_image']['name']];assert hashlib.sha256(grain.packed_file.data).hexdigest()==change['after']['reused_PA9_image']['sha256']
allmesh=[o for o in s.objects if o.type=='MESH'];tri=sum(meshhash(o.data)[1] for o in allmesh)
beforetri=sum(x[1] for x in A['meshes'].values())+change['before']['hill_triangles']+change['before']['water_triangles']
assert tri==beforetri-change['before']['hill_triangles']-change['before']['water_triangles']+sum(v['triangles'] for v in target_facts.values())
assert not B['externalImages']
res={'preservedOriginalObjects':len(A['objects']),'preservedOriginalMeshHashes':len(A['meshes']),'preservedOriginalUsedMaterialsAllFrames':len(A['materials']),'preservedOriginalPackedTextures':len(A['images']),'objectTransformsVisibilityMeshGeometryUVMaterialIndicesAndNormalsExact':True,'cameraLightingRenderSettingsAndWorldAllFramesExact':True,'oldZIP_SHA256':archive_sha,'oldBlendSHA256':old_sha,'newBlendSHA256':hashlib.sha256(new.read_bytes()).hexdigest(),'meshObjectsBefore':A['allMeshCount'],'meshObjectsAfter':B['allMeshCount'],'allTrianglesBefore':beforetri,'allTrianglesAfter':tri,'changedTwoHeightfields':target_facts,'noNewBuildingPenetration':{'lastBuildingY':last_bldg,'terrainStartsY':hillb[0][1],'lastOldTreeRootY':last_tree,'frontHillsFlatThroughY48':True,'waterEdgeSeparationFromStoneFace':wall_min_y-seab[1][1],'waterClearanceBelowCoping':coping_min_z-seab[1][2]},'nonTargetMeshHashes':A['meshes'],'nonTargetMaterialFrames':A['frames'],'originalPackedImageHashes':A['images'],'externalImages':B['externalImages'],'staticArtOnly':True}
(r/'verification.json').write_text(json.dumps(res,indent=2,ensure_ascii=False))
print('PASS',len(A['objects']),len(A['meshes']),len(A['materials']),len(A['images']),beforetri,tri,res['noNewBuildingPenetration'])
