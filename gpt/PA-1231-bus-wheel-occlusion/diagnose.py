"""Static exterior occlusion audit. Identify visible decorative mesh surfaces only."""
from pathlib import Path
import bpy,math,json,numpy as np
from mathutils import Vector
R=Path(__file__).resolve().parent;P=R.parent/'PA-1231-bus-wheel-atlas/Harbor-Teal-City-Bus-LOD0-PA72.glb'
bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene;bpy.ops.import_scene.gltf(filepath=str(P));bpy.context.view_layer.update()
obs=[o for o in S.objects if o.type=='MESH'];print('objects',[(o.name,len(o.data.vertices),len(o.data.polygons),[m.name for m in o.data.materials]) for o in obs])
d=bpy.data.cameras.new('camera');d.lens=58;c=bpy.data.objects.new('camera',d);S.collection.objects.link(c);c.location=(3.95,-4.35,1.05);c.rotation_euler=(Vector((1.05,-3.12,.59))-c.location).to_track_quat('-Z','Y').to_euler();S.camera=c
S.render.resolution_x=900;S.render.resolution_y=600;S.render.resolution_percentage=100
bpy.context.view_layer.update();dep=bpy.context.evaluated_depsgraph_get();frame=d.view_frame(scene=S)
xmin=min(v.x for v in frame);xmax=max(v.x for v in frame);ymin=min(v.y for v in frame);ymax=max(v.y for v in frame);z=frame[0].z
coords=[(450,400),(430,423),(500,420),(355,399),(360,340),(345,350),(350,260),(333,210),(270,195),(407,185),(460,145),(464,95),(620,178),(580,145),(460,180),(489,292),(570,315),(520,260),(550,472),(450,475),(450,522),(410,550)]
for x,y in coords:
 ray=c.rotation_euler.to_matrix()@Vector((xmin+(x+.5)/900*(xmax-xmin),ymax-(y+.5)/600*(ymax-ymin),z));ray.normalize()
 hit,p,n,i,o,M=S.ray_cast(dep,c.location,ray,distance=25)
 if hit:
  poly=o.data.polygons[i];print('PIX',x,y,'OBJ',o.name,'face',i,'mat',o.data.materials[poly.material_index].name,'loc',tuple(round(v,5) for v in p),'verts',list(poly.vertices))
 else:print('MISS',x,y)
