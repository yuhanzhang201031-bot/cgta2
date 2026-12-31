import bpy,math,random,struct,hashlib,json,os
import numpy as np
from pathlib import Path
from mathutils import Vector,Matrix
from mathutils.bvhtree import BVHTree
r=Path.cwd();out=r/'pack';out.mkdir(exist_ok=True);p77=Path(os.environ.get('PA83_BASE_DIR',str(r.parent/'PA77-creekside-path/delivery')));p49=Path(os.environ.get('PA83_PLANT_DIR',str(r.parent/'PA-1231-understory/adapted')))
bpy.ops.wm.open_mainfile(filepath=str(p77/'CreeksidePathEdge-editable.blend'));bpy.context.preferences.filepaths.save_version=0;s=bpy.context.scene
base=bpy.data.collections['Creekside path edge · static sample'];ground=next(o for o in base.objects if o.name.startswith('Wet creekside shoulder'))
def fingerprint(o):
 m=o.data;vv=np.empty(len(m.vertices)*3,np.float32);m.vertices.foreach_get('co',vv);loops=np.empty(len(m.loops),np.int32);m.loops.foreach_get('vertex_index',loops)
 uv=[]
 for l in m.uv_layers:
  a=np.empty(len(l.data)*2,np.float32);l.data.foreach_get('uv',a);uv.append(a.tobytes())
 return hashlib.sha256(vv.tobytes()+loops.tobytes()+b''.join(uv)+str(tuple(tuple(row)for row in o.matrix_world)).encode()+str([a.material.name if a.material else ''for a in o.material_slots]).encode()).hexdigest()
bpy.context.view_layer.update();basefp={o.name:fingerprint(o)for o in base.objects}
def col(n):c=bpy.data.collections.new(n);s.collection.children.link(c);return c
vl=[col('PA83 LOD0 · sparse licensed plants'),col('PA83 LOD1 · same anchors and materials')]
def make_variant(asset,keys):
 before=set(bpy.data.objects);g=p49/asset/(asset+'_1k.gltf');bpy.ops.import_scene.gltf(filepath=str(g));bpy.context.view_layer.update();obs=[o for o in bpy.data.objects if o not in before and o.type=='MESH'];variants={};stats={}
 for o in obs:
  key=o.name.replace(asset+'_','').replace('_LOD0','')
  if key not in keys:bpy.data.objects.remove(o,do_unlink=True);continue
  mesh=o.data.copy();mesh.transform(o.matrix_world);a=[v.co.copy()for v in mesh.vertices];z0=min(v.z for v in a);z1=max(v.z for v in a);h=z1-z0
  root=[v for v in a if v.z<z0+h*.12];cen=Vector((sum(v.x for v in root)/len(root),sum(v.y for v in root)/len(root),z0));mesh.transform(Matrix.Translation(-cen));mesh.name=f'{asset}_{key}_PA83_near'
  far=mesh.copy();tmp=bpy.data.objects.new('Temporary moderate decimation',far);s.collection.objects.link(tmp);bpy.ops.object.select_all(action='DESELECT');tmp.select_set(True);bpy.context.view_layer.objects.active=tmp
  mod=tmp.modifiers.new('Preserve leaf cluster outlines','DECIMATE');mod.ratio=.80 if asset=='fern_02' else .73;mod.use_collapse_triangulate=True;bpy.ops.object.modifier_apply(modifier=mod.name);far=tmp.data;bpy.data.objects.remove(tmp,do_unlink=True)
  zz=min(v.co.z for v in far.vertices);far.transform(Matrix.Translation((0,0,-zz)));far.name=f'{asset}_{key}_PA83_far'
  mesh.calc_loop_triangles();far.calc_loop_triangles();variants[(asset,key)]=(mesh,far);stats[f'{asset}:{key}']={'source_near_triangles':len(mesh.loop_triangles),'far_triangles':len(far.loop_triangles),'height_near_m':h}
  bpy.data.objects.remove(o,do_unlink=True)
 return variants,stats
v1,st1=make_variant('fern_02',['a','c','d']);v2,st2=make_variant('grass_medium_01',['small_a','small_b','mid_b']);variants={**v1,**v2};variantstats={**st1,**st2};assert len(variants)==6
placements=[
('fern_02','a',-1.18,-.58,.74,.63),('fern_02','d',-.72,.03,.86,2.12),('fern_02','c',-.96,.78,.62,-.74),('fern_02','a',-1.48,.65,.67,1.63),
('grass_medium_01','small_a',-.63,-.98,.88,.40),('grass_medium_01','small_b',-.48,-.92,1.07,1.85),('grass_medium_01','small_b',-.39,-1.08,1.08,-.62),
('grass_medium_01','small_b',-.82,-.38,1.02,1.04),('grass_medium_01','mid_b',-.54,.04,.81,-1.53),('grass_medium_01','small_b',-.43,.50,1.03,.05),('grass_medium_01','small_a',-.50,.58,.92,2.45),
('grass_medium_01','small_b',-.50,.87,.93,-2.2),('grass_medium_01','small_a',-1.45,-1.28,.80,.42),('grass_medium_01','small_b',-1.49,-.96,1.03,1.41),
('grass_medium_01','small_b',-.85,-1.43,.88,-.8),('grass_medium_01','small_a',-.88,.48,.76,-1.83),('grass_medium_01','small_b',-1.34,1.29,.94,.28),('grass_medium_01','small_b',-.37,-.45,.77,1.27)
]
bv=BVHTree.FromObject(ground,bpy.context.evaluated_depsgraph_get());rocks=json.loads((p77/'composition-parameters.json').read_text())['rock_placements']
def gz(x,y):
 p0,_,_,_=bv.ray_cast(Vector((x,y,1.5)),Vector((0,0,-1)),3);return p0.z if p0 else None
