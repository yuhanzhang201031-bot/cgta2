"""Optional. Export bundled CC0 diffuse maps and simplified geometry to a new folder."""
from pathlib import Path
import base64,json,struct
if __name__=='__main__':
    root=Path(__file__).resolve().parent
    data=json.loads((root/'assets/media.js').read_text().split('=',1)[1].strip().rstrip(';'))
    dest=root/'extracted'
    dest.mkdir(exist_ok=False)
    with (dest/'surface.mtl').open('w',encoding='utf8') as mat:
        for name,b64 in data['maps'].items():
            (dest/(name+'.jpg')).write_bytes(base64.b64decode(b64))
            mat.write(f'newmtl {name}\nKd 1 1 1\nmap_Kd {name}.jpg\n')
    vertices=base64.b64decode(data['bytes'])
    offset=0
    for item,parts in data['scans'].items():
        for part in parts:
            for level,obj in enumerate(part['lods']):
                n,k=obj['n'],obj['k']
                rows=list(struct.iter_unpack('<8f',vertices[offset:offset+32*n]))
                offset+=32*n
                faces=struct.iter_unpack('<HHH',vertices[offset:offset+2*k])
                offset=(offset+2*k+3)&~3
                name=part['mat']
                with (dest/(name+'-LOD'+str(level)+'.obj')).open('w') as f:
                    f.write(f'mtllib surface.mtl\no {item}\nusemtl {name}\n')
                    for x,y,z,nx,ny,nz,u,v in rows:
                        f.write(f'v {x} {y} {z}\nvt {u} {1-v}\nvn {nx} {ny} {nz}\n')
                    for face in faces:
                        assert max(face)<n
                        f.write('f '+' '.join(f'{i+1}/{i+1}/{i+1}' for i in face)+'\n')
    assert offset==len(vertices)
    print('Created',dest)
