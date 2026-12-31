"""Add credits at the GLB asset level without altering model BIN bytes."""
from pathlib import Path
import struct,json,hashlib
R=Path(__file__).resolve().parent
for p in sorted(R.glob('Creek-v2-LOD*.glb')):
 b=p.read_bytes();n,typ=struct.unpack_from('<I4s',b,12);assert typ==b'JSON';g=json.loads(b[20:20+n]);BIN=b[20+n:]
 assert BIN[:4] and BIN[4:8]==b'BIN\x00'
 oldHash=hashlib.sha256(BIN).hexdigest()
 g['asset']['copyright']='Maple and pine tree components by LOLIPOP (@lolipop_1707), CC BY 4.0; Forest Leaves 02 by Rob Tuytel, CC0; Seaside Rock by Dimitrios Savva, CC0; Square Cobblestone by Sơn Nguyễn, CC0.'
 g['asset']['extras']={'artOnly':True,'treeLicense':'https://creativecommons.org/licenses/by/4.0/','treeArtist':'https://sketchfab.com/lolipop_1707','treeSourceCommit':'https://github.com/milnet01/Vestige/tree/8eb6f5deb43ef94384571f6e690d36f7ee43c0e2/assets/models/nature/gameready','treeModifications':'PA41 adapted LOD/pivot/alpha/texture; PA42-v2 placement, scale and rotation only','photoSources':['https://polyhaven.com/a/forest_leaves_02','https://polyhaven.com/a/seaside_rock','https://polyhaven.com/a/square_cobblestone'],'photoLicense':'https://creativecommons.org/publicdomain/zero/1.0/'}
 j=json.dumps(g,ensure_ascii=False,separators=(',',':')).encode();j+=b' '*((-len(j))%4)
 out=struct.pack('<4sII',b'glTF',2,20+len(j)+len(BIN))+struct.pack('<I4s',len(j),b'JSON')+j+BIN;p.write_bytes(out)
 assert hashlib.sha256(p.read_bytes()[20+len(j):]).hexdigest()==oldHash
 print(p.name,len(out),'BIN unchanged',oldHash)
