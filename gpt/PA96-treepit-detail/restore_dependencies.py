"""Restore exact embedded derivatives/source texture bytes into the small source dependency folders."""
import bpy,hashlib,os,json
from pathlib import Path
r=Path.cwd();m=json.loads((r/'pack/inputs.json').read_text());f=r/'pack/PA96-TreePit-editable.blend';root=Path(os.environ.get('PA96_RESTORE_ROOT',str(r/'dependencies')))
bpy.ops.wm.open_mainfile(filepath=str(f));stage={}
for im in bpy.data.images:
 if im.packed_file:
  raw=bytes(im.packed_file.data);stage[hashlib.sha256(raw).hexdigest()]=raw
res=[]
for a,v in m['materials'].items():
 for path,ref in v.get('adapted_files',v.get('files',{})).items():
  p=root/path
  if p.is_file():
   assert p.stat().st_size==ref['bytes']and hashlib.sha256(p.read_bytes()).hexdigest()==ref['sha256'],path
   continue
  raw=stage.get(ref['sha256'])
  assert raw is not None,(path,'Missing source geometry or original texture. Restore the small raw dependency from the ZIP.')
  assert len(raw)==ref['bytes'];p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(raw);res.append(path)
print('Restored',len(res),'exact embedded textures by SHA:',res)
