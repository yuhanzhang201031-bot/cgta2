from pathlib import Path
import hashlib,json,shutil,os
import numpy as np
from PIL import Image
r=Path.cwd();p=r.parent;pack=r/'pack';inp=r/'dependencies';old=p/'PA-1231-understory';inp.mkdir(exist_ok=True)
def sha(q):return hashlib.sha256(q.read_bytes()).hexdigest()
def rec(q):return {'bytes':q.stat().st_size,'sha256':sha(q)}
sources=json.loads((old/'pack/sources.json').read_text());alpha=json.loads((old/'pack/alpha-conversion.json').read_text());groundrec=json.loads((old/'pack/ground-reuse.json').read_text());floor=json.loads((p/'PA-1231-forestfloor-v2/pack/sources.json').read_text())
materials={}
for a in ['grass_medium_01','shrub_sorrel_01']:
 src=old/'adapted'/a;raw=old/'src'/a
 # Original licensed raw upstream files retain their verified hashes; adapted same-source blobs and alpha images are copied.
 for k,ref in sources[a]['files'].items():
  f=raw/k
  assert f.is_file() and sha(f)==ref['sha256'],(a,k)
 dest=inp/a;dest.mkdir(exist_ok=True)
 for f in src.rglob('*'):
  if not f.is_file():continue
  rel=f.relative_to(src);g=dest/rel;g.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(f,g)
  assert sha(g)==sha(f)
  if str(Path(a)/rel) in alpha:assert sha(f)==alpha[str(Path(a)/rel)]['sha256']
 materials[a]={'upstream':sources[a],'adapted_files':{str(f.relative_to(inp)):rec(f)for f in dest.rglob('*')if f.is_file()}}
d=inp/'forest_leaves_02';d.mkdir(exist_ok=True)
for k in ['Diffuse','Rough','nor_gl']:
 f=old/'src/ground'/(k+'.jpg');assert sha(f)==groundrec[f.name]['sha256']==floor[k]['sha256'];shutil.copy2(f,d/f.name)
# derived color only: restrained dark damp tree-pit leaf litter, no scale repetition, no fabricated texture noise.
a=np.asarray(Image.open(d/'Diffuse.jpg').convert('RGB'),dtype=np.float32)/255
a=np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4);l=a@np.array([.2126,.7152,.0722],np.float32);a=(a*.89+l[...,None]*.11)*.72
a=np.where(a<=.0031308,12.92*a,1.055*np.maximum(a,0)**(1/2.4)-.055)
Image.fromarray(np.uint8(np.rint(np.clip(a,0,1)*255))).save(d/'treepit-diffuse-wet.jpg',quality=94,subsampling=0)
materials['forest_leaves_02']={'source_url':'https://polyhaven.com/a/forest_leaves_02','author':'Rob Tuytel','license':'CC0-1.0','source':{k:floor[k]for k in ['Diffuse','Rough','nor_gl']},'files':{str(f.relative_to(inp)):rec(f)for f in d.iterdir()if f.is_file()},'derivative':'Original 1024x1024 source albedo converted sRGB→linear, 11% luma desaturation, 0.72 fixed linear multiplier for damp display, then original orientation and pixel dimensions; normal/roughness byte exact.'}
base=p/'PA-1231-wetstreet-v2'
sourcefiles=[base/'Rainline-Row-v2.blend',base/'PA-47-v2-雨线街远端背景修订.zip',old/'PA-1231-understory.zip',p/'PA-1231-forestfloor-v2/PA-1231-forestfloor-v2.zip',p/'PA56-creekgarden-lod/PA56-CreekGarden-LOD-v2.zip']
# Original forest floor filename verified by listing if differing.
for i,f in enumerate(sourcefiles):
 if not f.exists():
  matches=list(f.parent.glob('*.zip'));assert len(matches)==1;sourcefiles[i]=matches[0]
assert sha(sourcefiles[0])=='310d9171fc25fe42e09fb73b8e31adc25a49392dee7d9218e694e54c1e2d89c4'
manifest={'scope':'PA47 v2 one existing west tree pit, display only','previous_sources':{str(x.relative_to(p)):rec(x)for x in sourcefiles},'materials':materials,'existing_tree':'Original PA47 Maple derived from LOLIPOP CC BY 4.0; existing tree unchanged, not an additional tree model','no_new_downloads':True}
(pack/'inputs.json').write_text(json.dumps(manifest,indent=2))
print('Verified and prepared all adapted sources and original author ground texture:',sum(f.stat().st_size for f in inp.rglob('*')if f.is_file()))
