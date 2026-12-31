"""Two actual image renders of the isolated fictitious civilian waiting hall."""
from pathlib import Path
import bpy,math,json,hashlib,sys
from mathutils import Vector
R=Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(R/'Mistline-Waiting-Hall-editable.blend'));S=bpy.context.scene
mode='preview' if 'preview' in sys.argv else 'final'
bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.004));o=bpy.context.object;o.name='Photography backdrop, not exported'
m=bpy.data.materials.new('Photography neutral pale pavement');m.use_nodes=True;b=m.node_tree.nodes.get('Principled BSDF');b.inputs['Base Color'].default_value=(.22,.24,.235,1);b.inputs['Roughness'].default_value=.82;o.data.materials.append(m)
w=bpy.data.worlds.new('Fictional static photographic sky');w.use_nodes=True;S.world=w;nt=w.node_tree;back=nt.nodes.get('Background');sky=nt.nodes.new('ShaderNodeTexSky');sky.sky_type='NISHITA';nt.links.new(sky.outputs[0],back.inputs['Color']);sky.sun_rotation=math.radians(160);sky.sun_elevation=math.radians(38);sky.sun_size=math.radians(1.2);sky.sun_disc=False;back.inputs['Strength'].default_value=.112
def area(n,p,t,en,color,size,sy=None):
 l=bpy.data.lights.new(n,'AREA');l.energy=en;l.color=color;l.shape='RECTANGLE' if sy else 'DISK';l.size=size
 if sy:l.size_y=sy
 o=bpy.data.objects.new(n,l);S.collection.objects.link(o);o.location=p;o.rotation_euler=(Vector(t)-o.location).to_track_quat('-Z','Y').to_euler();return o
sun_data=bpy.data.lights.new('Photographic daylight key','SUN');sun_data.energy=1.65;sun_data.angle=math.radians(4);sun=bpy.data.objects.new('Photographic daylight key',sun_data);S.collection.objects.link(sun);sun.rotation_euler=(Vector((0,0,0))-Vector((-7,-8,12))).to_track_quat('-Z','Y').to_euler()
warm=[]
for x in [-2.9,0,2.9]:
 warm.append(area('Interior photographic fill',(x,.10,3.29),(x,-.05,.65),95,(1,.87,.71),1.2,.35))
for x in [-3.0,0,3.0]:
 warm.append(area('Canopy photographic fill',(x,-2.38,3.25),(x,-2.5,.50),25,(1,.76,.49),.8,.22))
fill=area('Gentle outdoor photograph fill',(4,-6,8),(0,0,1.4),380,(.78,.88,1),9)
d=bpy.data.cameras.new('Art camera only');d.lens=43;d.clip_start=.05;d.clip_end=250;c=bpy.data.objects.new(d.name,d);S.collection.objects.link(c);S.camera=c
def camera(p,t,l):
 c.location=p;c.rotation_euler=(Vector(t)-c.location).to_track_quat('-Z','Y').to_euler();d.lens=l
S.render.engine='CYCLES';S.cycles.max_bounces=7;S.cycles.sample_clamp_indirect=2;S.cycles.use_denoising=False;S.cycles.seed=85;S.render.resolution_x=1120;S.render.resolution_y=700;S.render.resolution_percentage=55 if mode=='preview' else 100
S.cycles.samples=12 if mode=='preview' else 64;S.render.image_settings.file_format='JPEG';S.render.image_settings.quality=95
rec={}
def shot(n):
 fn=('preview-' if mode=='preview' else '')+n+'.jpg';S.render.filepath=str(R/'render'/fn);bpy.ops.render.render(write_still=True);p=R/'render'/fn;rec[fn]={'bytes':p.stat().st_size,'sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'resolution':[round(S.render.resolution_x*S.render.resolution_percentage/100),round(S.render.resolution_y*S.render.resolution_percentage/100)],'samples':S.cycles.samples}
camera((9.4,-11.6,5.1),(0,-.36,1.64),40);shot('01-day-front')
# Evening intentionally from a different approach to show opposite glass
# return and warm interior; no invented real-world site.
sky.sun_elevation=math.radians(6);sky.sun_rotation=math.radians(220);sky.sun_disc=False;back.inputs['Strength'].default_value=.18;sun_data.energy=.01;fill.data.energy=180;fill.data.color=(.67,.79,1)
for i,o in enumerate(warm):o.data.energy=155 if i<3 else 135
camera((-8.2,-11.7,4.2),(0,-.35,1.62),40);shot('02-evening-entry')
if mode=='final':(R/'render-inventory.json').write_text(json.dumps(rec,indent=2))
