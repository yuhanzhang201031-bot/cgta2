"""Read-only exterior art diagnostic; identify visible source surfaces at selected rendered pixels."""
import bpy,pathlib,json
from mathutils import Vector,Matrix
P=pathlib.Path(__file__).resolve().parent;R=P.parent
files={'near':R/'PA-1231-bus-wheel-occlusion/Harbor-Teal-City-Bus-LOD0-PA76.glb','far':R/'PA-1231-transit-vehicles/models/Harbor-Teal-City-Bus-LOD1.glb'}
pix=[(456,584),(456,588),(453,586),(451,595),(450,604),(447,627),(633,413),(634,417),(631,418),(628,423),(625,430),(618,448),(193,721),(205,705),(337,710)]
out={}
for l,path in files.items():
 bpy.ops.wm.read_factory_settings(use_empty=True);s=bpy.context.scene;bpy.ops.import_scene.gltf(filepath=str(path));M=Matrix.Translation(Vector((-7.3,0,0)))
 for o in list(s.objects):
  if o.parent is None:o.matrix_world=M@o.matrix_world
 c=bpy.data.cameras.new('Matched camera');o=bpy.data.objects.new('Matched camera',c);s.collection.objects.link(o);s.camera=o;c.type='ORTHO';c.ortho_scale=20.2;o.location=(10,-34,13);o.rotation_euler=(Vector((-1.05,-1.2,1.4))-o.location).to_track_quat('-Z','Y').to_euler();s.render.resolution_x=1920;s.render.resolution_y=1080;s.render.resolution_percentage=100
 bpy.context.view_layer.update();frame=c.view_frame(scene=s);dep=bpy.context.evaluated_depsgraph_get();xmin=min(x.x for x in frame);xmax=max(x.x for x in frame);ymin=min(x.y for x in frame);ymax=max(x.y for x in frame);d=o.rotation_euler.to_matrix()@Vector((0,0,-1));rows=[]
 for x,y in pix:
  origin=o.matrix_world@Vector((xmin+(x+.5)/1920*(xmax-xmin),ymax-(y+.5)/1080*(ymax-ymin),0))
  hit,p,n,i,obj,_=s.ray_cast(dep,origin,d,distance=100)
  if hit:
   mat=obj.data.materials[obj.data.polygons[i].material_index].name
   rows.append({'pixel':[x,y],'object':obj.name,'material':mat,'visual_hit':[round(v,5) for v in p]})
  else:rows.append({'pixel':[x,y],'miss':True})
 out[l]=rows
 print(l,[(r['pixel'],r.get('object'),r.get('material')) for r in rows])
(P/'公交当前可见外观抽检.json').write_text(json.dumps(out,ensure_ascii=False,indent=2))
