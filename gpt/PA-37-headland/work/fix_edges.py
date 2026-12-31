import bpy,math
from pathlib import Path
from mathutils import Vector,noise
w=Path(__file__).resolve().parent;out=w.parent
bpy.ops.wm.open_mainfile(filepath=str(out/'Northglass-Cape-final.blend'));s=bpy.context.scene
ob=next(o for o in s.objects if o.name.startswith('Landward ridge'));orig=ob.data
vs=[v.co[:] for v in orig.vertices];faces=[tuple(p.vertices) for p in orig.polygons]
edge={}
for poly in faces:
 for a,b in zip(poly,poly[1:]+poly[:1]):
  k=tuple(sorted((a,b)));edge.setdefault(k,[]).append((a,b))
bottom={}
def gi(a):
 if a not in bottom:bottom[a]=len(vs);x,y,z=vs[a];bottom[a]=len(vs);vs.append((x,y,min(-1.6,z-.38)))
 return bottom[a]
for key,ls in edge.items():
 if len(ls)==1:
  a,b=ls[0]
  if vs[a][2]>-.9 or vs[b][2]>-.9:faces.append((b,a,gi(a),gi(b)))
me=bpy.data.meshes.new('Unified slope, visually closed boundary');me.from_pydata(vs,[],faces);me.update();ob.data=me;me.materials.append(bpy.data.materials['Headland top | rocky turf'])
uv=me.uv_layers.new()
for l in me.loops:uv.data[l.index].uv=(vs[l.vertex_index][0]/6.5,vs[l.vertex_index][1]/6.5)
for p in me.polygons:p.use_smooth=True
c=me.color_attributes.new(name='Dry grass and exposed soil',type='FLOAT_COLOR',domain='POINT')
for i,v in enumerate(me.vertices):
 x,y,z=v.co;f=noise.fractal(Vector((x*.19,y*.19,3.01)),.9,2,4);q=min(1,max(0,.47+f*1.4+.34*(1-max(0,v.normal.z))))
 c.data[i].color=(.83-.10*q,.91-.34*q,.80-.29*q,1)
m=me.materials[0];nt=m.node_tree;bs=nt.nodes.get('Principled BSDF');tx=next(n for n in nt.nodes if n.type=='TEX_IMAGE' and n.image.name.startswith('Diffuse'))
col=nt.nodes.new('ShaderNodeVertexColor');col.layer_name=c.name;mix=nt.nodes.new('ShaderNodeMixRGB');mix.blend_type='MULTIPLY';mix.inputs[0].default_value=1;nt.links.new(tx.outputs['Color'],mix.inputs[1]);nt.links.new(col.outputs['Color'],mix.inputs[2]);nt.links.new(mix.outputs[0],bs.inputs['Base Color'])
seaOb=next(o for o in s.objects if o.name.startswith('Sea |'));uv=seaOb.data.uv_layers.active
for l in seaOb.data.loops:
 x,y,z=seaOb.data.vertices[l.vertex_index].co;uv.data[l.index].uv=(x/23,y/23)
sea=seaOb.data.materials[0];nt=sea.node_tree;tx=next(n for n in nt.nodes if n.type=='TEX_IMAGE')
tx.image=bpy.data.images.load(str(w/'ripples-interference.jpg'));tx.image.colorspace_settings.name='Non-Color';next(n for n in nt.nodes if n.type=='NORMAL_MAP').inputs['Strength'].default_value=.57
# Pose cam ahead of sea-facing cliff with cut terrain skirt behind.
cam=s.camera;cam.location=(28,-70,15.5);cam.rotation_euler=(Vector((3,28,7.7))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.lens=42
for _ in range(3):bpy.ops.outliner.orphans_purge(do_local_ids=True,do_linked_ids=True,do_recursive=True)
bpy.ops.file.pack_all();bpy.context.preferences.filepaths.save_version=0;s.render.resolution_percentage=100
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Northglass-Cape-deliver.blend'),compress=True)
s.cycles.samples=12;s.render.resolution_percentage=60;s.render.filepath=str(w/'preview-v4.jpg');bpy.ops.render.render(write_still=True)
