import bpy,hashlib,json,re
from pathlib import Path
w=Path(__file__).resolve().parent;o=w.parent
packed=o/'Slate-Needle-PBR-editable.blend';d=o/'editable-source';d.mkdir(exist_ok=True);td=d/'textures';td.mkdir(exist_ok=True)
proof=json.loads((o/'pbr-import-validation.json').read_text());sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
assert sha(packed)==proof['editable_blend_sha']
bpy.ops.wm.open_mainfile(filepath=str(packed));s=bpy.context.scene
rows=[]
for ix,im in enumerate(sorted([im for im in bpy.data.images if im.type=='IMAGE'],key=lambda im:im.name)):
 assert im.packed_file and min(im.size)>0
 blob=bytes(im.packed_file.data)
 ext='.png' if blob.startswith(b'\x89PNG') else '.jpg' if blob.startswith(b'\xff\xd8') else '.hdr' if blob.startswith(b'#?') else None
 assert ext, im.name
 safe=re.sub(r'[^A-Za-z0-9_-]+','-',im.name).strip('-')[:70];name=f'{ix:02d}-{safe}{ext}';p=td/name;p.write_bytes(blob)
 rows.append({'image':im.name,'relative_path':'textures/'+name,'sha256':sha(p),'bytes':p.stat().st_size,'color_space':im.colorspace_settings.name,'size_px':list(im.size)})
 im.unpack(method='REMOVE');im.filepath='//textures/'+name;im.filepath_raw='//textures/'+name
 assert not im.packed_file
# Do not retain absolute old import paths. Reopen in clean relative source bundle.
s.render.filepath='//renders/'
filepath=d/'Slate-Needle-PBR-editable.blend';bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(filepath),compress=True,relative_remap=False)
manifest={'original_fully_packed_local_blend_sha':sha(packed),'editable_relative_blend_sha':sha(filepath),'images':rows,'required_paths':'Extract source and texture ZIPs into the same folder; edit the .blend directly or use GLB standalone.'}
(d/'texture-manifest.json').write_text(json.dumps(manifest,indent=2,ensure_ascii=False))
bpy.ops.wm.open_mainfile(filepath=str(filepath));s=bpy.context.scene
obs=[ob for ob in s.objects if ob.type=='MESH'];assert len(obs)==65
for im in bpy.data.images:
 if im.type!='IMAGE':continue
 r=next(x for x in rows if x['image']==im.name);p=Path(bpy.path.abspath(im.filepath))
 assert p.exists() and sha(p)==r['sha256'] and list(im.size)==r['size_px'] and im.colorspace_settings.name==r['color_space']
 assert not im.packed_file
assert len([im for im in bpy.data.images if im.type=='IMAGE'])==len(rows)
print('RELATIVE_SOURCE_REOPENED',filepath.stat().st_size,len(rows),sum(r['bytes'] for r in rows),sha(filepath),flush=True)
