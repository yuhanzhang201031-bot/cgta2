from pathlib import Path
import json,struct,hashlib
R=Path(__file__).resolve().parent
for p in sorted((R/'models').glob('*.glb')):
 b=p.read_bytes();n,t=struct.unpack_from('<I4s',b,12);assert t==b'JSON';g=json.loads(b[20:20+n]);B=b[20+n:];assert B[4:8]==b'BIN\x00'
 g['asset']['copyright']='CC0 source modules: Heartbeat Observatory / Jaron Bragg; bench: Kayque Rotondo and Claudia Dias Roxinol. Original assembly and art: PA85.'
 g['asset']['extras']={'staticArtOnly':True,'fictional':'Ordinary passenger waiting-hall facade, not real building or transport layout','source_modules':['https://github.com/JaronKBragg7337/asset-pack-ue-threejs-blender-unity/tree/ad01d0606fc292267ef2d997b07b6e594caf0ca0/exports/GLTF','https://github.com/kayquer/kit-cidade-lowpoly/blob/7936e2e069c0dee5804eff67b023a3f982af415d/models/mobiliario/banco_praca.glb'],'source_license':'https://creativecommons.org/publicdomain/zero/1.0/','modifications':'Imported doorframe, pillars, beam, flat roof, and benches re-proportioned/recolored. New fictional enclosed glazing, paving, canopy, visual detailing and original sign artwork. No navigation or animation.'}
 J=json.dumps(g,ensure_ascii=False,separators=(',',':')).encode();J+=b' '*((-len(J))%4);out=struct.pack('<4sII',b'glTF',2,20+len(J)+len(B))+struct.pack('<I4s',len(J),b'JSON')+J+B;p.write_bytes(out);assert p.read_bytes()[20+len(J):]==B;print(p.name,len(out),hashlib.sha256(out).hexdigest())
