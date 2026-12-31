"""Optional offline regeneration of the two CC0 tree tables. No network or package imports."""
from pathlib import Path
from struct import unpack_from
from hashlib import sha256
import json, sys

sources = [
    ('araucaria','parana_pine_araucaria','2ab865d2b80e24401408b2947a7ab4f33cf17a6c1083a572dfa19b8870e2b8c6',20),
    ('cecropia','cecropia_tree','8cf6b9a463f134863b23dd36cde742b56088065cca10afd35890209f1cd1485d',112),
]
def parse(path,digest,cluster):
    data=path.read_bytes()
    assert sha256(data).hexdigest()==digest
    stop=20+unpack_from('<I',data,12)[0]
    doc=json.loads(data[20:stop])
    attrs=doc['meshes'][0]['primitives'][0]['attributes']
    def vectors(which):
        acc=doc['accessors'][attrs[which]]
        view=doc['bufferViews'][acc['bufferView']]
        assert acc['componentType']==5126 and view['byteStride']==12
        return [unpack_from('<3f',data,stop+8+view['byteOffset']+12*i) for i in range(acc['count'])]
    positions=vectors('POSITION')
    colors=vectors('COLOR_0')
    points={}
    vertices=[]
    indices=[[],[]]
    for i in range(0,len(positions),3):
        color=colors[i]
        group=indices[int(color[1]>color[0])]
        for v in positions[i:i+3]:
            key=tuple(round(k,5) for k in v)
            if key not in points:
                points[key]=len(points)
                vertices.extend(key)
            group.append(points[key])
        group.extend(round(k,5) for k in color)
    assert len(indices[1])% (6*cluster)==0
    return dict(p=vertices,wood=indices[0],crown=indices[1],cluster=cluster)

if __name__=='__main__':
    root=Path(sys.argv[1])
    with Path(__file__).with_name('trees.mjs').open('w') as out:
        out.write('// CC0-1.0 • Kayque Rotondo • quantized from two authored GLBs. See SOURCES.md and extract.py.\n')
        for name,file,digest,cluster in sources:
            obj=parse(root/(file+'.glb'),digest,cluster)
            out.write('export const '+name+' = '+json.dumps(obj,separators=(',',':'))+';\n')
            print(name,len(obj['p'])//3,len(obj['wood'])//6,len(obj['crown'])//6)
