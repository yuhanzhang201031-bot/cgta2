import bpy,math,json
import numpy as np
from pathlib import Path
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
root=Path.cwd();p=root/'pack';out=root/'revised';bpy.ops.wm.open_mainfile(filepath=str(p/'CreeksidePathEdge-editable.blend'));s=bpy.context.scene;bpy.context.preferences.filepaths.save_version=0
params=json.loads((p/'composition-parameters.json').read_text());positions=params['rock_placements']
model=bpy.data.collections['Creekside path edge · static sample'];g=next(o for o in model.objects if o.name.startswith('Wet creekside shoulder'))
def sm(x):x=max(0,min(1,x));return x*x*(3-2*x)
def edge(y):return -.25+.23*math.sin(1.36*y+.7)+.09*math.sin(4*y-.35)+.045*math.sin(8.2*y+.48)
def ww(x,y):
 wd=.24+.055*math.sin(2.8*y+1.);d=x-edge(y)+.043*math.sin(x*7.2+y*3.5);w=sm((d+.12)/wd)
 for c in positions:
  if c['length']<.19:continue
  w*=1-.42*math.exp(-((x-c['x'])/(c['length']*.63))**2-((y-c['y'])/(c['length']*.53))**2)
 return w
# Decouple the visual substrate color boundary from the solid ground profile.
# Broad shallow static bank rise (no terrain logic): former 14cm material-mask step removed.
oldz=[v.co.z for v in g.data.vertices]
for v in g.data.vertices:
 x,y,z=v.co
 former=.14*(1-ww(x,y))
 smooth_bank=.062*(1-sm((x-edge(y)+.33)/.88))
 v.co.z=z-former+smooth_bank
g.data.update();bpy.context.view_layer.update()
bv=BVHTree.FromObject(g,bpy.context.evaluated_depsgraph_get())
def gz(x,y):
 point,_,_,_=bv.ray_cast(Vector((x,y,1.5)),Vector((0,0,-1)),3);return point.z if point else None
res=[]
for o in model.objects:
 if o==g:continue
 x,y,z=o.location;vv=[v.co for v in o.data.vertices];h=max(v.z for v in vv);rm=Matrix.Rotation(o.rotation_euler.z,3,'Z');support=[]
 for v in vv:
  if v.z>h*.23:continue
  q=rm@Vector((v.x*o.scale.x,v.y*o.scale.y,v.z*o.scale.z));ground=gz(x+q.x,y+q.y)
  if ground is not None:support.append((ground,q.z))
 nz=float(np.median([a-b for a,b in support]))-.009;o.location.z=nz
 clear=[nz+b-a for a,b in support]
 res.append({'name':o.name,'old_z':z,'new_z':nz,'delta_z':nz-z,'min_clearance_m':float(min(clear)),'median_clearance_m':float(np.median(clear)),'root_samples':len(support)})
 assert min(clear)<.005
(out/'bank-correction.json').write_text(json.dumps({'former_mask_height_step_m':.14,'replacement_independent_broad_bank_height_m':.062,'replacement_width_m':.88,'old_ground_z_range': [min(oldz),max(oldz)],'new_ground_z_range':[min(v.co.z for v in g.data.vertices),max(v.co.z for v in g.data.vertices)],'rock_vertical_reanchor':res,'note':'Static sample geometry and UV unchanged horizontally; no physics/collision or true terrain measurements.'},indent=2))
# Export original atlas and rock textures without reauthoring source PBR.
bpy.ops.object.select_all(action='DESELECT')
for o in model.objects:o.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(out/'CreeksidePathEdge.glb'),export_format='GLB',use_selection=True,export_texcoords=True,export_yup=True,export_materials='EXPORT',export_extras=True)
cam=s.camera
def camera(loc,target,lens):
 cam.location=loc;cam.rotation_euler=(Vector(target)-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.lens=lens
camera((.95,-.83,1.07),(-.31,-.1,.045),54)
# Matched before/after geometry inspection first, then a more useful near camera and medium view.
s.render.resolution_x=1080;s.render.resolution_y=720;s.cycles.samples=40;s.render.image_settings.quality=91
bpy.ops.file.pack_all();bpy.ops.wm.save_as_mainfile(filepath=str(out/'CreeksidePathEdge-editable.blend'),compress=True)
s.render.filepath=str(out/'01-matched-after.jpg');bpy.ops.render.render(write_still=True)
camera((1.14,-.75,1.02),(-.08,-.10,.035),52);s.render.filepath=str(out/'02-near-path-edge.jpg');bpy.ops.render.render(write_still=True)
camera((1.30,-.85,2.40),(-.18,.07,.07),39);s.render.filepath=str(out/'03-medium-path-edge.jpg');bpy.ops.render.render(write_still=True)
