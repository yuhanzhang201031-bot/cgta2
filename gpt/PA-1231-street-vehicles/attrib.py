from pathlib import Path
import struct,json,hashlib
R=Path(__file__).resolve().parent
for p in sorted((R/'models').glob('*.glb')):
 b=p.read_bytes();n,t=struct.unpack_from('<I4s',b,12);assert t==b'JSON';g=json.loads(b[20:20+n]);BIN=b[20+n:];assert BIN[4:8]==b'BIN\x00'
 if p.name.startswith('Decorative'):
  artist='Kayque Rotondo, Cláudia Dias Roxinol';license='https://creativecommons.org/publicdomain/zero/1.0/';source='https://github.com/kayquer/kit-cidade-lowpoly/blob/7936e2e069c0dee5804eff67b023a3f982af415d/models/mobiliario/bicicletario.glb';change='Static decorative rack, removed placeholder bike silhouettes; retained real rack, scaled and recolored.'
 else:
  artist='Asia 3D Assets by PandhuWibowo';license='https://creativecommons.org/licenses/by/4.0/';id='electric_suv' if p.name.startswith('Willow') else 'luxury_mpv' if p.name.startswith('Mica') else 'downhill_bike';suff='_lod2' if 'LOD1' in p.name else '';source=f'https://github.com/PandhuWibowo/asia-3d-assets/blob/419f32d33dd282a3089bdccfa6903048d2441571/assets/vehicles/{id}/{id}{suff}.glb';change='Static art exterior only; ground-centered, material appearance adapted, placeholder plate characters omitted, no driving or animation; original author source LOD2 relabeled local LOD1.'
 g['asset']['copyright']=artist+'; '+license
 g['asset']['extras']={'attribution':artist,'license':license,'source':source,'modifications':change,'staticArtOnly':True}
 j=json.dumps(g,ensure_ascii=False,separators=(',',':')).encode();j+=b' '*((-len(j))%4);out=struct.pack('<4sII',b'glTF',2,20+len(j)+len(BIN))+struct.pack('<I4s',len(j),b'JSON')+j+BIN
 p.write_bytes(out);assert p.read_bytes()[20+len(j):]==BIN
 print(p.name,p.stat().st_size,hashlib.sha256(out).hexdigest())
