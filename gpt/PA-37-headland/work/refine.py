import bpy,math
from math import sin,cos,exp,pi
from mathutils import Vector,noise
from pathlib import Path
w=Path(__file__).resolve().parent;out=w.parent
bpy.ops.wm.open_mainfile(filepath=str(out/'Northglass-Cape.blend'));s=bpy.context.scene;ground=bpy.data.materials['Headland top | rocky turf']
# Reset previous imported split normals after nonlinear bending, without painting artificial strata.
for ob in [o for o in s.objects if o.type=='MESH' and 'geological scarp' in o.name or o.type=='MESH' and 'detached cliff point' in o.name and 'backfill' not in o.name]:
 if 'backfill' in ob.name:continue
 if ob.data.has_custom_normals:
  ob.data.normals_split_custom_set([(0,0,0)]*len(ob.data.loops));ob.data.update()
# Add rough landward arm so the main cliff reads as a headland with land behind it, not a round island.
def arm():
 N=121;M=42;vs=[];fs=[]
 for j in range(M+1):
  u=j/M;yc=25+u*94;xc=17+u*58+8*sin(3*u);wd=16+8*sin(2.3*u)+2*sin(11*u+1.4)
  for i in range(N):
   v=-1+2*i/(N-1);x=xc+v*wd+2.6*sin(yc*.13+v*5)*(v*v);y=yc+2.1*sin(v*4+.14*yc)
   wgt=max(0,1-v*v);z=10.9*wgt**.56+3.5*sin(6*u+1.3)*wgt+2*sin(9*u+2.1)*wgt*(1-abs(v))+noise.fractal(Vector((x*.15,y*.15,1.7)),.9,2,5)*1.3*wgt
   z+=-.65*(abs(v)**8)
   vs.append((x,y,z))
 for j in range(M):
  for i in range(N-1):
   a=j*N+i;fs.append((a,a+1,a+N+1,a+N))
 me=bpy.data.meshes.new('Landward arm terrain');me.from_pydata(vs,[],fs);me.update();ob=bpy.data.objects.new('Uneven backland neck',me);s.collection.objects.link(ob);ob.data.materials.append(ground)
 uv=me.uv_layers.new()
 for l in me.loops:uv.data[l.index].uv=(vs[l.vertex_index][0]/6.5,vs[l.vertex_index][1]/6.5)
 for p in me.polygons:p.use_smooth=True
arm()
# Break procedural caps' uniform grassy slope silhouette with natural smaller ridges. Mesh boundaries remain under coastal photoscan.
for ob in s.objects:
 if ob.type=='MESH' and any(t in ob.name for t in ['backfill ridge','back ridge','tapered upland']):
  for v in ob.data.vertices:
   if v.co.z>3:
    n=noise.fractal(Vector((v.co.x*.36,v.co.y*.36,2.1)),.88,2,4);n2=noise.fractal(Vector((v.co.x*.083,v.co.y*.083,4.8)),1,2,4)
    v.co.z+=min(1,(v.co.z-3)/3)*(.68*n+1.8*n2)
  ob.data.update()
# Light face from sea, retain photographed sky and sea material. 
day=bpy.data.worlds['01-Daybreaks'];mapn=next(n for n in day.node_tree.nodes if n.type=='MAPPING');mapn.inputs['Rotation'].default_value[2]+=pi
for world in ('01-Daybreaks','02-Overcast'):
 wld=bpy.data.worlds[world];wld.node_tree.nodes['Background'].inputs['Strength'].default_value *= 1.08
sea=bpy.data.materials['Rainbreak sea | depth-colour artwork'];bs=sea.node_tree.nodes.get('Principled BSDF')
bs.inputs['Roughness'].default_value=.19
next(n for n in sea.node_tree.nodes if n.type=='NORMAL_MAP').inputs['Strength'].default_value=1.15
cam=s.camera;cam.location=(26,-58,17.2); cam.rotation_euler=(Vector((6,36,7.2))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.lens=42
s.world=day;s.cycles.samples=12
bpy.context.preferences.filepaths.save_version=0;s.render.resolution_percentage=100
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Northglass-Cape-v2.blend'),compress=True)
s.render.resolution_percentage=65;s.render.filepath=str(w/'preview-v2.jpg');bpy.ops.render.render(write_still=True)
