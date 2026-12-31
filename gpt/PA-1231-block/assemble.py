"""Compose four already verified independent, fictional street art kits.
The four original directories are read only. No runtime, geodata or gameplay."""
from pathlib import Path
import bpy,bmesh,math,json,hashlib,os,sys
from mathutils import Matrix, Vector
ROOT=Path(__file__).resolve().parent; BASE=ROOT.parent; S=None
bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene
bpy.context.preferences.filepaths.save_version=0
sources={
 'street':BASE/'PA-1231-road/Morrow-Crossing.blend',
 'shop':BASE/'PA-1231-civic/Folio-Kiln.glb',
 'garden':BASE/'PA-1231-greenery/pack/CreekGarden_LOD0.glb',
 'garden_far':BASE/'PA-1231-greenery/pack/CreekGarden_LOD2.glb',
 'office':BASE/'PA-1231-office/Arcstep-Near.glb'}
def collection(n):
 c=bpy.data.collections.new(n);S.collection.children.link(c);return c
def relink(o,c):
 for x in list(o.users_collection):x.objects.unlink(o)
 c.objects.link(o)
def bounds(o):
 p=[o.matrix_world@Vector(v) for v in o.bound_box];return ([min(q[i] for q in p) for i in range(3)],[max(q[i] for q in p) for i in range(3)])
def center(o):
 m,M=bounds(o);return (Vector(m)+Vector(M))*.5
groups={};opstats={}
def road_component_edit(o,rule):
 # Independent boxes or rings are pruned whole, never partly sliced across a façade.
 b=bmesh.new();b.from_mesh(o.data);seen=set();drop=[];n=0;r=0;shifted=0
 for v in b.verts:
  if v in seen:continue
  island=[];todo=[v];seen.add(v)
  while todo:
   v0=todo.pop();island.append(v0)
   for e in v0.link_edges:
    v1=e.other_vert(v0)
    if v1 not in seen:seen.add(v1);todo.append(v1)
  pts=[o.matrix_world@a.co for a in island]
  lo=Vector([min(p[i] for p in pts) for i in range(3)]);hi=Vector([max(p[i] for p in pts) for i in range(3)]);c=(lo+hi)/2;n+=1
  rr=rule(c,lo,hi)
  if rr is False:drop.extend(island);r+=1
  elif rr is not True:
   d=o.matrix_world.to_3x3().inverted()@Vector(rr)
   for p in island:p.co+=d
   shifted+=1
 if drop:bmesh.ops.delete(b,geom=drop,context='VERTS')
 b.to_mesh(o.data);b.free();o.data.update()
 opstats[o.name]={'islands':n,'removed':r,'moved':shifted}
roadcol=collection('01 • Morrow crossing: street and existing context')
with bpy.data.libraries.load(str(sources['street']),link=False) as (fr,to):to.objects=fr.objects
roadobjs=[]
for o in to.objects:
 if o.type=='MESH':
  roadcol.objects.link(o);roadobjs.append(o)
 else:bpy.data.objects.remove(o,do_unlink=True)
bpy.context.view_layer.update()
def near_rule(c,lo,hi):
 x,y=c.x,c.y
 if x>0 and y>0:return False
 # Clear the inner southern corner plots as a paved public forecourt for a legible
 # view from the approach. Retain the two existing complete back-row buildings
 # in each of those three quadrants, selecting components by their nonoverlapping plots.
 u=abs(x); v=abs(y)
 k1=(9.70<=u<=21.25 and 18.35<=v<=29.65)
 k3=(20.15<=u<=30.90 and 21.85<=v<=31.10)
 return k1 or k3
def far_rule(c,lo,hi):
 x,y=c.x,c.y
 # Clear office's extension into the next block. No missing walls left on occupied site.
 if x>0 and y>0 and lo.z>=-.001 and hi.z>1 and ((x<22.0 and 30<y<42.75) or (y<22.0 and 30<x<52.2)):return False
 # The outermost original street-wall blocks turn inward to close the background.
 if lo.z>=-.001 and hi.z>1.4:
  if abs(y)>82 and abs(x)<20:return (-9.2 if x>0 else 9.2,0,0) if abs(x)>7.5 else True
  if abs(x)>82 and abs(y)<20:return (0,-9.2 if y>0 else 9.2,0) if abs(y)>7.5 else True
 return True
for o in roadobjs:
 n=o.name;ct=center(o)
 if n.startswith('Street architecture'):road_component_edit(o,near_rule)
 elif n.startswith('Pruned street tree crown'):
  if ct.y>0:bpy.data.objects.remove(o,do_unlink=True);continue
 elif n in ('CARBON   CAFE','NORTH   STREET','MORROW   PAPER','MERIDIAN  BOOKS'):bpy.data.objects.remove(o,do_unlink=True);continue
 elif n.startswith('Lighting and street furniture'):
  # Remove original ornamental trees/planters in the two redesigned quadrants and
  # relocate street lighting near office plaza only if it no longer overlaps.
  def furniture(c,lo,hi):
   if c.y>0 and (n.endswith('Trunk') or abs(abs(c.x)-7.7)<.75 and abs(c.y-19)<1.0 and hi.z<.5):return False
   return True
  road_component_edit(o,furniture)
 elif n.startswith('Distant streetscape') and not any(a in n for a in ['bitumen','Sidewalk','Painted steel','Off-white']):road_component_edit(o,far_rule)
 if len(o.data.polygons)==0:bpy.data.objects.remove(o,do_unlink=True);continue
 o.name='ROAD | '+n
