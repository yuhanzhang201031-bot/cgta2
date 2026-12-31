"""Last scenic backdrop / camera polish; two fixed day/night camera pairs, ordinary static rendering only."""
from pathlib import Path
import bpy,json,math,hashlib
from mathutils import Vector,Matrix
P=Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(P/'Terrace-Courtyard-PA155-final.blend'));s=bpy.context.scene
c=bpy.data.collections['PA155 • new ordinary scenic layers'];src=bpy.data.collections['PA155 • exact previously licensed source art instances']
turf=bpy.data.materials['Quiet mottled olive scenery outside courtyard']
for name in ['North distant same-height landscaped art background','South landscaped same-height art background']:
 o=bpy.data.objects.get(name)
 if o:bpy.data.objects.remove(o,do_unlink=True)
def softstep(x):x=max(0,min(1,x));return x*x*(3-2*x)
def height(x,y):
 # display background artwork only; this soft volume exists for coherent silhouettes.
 wide=softstep((23-abs(x))/9)
 return -.416+(2.3645+.416)*wide
def slope(name,y0,y1):
 X0,X1=-28,33;nx=60;ny=30
 v=[(X0+(X1-X0)*i/nx,y0+(y1-y0)*j/ny,height(X0+(X1-X0)*i/nx,y0+(y1-y0)*j/ny))for j in range(ny+1)for i in range(nx+1)]
 f=[]
 for j in range(ny):
  for i in range(nx):
   q=j*(nx+1)+i;f.append((q,q+1,q+nx+2,q+nx+1))
 me=bpy.data.meshes.new(name);me.from_pydata(v,[],f);me.update();o=bpy.data.objects.new(name,me);c.objects.link(o);me.materials.append(turf)
 for p in me.polygons:p.use_smooth=True
slope('Soft sculpted north garden scenery beyond visible facade',19.901,45)
slope('Soft sculpted south garden scenery beyond visible terrace',-29,-12.393)
# Reuse already imported exact selected tree mesh data for two distant scene accents.
oak=[o for o in src.objects if 'Park_Oak__' in o.name]
assert len(oak)==2
entries=[]
for tag,x,y in [('North-west ordinary planting',-13.6,22.5),('North-east ordinary planting',13.9,24.4)]:
 T=Matrix.Translation((x,y,height(x,y)+.03))@Matrix.Rotation(math.radians(-16 if x<0 else 39),4,'Z')@Matrix.Translation((-7.0,2.8,-.305))
 for srcob in oak:
  o=srcob.copy();o.data=srcob.data;c.objects.link(o);o.name=tag+' | '+srcob.name.split('| ')[-1];o.matrix_world=T@srcob.matrix_world
  entries.append({'object':o.name,'old_mesh_data':srcob.data.name,'identical_data_pointer':o.data==srcob.data})
def frame(name,loc,target,lens):
 o=bpy.data.objects[name];o.location=loc;o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler();o.data.lens=lens
frame('01 Art courtyard overview',(24.1,-11.7,12.2),(-2.4,4.7,3.15),36)
frame('02 Art lower courtyard eye-level',(11.5,1.0,3.55),(-4.25,3.0,2.73),31)
sun=bpy.data.lights['PA155 warm morning directional artwork'];fill=bpy.data.lights['PA155 overhead soft fill'];world=s.world.node_tree.nodes['Background']
lantern=bpy.data.materials['Tiny amber light lens'].node_tree.nodes['Principled BSDF']
lights=[o.data for o in s.objects if o.type=='LIGHT' and o.data.type=='POINT']
def light(mode):
 if mode=='day':
  sun.energy=2.05;sun.color=(1,.88,.73);fill.energy=1150;fill.color=(.78,.89,1)
  world.inputs['Color'].default_value=(.51,.64,.80,1);world.inputs['Strength'].default_value=.44
  for d in lights:d.energy=0
  lantern.inputs['Emission Strength'].default_value=1.0
  s.view_settings.exposure=.05
 else:
  sun.energy=.07;sun.color=(.45,.62,1);fill.energy=420;fill.color=(.42,.62,1)
  world.inputs['Color'].default_value=(.15,.24,.47,1);world.inputs['Strength'].default_value=.42
  for d in lights:
   if 'underside' in d.name:d.energy=50
   elif 'facade' in d.name or 'storefront' in d.name:d.energy=210
   else:d.energy=45
  lantern.inputs['Emission Strength'].default_value=2.0
  s.view_settings.exposure=.42
s.render.resolution_x=1220;s.render.resolution_y=820;s.render.resolution_percentage=100;s.cycles.samples=32;s.cycles.use_denoising=False
s.cycles.seed=155;s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=93
light('day');s.camera=bpy.data.objects['01 Art courtyard overview']
bpy.context.preferences.filepaths.save_version=0;bpy.ops.file.pack_all();bpy.ops.wm.save_as_mainfile(filepath=str(P/'Terrace-Courtyard-PA155-deliver.blend'),compress=True)
(P/'final-scenic-review.json').write_text(json.dumps({'background_tree_instances':entries,'cameras':['01 Art courtyard overview','02 Art lower courtyard eye-level'],'style':'only nonfunctional static scenery; lower paved courtyard and elevated garden terraces; reused art members unchanged'},ensure_ascii=False,indent=2)+'\n')
for mode in ['day','evening']:
 light(mode)
 for j,cam in enumerate(['01 Art courtyard overview','02 Art lower courtyard eye-level'],1):
  s.camera=bpy.data.objects[cam];s.cycles.samples=32 if mode=='day' else 42;s.render.filepath=str(P/f'{j:02d}-{mode}.jpg')
  bpy.ops.render.render(write_still=True)
