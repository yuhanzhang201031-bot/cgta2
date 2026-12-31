from pathlib import Path
import json,hashlib,ast,subprocess,shutil
base=Path(__file__).resolve().parents[2]
m=json.loads((Path(__file__).parent/'source-manifest.json').read_text(encoding='utf8'))
for r in m['files']:
 p=base/r['path'];d=p.read_bytes()
 assert len(d)==r['bytes'] and hashlib.sha256(d).hexdigest()==r['sha256'],r['path']
 if p.suffix=='.py':ast.parse(d.decode('utf8'))
 elif p.suffix=='.json':json.loads(d)
 elif p.suffix in ('.js','.cjs','.mjs') and shutil.which('node'):subprocess.run(['node','--check',str(p)],check=True,stdout=subprocess.DEVNULL)
print('PASS',len(m['files']),'checksums and static syntax, no art execution')
