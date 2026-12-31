"""Optional archival importer for the four visual donor files. Only named shell
parts enter the editable JSON sources. No textures, programs or animation.
Usage: python3 extract.py DIR_WITH_FOUR_FILES  (see LICENSES.md)
"""
import subprocess,sys,struct,json,re,hashlib,gzip
from pathlib import Path
import numpy as np

def ac(b, allow):
    for part in b.decode('latin1').replace('\r','').split("OBJECT poly")[1:]:
        name=re.search(r'name "(.*)"',part)[1]
        if name not in allow.split():continue
        assert '\nrot ' not in part
        m=re.search(r'numvert (\d+)\n',part)
        v=np.array([list(map(float,t.split())) for t in part[m.end():].splitlines()[:int(m[1])]])
        loc=re.search(r'loc (.*)',part)
        if loc:v+=list(map(float,loc[1].split()))
        idx=[]
        for fr in part.split('\nrefs ')[1:]:
            lines=fr.splitlines()
            ids=[int(t.split()[0])for t in lines[1:int(lines[0])+1]]
            idx.extend([ids[0],a,c] for a,c in zip(ids[1:],ids[2:]))
        if idx:yield name,v,idx

def glb(b,old):
    n=struct.unpack_from('<I',b,12)[0]
    g=json.loads(b[20:n+20])
    start=n+(20 if old else 28)
    def accessor(i):
        a=g['accessors'][i]
        view=g['bufferViews'][a['bufferView']]
        dtype={5126:'<f4',5121:'u1',5123:'<u2',5125:'<u4'}[a['componentType']]
        width=3 if a['type']=='VEC3'else 1
        off=start+view.get('byteOffset',0)+a.get('byteOffset',0)
        size=np.dtype(dtype).itemsize
        step=view.get('byteStride')or a.get('byteStride')or width*size
        return np.ndarray((a['count'],width),dtype,buffer=b,offset=off,strides=(step,size))
    def xf(node):
        m=np.eye(4)
        x,y,z,w=node.get('rotation',[0,0,0,1])
        m[:3,:3]=np.array([[1-2*y*y-2*z*z,2*x*y-2*z*w,2*x*z+2*y*w],
                           [2*x*y+2*z*w,1-2*x*x-2*z*z,2*y*z-2*x*w],
                           [2*x*z-2*y*w,2*y*z+2*x*w,1-2*x*x-2*y*y]])*node.get('scale',[1,1,1])
        m[:3,3]=node.get('translation',[0,0,0])
        return m
    if old:
        # glTF 1 artwork, only the static root shell.
        for i,p in enumerate(g['meshes']['rootNode_mesh_0']['primitives']):
            if i in [4,13,14,16,17,18,19,20]:continue
            v=accessor(p['attributes']['POSITION']).astype(float)
            v[:,0]+=.194
            yield str(i),v[:,[2,1,0]]*[1,1,-1],accessor(p['indices']).reshape(-1,3)
    else:
        def tree(i,T):
            node=g['nodes'][i]
            T=T@xf(node)
            if node['name']!='cams':
                for p in g['meshes'][node['mesh']]['primitives']:
                    d=p['extensions']['KHR_draco_mesh_compression']
                    view=g['bufferViews'][d['bufferView']]
                    off=start+view.get('byteOffset',0)
                    raw=b[off:off+view['byteLength']]
                    pts,idx=json.loads(subprocess.check_output(['node','decode.cjs',str(Path(sys.argv[1])/'draco_decoder.cjs'),str(d['attributes']['POSITION'])],input=raw))
                    v=np.array(pts)@T[:3,:3].T+T[:3,3]
                    yield node['name']+'/'+g['materials'][p['material']]['name'],v,idx
            for k in node.get('children',[]):yield from tree(k,T)
        yield from tree(10,np.eye(4))

files={
'c152.ac':('912fbf5517da07562932a4fafbac5cbce19881f79b8c4b162229a27064c84fe1',
    'cone Elevator ElevatorTrim FairingL FairingN FairingR Fuselage Fuselage_lower HTail LDoor-ext LDoor-ext-handle Left_Strut Left_Wheel LeftAileron LeftNavLight LFlap LL_wingfix_cover Lstrut_cover LU_wingfix_cover Lwindow LWing Nose_Wheel Nose_Wheel_Base Nose_Wheel_Strut propeller_slow RDoor-ext RDoor-ext-handle RearWindows RFlap Right_Strut Right_Wheel RightAileron RightNavLight RL_wingfix_cover Rstrut_cover RU_wingfix_cover Rudder Rwindow RWing VTail WindShield wingfix LDoor-window RDoor-window'),
'p2006t.ac':('8af40fac30e7f10bcf8f5813427b2057c16c8866d8eb9dcbe7c9385dfdf6f71a',
    'aileronD aileronG ailes ailes2 axeAB axeAH axeDB axeDH axeGB axeGH bolD bolG direction fuselage heliceD heliceG lampes moteurs porteA porteAD porteAG porteD porteG portetrainD portetrainG roueA roueD roueG trous vitreD vitreG vitres voletD voletG'),
'ask21.glb':('cef3b2f693f7949bcc661a54f8e143fa4595bb4926d579d71448208c18238b6e',None),
'ingenuity.glb':('9e5a5398ab335eae7d46335085301ce46fb7de052300b645debe8bac6d39f2b5',None)
}
if __name__=='__main__':
    Path('shells').mkdir(exist_ok=True)
    for filename,(digest,allow) in files.items():
        b=(Path(sys.argv[1])/filename).read_bytes()
        assert hashlib.sha256(b).hexdigest()==digest
        parts=[]
        for name,V,F in (ac(b,allow) if allow else glb(b,filename=='ask21.glb')):
            V=np.round(V,6)
            if filename=='ingenuity.glb':print(name,V.min(0).round(3),V.max(0).round(3))
            parts.append([name,V.tolist(),np.array(F).tolist()])
        key=filename.split('.')[0]
        obj={'modified':'F20 | 2026-12-26 | editable static shell extraction; see LICENSES.md','sourceSHA256':digest,'parts':parts}
        Path('shells',key+'.json.gz').write_bytes(gzip.compress(json.dumps(obj,separators=(',',':')).encode(),mtime=0))
        print(key,len(parts),sum(len(f) for n,v,f in parts))

