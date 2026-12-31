from pathlib import Path
import bpy,math,json
from math import sin,cos,pi,exp
wd=Path(__file__).resolve().parent;out=wd.parent;root=out.parent
bpy.ops.wm.open_mainfile(filepath=str(root/'PA-22-coastlight'/'PA22-Intertidal-Cloudlight.blend'))
s=bpy.context.scene;s.name='Cloudlight / Cove loop · decorative art'
assert s.world.name=='01-Daybreaks'
for world in list(bpy.data.worlds):
 if world != s.world:world.use_fake_user=False;bpy.data.worlds.remove(world)
nt=bpy.data.materials['Tide | uneven crest, wash and foam flecks'].node_tree
ns=nt.nodes;lk=nt.links;bs=ns.get('Principled BSDF')
oldColor=next(n for n in ns if n.type=='TEX_IMAGE' and n.image.name.startswith('PA22_surf_color'))
oldFoam=next(n for n in ns if n.type=='TEX_IMAGE' and 'foam_mask' in n.image.name)
oldNormal=next(n for n in ns if n.type=='TEX_IMAGE' and n.image.name.startswith('PA22_surf_normal'))
# Keep alpha shoreline shape, replace static baked foam with animated mask blending.
phase='(((frame-1)%32)/32)'
def driver(x,path,idx,formula):
 fc=x.driver_add(path) if idx is None else x.driver_add(path,idx);fc.driver.type='SCRIPTED';fc.driver.expression=formula
 return fc
def connect(a,b):lk.new(a,b)
uv=ns.new('ShaderNodeTexCoord');uv.label='Existing coast UV / no geometry reposition';uv.location=(-1100,120)
base=ns.new('ShaderNodeTexImage');base.image=bpy.data.images.load(str(wd/'water_palette.jpg'));base.image.pack();base.image.filepath='//packed/water_palette.jpg';base.label='Coast palette, no pre-baked foam';base.location=(-850,600);connect(uv.outputs['UV'],base.inputs['Vector'])
# Two repeating drift layers, fade out before each reset, with stationary bank-edge foam.
def map_shift(name,shift,lateral):
 m=ns.new('ShaderNodeMapping');m.label=name;connect(uv.outputs['UV'],m.inputs['Vector']);m.location=(-875,-100-350*lateral)
 driver(m.inputs['Location'],'default_value',0,f"0.038*((({phase})+{shift})%1)")
 driver(m.inputs['Location'],'default_value',1,f"0.005*sin(2*pi*({phase}+{shift})+{lateral})")
 return m
def mask_for(name,map_):
 n=ns.new('ShaderNodeTexImage');n.image=oldFoam.image;n.extension='EXTEND';connect(map_.outputs[0],n.inputs['Vector']);n.label=name;return n
a=mask_for('Crest passage A',map_shift('Phase A',0.0,0));a.location=(-620,-100)
b=mask_for('Crest passage B',map_shift('Phase B',.5,1));b.location=(-620,-460)
xf=ns.new('ShaderNodeMixRGB');xf.blend_type='MIX';xf.label='Crossfade concealed resets';xf.location=(-340,-200);connect(a.outputs['Color'],xf.inputs[1]);connect(b.outputs['Color'],xf.inputs[2]);driver(xf.inputs[0],'default_value',None,f"(cos(pi*{phase}))**2")
# Preserve narrow shoreline foam; fully animated from just above the tide edge.
sep=ns.new('ShaderNodeSeparateXYZ');connect(uv.outputs['UV'],sep.inputs[0]);sep.location=(-835,320)
guard=ns.new('ShaderNodeMapRange');guard.label='Wet waterline is anchored';guard.clamp=True;guard.interpolation_type='SMOOTHERSTEP';guard.inputs['From Min'].default_value=.012;guard.inputs['From Max'].default_value=.09;connect(sep.outputs['X'],guard.inputs['Value']);guard.location=(-620,320)
mix=ns.new('ShaderNodeMixRGB');mix.label='Bank foam / drifting foam';mix.location=(-90,220);connect(guard.outputs['Result'],mix.inputs[0]);connect(oldFoam.outputs['Color'],mix.inputs[1]);connect(xf.outputs['Color'],mix.inputs[2])
# Reuse actual waves-and-foam material structure. Albedo, specular and roughness respond to same animated mask.
tone=ns.new('ShaderNodeMixRGB');tone.label='Water / pale aerated crests';tone.location=(130,400);tone.inputs[2].default_value=(.64,.708,.668,1);connect(mix.outputs[0],tone.inputs[0]);connect(base.outputs['Color'],tone.inputs[1]);connect(tone.outputs[0],bs.inputs['Base Color'])
def to_value(label,x,y,vmin,vmax,inp):
 m=ns.new('ShaderNodeMapRange');m.label=label;m.location=(135,y);m.inputs['To Min'].default_value=vmin;m.inputs['To Max'].default_value=vmax;connect(mix.outputs[0],m.inputs['Value']);connect(m.outputs['Result'],inp)
