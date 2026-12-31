#!/usr/bin/env python3
"""Recover and verify exact original PNGs from a standalone artist GLB without any network."""
import struct,json,hashlib,sys
from pathlib import Path
base=Path(__file__).resolve().parent
m=json.loads((base/'source-files-and-exact-pack.json').read_text())
out=Path(sys.argv[1]) if len(sys.argv)>1 else base/'recovered-original'
out.mkdir(parents=True,exist_ok=True)
h=lambda b:hashlib.sha256(b).hexdigest()
def check(n,b):
 v=m['source_files'][n]
 assert len(b)==v['bytes'] and h(b)==v['sha256'] and hashlib.sha1(f'blob {len(b)}\0'.encode()+b).hexdigest()==v['git_blob_sha1'],n
 (out/n).write_bytes(b)
for lod in (0,2):
 for suffix in ('.gltf','.bin'):
  n=f'fir_christmas_tree_2_lod{lod}{suffix}';check(n,(base/'source-proof'/n).read_bytes())
p=base/'PA123-Fir-LOD0.glb';b=p.read_bytes();assert h(b)==m['author_Lod_outputs']['0']['sha256'];jl=struct.unpack_from('<I',b,12)[0];j=json.loads(b[20:20+jl]);rest=b[28+jl:]
for im in j['images']:
 q=j['bufferViews'][im['bufferView']];bb=rest[q['byteOffset']:q['byteOffset']+q['byteLength']];name=next(v['file']for v in m['author_Lod_outputs']['0']['material_images_original_bytes_exact'] if v['name']==im['name']);check(name,bb)
assert len([x for x in out.iterdir()if x.name in m['source_files']])==10
print('10 exact upstream files verified: byte counts, SHA256, Git blob SHA1')
