from pathlib import Path
import bpy,math,hashlib,json
from mathutils import Vector
w=Path(__file__).resolve().parent;out=w.parent;root=out.parent
source=root/'PA-37-v2-water'/'Northglass-Cape-water-v2.blend';sky_src=root/'PA-1231-sky'/'pack'/'Stillwater-SkyRig.blend'
bpy.ops.wm.open_mainfile(filepath=str(source));base=bpy.context.scene;cam=base.camera
with bpy.data.libraries.load(str(sky_src),link=False) as (a,b):b.worlds=['03-Afterlight']
# Preserve legal sky source provenance; compact only grey overcast HDR derivative, not original scene geometry/textures.
worlds=[bpy.data.worlds[n] for n in ('01-Daybreaks','02-Overcast','03-Afterlight')]
sky_meta=json.loads((root/'PA-1231-sky'/'pack'/'SOURCES.json').read_text())
proof=[]
for ww in worlds:
 env=next(n for n in ww.node_tree.nodes if n.type=='TEX_ENVIRONMENT')
 i=env.image;oldhash=hashlib.sha256(i.packed_file.data).hexdigest();orig=next(a for a in sky_meta['assets'] if a['sha256']==oldhash)
 row={'world':ww.name,'source':orig,'source_hash_verified':oldhash,'source_size':list(i.size)}
 if ww.name=='02-Overcast':
  reduced=i.copy();reduced.name='Overcast-HDR-compact-1024';reduced.scale(1024,512);pp=w/'Overcast-compact.hdr';reduced.filepath_raw=str(pp);reduced.file_format='HDR';reduced.save()
  new=bpy.data.images.load(str(pp),check_existing=False);new.pack();new.filepath='//packed/Overcast-compact.hdr';env.image=new
  row['derived_hdr_sha256']=hashlib.sha256(new.packed_file.data).hexdigest();row['packed_dimensions']=list(new.size);row['processing']='local float HDR downsample to 1024x512 only'
 else:row['derived_hdr_sha256']=oldhash;row['packed_dimensions']=list(i.size);row['processing']='identical original packed bytes'
 proof.append(row)
# Share existing scene objects by a single collection. No copies, no modified geometry or materials.
objs=list(base.objects);shared=bpy.data.collections.new('ORIGINAL NORTHGLASS CAPE | shared unchanged shoreline')
for ob in objs:
 for c in list(ob.users_collection):c.objects.unlink(ob)
 shared.objects.link(ob)
base.collection.children.link(shared)
for c in list(base.collection.children):
 if c != shared:base.collection.children.unlink(c)
base.name='01 | SUNBREAK - clear coast'
cloud=bpy.data.scenes.new('02 | LOW CLOUD - muted coast');cloud.collection.children.link(shared)
dusk=bpy.data.scenes.new('03 | ROSE GOLD - luminous dusk');dusk.collection.children.link(shared)
# Separate World presets with actual different sky photos and artistic light/volume overlays.
for sc,ww in zip((base,cloud,dusk),worlds):
 sc.camera=cam;sc.world=ww;ww.use_fake_user=True
 sc.render.engine='CYCLES';sc.render.resolution_x=1120;sc.render.resolution_y=720;sc.render.resolution_percentage=100;sc.render.image_settings.file_format='JPEG';sc.render.image_settings.quality=95
 sc.cycles.samples=32;sc.cycles.use_denoising=False;sc.cycles.seed=48;sc.cycles.use_animated_seed=False;sc.cycles.max_bounces=4;sc.cycles.adaptive_threshold=.11
 sc.cycles.volume_bounces=0;sc.cycles.volume_step_rate=2.8;sc.cycles.volume_max_steps=144
 sc.view_settings.view_transform='AgX';sc.view_settings.look='AgX - Medium High Contrast';sc.view_settings.exposure=0