def edge(y):return -.25+.23*math.sin(1.36*y+.7)+.09*math.sin(4*y-.35)+.045*math.sin(8.2*y+.48)
r0=random.Random(830077);scales=[(a*r0.uniform(.94,1.08),a*r0.uniform(.94,1.08),a*r0.uniform(.89,1.07))for _,_,_,_,a,_ in placements]
stats={}
for lod in range(2):
 res=[]
 for idx,(asset,key,x,y,sc,ang) in enumerate(placements):
  assert x-edge(y)<.05 and min(math.hypot(x-v['x'],y-v['y'])-.40*v['length']for v in rocks)>.018
  mm=variants[asset,key][lod];scale=scales[idx];rot=Matrix.Rotation(ang,3,'Z');points=[v.co for v in mm.vertices];z0=min(p.z for p in points);h=max(p.z for p in points)-z0
  supports=[]
  for v in points:
   if v.z>z0+h*.10:continue
   q=rot@Vector((v.x*scale[0],v.y*scale[1],v.z*scale[2]));gz0=gz(x+q.x,y+q.y)
   if gz0 is not None:supports.append((gz0,q.z))
  assert supports
  z=float(np.median([a-b for a,b in supports]))-.006
  o=bpy.data.objects.new(f'PA83 {asset}:{key} {idx:02} LOD{lod}',mm);vl[lod].objects.link(o);o.scale=scale;o.location=(x,y,z);o.rotation_euler.z=ang
  clear=[z+b-a for a,b in supports];assert min(clear)<.005
  res.append({'id':idx,'variant':asset+':'+key,'xy':[x,y],'height_anchor_z':z,'scale':scale,'rotation':ang,'minimum_clearance_m':float(min(clear)),'median_clearance_m':float(np.median(clear)),'support_points':len(supports),'wet_boundary_relative_x':x-edge(y)})
 tri=0
 for o in vl[lod].objects:o.data.calc_loop_triangles();tri+=len(o.data.loop_triangles)
 stats[str(lod)]={'instance_triangles':tri,'plant_placements':len(res),'unique_meshes':len(set(o.data for o in vl[lod].objects)),'placements':res}
 for k,c in enumerate(vl):c.hide_viewport=lod!=k;c.hide_render=lod!=k
 bpy.ops.object.select_all(action='DESELECT')
 for o in vl[lod].objects:o.select_set(True)
 bpy.ops.export_scene.gltf(filepath=str(out/f'PA83-PlantsOnly-LOD{lod}.glb'),export_format='GLB',use_selection=True,export_texcoords=True,export_yup=True,export_materials='EXPORT',export_extras=True)
bpy.context.view_layer.update();assert basefp=={o.name:fingerprint(o)for o in base.objects}
(out/'geometry-and-contact.json').write_text(json.dumps({'base_objects_unchanged':basefp,'variant_stats':variantstats,'lods':stats,'notes':'Source plants reused, only same-position far visual polygon simplification and ground visual root contact. No change to source PA77 model/UV/material or gameplay.'},indent=2))
for i,c in enumerate(vl):c.hide_render=i!=0;c.hide_viewport=i!=0
near=next(o for o in bpy.data.objects if o.type=='CAMERA' and o.name.startswith('Near inspection'))
medium=next(o for o in bpy.data.objects if o.type=='CAMERA' and o.name.startswith('Medium inspection'))
s.camera=near;bpy.ops.file.pack_all();bpy.ops.wm.save_as_mainfile(filepath=str(out/'CreeksidePathEdge-PA83-editable.blend'),compress=True)
# Keep original cameras, lights and original render settings unchanged.
for f,cam,lod in [('01-after-near-LOD0.jpg',near,0),('02-after-medium-LOD1.jpg',medium,1),('03-after-medium-LOD0.jpg',medium,0)]:
 for k,c in enumerate(vl):c.hide_render=lod!=k;c.hide_viewport=lod!=k
 s.camera=cam;s.render.filepath=str(out/f);bpy.ops.render.render(write_still=True)
# Same-medium-camera true alpha silhouettes; actual source alpha emission. Not a photoreal rendered result.
base.hide_render=True
for m in {o.data.materials[0]for c in vl for o in c.objects}:
 nd=m.node_tree.nodes;li=m.node_tree.links;bs=next(x for x in nd if x.type=='BSDF_PRINCIPLED');alpha=bs.inputs['Alpha'];assert alpha.is_linked
 texsocket=alpha.links[0].from_socket;outnode=next(x for x in nd if x.type=='OUTPUT_MATERIAL')
 em=nd.new('ShaderNodeEmission');em.inputs['Color'].default_value=(1,1,1,1);trans=nd.new('ShaderNodeBsdfTransparent');mix=nd.new('ShaderNodeMixShader')
 li.new(texsocket,mix.inputs[0]);li.new(trans.outputs[0],mix.inputs[1]);li.new(em.outputs[0],mix.inputs[2]);li.new(mix.outputs[0],outnode.inputs[0])
for o in bpy.data.objects:
 if o.type=='LIGHT':o.hide_render=True
s.camera=medium;s.render.film_transparent=True;s.render.resolution_x=720;s.render.resolution_y=480;s.cycles.samples=12;s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGBA'
for lod in range(2):
 for k,c in enumerate(vl):c.hide_render=lod!=k;c.hide_viewport=lod!=k
 s.render.filepath=str(out/f'mask-medium-LOD{lod}.png');bpy.ops.render.render(write_still=True)
