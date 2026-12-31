"""Analyze disconnected decorative art islands in cabin, using welded coordinate identities."""
from pathlib import Path
import bpy,numpy as np,collections,json
R=Path(__file__).resolve().parent;P=R.parent/'PA-1231-bus-wheel-atlas/Harbor-Teal-City-Bus-LOD0-PA72.glb'
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(P));bpy.context.view_layer.update()
o=next(o for o in bpy.context.scene.objects if o.name.endswith(' | cabin'));m=o.data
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
samples={57573,62216,62255,3075,3079,3570,6990}
print('COMPONENTS',len(groups),'welded vertices',len(par))
info={}
for k,ps in groups.items():
 ids=np.unique(np.concatenate([np.array(m.polygons[i].vertices[:]) for i in ps]));b=v[ids];lo=b.min(0);hi=b.max(0)
 if samples.intersection(ps) or ((lo[2]<1.15 and hi[2]>.1) and (lo[0]<-1.05 or hi[0]>1.05)):
  rec={'id':int(k),'faces':len(ps),'bounds_min':lo.tolist(),'bounds_max':hi.tolist(),'materials':dict(collections.Counter(m.materials[m.polygons[i].material_index].name for i in ps)),'sample_faces':sorted(samples.intersection(ps))}
  info[str(k)]=rec;print(rec)
  if samples.intersection(ps):
   print('sample mesh bounds',np.round(lo,3),np.round(hi,3))
   for i in sorted(samples.intersection(ps)):print(' FACE',i,np.round(v[list(m.polygons[i].vertices)],4))
(R/'component-audit.json').write_text(json.dumps(info,ensure_ascii=False,indent=2))
