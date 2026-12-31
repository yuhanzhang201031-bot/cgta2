"""Validate exact supplied prior archives; optional extract the 7 needed editable Blend members to a NEW sibling root.
No downloads, no arbitrary archive execution, no writes to an existing asset; only named hash-verified members.
"""
from pathlib import Path
import argparse,hashlib,json,zipfile,os
P=Path(__file__).resolve().parent
pa=argparse.ArgumentParser();pa.add_argument('--archives-root',type=Path,required=True);pa.add_argument('--paving-root',type=Path);pa.add_argument('--city-root',type=Path);pa.add_argument('--scope',choices=['all','city','paving'],default='all')
a=pa.parse_args();ar=a.archives_root.resolve()
rows=json.loads((P/'dependencies.json').read_text())['archives']
if a.scope!='all':
 rows=[r for r in rows if any(role.startswith('city ') for role in r['roles'])==(a.scope=='city')]
if a.paving_root and a.scope=='city':raise SystemExit('Paving-root requires paving/all scope.')
if a.city_root and a.scope=='paving':raise SystemExit('City-root requires city/all scope.')
def sha(b):return hashlib.sha256(b).hexdigest()
def fsha(p):
 with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def valid(p,r):
 return p.is_file() and p.stat().st_size==r['bytes'] and fsha(p)==r['archive_sha256']
provided={};dataset=[]
for r in rows:
 p=(ar/r['archive_path'])
 # Flat drop folder is OK for paving extraction; city original scripts require the canonical structure.
 candidates=[p,ar/r['archive_name']]
 p=next((i for i in candidates if valid(i,r)),None)
 if p is None:raise SystemExit('Missing/incorrect archive: '+r['archive_path'])
 print('OK',r['archive_name'])
 with zipfile.ZipFile(p) as z:
  assert z.testzip() is None,r['archive_name']
  for n,v in r['members'].items():
   b=z.read(n);assert len(b)==v['bytes'] and sha(b)==v['sha256'],(r['archive_name'],n)
   if v.get('extract_to'):dataset.append((p,n,v))
 provided[r['archive_path']]=p
if a.paving_root:
 out=a.paving_root.resolve()
 if out==ar or out.exists():raise SystemExit('Choose a NEW directory for paving-root; nothing overwritten.')
 out.mkdir(parents=True)
 for zipfile_path,m,v in dataset:
  dest=out/v['extract_to'];assert dest.resolve().is_relative_to(out)
  dest.parent.mkdir(parents=True,exist_ok=True)
  with zipfile.ZipFile(zipfile_path) as z:
   with z.open(m) as source,dest.open('xb') as dst:
    while True:
     block=source.read(1<<20)
     if not block: break
     dst.write(block)
  assert fsha(dest)==v['sha256']
  print('Extracted:',v['extract_to'])
 print('New paving directory ready; only required Blend members, total bytes',sum(v['bytes']for _,_,v in dataset))
if a.city_root:
 out=a.city_root.resolve()
 if out==ar or out.exists():raise SystemExit('Choose a NEW directory for city-root; nothing overwritten.')
 out.mkdir(parents=True)
 # Place original archives under the older build scripts' expected relative names.
 # Hard links preserve bytes without copying extra archives and are read-only inputs to the old scripts.
 # Both links share source content: never edit these ZIP files in-place.
 for r in rows:
  if not any(role.startswith('city ') for role in r['roles']):continue
  src=provided[r['archive_path']];dest=out/r['archive_path'];assert dest.resolve().is_relative_to(out)
  dest.parent.mkdir(parents=True,exist_ok=True)
  try:os.link(src,dest)
  except OSError as e:raise SystemExit('Cannot hardlink on this drive; preserve original ZIPs and create the listed archive paths manually. '+str(e))
  assert fsha(dest)==r['archive_sha256'] and os.path.samefile(src,dest)
  if 'city template' in r['roles']:
   # Only two previously validated top-level art templates contain scripts needed by the user.
   # Extract named ordinary files; no arbitrary ZIP traversal or code execution.
   with zipfile.ZipFile(src) as z:
    for n in z.namelist():
     if n.endswith('/'):continue
     q=dest.parent/n
     assert q.resolve().is_relative_to(dest.parent.resolve()) and not q.exists()
     q.parent.mkdir(parents=True,exist_ok=True)
     q.write_bytes(z.read(n))
  print('Read-only input hardlinked:',r['archive_path'])
 print('City template folders prepared; run scripts as directed in README.')
print('Exact archive SHA/CRC and selected members verified:',len(rows),sum(len(x['members'])for x in rows))
