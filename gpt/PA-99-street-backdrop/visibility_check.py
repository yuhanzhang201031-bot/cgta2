"""Coarse static art-screen coverage comparison, not game/physics/operation."""
from pathlib import Path
from collections import Counter
from mathutils import Vector
import bpy,json
p=Path(__file__).resolve().parent;root=p.parent
base=json.loads((p/'base-reference.json').read_text())
paths=[root/base['base_local_assembled_path'],p/'work/PA99-local-assembled.blend']
# Predefined rectangular regions of the actual initial screenshot where a flat green horizon was visible.
regions={'left_open_horizon':[0,492,246,557],'right_open_gap':[935,486,1006,547]}
def run(path,after):
 bpy.ops.wm.open_mainfile(filepath=str(path));s=bpy.context.scene;c=bpy.data.objects['PA91 pedestrian street view'];s.camera=c;dg=bpy.context.evaluated_depsgraph_get()
 frame=c.data.view_frame(scene=s);minx,maxx=min(a.x for a in frame),max(a.x for a in frame);miny,maxy=min(a.y for a in frame),max(a.y for a in frame);z=frame[0].z;rot=c.matrix_world.to_quaternion();origin=c.location.copy()
 def hit(x,y):
  d=rot@Vector((minx+(maxx-minx)*x/1360,maxy-(maxy-miny)*y/820,z));d.normalize()
  got,_,_,_,ob,_=s.ray_cast(dg,origin,d,distance=700)
  if not got:return 'sky_or_none'
  while ob.parent:ob=ob.parent
  name=ob.name
  if name.startswith('PA99 backdrop placement | '):return 'new_backdrop_'+name.split(' | ')[1]
  if name=='PA91 stage | garden':return 'original_broad_garden'
  if name.startswith('PA99 distant')or name.startswith('PA99 linked'):return 'new_distant_stage'
  return 'other_existing'
 counts={}
 for k,(x0,y0,x1,y1)in regions.items():
  co=Counter(hit(x+.5,y+.5)for x in range(x0,x1,3)for y in range(y0,y1,3))
  counts[k]={'samples':sum(co.values()),'counts':dict(co)}
 if after:
  full=Counter(hit((ix+.5)*1360/200,(iy+.5)*820/120)for ix in range(200)for iy in range(120))
  counts['full_frame_grid']={'samples':24000,'new_backdrop_counts':{k:v for k,v in full.items()if k.startswith('new_backdrop_')}}
 return counts
old=run(paths[0],False);new=run(paths[1],True)
result={}
for key in regions:
 a=old[key]['counts'].get('original_broad_garden',0);b=new[key]['counts'].get('original_broad_garden',0)
 result[key]={'roi_top_left_pixel_bounds':regions[key],'sample_count':old[key]['samples'],'before_original_garden_first_hit':a,'after_original_garden_first_hit':b,'relative_reduction_percent':100*(a-b)/a if a else None,'before_counts':old[key]['counts'],'after_counts':new[key]['counts']}
out={'regions':result,'full_frame_after':new['full_frame_grid'],'method':'Coarse identical camera sample grid, static first object ray hit in two preselected image ROIs and full view. Original broad garden mesh is proxy for visible void. Transparent foliage may overcount and not all sky/ground is a flaw. No physical or runtime certification; actual two Blender stills are decisive.'}
(p/'output'/'static-visibility-comparison.json').write_text(json.dumps(out,indent=2))
print(json.dumps(out,indent=2))
