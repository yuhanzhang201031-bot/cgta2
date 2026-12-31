from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED
import hashlib
P=Path(__file__).resolve().parent.parent
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
files=[P/'Blue-Kiln-Quayside-MidFar.blend',P/'说明.md',P/'来源与许可.md',P/'完成.txt',P/'reduction.json',P/'verification.json',P/'render-comparison.json',P/'实渲前后对照.jpg']
files+=sorted((P/'renders').glob('*.jpg'))
files+=sorted(p for p in (P/'source/credits').rglob('*') if p.is_file())
files += [P/'source'/n for n in ['reduce.py','retain-unused.py','verify.py','compare.py','pack.py']]
man={str(p.relative_to(P)):sha(p) for p in files}
(P/'SHA256SUMS.txt').write_text(''.join(f'{h}  {n}\n' for n,h in man.items()));files.append(P/'SHA256SUMS.txt')
zip=P/'PA-63-蓝窑岸线中远档试验.zip'
with ZipFile(zip,'w',compression=ZIP_DEFLATED,compresslevel=6) as z:
 for p in files:z.write(p,p.relative_to(P))
assert zip.stat().st_size<25_000_000
with ZipFile(zip) as z:
 assert z.testzip() is None
 for n,h in man.items():assert hashlib.sha256(z.read(n)).hexdigest()==h
 print('PASS',len(z.namelist()),zip.stat().st_size,sha(zip),zip)
