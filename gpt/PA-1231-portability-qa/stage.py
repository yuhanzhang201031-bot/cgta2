import pathlib,zipfile,hashlib,json,argparse
P=pathlib.Path(__file__).resolve().parent
def sha(b):return hashlib.sha256(b).hexdigest()
def fsha(p):
 with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
ap=argparse.ArgumentParser();ap.add_argument('--archives-root',required=True,type=pathlib.Path);ap.add_argument('--stage',required=True,type=pathlib.Path);ap.add_argument('--scope',choices=['harbor','patches','all'],default='all');a=ap.parse_args()
R=a.archives_root.resolve();D=a.stage.resolve();assert not D.exists()
entries=json.loads((P/'dependencies.json').read_text())['archives']
chosen=[e for e in entries if a.scope=='all' or e['scope']==a.scope]
paths=[]
for e in chosen:
 candidates=[R/e['archive_path'],R/pathlib.Path(e['archive_path']).name]
 src=next((p for p in candidates if p.is_file() and fsha(p)==e['archive_sha256']),None);assert src,e['archive_path']
 with zipfile.ZipFile(src) as f:
  assert f.testzip() is None
  for row in e['members']:
   b=f.read(row['member']);assert sha(b)==row['sha256'] and len(b)==row['bytes']
   assert (D/row['dest']).resolve().is_relative_to(D)
   paths.append((src,row))
D.mkdir(parents=True)
for src,row in paths:
 t=D/row['dest'];t.parent.mkdir(parents=True,exist_ok=True)
 with zipfile.ZipFile(src) as f,t.open('xb') as o:o.write(f.read(row['member']))
 assert fsha(t)==row['sha256']
print('Original archives and named members verified and extracted only:',len(chosen),len(paths),sum(r['bytes'] for _,r in paths))
