from pathlib import Path
import zipfile,hashlib,json
w=Path(__file__).resolve().parent;o=w.parent
q=json.loads((o/'QA.json').read_text());sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
assert q['horizon_wash_camera_only_gate'] and sha(o/'Northglass-Cape-sea-polish.blend')==q['new_candidate_sha256']
names=['Northglass-Cape-sea-polish.blend','README.md','SOURCES.md','sources.json','sky-sources.json','water-texture-proof.json','QA.json','day-before.jpg','day-final.jpg','overcast-before.jpg','overcast-final.jpg','comparison.jpg','day-detail-comparison.jpg','overcast-detail-comparison.jpg']
p=o/'PA-79-Northglass-Cape-sea-polish.zip'
with zipfile.ZipFile(p,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
 for n in names:z.write(o/n,n)
 for n in ['refine_art_maps.py','revise.py','gate.py','render_gated.py','verify.py']:z.write(w/n,'original-art-method/'+n)
with zipfile.ZipFile(p) as z:assert z.testzip() is None;cnt=len(z.infolist())
assert p.stat().st_size<=25000000
print(p.name,p.stat().st_size,cnt,sha(p),flush=True)
