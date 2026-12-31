"""Independent exact foreground-preservation audit for PA47 extension."""
import bpy,json,hashlib,numpy as np,sys
from pathlib import Path
from mathutils import Vector
r=Path(__file__).resolve().parent.parent;old=r.parent/'PA-1231-wetstreet/Rainline-Row.blend';new=r/'Rainline-Row-v2.blend'
if '--' in sys.argv:old=Path(sys.argv[sys.argv.index('--')+1]).resolve()
old_sha=hashlib.sha256(old.read_bytes()).hexdigest();assert old_sha=='d40fd7bf6f045f9da2f12edf62524aeaf4ea7f6456d9fb952ef7b71c55152799'
extension=json.loads((r/'extension.json').read_text())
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
 obs={o.name:o for o in s.objects if required is None or o.name in required}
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
  bg=s.world.node_tree.nodes['Background'];state[fr]={'objectTransforms':jhash(transforms),'materials':{n:materialstate(bpy.data.materials[n]) for n in mats},'cameras':cam,'lights':lights,'worldColor':serialize(bg.inputs['Color'].default_value),'worldStrength':bg.inputs['Strength'].default_value}
 ext=[im.name for im in bpy.data.images if im.source=='FILE' and im.filepath and not im.packed_file]
 return {'objects':list(obs),'meshes':mesh,'images':images,'materials':mats,'frames':state,'externalImages':ext,'allMeshCount':sum(o.type=='MESH' for o in s.objects),'allObjectCount':len(s.objects)}
A=snapshot(old);B=snapshot(new,set(A['objects']),A['materials'],set(A['images']))
assert set(A['objects'])==set(B['objects']);assert A['meshes']==B['meshes'];assert A['frames']==B['frames'];assert A['images']==B['images']
# Read actual newly imported meshes in the reopened copy and compare input hashes and placed bounds.
facts={}
for n,c in extension['context'].items():
 objs=[o for o in bpy.data.collections[n].objects if o.type=='MESH']
 for ob in objs:ob.data.calc_loop_triangles()
 actual=sum(len(o.data.loop_triangles) for o in objs);assert actual==c['triangles']
 points=[o.matrix_world@Vector(v) for o in objs for v in o.bound_box];lo=[round(min(p[i] for p in points),6) for i in range(3)];hi=[round(max(p[i] for p in points),6) for i in range(3)]
 delta=max(max(abs(a-b) for a,b in zip(lo,c['boundsMin'])),max(abs(a-b) for a,b in zip(hi,c['boundsMax'])))
 assert delta<.0001
 sha=hashlib.sha256((r/'source/assets'/c['file']).read_bytes()).hexdigest();assert sha==c['sha256']
 facts[n]={'triangles':actual,'boundsDelta':delta,'rawSHA256':sha}
allmesh=[o for o in bpy.context.scene.objects if o.type=='MESH']
for o in allmesh:o.data.calc_loop_triangles()
tri=sum(len(o.data.loop_triangles) for o in allmesh);before_tri=sum(x[1] for x in A['meshes'].values());assert tri==before_tri+extension['addedTriangles']
res={'preservedOriginalObjects':len(A['objects']),'preservedOriginalMeshDataExactHashes':len(A['meshes']),'preservedOriginalMaterialsFrameHashes':len(A['materials']),'preservedOriginalPackedImageHashes':len(A['images']),'originalGeometryTransformVisibilityMaterialCameraLightsAndWorldIdenticalAll3Frames':True,'originalSceneSHA256':old_sha,'newSceneSHA256':hashlib.sha256(new.read_bytes()).hexdigest(),'sceneMeshObjectsBefore':A['allMeshCount'],'sceneMeshObjectsAfter':B['allMeshCount'],'sceneTriangleCountBefore':before_tri,'sceneTriangleCountAfter':tri,'newContextChecks':facts,'externalImages':B['externalImages'],'originalMeshHashes':A['meshes'],'originalFrameState':A['frames'],'originalImageHashes':A['images']}
(r/'verification.json').write_text(json.dumps(res,indent=2,ensure_ascii=False));assert not res['externalImages']
