"""Reopen the editable street, check five reused models, prop counts, dry/wet/night state and packed image dependencies."""
import bpy,json,hashlib
from pathlib import Path
from mathutils import Vector
r=Path(__file__).resolve().parent.parent
m=json.loads((r/'composition.json').read_text())
bpy.ops.wm.open_mainfile(filepath=str(r/'Rainline-Row.blend'));s=bpy.context.scene
out={}
for n,de in m['inputs'].items():
 raw=r/'source/assets'/de['firstSourceName'];assert hashlib.sha256(raw.read_bytes()).hexdigest()==de['sha256']
 co=bpy.data.collections[n];mesh=[o for o in co.objects if o.type=='MESH']
 for o in mesh:o.data.calc_loop_triangles()
 tris=sum(len(o.data.loop_triangles) for o in mesh);assert tris==de['actualTriangles']
 pts=[o.matrix_world@Vector(p) for o in mesh for p in o.bound_box]
 lo=[round(min(p[i] for p in pts),6) for i in range(3)];hi=[round(max(p[i] for p in pts),6) for i in range(3)]
 delta=max(max(abs(a-b) for a,b in zip(lo,de['boundsMin'])),max(abs(a-b) for a,b in zip(hi,de['boundsMax'])))
 assert delta<.0001
 out[n]={'triangles':tris,'boundsDelta':delta,'sha256':de['sha256'],'sourceScale':de['scale']}
states={}
for frame,v in [(1,0),(2,1),(3,1)]:
 s.frame_set(frame);vals=[]
 for mat in bpy.data.materials:
  if mat.use_nodes:
   n=mat.node_tree.nodes.get('Wet surface condition')
   if n:vals.append(n.outputs[0].default_value)
 assert len(vals)==m['weatherMaterialControls'] and all(abs(a-v)<1e-5 for a in vals)
 puddle=[o.hide_render for o in bpy.data.collections['Decorative wet-only patches'].objects];assert all(x==bool(not v) for x in puddle)
 energy=bpy.data.lights['Afternoon sunshine'].energy
 states[frame]={'wetValue':v,'weatherMaterialsChecked':len(vals),'puddleHideRender':puddle,'sunEnergy':energy,'warmLightEnergy':sum(o.energy for o in bpy.data.lights if o.name.startswith(('Street post warm pool','Window spill','Prism lobby glow')))}
assert states[1]['sunEnergy']==states[2]['sunEnergy'] and states[3]['warmLightEnergy']>0 and states[1]['warmLightEnergy']==0
scene_mesh=[o for o in s.objects if o.type=='MESH']
for o in scene_mesh:o.data.calc_loop_triangles()
tri=sum(len(o.data.loop_triangles) for o in scene_mesh);assert tri==m['totalSceneTriangles']
ex=[im.name for im in bpy.data.images if im.source=='FILE' and im.filepath and not im.packed_file];assert not ex
images={i.name:{'sha256':hashlib.sha256(bytes(i.packed_file.data)).hexdigest(),'dimensions':list(i.size)} for i in bpy.data.images if i.packed_file}
(r/'verification.json').write_text(json.dumps({'sourceChecks':out,'totalSceneTriangles':tri,'meshObjects':len(scene_mesh),'frames':states,'cameraNames':[o.name for o in s.objects if o.type=='CAMERA'],'externalImages':ex,'packedImages':images},ensure_ascii=False,indent=2))
