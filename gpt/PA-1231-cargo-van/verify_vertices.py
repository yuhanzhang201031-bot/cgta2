from pathlib import Path
import bpy,math,json
from mathutils import Vector,Matrix,kdtree
P=Path(__file__).resolve().parent;q=json.loads((P/'inspect-hero.json').read_text())['bounds'];center=Vector(((q[0][0]+q[1][0])/2,(q[0][1]+q[1][1])/2,q[0][2]));T=Matrix.Rotation(math.pi,4,'Z')@Matrix.Translation(-center)
def key(n):
 while len(n)>4 and n[-4]=='.' and n[-3:].isdigit():n=n[:-4]
 return n
def get(path,src):
 bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(path));out={}
 for o in bpy.context.scene.objects:
  if o.type!='MESH' or 'interior' in o.name.lower():continue
  mw=T@o.matrix_world if src else o.matrix_world;pts=[mw@v.co for v in o.data.vertices];o.data.calc_loop_triangles()
  out[key(o.name)]=(pts,[tuple(pts[i] for i in t.vertices) for t in o.data.loop_triangles])
 return out
out={}
for k,src in [('LOD0','hero'),('LOD1','mid')]:
 a=get(P/f'decoded-{src}.glb',True);b=get(P/f'Slate-Parcel-{k}.glb',False)
 assert a.keys()==b.keys()
 maxv=0;maxt=0;bad=0
 for name,(av,at) in a.items():
  bv,bt=b[name];assert len(at)==len(bt)
  for p,q in [(av,bv),(bv,av)]:
   kd=kdtree.KDTree(len(q))
   for i,v in enumerate(q):kd.insert(v,i)
   kd.balance();maxv=max(maxv,max(kd.find(v)[2] for v in p))
  # Verify both triangle vertex sets within 1e-5 art units, using centroid candidate lookup.
  for p,q in [(at,bt),(bt,at)]:
   kd=kdtree.KDTree(len(q))
   for i,tri in enumerate(q):kd.insert(sum(tri,Vector())/3,i)
   kd.balance()
   for tri in p:
    centroid=sum(tri,Vector())/3
    nearby=kd.find_range(centroid,1e-5)
    d=1e9
    for _,idx,_ in nearby:
     other=q[idx];delta=max(min((u-v).length for v in other) for u in tri)
     delta=max(delta,max(min((u-v).length for v in tri) for u in other))
     d=min(d,delta)
    if d>1e-5:bad+=1
    else:maxt=max(maxt,d)
 out[k]={'max_bidirectional_nearest_vertex_delta':maxv,'max_matched_triangle_vertex_delta':maxt,'triangle_geometry_unmatched_at_1e-5':bad}
 print(k,out[k]);assert maxv<1e-5 and bad==0
(P/'geometry-tolerance.json').write_text(json.dumps(out,indent=2));print('GEOMETRY_TOLERANCE_PASS')
