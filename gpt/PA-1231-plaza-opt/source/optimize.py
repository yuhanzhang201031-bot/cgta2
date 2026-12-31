"""PA45: standalone static civilian scene consolidation. Never overwrite the PA40 input."""
from pathlib import Path
import bpy,hashlib,sys,json,math,collections,numpy as np
root=Path(__file__).resolve().parent.parent
source=root.parent/'PA-1231-plaza-composition/Amber-Court.blend'
if '--' in sys.argv:source=Path(sys.argv[sys.argv.index('--')+1]).resolve()
out=root/'Amber-Court-optimized.blend';expected='caa301b21838aca93fcc8f432f72072ba544b9b3646a761e367366aee4d461bc'
assert hashlib.sha256(source.read_bytes()).hexdigest()==expected and source.resolve()!=out.resolve()
bpy.ops.wm.open_mainfile(filepath=str(source));s=bpy.context.scene;s.frame_set(1)
# Only visible static mesh objects with equal transform, flags, material, and identical static collection use.
def zone(o):
 c=o.users_collection[0].name
 if c.startswith('Veil Basin'):
  # keep water/surface, falling ribbons, sculpture, paving and bench uses distinct.
  return o.name.split(' | ')[0] if ' | ' in o.name else 'veil-general'
 if 'Creek Garden' in c:
  # distinguish the stationary foliage/branches from soil and gravel.
  n=o.name
  if '__limbs' in n or '__wood' in n:return 'woody vegetation'
  elif '__twig_sprays' in n or '__sprays' in n:return 'leaves'
  elif '__arching_blades' in n or '__seedheads' in n:return 'low plants'
  return 'ground covering'
 return 'stationary architectural or ground decoration'
def key(o):
 if o.type!='MESH' or len(o.users_collection)!=1 or o.animation_data or o.constraints or o.modifiers or o.data.shape_keys:return None
 if o.hide_render or o.hide_viewport or not o.visible_get():return None
 if len(o.data.materials)!=1 or not o.data.materials[0]:return None
 # Decline merge when any render flags, UV-layer configuration, parent, world transform, or object-space use differ.
 flags=tuple(getattr(o,k,None) for k in ['visible_camera','visible_diffuse','visible_glossy','visible_transmission','visible_volume_scatter','visible_shadow','is_holdout','is_shadow_catcher','display_type','show_transparent','hide_render','hide_viewport'])
 uvconfig=tuple(uv.name for uv in o.data.uv_layers)
 att=tuple(sorted((a.name,a.domain,a.data_type) for a in o.data.attributes if a.name not in ['position','.edge_verts','.corner_vert','.corner_edge']))
 if o.data.has_custom_normals:custom=True
 else:custom=False
 col=o.users_collection[0]
 return (col.name,zone(o),o.parent.name if o.parent else None,o.data.materials[0].name,tuple(round(a,7) for v in o.matrix_world for a in v),flags,uvconfig,att,custom)
groups=collections.defaultdict(list)
for o in s.objects:
 k=key(o)
 if k:groups[k].append(o)
entries=[]
for k,objects in sorted(groups.items(),key=lambda p:str(p[0])):
 if len(objects)<2:continue
 objects.sort(key=lambda o:o.name)
 before_names=[o.name for o in objects]
 pre=sum(len(o.data.polygons) for o in objects)
 bpy.ops.object.select_all(action='DESELECT')
 for o in objects:o.select_set(True)
 target=objects[0];bpy.context.view_layer.objects.active=target;bpy.ops.object.join()
 merged=bpy.context.object
 assert len(merged.data.polygons)==pre and len(merged.data.materials)==1
 merged.name='Static batch | '+str(k[1])+' | '+str(k[3])
 merged['PA45_source_objects']=' | '.join(before_names)
 entries.append({'collection':k[0],'zone':k[1],'material':k[3],'source_objects':before_names,'result':merged.name,'polygons':pre})
# All original assembly transforms, individual lighting states and raw images remain as in PA40.
(root/'merge-groups.json').write_text(json.dumps(entries,indent=2,ensure_ascii=False))
bpy.context.preferences.filepaths.save_version=0;bpy.ops.file.pack_all();s.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=str(out),compress=True)
assert hashlib.sha256(source.read_bytes()).hexdigest()==expected
