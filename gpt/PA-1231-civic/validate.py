import bpy,os,json,struct
from mathutils import Vector
root=os.path.dirname(os.path.realpath(__file__))
def file(n):return os.path.join(root,n)
data=open(file('Folio-Kiln.glb'),'rb').read()
assert data[:4]==b'glTF' and struct.unpack_from('<I',data,8)[0]==len(data)
g=json.loads(data[20:20+struct.unpack_from('<I',data,12)[0]])
assert all('uri' not in b for b in g['buffers'])
assert all('uri' not in img for img in g.get('images',[]))
assert len(g.get('images',[]))>=7 and len(g.get('textures',[]))>=7
assert len(g['materials'])>=20 and any('Bench' in n.get('name','') for n in g['nodes'])
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=file('Folio-Kiln.glb'))
obs=[o for o in bpy.context.scene.objects if o.type=='MESH'];vs=[o.matrix_world@Vector(p) for o in obs for p in o.bound_box]
bounds=[[min(p[i] for p in vs) for i in range(3)],[max(p[i] for p in vs) for i in range(3)]]
src=json.load(open(file('bounds.json')));err=max(abs(i-j) for aa,bb in zip(bounds,src) for i,j in zip(aa,bb))
assert err<.025 and len(obs)>50 and all(o.data.vertices for o in obs)
tris=0
for o in obs:o.data.calc_loop_triangles();tris+=len(o.data.loop_triangles)
assert all(any(s in o.name for o in obs) for s in ['Folio','Kiln','Bench','Street'])
out=dict(blender=bpy.app.version_string,mesh_objects=len(obs),triangles=tris,materials=len(g['materials']),embedded_buffers=len(g['buffers']),external_uris=0,triangle_count_includes_text_and_paving=True,bbox_blender_m=bounds,max_bbox_error=err,software_render='Cycles CPU, 1120 x 710, 160 samples, JPEG')
open(file('validation.json'),'w').write(json.dumps(out,indent=2));print(out)
assert len(g['images'])==7
out['embedded_textures']=len(g['images'])
gL=open(file('Folio-Kiln-LOD1.glb'),'rb').read();L=json.loads(gL[20:20+struct.unpack_from('<I',gL,12)[0]])
assert all('uri' not in b for b in L['buffers']+L.get('images',[]))
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=file('Folio-Kiln-LOD1.glb'));lo=[o for o in bpy.context.scene.objects if o.type=='MESH']
pt=[o.matrix_world@Vector(p) for o in lo for p in o.bound_box];bL=[[min(p[i] for p in pt) for i in range(3)],[max(p[i] for p in pt) for i in range(3)]]
eL=max(abs(i-j) for aa,bb in zip(bounds,bL) for i,j in zip(aa,bb));trL=0
for o in lo:o.data.calc_loop_triangles();trL+=len(o.data.loop_triangles)
assert eL<.025 and trL<tris*.36 and len(lo)<len(obs)
out['LOD1']={'triangles':trL,'mesh_objects':len(lo),'materials':len(L['materials']),'bounding_box_error':eL,'embedded_images':len(L.get('images',[])),'triangle_reduction_pct':round(100*(1-trL/tris),1)}
open(file('validation.json'),'w').write(json.dumps(out,indent=2));print(out)