groups['road']=roadcol
def add_glb(key,colname,position=(0,0,0),angle=0,scale=1,keep=lambda o:True):
 c=collection(colname);prior=set(S.objects);bpy.ops.import_scene.gltf(filepath=str(sources[key]));new=[o for o in S.objects if o not in prior]
 tf=Matrix.Translation(Vector(position))@Matrix.Rotation(math.radians(angle),4,'Z')@Matrix.Diagonal((scale,scale,scale,1))
 for o in new:
  if o.type=='MESH' and keep(o):
   M=o.matrix_world.copy();o.parent=None;o.matrix_world=tf@M;relink(o,c);o.name=key.upper()+' | '+o.name
  else:
   bpy.data.objects.remove(o,do_unlink=True)
 return c
# 12.2m pair of shopfronts fitted to the existing north sidewalk, no duplicate asphalt.
shop=add_glb('shop','02 • Folio and Kiln: two complete existing frontages',(-17.5,8.15,.164),keep=lambda o:not o.name.startswith('Street |'))
# Lower the CC0 bench to the existing sidewalk rather than the kit's independent plinth.
for o in shop.objects:
 if 'Bench' in o.name:o.location.z-=.10
# Give the pre-existing narrow display shells a coherent return-wall depth. Only
# structural envelopes are extended; interior stock and front windows stay put.
bpy.context.view_layer.update()
for o in shop.objects:
 if any(k in o.name for k in ('Back shell','Return wall','Roof deck','Interior shopfloor','Interior ceiling')):
  inv=o.matrix_world.to_3x3().inverted()
  for v in o.data.vertices:
   y=(o.matrix_world@v.co).y-8.15
   if y>.75:v.co+=inv@Vector((0,(y-.75)/(2.15-.75)*2.25,0))
  o.data.update()
groups['shops']=shop
# Keep the tower at its original physical size; 16 floors do not get shrunk to fit paving.
groups['office']=add_glb('office','03 • Arcstep: office tower and public entrance',(25.45,22.0,.166))
# One actual planting strip in the courtyard and one lower-detail specimen strip at front of opposite park.
groups['garden']=add_glb('garden','04 • Creek Garden: three preserved trees and planting beds',(-27.0,14.5,.206),angle=90,scale=.82)
# The far strip closes the end of the north pedestrian vista; one duplicate model group, not three new species.
groups['gardens_far']=add_glb('garden_far','05 • Existing grove: distant vista screen',(0,75.5,.016),scale=.92)
groups['garden_forecourt']=add_glb('garden_far','05b • Existing grove: forecourt strip',(-22.3,-12.1,.208),angle=7,scale=.90)
# Keep road geometry material provenance independently visible. Record precise input hashes.
h=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
stats={}
for tag,c in groups.items():
 b=[bounds(o) for o in c.objects if o.type=='MESH'];tris=0
 for o in c.objects:
  if o.type=='MESH':o.data.calc_loop_triangles();tris+=len(o.data.loop_triangles)
 stats[tag]={'objects':len(c.objects),'triangles':tris,'bounds':[list(map(lambda i:min(x[0][i] for x in b),range(3))),list(map(lambda i:max(x[1][i] for x in b),range(3)))]}
manifest={'inputs':{k:{'relative_to_shared_workdir':str(p.relative_to(BASE)),'sha256':h(p),'bytes':p.stat().st_size} for k,p in sources.items()},'groups':stats,'removed_road_component_stats':opstats}
(ROOT/'composition.json').write_text(json.dumps(manifest,indent=2))
# Material calibration and physically consistent simple lighting; no extra buildings or game logic.
rig=collection('06 • Photography only')
def move_to_rig(o):relink(o,rig)
def aim(o,pt):o.rotation_euler=(Vector(pt)-o.location).to_track_quat('-Z','Y').to_euler()
world=bpy.data.worlds.new('Block daylight');world.use_nodes=True;S.world=world;b=world.node_tree.nodes.get('Background')
# The sky gradient is camera-only, avoiding a harsh straight horizon or studio background.
nd=world.node_tree.nodes;ln=world.node_tree.links
sky=nd.new('ShaderNodeTexSky');sky.sky_type='NISHITA';sky.sun_disc=False;sky.sun_elevation=.42;sky.sun_rotation=2.3;sky.air_density=1.0;sky.dust_density=1.32
sb=nd.new('ShaderNodeBackground');ln.new(sky.outputs[0],sb.inputs[0]);sb.inputs[1].default_value=.16
p=nd.new('ShaderNodeLightPath');mix=nd.new('ShaderNodeMixShader');ln.new(p.outputs['Is Camera Ray'],mix.inputs[0]);ln.new(b.outputs[0],mix.inputs[1]);ln.new(sb.outputs[0],mix.inputs[2]);ln.new(mix.outputs[0],nd.get('World Output').inputs['Surface'])
def light(n,xyz,target,pow,color,sz,typ='AREA'):
 d=bpy.data.lights.new(n,typ);o=bpy.data.objects.new(n,d);rig.objects.link(o);o.location=xyz;d.energy=pow;d.color=color
 if typ=='SUN':d.angle=sz
 elif typ=='AREA':d.shape='DISK';d.size=sz
 else:d.shadow_soft_size=sz
 if target:aim(o,target)
 return o
