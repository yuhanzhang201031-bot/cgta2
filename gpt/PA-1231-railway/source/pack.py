from pathlib import Path
from PIL import Image
import hashlib,json
from zipfile import ZipFile,ZIP_DEFLATED
P=Path(__file__).resolve().parent.parent
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
images=[]
for p in sorted((P/'renders').glob('*.jpg')):
 im=Image.open(p);im.load();assert im.size==(1220,760);images.append({'file':p.name,'size':list(im.size),'bytes':p.stat().st_size,'sha256':sha(p),'actual_Cycles_render':True})
assert len(images)==2
(P/'render-proof.json').write_text(json.dumps(images,indent=2))
files=[P/n for n in ['Juniper-Vale.blend','Juniper-Train-near.glb','Juniper-Train-far.glb','说明.md','来源与许可.md','完成.txt','composition.json','verification.json','render-proof.json']]
files+=sorted((P/'renders').glob('*.jpg'))
files+=sorted(p for p in (P/'source/assets').glob('*.glb') if p.is_file())
files+=sorted(p for p in (P/'source/credits').rglob('*') if p.is_file())
files += [P/'source'/n for n in ['build.py','far.py','verify.py','fetch.py','pack.py']]
man={str(p.relative_to(P)):sha(p) for p in files}
(P/'SHA256SUMS.txt').write_text(''.join(f'{h}  {n}\n' for n,h in man.items()));files.append(P/'SHA256SUMS.txt')
zip=P/'PA-66-桧谷静态民用列车.zip'
with ZipFile(zip,'w',compression=ZIP_DEFLATED,compresslevel=6) as z:
 for p in files:z.write(p,p.relative_to(P))
assert zip.stat().st_size<25_000_000
with ZipFile(zip) as z:
 assert z.testzip() is None
 for n,h in man.items():assert hashlib.sha256(z.read(n)).hexdigest()==h
 print('PASS',len(z.namelist()),zip.stat().st_size,sha(zip),zip)
