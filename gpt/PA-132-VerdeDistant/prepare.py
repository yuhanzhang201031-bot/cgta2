from pathlib import Path
import zipfile,hashlib,json,sys
P=Path(__file__).resolve().parent
p=Path(sys.argv[1]) if len(sys.argv)>1 else P.parent/'PA-122-VerdeCorner/PA122-青折角L形混合用途楼.zip'
expected='95be38209e18d26ae0070170b1b9498b6cd64276d7b0047e385405cc17af1848'
assert hashlib.sha256(p.read_bytes()).hexdigest()==expected and p.stat().st_size==13017343
for folder in ['work','renders','emission']:(P/folder).mkdir(exist_ok=True)
with zipfile.ZipFile(p) as z:
 assert z.testzip() is None
 for n,digest in [('VerdeCorner-Far.blend','b32cd0635a9f4b27193d12c5c2e95e33cc8a2dabc6c2be0f99a9969f50450ae7'),('VerdeCorner-Far.glb','2f09a565ba5e6d358429f0daaca895285d90fb5e91bf5f61f1560aff98aa6d2b')]:
  b=z.read(n);assert hashlib.sha256(b).hexdigest()==digest
  (P/'work'/n).write_bytes(b)