sun=light('Low afternoon key',(-24,-24,43),(5,15,0),2.6,(1,.88,.72),.13,'SUN')
points=[]
for x in [-21.85,-20.15,-18.40,-16.37,-14.45,-12.45]:points.append(light('Store window spill',(x,8.96,2.694),None,38,(1,.68,.37),.27,'POINT'))
for x in (-17.18,-11.72):points.append(light('Kiln porch spill',(x,7.61,3.02),None,24,(1,.63,.28),.19,'POINT'))
points.append(light('Office porte cochere',(24.36,12.7,3.8),(24.36,12.7,0),185,(1,.72,.4),3.2))
for x in (-5.65,5.65):
 for y in (-23,-10.95,10.95,23):points.append(light('Morrow street lamp',(x,y,5.02),(x*.75,y,0),0,(1,.62,.30),1.25))
def camera(n,position,target,lens):
 d=bpy.data.cameras.new(n);o=bpy.data.objects.new(n,d);rig.objects.link(o);o.location=position;aim(o,target);d.lens=lens;d.clip_start=.1;d.clip_end=500;return o
cams=[
 camera('01 • Whole block from south',(-.55,-29.5,19.7),(4.15,13.2,18.25),17.0),
 camera('02 • Blue hour at cross-street',(4.0,-26,12.5),(4.3,14,18.5),16.0),
 camera('03 • Walking by the storefronts',(-26.4,-4.8,2.75),(-19.1,8.3,3.25),26)]
S.render.engine='CYCLES';S.cycles.use_denoising=False;S.cycles.samples=64;S.cycles.max_bounces=5;S.cycles.sample_clamp_indirect=1.9;S.render.resolution_x=1260;S.render.resolution_y=790;S.render.resolution_percentage=100;S.render.image_settings.file_format='JPEG';S.render.image_settings.quality=92;S.view_settings.view_transform='AgX'
def lighting(night=False):
 b.inputs[0].default_value=(.18,.30,.54,1) if night else (.56,.68,.81,1);b.inputs[1].default_value=.27 if night else .43
 sky.sun_elevation=.055 if night else .42;sb.inputs[1].default_value=.10 if night else .16
 sun.data.energy=.25 if night else 2.6;sun.data.color=(.88,.81,.70) if night else (1,.88,.72)
 for L in points:
  if 'street lamp' in L.name:L.data.energy=220 if night else 0
  elif 'Office' in L.name:L.data.energy=295 if night else 90
  else:L.data.energy=(120 if night else 20)
# Deduplicate imported packed bitmap payloads (each is the exact same verified texture).
canonical={}
for mat in bpy.data.materials:
 if not mat.use_nodes:continue
 for N in mat.node_tree.nodes:
  if N.type!='TEX_IMAGE' or not N.image or not N.image.packed_file:continue
  I=N.image;key=(hashlib.sha256(I.packed_file.data).hexdigest(),I.colorspace_settings.name,I.alpha_mode)
  if key in canonical:N.image=canonical[key]
  else:canonical[key]=I
# Retain editable keyed lighting and camera choices. No simulation animation.
for f in [1,2]:
 S.frame_set(f);lighting(f==2)
 for L in [sun,*points]:
  L.data.keyframe_insert(data_path='energy',frame=f);L.data.keyframe_insert(data_path='color',frame=f)
 b.inputs[0].keyframe_insert(data_path='default_value',frame=f);b.inputs[1].keyframe_insert(data_path='default_value',frame=f)
 sb.inputs[1].keyframe_insert(data_path='default_value',frame=f);sky.keyframe_insert(data_path='sun_elevation',frame=f)
S.frame_start=1;S.frame_end=2;S.frame_set(1);S.timeline_markers.new('Afternoon • day',frame=1);S.timeline_markers.new('Blue hour • evening',frame=2)
S.camera=cams[0];lighting(False);bpy.data.orphans_purge(do_local_ids=True,do_linked_ids=True,do_recursive=True);bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'Morrow-Folio-Arcstep.blend'),compress=True)
# export without photography lights, camera, or duplicate preview grounds
for obj in S.objects:obj.select_set(obj.type=='MESH')
bpy.ops.export_scene.gltf(filepath=str(ROOT/'Morrow-Folio-Arcstep.glb'),export_format='GLB',use_selection=True,export_apply=True,export_lights=False,export_cameras=False,export_animations=False)
