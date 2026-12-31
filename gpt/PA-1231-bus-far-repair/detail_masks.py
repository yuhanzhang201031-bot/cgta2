"""Construct read-only masks for two *painted static art surfaces* in the camera image, not actual vehicle functions."""
from pathlib import Path
import bpy,numpy as np,json
from mathutils import Vector
R=Path(__file__).resolve().parent;src=R.parent/'PA-1231-transit-vehicles/models/Harbor-Teal-City-Bus-LOD1.glb'
bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene;bpy.ops.import_scene.gltf(filepath=str(src));bpy.context.view_layer.update()
d=bpy.data.cameras.new('camera');c=bpy.data.objects.new('camera',d);S.collection.objects.link(c);S.camera=c;d.type='ORTHO';S.render.resolution_x=920;S.render.resolution_y=520;S.render.resolution_percentage=100
rec={}
for name,pos,target,scale in [('front-detail',(4.8,-13,2.8),(0,-5.6,.66),3.6),('rear-detail',(-4.2,13,3.0),(0,5.87,1.48),3.4)]:
 c.location=pos;c.rotation_euler=(Vector(target)-c.location).to_track_quat('-Z','Y').to_euler();d.ortho_scale=scale;bpy.context.view_layer.update();dep=bpy.context.evaluated_depsgraph_get();frame=d.view_frame(scene=S);rot=c.rotation_euler.to_matrix()
 xmin=min(v.x for v in frame);xmax=max(v.x for v in frame);ymin=min(v.y for v in frame);ymax=max(v.y for v in frame);direction=rot@Vector((0,0,-1));selected=[]
 for y in range(1,520,3):
  for x in range(1,920,3):
   v=Vector((xmin+(x+.5)/920*(xmax-xmin),ymax-(y+.5)/520*(ymax-ymin),0));origin=c.location+rot@v
   hit,p,n,i,o,M=S.ray_cast(dep,origin,direction,distance=30)
   if not hit or not o.name.endswith(' | bodywork'):continue
   m=o.data.materials[o.data.polygons[i].material_index].name
   if name=='front-detail':
    if m.endswith(' | bus_livery') and p.y< -5.4 and .31<p.z<.48:selected.append((x,y))
   elif m.endswith(' | bus_black') and i in [7315,7316,7317,7318,7335,7336,7337,7338] and abs(p.x)<.72 and 1.23<p.z<1.7:selected.append((x,y))
 rec[name]={'selected_pixels':selected,'count':len(selected),'scope':'Static visible artwork paint surface in matched orthographic camera; no physics or operational meaning'}
(R/'detail-masks.json').write_text(json.dumps(rec,indent=1));print('MASKS_PASS',[(k,v['count']) for k,v in rec.items()])