# Artistic volume materials use geometric masks and texture noise, not real atmospheric/weather values.
def volume(sc,name,center,dim,density,colour,freq,phase,cut=(.31,.58),emission=0.0,anisotropy=.18):
 v=[(-.5,-.5,-.5),(.5,-.5,-.5),(.5,.5,-.5),(-.5,.5,-.5),(-.5,-.5,.5),(.5,-.5,.5),(.5,.5,.5),(-.5,.5,.5)]
 v=[tuple(a*b for a,b in zip(q,dim)) for q in v]
 fs=[(0,3,2,1),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,6,7)]
 me=bpy.data.meshes.new(name+' volume envelope');me.from_pydata(v,[],fs);me.update();ob=bpy.data.objects.new(name,me);sc.collection.objects.link(ob);ob.location=center
 m=bpy.data.materials.new(name+' artist volume');m.use_nodes=True;nt=m.node_tree;ns=nt.nodes;lk=nt.links
 ns.clear();output=ns.new('ShaderNodeOutputMaterial');pv=ns.new('ShaderNodeVolumePrincipled');pv.inputs['Color'].default_value=(*colour,1);pv.inputs['Anisotropy'].default_value=anisotropy
 pv.inputs['Emission Color'].default_value=(*colour,1);pv.inputs['Emission Strength'].default_value=emission
 t=ns.new('ShaderNodeTexCoord');t.location=(-1080,150)
 sub=ns.new('ShaderNodeVectorMath');sub.operation='SUBTRACT';sub.inputs[1].default_value=(.5,.5,.5);lk.new(t.outputs['Generated'],sub.inputs[0]);sub.location=(-880,420)
 length=ns.new('ShaderNodeVectorMath');length.operation='LENGTH';lk.new(sub.outputs[0],length.inputs[0]);length.location=(-650,420)
 edge=ns.new('ShaderNodeMapRange');edge.clamp=True;edge.interpolation_type='SMOOTHERSTEP';edge.inputs['From Min'].default_value=.18;edge.inputs['From Max'].default_value=.50;edge.inputs['To Min'].default_value=1;edge.inputs['To Max'].default_value=0;lk.new(length.outputs['Value'],edge.inputs[0]);edge.location=(-420,420)
 vec=ns.new('ShaderNodeVectorMath');vec.operation='MULTIPLY';vec.inputs[1].default_value=freq;lk.new(t.outputs['Generated'],vec.inputs[0]);vec.location=(-885,20)
 add=ns.new('ShaderNodeVectorMath');add.operation='ADD';add.inputs[1].default_value=phase;lk.new(vec.outputs[0],add.inputs[0]);add.location=(-670,20)
 n=ns.new('ShaderNodeTexNoise');n.inputs['Scale'].default_value=1;n.inputs['Detail'].default_value=4;n.inputs['Roughness'].default_value=.63;lk.new(add.outputs[0],n.inputs['Vector']);n.location=(-440,20)
 ramp=ns.new('ShaderNodeValToRGB');ramp.color_ramp.interpolation='EASE';ramp.color_ramp.elements[0].position=cut[0];ramp.color_ramp.elements[0].color=(0,0,0,1);ramp.color_ramp.elements[1].position=cut[1];ramp.color_ramp.elements[1].color=(1,1,1,1);lk.new(n.outputs['Fac'],ramp.inputs[0]);ramp.location=(-210,30)
 mask=ns.new('ShaderNodeMath');mask.operation='MULTIPLY';lk.new(edge.outputs[0],mask.inputs[0]);lk.new(ramp.outputs['Color'],mask.inputs[1]);mask.location=(0,330)
 amp=ns.new('ShaderNodeMath');amp.operation='MULTIPLY';amp.inputs[1].default_value=density;lk.new(mask.outputs[0],amp.inputs[0]);amp.location=(190,330);lk.new(amp.outputs[0],pv.inputs['Density']);pv.location=(390,180);output.location=(680,180);lk.new(pv.outputs['Volume'],output.inputs['Volume'])
 ob.data.materials.append(m);ob['art_source']='original localized volume texture, nonphysical, no weather simulation';return ob
def art_sun(sc,name,energy,color,ray,angle):
 data=bpy.data.lights.new(name,'SUN');ob=bpy.data.objects.new(name,data);sc.collection.objects.link(ob);data.energy=energy;data.color=color;data.angle=angle;ob.rotation_euler=Vector(ray).to_track_quat('-Z','Y').to_euler();return ob
