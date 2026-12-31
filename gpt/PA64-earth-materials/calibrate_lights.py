import bpy,json,os
from pathlib import Path
from mathutils import Vector
root=Path.cwd();name=os.environ['EARTH_ASSET'];p=root/'pack'/name;out=root/'corrected'/name;out.mkdir(parents=True,exist_ok=True)
stage=os.environ.get('PREVIEW','0')=='1';sour=p/f'{name}.blend'
bpy.ops.wm.open_mainfile(filepath=str(sour));s=bpy.context.scene;bpy.context.preferences.filepaths.save_version=0
meta=json.loads((p/'geometry-and-render.json').read_text());a=min(meta['source_texture_one_tile_size_m'])
sun=bpy.data.objects['Sun / grazing'];soft=bpy.data.objects['Soft sky source'];spec=bpy.data.objects['Area reflection source']
def pos(o,loc,target=(0,0,0)):o.location=Vector(loc)*a;o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
def lights(preset):
 w=s.world.node_tree.nodes.get('Background')
 if preset=='day':
  w.inputs[0].default_value=(.72,.82,.94,1);w.inputs[1].default_value=.38
  pos(sun,(-.7,.65,1.15));sun.data.energy=1.45;sun.data.angle=.075;sun.data.color=(1,.94,.84)
  pos(soft,(.50,-.55,1.4));soft.data.energy=9*a*a;soft.data.color=(.86,.93,1);soft.data.size=1.4*a
  pos(spec,(0,.72,.92));spec.data.energy=2.4*a*a;spec.data.color=(.93,.97,1);spec.data.size=.65*a
 elif preset=='overcast':
  w.inputs[0].default_value=(.72,.79,.90,1);w.inputs[1].default_value=.74;sun.data.energy=0
  pos(soft,(.36,-.35,1.55));soft.data.energy=14*a*a;soft.data.color=(.86,.94,1);soft.data.size=2.5*a
  pos(spec,(0,.78,.93));spec.data.energy=5*a*a;spec.data.color=(.9,.96,1);spec.data.size=1.5*a
 else:
  w.inputs[0].default_value=(.67,.77,.94,1);w.inputs[1].default_value=.26
  pos(sun,(-1.05,.8,.27));sun.data.energy=1.7;sun.data.angle=.055;sun.data.color=(1,.85,.65)
  pos(soft,(.36,-.45,1.15));soft.data.energy=4*a*a;soft.data.color=(.8,.9,1);soft.data.size=1.8*a
  pos(spec,(0,.75,.8));spec.data.energy=7.5*a*a;spec.data.color=(1,.94,.83);spec.data.size=.54*a
s.view_settings.exposure=-.30;s.view_settings.view_transform='AgX'
if stage:
 s.render.resolution_x=700;s.render.resolution_y=470;s.cycles.samples=14
else:
 s.render.resolution_x=1100;s.render.resolution_y=740;s.cycles.samples=48
for k,preset in enumerate(['day']if stage else ['day','overcast','raking']):
 lights(preset)
 if not stage and k==0:
  bpy.ops.wm.save_as_mainfile(filepath=str(out/f'{name}.blend'),compress=True)
 s.render.filepath=str(out/('preview-day.jpg' if stage else f'{k+1:02}-{preset}.jpg'));bpy.ops.render.render(write_still=True)
