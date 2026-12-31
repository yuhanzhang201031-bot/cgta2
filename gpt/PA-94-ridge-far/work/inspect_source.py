import bpy,hashlib,json
from pathlib import Path
root=Path(__file__).resolve().parents[2]
p=root/'PA-61-v2-pbr/Slate-Needle-PBR-editable.blend'
print('SHA',hashlib.sha256(p.read_bytes()).hexdigest(),flush=True)
bpy.ops.wm.open_mainfile(filepath=str(p))
s=bpy.context.scene
for ob in sorted(s.objects,key=lambda x:x.name):
 if ob.type=='MESH':
  ob.data.calc_loop_triangles()
  print(ob.name,ob.data.name,len(ob.data.loop_triangles),list(ob.location),list(ob.dimensions),[m.name if m else '-' for m in ob.data.materials],flush=True)
 else: print(ob.type,ob.name,list(ob.location),flush=True)
print('render',s.camera.name,s.render.resolution_x,s.render.resolution_y,s.cycles.samples,s.cycles.seed,flush=True)
