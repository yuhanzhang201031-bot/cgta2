from pathlib import Path
import struct,json,hashlib
R=Path(__file__).resolve().parent
for p in sorted((R/'models').glob('*.glb')):
 b=p.read_bytes();n,t=struct.unpack_from('<I4s',b,12);assert t==b'JSON';g=json.loads(b[20:20+n]);BIN=b[20+n:];assert BIN[4:8]==b'BIN\x00'
 artist='Asia 3D Assets by PandhuWibowo';lic='https://creativecommons.org/licenses/by/4.0/';id='city_bus' if 'Harbor' in p.name else 'angkot'
 if 'LOD0' in p.name or id=='angkot':src=f'https://github.com/PandhuWibowo/asia-3d-assets/releases/download/hero/{id}_hero_1k.glb'
 else:src=f'https://github.com/PandhuWibowo/asia-3d-assets/blob/419f32d33dd282a3089bdccfa6903048d2441571/assets/vehicles/{id}/{id}_lod1.glb'
 change='Static artwork only; neutral unbranded livery/blank plate, normalized visible tire base. '+('Distant simplification from same 1K hero silhouette.' if id=='angkot' and 'LOD1' in p.name else 'Author mesh retained.')
 g['asset']['copyright']=artist+'; '+lic;g['asset']['extras']={'attribution':artist,'license':lic,'source':src,'modifications':change,'staticArtOnly':True}
 j=json.dumps(g,ensure_ascii=False,separators=(',',':')).encode();j+=b' '*((-len(j))%4)
 out=struct.pack('<4sII',b'glTF',2,20+len(j)+len(BIN))+struct.pack('<I4s',len(j),b'JSON')+j+BIN
 p.write_bytes(out);assert p.read_bytes()[20+len(j):]==BIN
 print(p.name,p.stat().st_size,hashlib.sha256(out).hexdigest())
