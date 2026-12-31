import bpy,pathlib,json
from mathutils import Vector
from mathutils.bvhtree import BVHTree
P=pathlib.Path(__file__).resolve().parent;g=bpy.data.objects['Root-zone hummocks and shallow leaf-filled depressions'];v=[g.matrix_world@x.co for x in g.data.vertices];f=[tuple(q.vertices) for q in g.data.polygons];b=BVHTree.FromPolygons(v,f);out={}
for L in range(2):bpy.data.collections[f'LOD{L} woodland edge vegetation'].hide_viewport=False
bpy.context.view_layer.update()
for L in range(2):
 obs=list(bpy.data.collections[f'LOD{L} woodland edge vegetation'].objects);mins=[];bad=[]
 for o in obs:
  vs=[o.matrix_world@v.co for v in o.data.vertices];zmin=min(v.z for v in vs);zmax=max(v.z for v in vs);h=max(.001,zmax-zmin)
  root=[v for v in vs if v.z<=zmin+max(.008,h*.08)];ds=[]
  for a in root:
   hit,*_=b.ray_cast(Vector((a.x,a.y,3)),Vector((0,0,-1)),6)
   if hit is not None:ds.append(a.z-hit.z)
  if ds:
   m=min(ds);mins.append(m)
   if m>.025:bad.append((o.name,round(m,4)))
 out[f'LOD{L}']={'plants':len(obs),'plants_with_sampled_roots':len(mins),'has_contact_or_low_clearance_under_2_5cm':sum(x<=.025 for x in mins),'highest_minimum_clearance_m':max(mins),'lowest_minimum_clearance_m':min(mins),'outliers':bad}
out['note']='Visual mesh-to-soil ray on authoring scene, at least one root vertex <=0.025 m clearance for contact; negative means buried. Not collision/physics.'
(P/'pack/root-contact.json').write_text(json.dumps(out,indent=2));print(out)
