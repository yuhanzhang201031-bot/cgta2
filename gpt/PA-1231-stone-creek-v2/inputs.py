from pathlib import Path
import json,hashlib,zipfile,shutil
R=Path(__file__).resolve().parent;B=R.parent;P=B/'PA-1231-stone-creek';T=B/'PA-1231-treecanopy';G=B/'PA-1231-forestfloor-v2/src';ref=R/'references'
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
assert sha(T/'PA-1231-treecanopy.zip')=='2f0bfb42f2dd901967865ba2e854d51df471e1eaff3e630cee240a35ed8001bc'
assert sha(P/'PA-1231-Stone-Creek-Arch-01-near.zip')=='a37811a6bb301d0eddf339b638cb144bce70a8ceacb8d83e9e7990a9c4432e84'
assert sha(P/'PA-1231-Stone-Creek-Arch-02-far-source.zip')=='4262b60742a6af7f61dbe91032c9e69fd5ea2c8bc275841b021fde6a02c90390'
orig=json.loads((P/'verification.json').read_text())
for k,n in [('near','Creek-Arch-LOD0.glb'),('far','Creek-Arch-LOD1.glb')]:assert sha(P/n)==orig[k]['sha256']
files={}
with zipfile.ZipFile(T/'PA-1231-treecanopy.zip') as z:
    assert z.testzip() is None
    # actual archived PA41 geometry, not in-progress revision.
    for n in ['Maple-LOD0.glb','Maple-LOD1.glb','Maple-LOD2.glb','Pine-LOD0.glb','Pine-LOD1.glb','Pine-LOD2.glb']:
        a=z.read(n);assert a==(T/'pack'/n).read_bytes();files[n]=hashlib.sha256(a).hexdigest()
    for n in ['licenses/来源与修改.md','licenses/author-license-confirmation.json','source-files.json','tiers-authored.json','verification.json','ground-source.json']:
        (ref/('PA41-'+Path(n).name)).write_bytes(z.read(n))
for n,k in [('Diffuse.jpg','Diffuse'),('Rough.jpg','Rough'),('nor_gl.jpg','nor_gl')]:
    d=json.loads((ref/'PA41-ground-source.json').read_text());assert sha(G/n)==d[k]['sha256'];shutil.copyfile(G/n,ref/('forest-'+n));files['Forest '+k]=sha(G/n)
for n in ['来源与检索.md','licenses/PA36-reference.md','sources/selected-MANIFEST.tsv','sources/LICENSE-polyhaven-mirror.txt']:
    shutil.copyfile(P/n,ref/('PA42-'+Path(n).name))
files.update({n:sha(P/n) for n in ['Creek-Arch-editable.blend','Creek-Arch-LOD0.glb','Creek-Arch-LOD1.glb','PA-1231-Stone-Creek-Arch-01-near.zip','PA-1231-Stone-Creek-Arch-02-far-source.zip']})
(R/'input-hashes.json').write_text(json.dumps(files,ensure_ascii=False,indent=2))
print(files)
