import bpy,math,hashlib,json
from pathlib import Path
from array import array
from collections import defaultdict,Counter
from mathutils import Vector
w=Path(__file__).resolve().parent;out=w.parent;root=out.parent
source=root/'PA-51-autumn-slope'/'Amber-Path-final.blend'
bpy.ops.wm.open_mainfile(filepath=str(source));s=bpy.context.scene;c=s.camera
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
assert sha(source)==json.loads((source.parent/'QA.json').read_text())['candidate_sha256']
# Fixed visual distance bands relative ONLY to the selected artistic camera, not a runtime algorithm.
cfg={'01 | medium grass kit instances':(7.5,15.5,0.30,0.14),'02 | static shrubs':(8.0,16.0,0.44,0.22),'03 | gravel stones':(6.5,14.0,0.24,0.10),'04 | original dry stems':(8.5,16.5,0.38,0.18)}
G=defaultdict(dict);counts=defaultdict(lambda:defaultdict(lambda:[0,0,0]))
def tri(m):
 m.calc_loop_triangles();return len(m.loop_triangles)
def digest(m):
 v=array('f',[0])*3*len(m.vertices);m.vertices.foreach_get('co',v);li=array('i',[0])*len(m.loops);m.loops.foreach_get('vertex_index',li)
 uv=array('f')
 for a in m.uv_layers:
  u=array('f',[0])*2*len(a.data);a.data.foreach_get('uv',u);uv.extend(u)
 ma=array('i',[0])*len(m.polygons);m.polygons.foreach_get('material_index',ma)
 return hashlib.sha256(v.tobytes()+li.tobytes()+uv.tobytes()+ma.tobytes()).hexdigest()
def variant(m,level,ratio):
 if level in G[m.name]:return G[m.name][level]
 nm=m.copy();nm.name=m.name+' | static scenic LOD '+level
 temp=bpy.data.objects.new('temporary simplify',nm);s.collection.objects.link(temp)
 bpy.context.view_layer.objects.active=temp
 mod=temp.modifiers.new('Shared static scenic mesh reduction','DECIMATE');mod.decimate_type='COLLAPSE';mod.ratio=ratio;mod.use_collapse_triangulate=True
 bpy.ops.object.modifier_apply(modifier=mod.name)
 nm=temp.data
 bpy.data.objects.remove(temp,do_unlink=True)
 assert tri(nm)>0 and tri(nm)<tri(m)
 G[m.name][level]=nm
 nm['source_mesh_name']=m.name;nm['source_triangle_count']=tri(m);nm['actual_triangles']=tri(nm);nm['source_mesh_digest']=digest(m)
 return nm
records={}
for collname,(near,mid,rm,rf) in cfg.items():
 for o in list(bpy.data.collections[collname].objects):
  if o.type!='MESH':continue
  dist=(o.location-c.location).length
  # retain individually placed geometry close to the lens, all shrub forms near path, all source data/texture.
  level='near' if dist<near else 'middle' if dist<mid else 'far'
  t0=tri(o.data);m0=o.data;m=variant(m0,level,rm if level=='middle' else rf) if level!='near' else m0
  # All instance transforms and named identities exactly retained.
  o.data=m
  t1=tri(m);k=counts[collname][level];k[0]+=1;k[1]+=t0;k[2]+=t1
  records[o.name]=[level,round(dist,4),m0.name,m.name,t0,t1]
  o['static_scenic_detail_band']=level
# No new image or procedural colors. Both original rigs/terrain; same positions.
totals=sum(r[4] for r in records.values());after=sum(r[5] for r in records.values())
static=sum(tri(o.data) for o in s.objects if o.type=='MESH' and o.name not in records)
print('source animated? none; placed instances',len(records),'before',totals+static,'after',after+static,'reduction',1-(after+static)/(totals+static),flush=True)
print(json.dumps(counts,indent=2),flush=True)
(out/'work'/'bands.json').write_text(json.dumps({'groups':counts,'fixed_camera_bands':cfg,'instances':records},indent=2))
s.name='Amber Path | scenic medium-far mesh candidate'
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Amber-Path-LOD.blend'),compress=True)
s.render.resolution_percentage=56;s.cycles.samples=16;s.render.filepath=str(w/'preview.jpg');bpy.ops.render.render(write_still=True)
