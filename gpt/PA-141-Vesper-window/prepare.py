from pathlib import Path
import json,hashlib,zipfile,sys
P=Path(__file__).resolve().parent;d=json.load(open(P/'dependency.json'));sha=lambda b:hashlib.sha256(b).hexdigest()
src=Path(sys.argv[1]) if len(sys.argv)>1 else P.parent/d['archive'];assert src.stat().st_size==d['bytes'] and sha(src.read_bytes())==d['sha256']
for folder in ['work','renders','emission']:(P/folder).mkdir(exist_ok=True)
with zipfile.ZipFile(src) as z:
 assert z.testzip() is None
 for x in d['members']:
  if x['member'] in ['Vesper-editable.blend','models/Vesper-near.glb','models/Vesper-far.glb']:
   b=z.read(x['member']);assert sha(b)==x['sha256'];(P/'work'/Path(x['member']).name).write_bytes(b)
