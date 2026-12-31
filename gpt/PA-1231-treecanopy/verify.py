import bpy,pathlib,json,struct,hashlib
from mathutils import Vector
p=pathlib.Path(__file__).resolve().parent/'pack';d={}
for f in sorted(p.glob('*.glb')):
 b=f.read_bytes();n=struct.unpack_from('<I',b,12)[0];j=json.loads(b[20:20+n]);buf=b[28+n:];assert all(not x.get('uri') for k in ['buffers','images'] for x in j.get(k,[]));imgs={}
 for im in j.get('images',[]):
  v=j['bufferViews'][im['bufferView']];off=v.get('byteOffset',0);imgs[im.get('name',str(v))]=hashlib.sha256(buf[off:off+v['byteLength']]).hexdigest()
 bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(f));obs=[o for o in bpy.context.scene.objects if o.type=='MESH'];points=[o.matrix_world@v.co for o in obs for v in o.data.vertices]
 for o in obs:o.data.calc_loop_triangles()
 d[f.name]={'triangles':sum(len(o.data.loop_triangles) for o in obs),'mesh_objects':len(obs),'nonempty':all(len(o.data.polygons)>0 for o in obs),'bounds':[[round(min(v[i] for v in points),6) for i in range(3)],[round(max(v[i] for v in points),6) for i in range(3)]],'embedded_images':len(imgs),'image_SHA256':imgs,'materials':[(m.get('name'),m.get('alphaMode','OPAQUE'),m.get('alphaCutoff'),m.get('doubleSided')) for m in j.get('materials',[])],'sha256':hashlib.sha256(b).hexdigest()}
 if f.name!='TreeGroundStage.glb':assert any(m[1]=='MASK' and m[3] for m in d[f.name]['materials'])
for species in ['Maple','Pine']:
 a=[d[f'{species}-LOD{i}.glb']['image_SHA256'] for i in range(3)];assert a[0]==a[1]==a[2];d[species+'_tier_textures_identical']=True
bpy.ops.wm.open_mainfile(filepath=str(p/'TreeCanopy.blend'));imgs={i.name:bool(i.packed_file) for i in bpy.data.images if i.type=='IMAGE' and i.source=='FILE'};assert all(imgs.values());d['blend']={'image_pack':imgs,'sha256':hashlib.sha256((p/'TreeCanopy.blend').read_bytes()).hexdigest()}
(p/'verification.json').write_text(json.dumps(d,indent=2));print([(k,v.get('triangles'),v.get('embedded_images')) for k,v in d.items() if isinstance(v,dict)])
