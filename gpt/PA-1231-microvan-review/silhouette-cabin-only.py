"""Read-only sampled static silhouette masks in three matching art cameras; no actual physical conclusions."""
from pathlib import Path
import bpy, numpy as np,json
from mathutils import Vector
R=Path(__file__).resolve().parent
models=[R.parent/'PA-1231-transit-vehicles/models/Sage-Cream-Microvan-LOD0.glb',R/'Sage-Cream-Microvan-LOD0-cabinlight-PA144.glb']
views=[('front',(-9,-18,6),(0,0,.96),5.3,1060,760),('opening-side',(15,2,4.3),(0,0,.96),5.25,1060,680),('rear',(-8.95,35.2,11.6),(0,0,.99),5.25,1060,760)]
res={}
for p in models:
 bpy.ops.wm.read_factory_settings(use_empty=True);s=bpy.context.scene;bpy.ops.import_scene.gltf(filepath=str(p));bpy.context.view_layer.update();d=bpy.data.cameras.new('art camera');c=bpy.data.objects.new(d.name,d);s.collection.objects.link(c);s.camera=c;d.type='ORTHO'
 for label,pos,t,scale,w,h in views:
  c.location=pos;c.rotation_euler=(Vector(t)-c.location).to_track_quat('-Z','Y').to_euler();d.ortho_scale=scale;s.render.resolution_x=w;s.render.resolution_y=h;s.render.resolution_percentage=100
  bpy.context.view_layer.update();dep=bpy.context.evaluated_depsgraph_get();frame=d.view_frame(scene=s);rot=c.rotation_euler.to_matrix()
  xmin=min(v.x for v in frame);xmax=max(v.x for v in frame);ymin=min(v.y for v in frame);ymax=max(v.y for v in frame);vdir=rot@Vector((0,0,-1))
  hits=set()
  for y in range(2,h,4):
   for x in range(2,w,4):
    v=Vector((xmin+(x+.5)/w*(xmax-xmin),ymax-(y+.5)/h*(ymax-ymin),0));o0=c.location+rot@v
    hit,*_=s.ray_cast(dep,o0,vdir,distance=100)
    if hit:hits.add((x,y))
  res.setdefault(label,[]).append(hits)
rec={k:{'before':len(x),'after':len(y),'intersection':len(x&y),'union':len(x|y),'iou':len(x&y)/len(x|y),'notes':'Every fourth pixel in both dimensions, no floor, all static mesh surfaces incl. glass.'} for k,(x,y) in res.items()}
np.savez_compressed(R/'sampled-appearance-mask.npz',**{k:np.array(sorted(v[0]&v[1]),dtype=np.int16) for k,v in res.items()})
(R/'sampled-silhouette-results.json').write_text(json.dumps(rec,indent=2));print('SILHOUETTE_PASS',rec)
