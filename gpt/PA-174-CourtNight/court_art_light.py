"""A removable, imaginary studio light layer over a small civilian art stage.

These are artistic render controls, not a lighting-engineering design, physical
measurements or real site lighting. No existing geometry or light is changed.
"""
import bpy
from mathutils import Vector
from math import radians
import hashlib,json

def light_snapshot(s,exclude=None):
 exclude=set((exclude or {}).get('lights',[]))
 return {o.name:{'matrix':[list(v)for v in o.matrix_world],'type':o.data.type,'energy':o.data.energy,'color':list(o.data.color),'hide':o.hide_render}
         for o in s.objects if o.type=='LIGHT'and o.name not in exclude}

def attach_candidate(s):
 """Art-only subtle warm reflected pool at the foreground, linked to original ground and low scenery.
 No additional visible lamp mesh; do not invent engineering features.
 """
 col=bpy.data.collections.new('PA174 | optional studio foreground wash')
 s.collection.children.link(col)
 recv=bpy.data.collections.new('PA174 | original low scenery receivers')
 # Receiver-only collection, not a second scene instance.
 recipients=[]
 for o in s.objects:
  if o.type!='MESH' or o.hide_render:continue
  if o.name.startswith('Court stage | ') and o.name not in ('Court stage | under','Court stage | glass'):
   recipients.append(o)
  elif o.name.startswith('PA164 | ') or o.name.startswith('Linked Maple '):
   # Only foreground existing art, no distant skyline.
   if -90<o.matrix_world.translation.y<14:recipients.append(o)
 for o in recipients:recv.objects.link(o)
 assert len(recipients)>5
 # Broad asymmetric near-stage studio softboxes. Coordinates and inputs are visualization
 # choices in a fictional art scene, not measured locations or design power specifications.
 samples=[
 {'name':'PA174 | foreground warm wash','loc':(-15,-66,10),'aim':(1,-51,0),'energy':1150,'color':(1,.79,.61),'size':13.5},
 {'name':'PA174 | opposing soft return','loc':(21,-49,12),'aim':(4,-39,0),'energy':870,'color':(.76,.83,1),'size':15.0},
 ]
 out=[]
 for p in samples:
  d=bpy.data.lights.new(p['name'],'AREA');d.energy=p['energy'];d.shape='DISK';d.size=p['size'];d.color=p['color'];ob=bpy.data.objects.new(p['name'],d);col.objects.link(ob)
  ob.location=p['loc'];ob.rotation_euler=(Vector(p['aim'])-ob.location).to_track_quat('-Z','Y').to_euler();ob.light_linking.receiver_collection=recv;out.append(ob.name)
  # Light is invisible to camera except indirect surface response.
  ob.visible_glossy=False
 bpy.context.view_layer.update()
 return {'group':col.name,'receiverCollection':recv.name,'lights':out,'artParameters':samples,'recipientCount':len(recipients),'receiverNamesSHA':hashlib.sha256(json.dumps(sorted(o.name for o in recipients)).encode()).hexdigest(),'receiverScope':'Existing stage mesh and foreground low civic decorations, no direct upper or far-building light link.'}

def detach_candidate(layer):
 for n in layer['lights']:
  o=bpy.data.objects[n];d=o.data;bpy.data.objects.remove(o,do_unlink=True);bpy.data.lights.remove(d)
 bpy.data.collections.remove(bpy.data.collections[layer['receiverCollection']])
 bpy.data.collections.remove(bpy.data.collections[layer['group']])
 bpy.context.view_layer.update()
