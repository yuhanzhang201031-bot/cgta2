"""Recover only the known PA77 editable base from its user-approved previous candidate, not a game.
Supply --archive path to PA77-CreeksidePathEdge.zip. Existing different files are never overwritten.
"""
import argparse,hashlib,json
from pathlib import Path
from zipfile import ZipFile
p=argparse.ArgumentParser();p.add_argument('--archive',required=True);p.add_argument('--destination',default='rebuild-base');args=p.parse_args();r=Path.cwd();meta=json.loads((r/'sources-and-dependencies.json').read_text());sha=lambda b:hashlib.sha256(b).hexdigest();a=Path(args.archive);assert sha(a.read_bytes())==meta['PA77_original']['archive_sha256']
d=r/args.destination;d.mkdir(exist_ok=True)
with ZipFile(a)as z:
 targets={'CreeksidePathEdge-editable.blend':meta['PA77_original']['base_blend_sha256'],'CreeksidePathEdge.glb':meta['PA77_original']['base_glb_sha256'],'sources-and-dependencies.json':meta['PA77_original']['sources_and_dependencies_sha256'],'01-near-path-edge.jpg':meta['PA77_original']['actual_before_images']['01-near-path-edge.jpg'],'02-medium-path-edge.jpg':meta['PA77_original']['actual_before_images']['02-medium-path-edge.jpg']}
 for n in ['composition-parameters.json','transition-mask.png','verification.json']:targets[n]=None
 for n,h in targets.items():
  b=z.read(n);actual=sha(b)
  if h:assert actual==h
  out=d/n
  if out.exists() and sha(out.read_bytes())!=actual:raise RuntimeError('different existing file: '+str(out))
  out.write_bytes(b)
for n,v in meta['adapted_source_files'].items():assert sha((r/'dependencies'/n).read_bytes())==v['sha256']
print('Recovered authorized PA77 base files and verified all bundled adapted plant source hashes.')
