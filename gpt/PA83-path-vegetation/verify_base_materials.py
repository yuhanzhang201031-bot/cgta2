import bpy, hashlib, json
from pathlib import Path
r=Path.cwd();orig=r.parent/'PA77-creekside-path/delivery/CreeksidePathEdge-editable.blend';f=r/'pack/CreeksidePathEdge-PA83-editable.blend'
def numeric(v):
 if isinstance(v,(int,float,str,bool)):return v
 try:return [float(x)for x in v]
 except:return str(v)
def snap(f):
 bpy.ops.wm.open_mainfile(filepath=str(f));s=bpy.context.scene;c=bpy.data.collections['Creekside path edge · static sample'];mats={m for o in c.objects for m in o.data.materials}
 mm={}
 for m in mats:
  ns=[]
  for n in m.node_tree.nodes:
   row={'type':n.type,'name':n.name}
   row['values']={i.name:numeric(i.default_value)for i in n.inputs if hasattr(i,'default_value') and not i.is_linked}
   if n.type=='TEX_IMAGE':
    row['image_name']=n.image.name;assert n.image.packed_file;row['packed_sha256']=hashlib.sha256(n.image.packed_file.data).hexdigest()
   ns.append(row)
  mm[m.name]={'nodes':sorted(ns,key=lambda x:x['name']),'links':sorted([(l.from_node.name,l.from_socket.name,l.to_node.name,l.to_socket.name)for l in m.node_tree.links])}
 cam={o.name:{'location':list(o.location),'rotation':list(o.rotation_euler),'lens':o.data.lens,'type':o.data.type}for o in bpy.data.objects if o.type=='CAMERA'}
 lights={o.name:{'location':list(o.location),'rotation':list(o.rotation_euler),'energy':o.data.energy,'color':list(o.data.color),'type':o.data.type}for o in bpy.data.objects if o.type=='LIGHT'}
 b=s.world.node_tree.nodes['Background'];w={'background_color':list(b.inputs[0].default_value),'strength':b.inputs[1].default_value}
 settings={'res':[s.render.resolution_x,s.render.resolution_y],'samples':s.cycles.samples,'exposure':s.view_settings.exposure,'transform':s.view_settings.view_transform}
 return {'base_materials':mm,'camera':cam,'lights':lights,'world':w,'renderer':settings}
a=snap(orig);b=snap(f);assert a==b
(r/'pack/base-material-and-staging-check.json').write_text(json.dumps({'original_scene_base_material_graph_packed_texture_bytes_camera_lighting_settings_unchanged':True,'snapshot':b},indent=2))
print('verified identical base material graph + packed pixel bytes + both source cameras + lamps + world + renderer')