# Clear sky uses original sunny-source HDR, sharply lit coast, no nearby cloud banks. Very sparse horizon veil adds depth.
day=base.world;day.node_tree.nodes['Background'].inputs['Strength'].default_value*=1.20;base.view_settings.exposure=.14
# Slight art fill from same general seaward side, not a real sun position/time.
art_sun(base,'Clear | warm shore-facing fill',.48,(1,.92,.80),(.48,.68,-.72),math.radians(9))
volume(base,'Clear | distant aerial veil',(-35,185,6),(230,90,13),.009,(.73,.83,.91),(5,4,2),(2.1,3.3,1.8),(.20,.53))
# Cloudy: low grey bank in front of the far ridge and overhead cover. Lower light amplitude, actual grey HDR.
over=cloud.world;over.node_tree.nodes['Background'].inputs['Strength'].default_value*=.78;cloud.view_settings.exposure=-.20
volume(cloud,'Low cloud | drift over ridge',(-3,51,17),(145,70,17),.048,(.71,.77,.84),(8.7,4.0,3.3),(3.9,2.1,1.1),(.32,.63),anisotropy=.14)
volume(cloud,'Low cloud | ragged lower wisps',(-19,39,10),(110,56,9),.030,(.77,.81,.85),(11.5,4.5,2.4),(2.8,4.1,4.3),(.34,.59),anisotropy=.18)
volume(cloud,'Low cloud | high diffuse canopy',(14,118,32),(240,120,19),.032,(.63,.69,.76),(7.6,4.1,3.3),(4.6,2.2,3.1),(.26,.55),anisotropy=.10)
# Rose-gold uses actual afterlight HDR + low warm side highlight and two softly irregular cloud ribbons.
wd=dusk.world
wd.node_tree.nodes['Background'].inputs['Strength'].default_value=.84
# Original pasty HDR has pink horizon; preserve its source orientation, let warm side-light carve the cliff.
dusk.view_settings.exposure=.20
art_sun(dusk,'Afterlight | rose-gold grazing art light',1.15,(1,.46,.22),(.38,.76,-.20),math.radians(13))
volume(dusk,'Afterlight | rose lower band',(-24,150,17),(235,80,7),.024,(1,.65,.50),(12,3.3,2.9),(4.3,3.8,1.8),(.31,.61),emission=.002,anisotropy=.20)
volume(dusk,'Afterlight | mauve cloud ribbon',(42,137,33),(188,60,9),.029,(.83,.56,.74),(11,3.1,2.6),(2.4,6.8,3.9),(.35,.64),emission=.001,anisotropy=.20)
volume(dusk,'Afterlight | fine golden horizon veil',(4,194,7),(260,110,10),.011,(1,.73,.52),(5,4,2),(5.8,7.1,6.2),(.20,.57),emission=.0009,anisotropy=.12)
# Name and mark scope; each scene's weather objects are exclusive; geometry collection shared.
for sc in (base,cloud,dusk):
 sc['description']='Fictional civilian weather art preset; no actual weather data or simulation. All atmosphere controls visual-only.'
 sc.render.filepath=f'//Weather-frames/{sc.name[:2]}_'
for _ in range(2):bpy.ops.outliner.orphans_purge(do_local_ids=True,do_linked_ids=True,do_recursive=True)
for im in bpy.data.images:
 if im.type=='IMAGE' and im.packed_file:im.filepath='//packed/'+Path(im.filepath).name
bpy.ops.file.pack_all();bpy.context.preferences.filepaths.save_version=0;bpy.context.window.scene=base
(out/'SKY-SOURCES.json').write_text(json.dumps(proof,ensure_ascii=False,indent=2))
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Northglass-Weather.blend'),compress=True)
# Small actual previews of all presets before selecting final weather art.
for sc,tag in [(base,'clear'),(cloud,'cloud'),(dusk,'dusk')]:
 bpy.context.window.scene=sc;sc.render.resolution_percentage=49;sc.cycles.samples=12;sc.render.filepath=str(w/(tag+'-quick.jpg'));bpy.ops.render.render(write_still=True);print('PREVIEW_DONE',tag,flush=True)
