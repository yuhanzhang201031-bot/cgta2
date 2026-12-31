import bpy,hashlib,json
from pathlib import Path
o=Path(__file__).resolve().parent.parent;root=o.parent;sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
for tag,p in [('PA51v2',root/'PA-51-v2-lod/Amber-Path-LOD.blend'),('PA48',root/'PA-48-weather/Northglass-Weather.blend'),('PA86',root/'PA-86-summer-sky/Northglass-Cape-summer-sky.blend'),('PA90',root/'PA-90-portable-sky/PA90-Summer-Sky-board.blend')]:
 bpy.ops.wm.open_mainfile(filepath=str(p));s=bpy.context.scene
 print(tag,p.name,sha(p),'scene',s.name,'world',s.world.name,'camera',s.camera.name if s.camera else None,'settings',s.cycles.samples,s.cycles.seed,s.render.resolution_x,s.render.resolution_y,s.render.resolution_percentage,flush=True)
 print('lights',[(ob.name,ob.data.type,ob.data.energy,tuple(ob.data.color)) for ob in s.objects if ob.type=='LIGHT'],flush=True)
 for ww in bpy.data.worlds:
  if not ww.use_nodes:continue
  print('WORLD',ww.name,'environment',[(n.name,n.image.name,hashlib.sha256(n.image.packed_file.data).hexdigest() if n.image.packed_file else None,list(n.image.size)) for n in ww.node_tree.nodes if n.type=='TEX_ENVIRONMENT' and n.image], 'BG',[(n.name,n.inputs['Strength'].default_value) for n in ww.node_tree.nodes if n.type=='BACKGROUND'],flush=True)
  print('worldnodes',[(n.name,n.type) for n in ww.node_tree.nodes],flush=True)
 print('seas',[(ob.name,list(ob.data.materials.keys()),len(ob.data.vertices),ob.location[:]) for ob in s.objects if ob.type=='MESH' and ('sea' in ob.name.lower() or 'water' in ob.name.lower())],flush=True)
