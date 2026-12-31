import bpy,math
from mathutils import Vector,noise
from mathutils.bvhtree import BVHTree
from pathlib import Path
w=Path(__file__).resolve().parent;out=w.parent
bpy.ops.wm.open_mainfile(filepath=str(out/'Northglass-Cape-v2.blend'));s=bpy.context.scene
# Join the inland art patches by a sampled visible envelope; remove overlap seams from separate sculpted caps.
fill=[o for o in s.objects if o.type=='MESH' and any(n in o.name for n in ['backfill ridge','back ridge','tapered upland','backland neck'])]
dg=bpy.context.evaluated_depsgraph_get();trees=[BVHTree.FromObject(o,dg) for o in fill]
minx=min(v.co.x for o in fill for v in o.data.vertices);maxx=max(v.co.x for o in fill for v in o.data.vertices);miny=min(v.co.y for o in fill for v in o.data.vertices);maxy=max(v.co.y for o in fill for v in o.data.vertices)
step=.65;nx=1+math.ceil((maxx-minx)/step);ny=1+math.ceil((maxy-miny)/step)
points={};vs=[]
for j in range(ny):
 y=miny+j*step
 for i in range(nx):
  x=minx+i*step;hits=[t.ray_cast(Vector((x,y,60)),Vector((0,0,-1)),80)[0] for t in trees];zs=[p.z for p in hits if p is not None]
  if not zs:continue
  z=max(zs);points[(i,j)]=len(vs);vs.append((x,y,z))
faces=[]
for j in range(ny-1):
 for i in range(nx-1):
  ks=[(i,j),(i+1,j),(i+1,j+1),(i,j+1)];ids=[points[k] for k in ks if k in points]
  if len(ids)>=3:faces.append(ids)
me=bpy.data.meshes.new('Single visible inland sculpt');me.from_pydata(vs,[],faces);me.update();o=bpy.data.objects.new('Landward ridge | unified surface',me);s.collection.objects.link(o);me.materials.append(bpy.data.materials['Headland top | rocky turf'])
uv=me.uv_layers.new()
for l in me.loops:uv.data[l.index].uv=(vs[l.vertex_index][0]/6.5,vs[l.vertex_index][1]/6.5)
for p in me.polygons:p.use_smooth=True
for old in fill:bpy.data.objects.remove(old,do_unlink=True)
# Slightly subdued turquoise, soft fragmented foam against rock base.
wo=next(o for o in s.objects if o.name.startswith('Sea |'));layer=wo.data.color_attributes['Tint']
for i,v in enumerate(wo.data.vertices):
 c=layer.data[i].color;x,y,z=v.co
 if c[0]>.06:
  q=min(1,max(0,(c[0]-.06)/.28));variation=.44+.39*max(0,min(1,.5+noise.noise_vector(Vector((x*.70,y*.70,3.2))).x))
  keep=1-q*(1-variation);c[:3]=[v*keep+[.028,.133,.131][j]*(1-keep) for j,v in enumerate(c[:3])]
 c[:3]=(.94*c[0],.82*c[1],.88*c[2])
sea=wo.data.materials[0];nt=sea.node_tree;tn=next(n for n in nt.nodes if n.type=='TEX_IMAGE');tn.image=bpy.data.images.load(str(w/'ripples-strong.jpg'));tn.image.colorspace_settings.name='Non-Color';nt.nodes.get('Principled BSDF').inputs['Roughness'].default_value=.22;next(n for n in nt.nodes if n.type=='NORMAL_MAP').inputs['Strength'].default_value=.9
# Change framing to see the run of cliff from a diagonal perspective.
cam=s.camera
cam.location=(43,-74,13.4);cam.rotation_euler=(Vector((7,29,7.7))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.lens=40
# Trim unused data for packaging and prepare final source.
for _ in range(2):bpy.ops.outliner.orphans_purge(do_local_ids=True,do_linked_ids=True,do_recursive=True)
bpy.ops.file.pack_all();bpy.context.preferences.filepaths.save_version=0
s.render.resolution_x=1120;s.render.resolution_y=720;s.render.resolution_percentage=100;s.cycles.samples=26;s.cycles.adaptive_threshold=.10;s.render.filepath='//Northglass-frames/'
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Northglass-Cape-final.blend'),compress=True)
s.render.resolution_percentage=57;s.cycles.samples=12;s.render.filepath=str(w/'preview-v3.jpg');bpy.ops.render.render(write_still=True)
