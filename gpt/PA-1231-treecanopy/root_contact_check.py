import bpy,pathlib,json,math
from mathutils import Vector
from mathutils.bvhtree import BVHTree
p=pathlib.Path(__file__).resolve().parent/'pack';sc=bpy.context.scene
for L in range(3):
 c=bpy.data.collections['LOD'+str(L)+' mature tree pair'];c.hide_viewport=False;c.hide_render=False
bpy.context.view_layer.update()
g=bpy.data.objects['Worn earth and soft root collar'];v=[g.matrix_world@v.co for v in g.data.vertices];f=[tuple(p.vertices) for p in g.data.polygons];b=BVHTree.FromPolygons(v,f)
out={}
for kind,x,y in [('Maple',-5.4,0.),('Pine',5.3,.35)]:
 for L in range(3):
  obs=[o for o in bpy.data.collections['LOD'+str(L)+' mature tree pair'].objects if o.name.startswith(kind+'_') and ('Wood' in o.name or 'RootButtress' in o.name)]
  errors=[];foot=[];rootnames=[]
  for o in obs:
   if 'RootButtress' in o.name:rootnames.append({'name':o.name,'world_translation':list(o.matrix_world.translation)})
   for z in o.data.vertices:
    w=o.matrix_world@z.co;rr=math.hypot(w.x-x,w.y-y)
    if rr<1.3 and w.z<.22:
     hit,*_=b.ray_cast(Vector((w.x,w.y,2)),Vector((0,0,-1)),4)
     if hit is not None:
      dz=w.z-hit.z;errors.append(dz)
      if rr<.38:foot.append(dz)
  out[kind+'_LOD'+str(L)]={'near_ground_samples':len(errors),'samples_touching_or_beneath_soil':sum(q<=.005 for q in errors),'lowest_clearance_m':round(min(errors),5) if errors else None,'central_foot_samples':len(foot),'central_lowest_clearance_m':round(min(foot),5) if foot else None,'root_object_world_translation':rootnames}
out['note']='Read-only mesh vertex-to-soil downward ray from editable landscape. Negative means buried, not floating. Contact test is visual evidence only, not game collision or physics.'
(p/'root-contact.json').write_text(json.dumps(out,indent=2));print(out)
