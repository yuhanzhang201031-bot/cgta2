from pathlib import Path
import bpy,hashlib,json,os
from mathutils import Vector
P=Path(__file__).resolve().parent
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
src=P/'work/Vesper-editable.blend';far=P/'work/Vesper-far.glb'
assert sha(src)=='3e72239a7c47863ee571a057a54412bcafab4daced16bd3580e69536171fb40a'
assert sha(far)=='1544b264d295fe849c56114912ca55aa1b2b423c3e1796322b9b81ab69a74737'
mode=int(os.environ.get('PA141_MODE','3'))
bpy.ops.wm.open_mainfile(filepath=str(src))
boxfaces=[{0,3,2,1},{4,5,6,7},{0,1,5,4},{1,2,6,5},{2,3,7,6},{3,0,4,7}]
add=[]
names=['LowerFrame_Bronze','MiddleFrame_Bronze','UpperFrame_Bronze']+(['LowerSill_FlutedSandstone','MiddleSill_FlutedSandstone','UpperSill_FlutedSandstone'] if mode>=2 else [])+([k+'Apron_'+m for k in ['Lower','Middle','Upper'] for m in ['Patina','Travertine']] if mode>=3 else [])
for n in names:
 o=bpy.data.objects[n];m=o.data;assert len(m.vertices)%8==0
 assert len(m.polygons)==len(m.vertices)//8*6
 v=[tuple(o.matrix_world@x.co) for x in m.vertices]
 take=[]
 for f in m.polygons:
  i=min(f.vertices)//8;assert all(k//8==i for k in f.vertices);loc={k-i*8 for k in f.vertices};assert loc in boxfaces
  k=boxfaces.index(loc)
  # Original paired bar pattern: vertical mullion followed by horizontal crossbar.
  vv=[v[i*8+j] for j in range(8)]
  height=max(x[2] for x in vv)-min(x[2] for x in vv)
  if 'Frame' in n:
   assert (height>1.0)==(i%2==0);keep=((2,3,5) if i%2==0 else (0,1,2))
  elif 'Sill' in n:
   assert height<.2;keep=(1,2,3,5)
  else:
   assert 'Apron' in n;keep=(1,3,5) if n.endswith('Patina') else (1,)
  if k in keep:take.append(tuple(f.vertices))
 used=sorted(set(i for t in take for i in t));re={x:j for j,x in enumerate(used)}
 add.append(dict(name=n,verts=[v[i] for i in used],faces=[tuple(re[k] for k in f) for f in take],old_triangles=sum(len(f.vertices)-2 for f in m.polygons),added_triangles=sum(len(f)-2 for f in take),primitives=len(m.vertices)//8,material=o.data.materials[0].name))
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(far))
obs=[o for o in bpy.context.scene.objects if o.type=='MESH']
orig_tri=sum(sum(len(p.vertices)-2 for p in o.data.polygons) for o in obs);assert orig_tri==9032
# Existing original far mesh groups remain untouched.
def fp(o):
 v=tuple(tuple(round(float(q),7) for q in x.co) for x in o.data.vertices)
 f=tuple((tuple(x.vertices),x.material_index,x.use_smooth) for x in o.data.polygons)
 return hashlib.sha256(repr((v,f,tuple(tuple(round(float(a),7) for a in x) for x in o.matrix_world))).encode()).hexdigest()
fingerprint={o.name:fp(o) for o in obs}
for x in add:
 md=bpy.data.meshes.new(x['name']+' restored exterior faces');md.from_pydata(x['verts'],[],x['faces']);md.update();md.materials.append(bpy.data.materials[x['material']])
 o=bpy.data.objects.new(x['name']+' restored',md);bpy.context.collection.objects.link(o)
assert all(fp(bpy.data.objects[n])==h for n,h in fingerprint.items())
# Keep separate editable three tower dark frame groups. A small far candidate only.
bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(P/'Vesper-Far-v2.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(P/'Vesper-Far-v2.glb'),export_format='GLB',export_animations=False)
out={'mode':mode,'oldTriangles':orig_tri,'addedTriangles':sum(x['added_triangles'] for x in add),'totalTriangles':orig_tri+sum(x['added_triangles'] for x in add),'originalObjects':len(obs),'originalObjectFingerprints':fingerprint,'restored':[{k:v for k,v in x.items() if k not in ('verts','faces')} for x in add]}
(P/'derivation.json').write_text(json.dumps(out,indent=2));print(out['totalTriangles'],out['addedTriangles'])