to_value('Crest roughness',0,150,.14,.70,bs.inputs['Roughness'])
to_value('Foam reduced specular',0,-90,.23,.06,bs.inputs['Specular IOR Level'])
animNormal=ns.new('ShaderNodeMapping');animNormal.label='Small smooth surface shimmer';animNormal.location=(-340,-670);connect(uv.outputs['UV'],animNormal.inputs['Vector']);connect(animNormal.outputs[0],oldNormal.inputs['Vector']);driver(animNormal.inputs['Location'],'default_value',0,f"0.006*sin(2*pi*{phase})");driver(animNormal.inputs['Location'],'default_value',1,f"0.005*(cos(2*pi*{phase})-1)")
oldColor.location=(-850,860);oldFoam.location=(-600,80);oldNormal.location=(-80,-650);bs.location=(400,120);ns.get('Material Output').location=(690,120)
# Small arbitrary mesh sway via two phase-offset shape keys, preserve tide edge.
ob=next(o for o in s.objects if o.name.startswith('02 | breakers'))
mesh=ob.data
ob.shape_key_add(name='Static coast base');k1=ob.shape_key_add(name='Art sway cosine');k2=ob.shape_key_add(name='Art sway sine')
for k in [k1,k2]:k.slider_min=-1.0;k.slider_max=1.0
def shore(y):return 1.25*sin(.34*y)+.8*sin(.17*y+1.5)+.27*sin(.91*y)+.12*sin(y*1.8+.8)+.13*y
for i,v in enumerate(mesh.vertices):
 x,y,z=v.co; d=max(0,shore(y)-x);j=min(1,d/.85);k=max(0,min(1,(33-d)/2))
 ap=(.014+.038*(1-exp(-d/3)))*j*j*(3-2*j)*k*(.72+.28*cos(y*.64))
 q=2*pi*(d*.22+.032*sin(y*.55)+.011*y)
 k1.data[i].co.z=z+ap*cos(q);k2.data[i].co.z=z+ap*sin(q)
driver(k1,'value',None,f"(cos(2*pi*{phase})-1)/2") # both numerical channels return to basis exactly at frame 1 & 33
driver(k2,'value',None,f"sin(2*pi*{phase})")
s.frame_start=1;s.frame_end=32;s.render.fps=12
s.render.resolution_x=600;s.render.resolution_y=394;s.render.resolution_percentage=100
s.cycles.samples=9;s.cycles.use_denoising=False;s.cycles.adaptive_threshold=.16;s.cycles.max_bounces=3;s.cycles.use_animated_seed=False;s.cycles.seed=77
s.render.use_persistent_data=True;s.render.image_settings.file_format='PNG'
s['Art preview only']='Procedural visibility & decorative shape keys. No fluid simulation, dynamic terrain, collision, or gameplay.'
s['Loop']='32 unique frames at 12fps. Frame 33 is verification-only endpoint, equal to frame 1.'
# Remove unused textures only if unlinked from node tree; retained source provenance separately.
active={oldColor,oldFoam,oldNormal,base,a,b}
for n in list(ns):
 if n.type=='TEX_IMAGE' and n not in active:ns.remove(n)
for _ in range(3):bpy.ops.outliner.orphans_purge(do_local_ids=True,do_linked_ids=True,do_recursive=True)
bpy.ops.file.pack_all()
bpy.context.preferences.filepaths.save_version=0
s.frame_set(1);bpy.ops.wm.save_as_mainfile(filepath=str(out/'CoveLoop.blend'),compress=True)
for frame in range(1,34):
 s.frame_set(frame);s.render.filepath=str(wd/'frames'/f'frame{frame:03d}.png');bpy.ops.render.render(write_still=True)
 print('FRAME_DONE',frame,flush=True)
