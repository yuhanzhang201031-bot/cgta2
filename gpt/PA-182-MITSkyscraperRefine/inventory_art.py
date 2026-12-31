import bpy,hashlib,json
from pathlib import Path
from mathutils import Vector
P=Path(__file__).resolve().parent;f=P.parent/'PA-180-office-source-search/private-source/procedural_buildings.blend'
assert hashlib.sha256(f.read_bytes()).hexdigest()=='f1065b76b6bfa97a6d958e2fd8e67368765ee0bb0d74d7964b595fcb3a902acc'
bpy.ops.wm.open_mainfile(filepath=str(f),load_ui=False,use_scripts=False)
assert not bpy.data.libraries and not any(x.source=='FILE'and not x.packed_file for x in bpy.data.images)and not any(x.use_module for x in bpy.data.texts)
o=bpy.data.objects['skyscraper'];dg=bpy.context.evaluated_depsgraph_get();ev=o.evaluated_get(dg);m=ev.to_mesh();m.calc_loop_triangles()
v=[ev.matrix_world@p.co for p in m.vertices]
# Count materials and disconnected decorative visual parts, only in this imaginary asset.
materials=[]
for i,ma in enumerate(m.materials):
 ps=[p for p in m.polygons if p.material_index==i];bounds=[v[i]for p in ps for i in p.vertices]
 prm=next((n for n in ma.node_tree.nodes if n.type=='BSDF_PRINCIPLED'),None)if ma and ma.use_nodes else None
 materials.append({'i':i,'name':ma.name if ma else None,'polygonCount':len(ps),'triangleCount':sum(len(p.vertices)-2 for p in ps),'bounds':[[min(p[d]for p in bounds)for d in range(3)],[max(p[d]for p in bounds)for d in range(3)]] if bounds else None,'diffuseColor':list(ma.diffuse_color)if ma else None,'baseColor':list(prm.inputs['Base Color'].default_value)if prm else None})
# Geometry is native built-in output. Identify connected components via vertex/edge adjacency.
parent=list(range(len(v)))
def find(x):
 while x!=parent[x]:
  parent[x]=parent[parent[x]];x=parent[x]
 return x
for e in m.edges:
 x,y=map(find,e.vertices)
 if x!=y:parent[y]=x
groups={}
for p in m.polygons:groups.setdefault(find(p.vertices[0]),[]).append(p)
comps=[]
for j,fs in groups.items():
 vs={i for p in fs for i in p.vertices};xyz=[v[i]for i in vs];bb=[[min(p[d]for p in xyz)for d in range(3)],[max(p[d]for p in xyz)for d in range(3)]];ns=[len([p for p in fs if p.material_index==i])for i in range(len(m.materials))]
 comps.append({'id':j,'faces':len(fs),'tris':sum(len(p.vertices)-2 for p in fs),'bounds':bb,'materialCounts':ns})
comps.sort(key=lambda x:x['tris'],reverse=True)
(P/'inventory.json').write_text(json.dumps({'triangles':len(m.loop_triangles),'materials':materials,'components':comps},indent=2)+'\n')
print('materials',materials,'total comps',len(comps));print('big region comps',[(c['tris'],c['bounds'],c['materialCounts'])for c in comps if c['bounds'][1][0]-c['bounds'][0][0]>1.5 and c['bounds'][1][2]-c['bounds'][0][2]>7][:30])
