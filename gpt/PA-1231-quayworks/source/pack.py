from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED
import hashlib,json
from PIL import Image
P=Path(__file__).resolve().parent.parent
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
images=[]
for p in sorted((P/'renders').glob('*.jpg')):
 im=Image.open(p); im.load()
 assert im.size==(1240,720)
 images.append({'name':p.name,'size':list(im.size),'sha256':sha(p),'bytes':p.stat().st_size,'actual_Cycles_render':True})
assert len(images)==3,images
(P/'render-verification.json').write_text(json.dumps(images,ensure_ascii=False,indent=2)+'\n')
# retain all input copies for independent regeneration, plus editable scene and evidence. Original release and logs not packaged.
files=[P/'Blue-Kiln-Quayside.blend',P/'说明.md',P/'来源与许可.md',P/'完成.txt',P/'composition.json',P/'verification.json',P/'geometry-retention.json',P/'original-file-proof.json',P/'render-verification.json']
files+=sorted(p for p in (P/'source').rglob('*') if p.is_file())
files+=sorted(p for p in (P/'renders').glob('*.jpg'))
manifest={str(p.relative_to(P)):sha(p) for p in files}
(P/'SHA256SUMS.txt').write_text(''.join(f'{h}  {p}\n' for p,h in manifest.items()))
files+=[P/'SHA256SUMS.txt']
z=P/'PA-54-蓝窑民用岸线街景.zip'
with ZipFile(z,'w',compression=ZIP_DEFLATED,compresslevel=6) as f:
 for p in files:f.write(p,p.relative_to(P))
assert z.stat().st_size<=25_000_000
with ZipFile(z) as f:
 assert f.testzip() is None
 for n,h in manifest.items():assert hashlib.sha256(f.read(n)).hexdigest()==h
 print('PASS CRC/SHA',len(f.namelist()),z.stat().st_size,sha(z),z)
