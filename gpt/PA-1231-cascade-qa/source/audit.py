"""Matched orthographic GLB audit; isolated read-only inputs, no game code. Blender 4.3."""
import bpy, os, sys, json, hashlib, math
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from math import pi
if '--' in sys.argv:
 vals=sys.argv[sys.argv.index('--')+1:]
 inp=Path(vals[0]).resolve();out=Path(vals[1]).resolve()
else:
 out=Path(__file__).resolve().parent.parent;inp=out.parent/'PA-1231-gardentower'/'models'
(out/'renders').mkdir(parents=True,exist_ok=True);(out/'mask').mkdir(exist_ok=True)
expected=json.loads((out/'source/input-validation.json').read_text())
w,h=544,680
checks={}
def lamps(s):
 def light(n,t,xyz,at,e,col,sz):
  d=bpy.data.lights.new(n,t);d.energy=e;d.color=col
  if t=='SUN':d.angle=sz
  else:d.size=sz
  o=bpy.data.objects.new(n,d);s.collection.objects.link(o);o.location=xyz;o.rotation_euler=(Vector(at)-o.location).to_track_quat('-Z','Y').to_euler();return o
 return light('Sun','SUN',(45,-60,80),(0,0,21),3.1,(1,.90,.70),.14),light('Sky reflector','AREA',(-44,-44,67),(0,0,23),35000,(.69,.80,1),40),light('Entrance accent','AREA',(0,-9.55,3.45),(0,-12.75,0),0,(1,.59,.24),5)
for name in ['LOD0','LOD1','LOD2']:
 path=inp/(name+'.glb');sha=hashlib.sha256(path.read_bytes()).hexdigest();assert sha==expected[path.name]['sha256']
 bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(path))
 s=bpy.context.scene
 mesh=[o for o in s.objects if o.type=='MESH'];assert len(mesh)==1
 o=mesh[0];o.data.calc_loop_triangles();assert len(o.data.loop_triangles)==expected[path.name]['triangles']
 matnames=[m.name for m in o.data.materials]
 s.render.engine='CYCLES';s.cycles.samples=40;s.cycles.use_denoising=False;s.cycles.max_bounces=3
 s.render.resolution_x=w;s.render.resolution_y=h;s.render.resolution_percentage=100;s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGBA';s.render.film_transparent=True
 s.world=bpy.data.worlds.new('World');s.world.use_nodes=True;bg=s.world.node_tree.nodes.get('Background');bg.inputs[0].default_value=(.61,.74,.85,1);bg.inputs[1].default_value=.58
 sun,fill,entry=lamps(s)
 c=bpy.data.cameras.new('AuditCamera');cam=bpy.data.objects.new('AuditCamera',c);s.collection.objects.link(cam);s.camera=cam
 # One identical camera for every geometry/light state. No model reposition/recenter.
 cam.location=(76,-106,76);cam.rotation_euler=(Vector((0,0,26))-cam.location).to_track_quat('-Z','Y').to_euler();c.type='ORTHO';c.ortho_scale=73
 bpy.context.view_layer.update()
 # Independent ray-cast material mask from re-imported mesh, without light or color interpretation.
 # IDs 0=background;1=opaque geometry incl stone;2=plant mesh material by name;3=green/bronze hardware proxy;4=glass;5=entry decorative imported plant;6=base/paving.
 def cls(n):
  if 'Oleander leaf' in n or 'Flowers ' in n or 'Cinnamon bark' in n or 'organic soil' in n:return 2
  if 'Oxide green aluminum' in n or 'Brushed champagne' in n:return 3
  if 'Residence glazing' in n:return 4
  if 'Forecourt ' in n:return 6
  # original planter names are captured in the report; leave as Other unless leaf attribution is explicit.
  return 1
 mcat=[cls(n) for n in matnames];pcat=[mcat[p.material_index] for p in o.data.polygons]
 deps=bpy.context.evaluated_depsgraph_get();tree=BVHTree.FromObject(o,deps)
 inv=o.matrix_world.inverted()
 corners=c.view_frame(scene=s);xmin,xmax=min(v.x for v in corners),max(v.x for v in corners);zmin,zmax=min(v.y for v in corners),max(v.y for v in corners)
 mw=cam.matrix_world;dir=(inv.to_3x3()@mw.to_3x3()@Vector((0,0,-1))).normalized()
 m=bytearray(w*h)
 for y in range(h):
  b=zmax-(zmax-zmin)*(y+.5)/h
  for x in range(w):
   a=xmin+(xmax-xmin)*(x+.5)/w
   origin=inv@(mw@Vector((a,b,0)))
   pos,n,index,dist=tree.ray_cast(origin,dir)
   if index is not None:
    m[y*w+x]=pcat[index]
 raw=out/'mask'/f'{name}.pgm';raw.write_bytes(f'P5\n{w} {h}\n255\n'.encode()+m)
 checks[name]={'source_sha256':sha,'triangles':len(o.data.loop_triangles),'materials':matnames,'mask_counts':{str(i):m.count(i) for i in range(7)},'orthographic_scale':73,'resolution':[w,h]}
 (out/'input-check.json').write_text(json.dumps(checks,indent=2))
 def render(n):
  s.render.filepath=str(out/'renders'/f'{name}-{n}.png');bpy.ops.render.render(write_still=True)
 render('day')
 sun.data.energy=.29;sun.data.color=(.57,.68,1);fill.data.energy=5800;entry.data.energy=680;bg.inputs[0].default_value=(.23,.36,.59,1);bg.inputs[1].default_value=.36
 for mat in bpy.data.materials:
  if mat.name.startswith('Residence glazing '):
   i=int(mat.name.rsplit(' ',1)[-1]);n=mat.node_tree.nodes.get('Principled BSDF');n.inputs['Emission Color'].default_value=(1,.55,.20,1);n.inputs['Emission Strength'].default_value=[.035,.11,.58,.035,.33][i]
  elif mat.name.startswith('Warm entry lamp'):
   mat.node_tree.nodes.get('Principled BSDF').inputs['Emission Strength'].default_value=4
 render('evening')
