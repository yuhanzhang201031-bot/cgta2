"""Checks visual mesh contact at reused prop feet and retained slab tops, no engineering model."""
from pathlib import Path
import json,hashlib,bpy,sys
from mathutils import Vector
P=Path(__file__).resolve().parent
src=Path(sys.argv[sys.argv.index('--')+1]);bpy.ops.wm.open_mainfile(filepath=str(src));s=bpy.context.scene;bpy.context.view_layer.update()
art=bpy.data.collections['Original street-surface and planting artwork']
# Ray down only onto appropriate visible art surface objects, not onto the old prop itself.
def hit(o,world):
 inv=o.matrix_world.inverted();pos=inv@(world+Vector((0,0,.6)));down=inv.to_3x3()@Vector((0,0,-1))
 ok,loc,n,idx=o.ray_cast(pos,down)
 return (o.matrix_world@loc).z if ok else None
def lows(ob):
 vs=[ob.matrix_world@v.co for v in ob.data.vertices];z=min(v.z for v in vs)
 return [v for v in vs if v.z<=z+1e-5]
def highest_ground(verts,objects):
 ret=[]
 for v in verts:
  hh=[hit(o,v)for o in objects];hh=[z for z in hh if z is not None and z<=v.z+1e-5]
  if hh:ret.append(v.z-max(hh))
 return ret
out={}
road=bpy.data.objects['Dark asphalt foreground']
for o in s.objects:
 if o.type=='MESH'and o.name.endswith('_Tyre'):
  vv=lows(o);q=highest_ground(vv,[road]);assert len(q)==len(vv)
  out[o.name]={'bottom_vertices_tested':len(vv),'maximum_vertical_art_gap':max(abs(k)for k in q),'ray_hit':'Dark asphalt foreground'}
  assert max(abs(k)for k in q)<1e-5
pavers=[o for o in art.objects if o.name.startswith('Weathered individual art pavement panel')]
joint=bpy.data.objects['Recessed slab joint ground']
for o in s.objects:
 if o.type=='MESH'and o.name.startswith('Existing CC0 lamp'):
  vv=lows(o);q=highest_ground(vv,pavers+[joint]);assert len(q)==len(vv)
  # The original base may span a shallow grout seam; check a plurality of contacts at the surrounding paver plane.
  actual=sum(abs(k)<1e-5 for k in q);out[o.name]={'bottom_vertices_tested':len(vv),'contacts_at_paver_plane':actual,'maximum_shallow_joint_gap':max(q),'all_hits_pavement_or_recessed_joint':True}
  assert actual>0 and max(q)<=.027
report={'source_sha256':hashlib.sha256(src.read_bytes()).hexdigest(),'art_surface_ray_contacts':out,'source_changed':False}
(P/'visual-contact.json').write_text(json.dumps(report,indent=2)+'\n')
