from pathlib import Path
import zipfile,hashlib,json,shutil
w=Path(__file__).resolve().parent;o=w.parent;d=o/'editable-source'
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
docs=['README.md','SOURCES.md','sources.json','derivatives.json','sky-sources.json','sky-local-derivative.json','reused-sources.json','baked-proxy-colors.json','raw-bakes.json','patch-validation.json','pbr-import-validation.json','old-import-validation.json','QA.json']
def entries(names):return [(o/n,n) for n in names]
def pack(name,files):
 p=o/name
 with zipfile.ZipFile(p,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
  for src,n in files:z.write(src,n)
 with zipfile.ZipFile(p) as z:assert z.testzip() is None;cnt=len(z.infolist())
 assert p.stat().st_size<=25000000,(name,p.stat().st_size)
 print(name,p.stat().st_size,cnt,sha(p),flush=True)
 return p
glb=pack('PA-61-v2-Slate-Needle-PBR-GLB.zip',entries(['Slate-Needle-PBR-art.glb','README.md','SOURCES.md','QA.json','patch-validation.json','pbr-import-validation.json','review/overview-three-way.jpg','review/detail-three-way.jpg']))
editorfiles=[(d/'Slate-Needle-PBR-editable.blend','Slate-Needle-PBR-editable.blend'),(d/'texture-manifest.json','texture-manifest.json')]+entries(docs)+[(p,'review/'+p.name) for p in sorted((o/'review').glob('*.jpg'))]+[(w/n,'tooling/'+n) for n in ['bake.py','patch.py','render_proxy.py','prepare_editable.py','finish.py']]
editor=pack('PA-61-v2-Slate-Needle-PBR-editable.zip',editorfiles)
tex=pack('PA-61-v2-Slate-Needle-PBR-textures.zip',[(d/'texture-manifest.json','texture-manifest.json')]+entries(['README.md','SOURCES.md'])+[(p,'textures/'+p.name) for p in sorted((d/'textures').iterdir())])
# Real extract of the two editor archives into a different root and compare relative paths bytes.
roundtrip=w/'roundtrip';roundtrip.mkdir(exist_ok=True)
for p in [editor,tex]:
 with zipfile.ZipFile(p) as z:z.extractall(roundtrip)
m=json.loads((roundtrip/'texture-manifest.json').read_text())
assert sha(roundtrip/'Slate-Needle-PBR-editable.blend')==m['editable_relative_blend_sha']
for row in m['images']:assert sha(roundtrip/row['relative_path'])==row['sha256']
print('EDITOR_ZIP_ROUNDTRIP_FILES_MATCH',len(m['images']),flush=True)
