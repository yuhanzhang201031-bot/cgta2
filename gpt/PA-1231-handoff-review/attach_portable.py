"""PA130 optional *visual* material overlay; portable sibling paths, no changes to original data.
Blender 4.3.2. Requires 7 source Blend files in the directions in README.
Example: blender -b --disable-autoexec -P attach_portable.py -- --root <staged paving root>
"""
import argparse,sys,json,hashlib
from pathlib import Path
import bpy
P=Path(__file__).resolve().parent
a=argparse.ArgumentParser();a.add_argument('--root',type=Path,required=True);a.add_argument('--output',type=Path)
a=a.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
root=a.root.resolve()
data=json.loads((P/'dependencies.json').read_text())
def fsha(p):
 with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
for arch in data['archives']:
 for mem,v in arch['members'].items():
  if 'extract_to' in v:assert fsha(root/v['extract_to'])==v['sha256'],str(v['extract_to'])
old=root/'PA-1231-cobble-transition/PA124-StoneEdge-linked.blend'
src=root/'PA-1231-flagstone-mineral/PA130-Mineral-Grain-material-only.blend'
target=a.output.resolve() if a.output else root/'PA137-preview/StoneEdge-Mineral-preview.blend'
assert target.is_relative_to(root) and target.suffix.lower()=='.blend' and not target.exists(), 'New output Blend under staged root only'
target.parent.mkdir(parents=True,exist_ok=True)
bindings=json.loads((P/'bindings.json').read_text())
bpy.ops.wm.open_mainfile(filepath=str(old));s=bpy.context.scene
with bpy.data.libraries.load(str(src),link=True,relative=True) as (f,t):
 names=[b['variant_material'] for b in bindings];assert all(n in f.materials for n in names);t.materials=names
vm={m.name:m for m in t.materials}
for b in bindings:
 ob=s.objects[b['object']];assert ob.data.materials[0].name==b['original_data_material']
 slot=ob.material_slots[0];slot.link='OBJECT';slot.material=vm[b['variant_material']]
# After save_remap, Blender recalculates every direct source path relative to new location.
# All direct source libraries must be relative to old working file before save.
for lib in bpy.data.libraries:
 if lib.parent is None:
  absolute=Path(bpy.path.abspath(lib.filepath)).resolve()
  assert absolute.is_relative_to(root) and absolute.is_file(),lib.filepath
  lib.filepath=bpy.path.relpath(str(absolute))
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(target),compress=True,relative_remap=True)
bpy.ops.wm.open_mainfile(filepath=str(target));s=bpy.context.scene
assert all(l.filepath.startswith('//') for l in bpy.data.libraries if l.parent is None)
for l in bpy.data.libraries:
 if l.parent is None:assert Path(bpy.path.abspath(l.filepath)).is_file(),l.filepath
for b in bindings:
 ob=s.objects[b['object']];assert ob.data.materials[0].name==b['original_data_material']
 assert ob.material_slots[0].link=='OBJECT' and ob.material_slots[0].material.name==b['variant_material']
print('Verified portable relative source paths:',[l.filepath for l in bpy.data.libraries])
print('New preview saved:',target)
