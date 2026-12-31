"""Read-only static art view: inspect the newly unobstructed rear window neutral rectangle."""
import bpy,pathlib,json
from mathutils import Vector,Matrix
from mathutils.geometry import barycentric_transform
P=pathlib.Path(__file__).resolve().parent;R=P.parent
files={k:R/'PA-1231-transit-vehicles/models'/f'Sage-Cream-Microvan-LOD{i}.glb' for k,i in [('near',0),('far',1)]}
pix=[(337,463),(339,466),(337,474),(336,479),(354,465),(367,466),(365,512),(335,537)]
out={}
for l,path in files.items():
 bpy.ops.wm.read_factory_settings(use_empty=True);s=bpy.context.scene;bpy.ops.import_scene.gltf(filepath=str(path));M=Matrix.Translation(Vector((5.7,-6.126142740249634+1.978242576122284,0)))
 for o in list(s.objects):
  if o.parent is None:o.matrix_world=M@o.matrix_world
 c=bpy.data.cameras.new('Matched camera');o=bpy.data.objects.new('Matched camera',c);s.collection.objects.link(o);s.camera=o;c.type='ORTHO';c.ortho_scale=20.2;o.location=(-10,34,13);o.rotation_euler=(Vector((-1.05,-1.2,1.4))-o.location).to_track_quat('-Z','Y').to_euler();s.render.resolution_x=1920;s.render.resolution_y=1080;s.render.resolution_percentage=100
 bpy.context.view_layer.update();frame=c.view_frame(scene=s);dep=bpy.context.evaluated_depsgraph_get();xmin=min(x.x for x in frame);xmax=max(x.x for x in frame);ymin=min(x.y for x in frame);ymax=max(x.y for x in frame);d=o.rotation_euler.to_matrix()@Vector((0,0,-1));rows=[]
 for x,y in pix:
  origin=o.matrix_world@Vector((xmin+(x+.5)/1920*(xmax-xmin),ymax-(y+.5)/1080*(ymax-ymin),0));layers=[]
  for j in range(5):
   hit,p,n,i,obj,_=s.ray_cast(dep,origin,d,distance=100)
   if not hit:break
   poly=obj.data.polygons[i];ma=obj.data.materials[poly.material_index];mat=ma.name;record={'object':obj.name,'mat':mat,'hit':tuple(round(v,6) for v in p)}
   if j==0 and len(poly.vertices)==3 and obj.data.uv_layers.active:
    coords=[obj.matrix_world@obj.data.vertices[q].co for q in poly.vertices];uv=[Vector((*obj.data.uv_layers.active.data[q].uv,0)) for q in poly.loop_indices];r=barycentric_transform(p,*coords,*uv);record['uv']=[r.x,r.y]
    if 'glass' in mat.lower() and ma.use_nodes:
     pn=ma.node_tree.nodes.get('Principled BSDF');link=pn.inputs['Base Color'].links
     if link and link[0].from_node.type=='TEX_IMAGE':
      im=link[0].from_node.image;W,H=im.size;ix=min(W-1,max(0,int((r.x%1)*W)));iy=min(H-1,max(0,int((r.y%1)*H)));q0=4*(iy*W+ix);record['image']=im.name;record['sample_xy_blender_bottom_origin']=[ix,iy];record['sample_linear_rgba']=list(im.pixels[q0:q0+4])
   layers.append(record)
   origin=p+d*.0001
  rows.append({'pixel':[x,y],'static_surface_hits':layers})
 out[l]=rows
 print(l,rows)
(P/'客厢车后窗外观抽检.json').write_text(json.dumps(out,ensure_ascii=False,indent=2))
