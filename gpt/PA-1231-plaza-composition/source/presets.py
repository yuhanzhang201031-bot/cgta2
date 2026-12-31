"""Combine the equivalent geometry day and evening sources into one editable file using camera/light/material presets keyed on frames 1/2."""
from pathlib import Path
import bpy,json
root=Path(__file__).resolve().parent.parent
dusk=root/'Amber-Court-evening.blend';day=root/'Amber-Court-day.blend'
# capture dusk values keyed by exact names, then apply to the day geometry without duplicating it.
def states():
 s=bpy.context.scene;bg=s.world.node_tree.nodes.get('Background')
 states={'world':{k:([*bg.inputs[k].default_value] if k=='Color' else bg.inputs[k].default_value) for k in ['Color','Strength']},'lights':{},'emission':{}}
 for d in bpy.data.lights:
  entry={'energy':d.energy,'color':list(d.color)}
  if d.type=='POINT':entry['shadow_soft_size']=d.shadow_soft_size
  states['lights'][d.name]=entry
 for m in bpy.data.materials:
  if m.use_nodes:
   n=m.node_tree.nodes.get('Principled BSDF')
   if n:states['emission'][m.name]={'color':list(n.inputs['Emission Color'].default_value),'strength':n.inputs['Emission Strength'].default_value}
 return states
bpy.ops.wm.open_mainfile(filepath=str(dusk));b=states()
bpy.ops.wm.open_mainfile(filepath=str(day));a=states()
s=bpy.context.scene;bg=s.world.node_tree.nodes.get('Background')
def key(state,frame):
 for k,v in state['world'].items():bg.inputs[k].default_value=v;bg.inputs[k].keyframe_insert(data_path='default_value',frame=frame)
 for name,val in state['lights'].items():
  l=bpy.data.lights.get(name);assert l
  for k,v in val.items():setattr(l,k,v);l.keyframe_insert(data_path=k,frame=frame)
 for name,val in state['emission'].items():
  m=bpy.data.materials.get(name);assert m;p=m.node_tree.nodes.get('Principled BSDF')
  for k,v in [('Emission Color',val['color']),('Emission Strength',val['strength'])]:
   p.inputs[k].default_value=v;p.inputs[k].keyframe_insert(data_path='default_value',frame=frame)
key(a,1);key(b,2);s.frame_start=1;s.frame_end=2;s.frame_set(1)
s.timeline_markers.new('Day / 白昼',frame=1);s.timeline_markers.new('Evening / 暮色',frame=2)
s.cycles.samples=88
s['purpose']='Independent fictional civic visual sample. Frame 1 day, frame 2 evening; choose one of three cameras manually.'
bpy.context.preferences.filepaths.save_version=0;bpy.ops.file.pack_all();bpy.ops.wm.save_as_mainfile(filepath=str(root/'Amber-Court.blend'),compress=True)
(root/'light-presets.json').write_text(json.dumps({'day':a,'evening':b},indent=2))
