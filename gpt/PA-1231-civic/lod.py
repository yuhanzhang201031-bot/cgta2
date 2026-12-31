# Export the optional distance level from the editable master.
import os,bpy,json,math
from mathutils import Vector
ROOT=os.path.dirname(os.path.realpath(__file__)); S=bpy.context.scene
bpy.ops.wm.open_mainfile(filepath=os.path.join(ROOT,'Folio-Kiln.blend'));S=bpy.context.scene
for o in list(S.objects):
 if o.type=='FONT':
  if o.name not in ['Folio lettering','Kiln lettering']:bpy.data.objects.remove(o,do_unlink=True);continue
  o.data.resolution_u=2;o.data.extrude=0;o.data.bevel_depth=0;bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o;bpy.ops.object.convert(target='MESH')
 if o.type!='MESH':continue
 if any(n in o.name for n in ('Door rosette','Door pull','Forged hanger','Diagonal support','Drain ribs','Hinge plates','Sign stay','Brass sign stay','Window book stacks','Post flute','Book spines','Cover on stand','Door number','High street address','Shop door recess','Door inner stile','Linen blind','Blind hem','Lantern','sconce','Sconce','Fanlight radial','French seam')):bpy.data.objects.remove(o,do_unlink=True);continue
 for mod in list(o.modifiers):o.modifiers.remove(mod)
# Keep readably stocked shopwindows at distance: replace individual book spines with a few color clusters per shelf.
shelf_mats=['Binding 0','Binding 1','Binding 2','Binding 4']
for level in range(3):
 for i in range(10):
  bpy.ops.mesh.primitive_cube_add(size=1,location=(-5.05+.47*i,1.34,1.075+level*.61));o=bpy.context.object
  o.name='Folio | LOD shelves';o.dimensions=(.40,.20,.31+((i+level)%3)*.025);o.data.materials.append(bpy.data.materials[shelf_mats[(i+level)%4]])
for o in list(S.objects):
 if o.type!='MESH':continue
 if 'Glazed thrown' in o.name:
  bpy.context.view_layer.objects.active=o;mod=o.modifiers.new('Distant pottery','DECIMATE');mod.ratio=.20;bpy.ops.object.modifier_apply(modifier=mod.name)
by={}
for o in S.objects:
 if o.type=='MESH':
  matname='-'.join(m.name for m in o.data.materials if m)
  cat='Bench' if 'Bench' in o.name else o.name.split(' | ')[0];by.setdefault((cat,matname),[]).append(o)
for (cat,m),obs in by.items():
 bpy.ops.object.select_all(action='DESELECT')
 for q in obs:q.select_set(True)
 o=obs[0];bpy.context.view_layer.objects.active=o
 if len(obs)>1:bpy.ops.object.join()
 o.name='LOD1 '+cat+' '+m
bpy.ops.export_scene.gltf(filepath=os.path.join(ROOT,'Folio-Kiln-LOD1.glb'),export_format='GLB',export_apply=True,export_lights=False,export_cameras=False)
