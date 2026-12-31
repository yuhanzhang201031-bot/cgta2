"""Repack our two original historical exterior meshes for self-contained scenery.
Positions/normals are quantized; material boundaries stay discontinuous. No physics,
flight specifications, systems, weapons or external data are involved.
"""
import base64, gzip, json, math, pathlib, re, struct, collections
here=pathlib.Path(__file__).resolve().parent
root=here.parents[1]
def hex3(a,linear=False):
    if linear:a=[12.92*v if v<=.0031308 else 1.055*v**(1/2.4)-.055 for v in a]
    return sum(round(max(0,min(1,v))*255)<<(16-i*8) for i,v in enumerate(a[:3]))
def unit(q):
    a=sum(x*x for x in q)**.5
    return [x/a for x in q] if a else [0.,1.,0.]
def packed(groups):
    # FEX1: little-endian, independently indexed groups, original material color retained.
    b=bytearray(b'FEX1'+struct.pack('<H',len(groups))); t=0
    for col,gloss,p,n,faces in groups:
        assert len(p)==len(n) and max(faces)<len(p)<65536 and len(faces)%3==0
        b.extend(struct.pack('<IBHI',col,gloss,len(p),len(faces)))
        for a,v in zip(p,n):
            b.extend(struct.pack('<3h3b',*(round(x*2000) for x in a),*(round(x*127) for x in unit(v))))
        b.extend(struct.pack('<'+'H'*len(faces),*faces)); t+=len(faces)//3
    return {'triangles':t,'data':base64.b64encode(gzip.compress(bytes(b),compresslevel=9,mtime=0)).decode()}
def j5():
    s=(root/'public/exhibits/models/j5.html').read_text()
    g=base64.b64decode(re.search(r'<script id=data type=application/octet-stream>([^<]+)<',s)[1])
    l=struct.unpack_from('<I',g,12)[0]; d=json.loads(g[20:20+l]); off=28+l
    def attr(i,fmt):
        a=d['accessors'][i];v=d['bufferViews'][a['bufferView']];o=off+v.get('byteOffset',0)+a.get('byteOffset',0)
        return list(struct.iter_unpack(fmt,g[o:o+a['count']*struct.calcsize(fmt)]))
    gs=[]
    for m in d['meshes']:
        if m['name'].startswith(('17 ','18 ')):continue  # do not fly with display wheels out
        pr=m['primitives'][0]; at=pr['attributes']; mat=d['materials'][pr['material']]['pbrMetallicRoughness']
        turn=lambda q:[(-x,y,-z) for x,y,z in q]
        gs.append((hex3(mat['baseColorFactor'][:3],True),round((1-mat['roughnessFactor'])*82+8),
                   turn(attr(at['POSITION'],'<3f')),turn(attr(at['NORMAL'],'<3f')),[q[0] for q in attr(pr['indices'],'<H')]))
    return packed(gs)
def phantom():
    s=(root/'public/exhibits/f4c.html').read_text();d,_=json.JSONDecoder().raw_decode(s.split('const data=',1)[1]);groups=collections.defaultdict(list)
    for a,b,c,m in d['f']:groups[m].append((a,b,c))
    gs=[]
    for mat,fs in sorted(groups.items()):
        ix={}; vs=[];ns=[];ind=[]
        def do(i):
            if i not in ix:
                ix[i]=len(vs);x,y,z=d['v'][i];vs.append([-x,z,y]);ns.append([0.,0.,0.])
            return ix[i]
        for f in fs:
            a,b,c=(do(i) for i in f);p,q,r=vs[a],vs[b],vs[c]
            u=[x-y for x,y in zip(q,p)];v=[x-y for x,y in zip(r,p)]
            nn=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]
            if sum(x*x for x in nn)<1e-20:continue
            for i in (a,b,c):
                ns[i]=[x+y for x,y in zip(ns[i],nn)]
            ind.extend([a,b,c])
        if ind:gs.append((int(d['p'][mat],16),48 if mat in (3,8,11) else 24,vs,ns,ind))
    return packed(gs)
data={'j5':j5(),'f4c':phantom()}
(here/'ferry-museum-meshes.generated.ts').write_text('// Rebuild with pack-ferry-museum.py. Original exterior mesh data only.\nexport default '+json.dumps(data,separators=(',',':'))+';\n')
print([(k,p['triangles'],len(p['data'])) for k,p in data.items()])
