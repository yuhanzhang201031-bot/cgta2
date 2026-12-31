"""Static art diagnosis: compare actual source, existing glass, and diagnostic colored studio backdrop."""
from pathlib import Path
import bpy,json,hashlib,numpy as np
from mathutils import Vector,Matrix
from mathutils.geometry import barycentric_transform
R=Path(__file__).resolve().parent;out=R/'renders';out.mkdir(exist_ok=True);S=R.parent/'PA-1231-transit-vehicles';model=S/'models/Sage-Cream-Microvan-LOD0.glb';author=S/'sources/angkot_hero_1k.glb';far=S/'models/Sage-Cream-Microvan-LOD1.glb'
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
assert sha(model)=='937a5d2a72bfd008cdbacebe9549dbafbb99665fc033de0dbd824517de2b6eae'
assert sha(author)=='f093ad3ba7f5e7028e2fc619dcce8e97a695206a8d7bbed517c8b89e7c759fba'
assert sha(far)=='fcc091bd51975d186fd07d8d66fdd6f0e88ee74d81b1367ed432266416e1d355'
def aim(o,p):o.rotation_euler=(Vector(p)-o.location).to_track_quat('-Z','Y').to_euler()
def verts(o):return np.array([tuple(o.matrix_world@x.co) for x in o.data.vertices])
rec=[];all_masks={}
for k,p in [('near',model),('author',author),('far',far)]:
 bpy.ops.wm.read_factory_settings(use_empty=True);s=bpy.context.scene;bpy.ops.import_scene.gltf(filepath=str(p));bpy.context.view_layer.update();obs=[o for o in s.objects if o.type=='MESH']
 bounds=lambda :np.concatenate([verts(o) for o in obs])
 if k=='author':
  a=bounds();lo=a.min(0);hi=a.max(0);wheel_low=min(float(verts(o)[:,2].min()) for o in obs if 'wheel' in o.name.lower());shift=Matrix.Translation(Vector((-(lo[0]+hi[0])*.5,-(lo[1]+hi[1])*.5,-wheel_low)))
  for o in obs:
   M=o.matrix_world.copy();o.parent=None;o.matrix_world=shift@M
  for o in list(s.objects):
   if o not in obs:bpy.data.objects.remove(o,do_unlink=True)
  bpy.context.view_layer.update()
 a=bounds();lo=a.min(0);hi=a.max(0)
 d=bpy.data.cameras.new('Pa125 matched direction');c=bpy.data.objects.new(d.name,d);s.collection.objects.link(c);s.camera=c;d.type='ORTHO';d.ortho_scale=2.6
 target=Vector((0,1.6,1.30));c.location=target+Vector((-8.95,35.2,11.6));aim(c,target)
 s.render.resolution_x=920;s.render.resolution_y=680;s.render.resolution_percentage=100
 bpy.context.view_layer.update();dep=bpy.context.evaluated_depsgraph_get();frame=d.view_frame(scene=s);rot=c.rotation_euler.to_matrix()
 xmin=min(v.x for v in frame);xmax=max(v.x for v in frame);ymin=min(v.y for v in frame);ymax=max(v.y for v in frame);vdir=rot@Vector((0,0,-1))
 through=[];other=[];uv_samples=[];exits=[]
 # Restrict to actual rear glass, then check if the ray sees only one transparent surface
 # before leaving the static art bounding box. Record no real vehicle measurements.
 for y in range(2,680,4):
  for x in range(2,920,4):
   v=Vector((xmin+(x+.5)/920*(xmax-xmin),ymax-(y+.5)/680*(ymax-ymin),0));o0=c.location+rot@v
   hit,q,n,i,o,M=s.ray_cast(dep,o0,vdir,distance=100)
   if not hit or 'bodywork' not in o.name or q.y<1.65:continue
   poly=o.data.polygons[i];mat=o.data.materials[poly.material_index]
   if 'angkot_glass' not in mat.name:continue
   hit2,q2,n2,i2,o2,M2=s.ray_cast(dep,q+vdir*.00015,vdir,distance=10)
   if hit2:
    other.append((x,y));continue
   through.append((x,y))
   # Estimate where art ray leaves its own overall exterior local AABB for diagnostic purpose.
   arr=np.array(q);diff=np.array(vdir);times=[(hi[j]-arr[j])/diff[j] if diff[j]>0 else (lo[j]-arr[j])/diff[j] if diff[j]<0 else 1e20 for j in range(3)];et=min(t for t in times if t>0)
   exitpos=arr+diff*et;exits.append([x,y,*exitpos.tolist()])
   if len(uv_samples)<12:
    coords=[o.matrix_world@o.data.vertices[q0].co for q0 in poly.vertices]
    uv=[Vector((*o.data.uv_layers.active.data[q0].uv,0)) for q0 in poly.loop_indices]
    if len(poly.vertices)==3:
     u=barycentric_transform(q,*coords,*uv);pn=next(n for n in mat.node_tree.nodes if n.type=='BSDF_PRINCIPLED');l=pn.inputs['Base Color'].links
     if l and l[0].from_node.type=='TEX_IMAGE':
      im=l[0].from_node.image;w,h=im.size;ix=min(w-1,max(0,int((u.x%1)*w)));iy=min(h-1,max(0,int((u.y%1)*h)));idx=4*(iy*w+ix);uv_samples.append({'pixel':[x,y],'uv':[u.x,u.y],'rgba':list(im.pixels[idx:idx+4]),'image':im.name})
 all_masks[k]={'through_only_single_rear_glass_pixels':through,'other_rear_glass_pixels':other,'exit_AABB_art_coordinates_samples':exits[::max(1,len(exits)//16)],'glass_image_samples':uv_samples,'model_sha256':sha(p)}
 print(k,'single transparent surface',len(through),'other',len(other),flush=True)
 s.render.engine='CYCLES';s.cycles.samples=28;s.cycles.seed=144;s.cycles.use_denoising=False;s.render.threads_mode='FIXED';s.render.threads=3;s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGB';s.view_settings.view_transform='AgX'
 s.world=bpy.data.worlds.new('Fixed neutral sky');s.world.use_nodes=True;bg=s.world.node_tree.nodes.get('Background');bg.inputs['Color'].default_value=(.5,.59,.68,1);bg.inputs['Strength'].default_value=.42
 def light(name,kind,loc,tar,col,en,size,sy=None):
  l=bpy.data.lights.new(name,kind);o=bpy.data.objects.new(name,l);s.collection.objects.link(o);o.location=loc;aim(o,tar);l.energy=en;l.color=col
  if kind=='SUN':l.angle=size
  else:l.shape='RECTANGLE' if sy else 'DISK';l.size=size
  if sy:l.size_y=sy
 light('Daylight','SUN',(-8,-18,25),(0,0,0),(1,.88,.75),2,.24)
 light('Soft reflection','AREA',(-5,-17,15),(0,-2,1.2),(.78,.87,1),5000,15,8)
 light('Back rim','AREA',(7,9,16),(0,-1,1.2),(1,.89,.75),3800,18,7)
 bpy.ops.mesh.primitive_plane_add(size=220,location=(0,0,-.004));floor=bpy.context.object;m=bpy.data.materials.new('Gray studio ground');m.use_nodes=True;bs=m.node_tree.nodes.get('Principled BSDF');bs.inputs['Base Color'].default_value=(.20,.215,.23,1);bs.inputs['Roughness'].default_value=.87;floor.data.materials.append(m)
 for variant in (['gray','color'] if k=='near' else ['gray']):
  if variant=='color':
   # Only an external backdrop diagnostic, no alteration to any vehicle material or mesh.
   bs.inputs['Base Color'].default_value=(.005,.42,.072,1);bs.inputs['Emission Color'].default_value=(.005,.42,.072,1);bs.inputs['Emission Strength'].default_value=.4
  fn=out/f'diag-{k}-{variant}.png';s.render.filepath=str(fn);bpy.ops.render.render(write_still=True)
  rec.append({'file':fn.name,'sha256':sha(fn),'model_sha256':sha(p),'camera':list(c.location),'target':list(target),'ortho_scale':2.6,'samples':s.cycles.samples,'variation':'only external studio floor color changed' if variant=='color' else 'neutral studio floor'})
(R/'diagnosis-rays.json').write_text(json.dumps(all_masks,ensure_ascii=False,indent=1))
(R/'diagnosis-render-records.json').write_text(json.dumps(rec,indent=2,ensure_ascii=False))
print('DIAG_PASS')
