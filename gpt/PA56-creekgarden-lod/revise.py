import bpy, json, math, hashlib
from pathlib import Path
import numpy as np
from mathutils import Vector
from mathutils.kdtree import KDTree
from itertools import product
root=Path.cwd(); out=root/'pack'
source=root.parent/'PA-1231-greenery/pack'
bpy.ops.wm.open_mainfile(filepath=str(source/'CreekGarden-editable.blend'))
bpy.context.preferences.filepaths.save_version=0
scene=bpy.context.scene
cols=sorted([c for c in bpy.data.collections if c.name.startswith('Botanical strip')],key=lambda c:c.name)
def bybase(col):
 return {o.name.split('.')[0]:o for o in col.objects}
def box(verts):
 a=np.asarray(verts);return [a.min(0).tolist(),a.max(0).tolist()]
def allstats():
 data={}
 for k,c in enumerate(cols):
  d={};vv=[]
  for o in sorted(c.objects,key=lambda o:o.name):
   v=np.array([o.matrix_world@a.co for a in o.data.vertices])
   o.data.calc_loop_triangles();vv.append(v)
   d[o.name.split('.')[0]]={'triangles':len(o.data.loop_triangles),'bounds':box(v),'root_z':float(v[:,2].min())}
  data[str(k)]={'objects':d,'bounds':box(np.concatenate(vv)),'triangles':sum(v['triangles'] for v in d.values())}
 return data
def cards(o):
 m=o.data
 a=np.array([v.co for v in m.vertices],dtype=np.float64)
 assert len(a)%6==0 and len(m.polygons)==len(a)//3
 a=a.reshape((-1,6,3))
 for i in [0,len(a)-1]:
  j=i*6;f=i*2
  assert tuple(m.polygons[f].vertices)==(j,j+1,j+5,j+4), (o.name,f)
  assert tuple(m.polygons[f+1].vertices)==(j+4,j+5,j+2,j+3)
 return a
before=allstats(); details={}
for k in [1,2]:
 for name,n in bybase(cols[0]).items():
  if not (name.endswith('__twig_sprays') or name=='Mixed_hedge__sprays'):continue
  o=bybase(cols[k])[name]
  near=cards(n);old=cards(o)
  minv=near.min((0,1));maxv=near.max((0,1))
  centers=near.mean(1); anchor=(near[:,0]+near[:,1])*.5
  oldbase=(old[:,0]+old[:,1])*.5
  key=KDTree(len(near))
  for i,p in enumerate(anchor):key.insert(Vector(p),i)
  key.balance()
  # Link original selected branch card to exact near source position; no whole-canopy scale.
  selected={}; unmatched=0;delta=[]
  for p,card in zip(oldbase,old):
   _,i,d=key.find(Vector(p));delta.append(d)
   if d>1e-4:unmatched+=1;continue
   a=anchor[i]; span=card-a
   # Trim ONLY this card if own enlarged edges overshoot the corresponding near canopy bounds.
   ratios=np.full((6,3),np.inf)
   np.divide(maxv-a,span,out=ratios,where=span>1e-12)
   np.divide(minv-a,span,out=ratios,where=span< -1e-12)
   s=max(0,min(1.,ratios.min()))
   selected[i]=a+span*s
  assert unmatched==0,(name,k,unmatched,max(delta))
  # Preserve distributed real outer contour cards, not merely one extremum. 26 support directions.
  supports=set()
  for d in product([-1,0,1],repeat=3):
   if not any(d):continue
   projected=near@np.array(d)
   ids=np.argsort(projected.max(1))[-2:]
   supports.update(int(i) for i in ids)
  initial=len(selected)
  for i in supports:selected[i]=near[i].copy()
  support_add=len(selected)-initial
  # Fill real gaps by selecting source leaves with farthest center from surviving card centers.
  # Mid 43% of near leaf cards, far 27%; hedge mid 60%, far 27%. This increases detail but still decimates.
  coverage_target = .60 if (k==1 and name.startswith('Mixed')) else (.43 if k==1 else .27)
  goal=math.ceil(len(near)*coverage_target)
  inds=np.array(list(selected)); dist=np.full(len(near),np.inf)
  for i in inds:dist=np.minimum(dist,np.sum((centers-centers[i])**2,axis=1))
  dist[inds]=-1
  while len(selected)<goal:
   i=int(np.argmax(dist));a=anchor[i]; span=near[i]-a; ratios=np.full((6,3),np.inf)
   np.divide(maxv-a,span,out=ratios,where=span>1e-12)
   np.divide(minv-a,span,out=ratios,where=span< -1e-12)
   # Modest per-card fill inflation inside near envelope, no motion of branch anchor.
   s=min(1.13 if k==1 else 1.28,ratios.min())
   selected[i]=a+span*max(1.,s)
   dist=np.minimum(dist,np.sum((centers-centers[i])**2,axis=1));dist[list(selected)]=-1
  verts=np.array([selected[i] for i in sorted(selected)]).reshape((-1,3))
  faces=[];uvs=[]
  for q in range(len(selected)):
   j=q*6;faces.extend([(j,j+1,j+5,j+4),(j+4,j+5,j+2,j+3)])
   uvs.extend([(0,0),(1,0),(1,.53),(0,.53),(0,.53),(1,.53),(1,1),(0,1)])
  mesh=bpy.data.meshes.new(o.data.name+' · boundary matched')
  mesh.from_pydata(verts.tolist(),[],faces)
  layer=mesh.uv_layers.new(name='UV0');layer.data.foreach_set('uv',[f for uv in uvs for f in uv])
  for m in o.data.materials:mesh.materials.append(m)
  mesh.update()
  old_mesh=o.data;o.data=mesh
  if old_mesh.users==0:bpy.data.meshes.remove(old_mesh)
  details[f'LOD{k}:{name}']={'source_cards':len(near),'old_cards':len(old),'matched_original':initial,'new_cards':len(selected),'contour_support_cards_added':support_add,'max_original_anchor_matching_delta_m':max(delta)}
after=allstats()
# Preserve user original near GLB byte-for-byte and never re-export. Save only the revised local source and mid/far GLBs.
for k in [1,2]:
 for i,c in enumerate(cols):c.hide_render=i!=k;c.hide_viewport=i!=k
 bpy.ops.object.select_all(action='DESELECT')
 for o in cols[k].objects:o.select_set(True)
 bpy.ops.export_scene.gltf(filepath=str(out/f'CreekGarden_LOD{k}.glb'),export_format='GLB',use_selection=True,export_texcoords=True,export_yup=True,export_materials='EXPORT',export_extras=True)
for i,c in enumerate(cols):c.hide_render=i!=0;c.hide_viewport=i!=0
scene.render.resolution_x=850;scene.render.resolution_y=510;scene.cycles.samples=44;scene.cycles.use_denoising=False
scene.render.threads_mode='FIXED';scene.render.threads=2;scene.render.image_settings.file_format='JPEG';scene.render.image_settings.quality=92
bpy.ops.wm.save_as_mainfile(filepath=str(out/'CreekGarden-editable-v2.blend'),compress=True)
(out/'geometry-before-after.json').write_text(json.dumps({'before':before,'after':after,'changes':details},indent=2))
for k in [1,2]:
 for i,c in enumerate(cols):c.hide_render=i!=k;c.hide_viewport=i!=k
 scene.render.filepath=str(out/f'after-L{k}.jpg')
 bpy.ops.render.render(write_still=True)
