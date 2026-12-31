"""原创 N5 游戏外观件。Python 3 标准库，直接生成两档 GLB。所有轮廓为美术设计。"""
from pathlib import Path
from collections import defaultdict
from math import sin, cos, pi, sqrt
import json, struct, random, zlib

# 源码副本中测得的左右偏移、高度、尾部美术锚点、比例半径、原装饰覆盖长度
FITS = {
    "mig29": (.930, -.18, 8.417, .470, .850),
    "mig31": (.780, 0., 11.350, .680, .930),
    "mig25": (.860, -.05, 9.866, .600, .550),
    "mig25p": (.839, -.032, 9.83044, .823, 2.062),
}
# 美术分片数、接缝、肩部、末端、基色与轻微氧化色。数值为相对造型比例。
STYLES = {
    "mig29": (18, .262, 1.051, .913, "887f73", "6b6470"),
    "mig31": (14, .185, 1.072, .949, "646f7e", "77716a"),
    "mig25": (20, .225, 1.026, .971, "857e74", "635d57"),
    "mig25p": (20, .369, .997, .961, "837b72", "696360"),
}
TAU=2*pi

def sub(a,b):
    return tuple(x-y for x,y in zip(a,b))
def cross(a,b):
    return a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]
def unit(v):
    size=sqrt(sum(x*x for x in v))
    assert size>1e-12
    return tuple(x/size for x in v)
def polar(a,r,z):
    return r*cos(a),r*sin(a),z
def rgb(s):
    return tuple(int(s[i:i+2],16) for i in (0,2,4))
def tone(s,k):
    return tuple(min(255,max(0,round(v*k))) for v in (rgb(s) if isinstance(s,str) else s))
def blend(a,b,t):
    return tuple(round(x+(y-x)*t) for x,y in zip(rgb(a),rgb(b)))
def linear(x):
    return x/3294.6 if x<=10 else ((x/255+.055)/1.055)**2.4

def grain():
    """Seamless original brushed-metal pigment, generated without source images."""
    rng=random.Random(4231)
    side=256
    def chunk(kind,content):
        return struct.pack(">I",len(content))+kind+content+struct.pack(">I",zlib.crc32(kind+content))
    aligned=[rng.gauss(0,6) for i in range(side)]
    data=bytearray()
    for j in range(side):
        data.append(0)
        for i in range(side):
            wash=4*sin(TAU*(i*3+j)/side)+2*cos(TAU*(i*9-j*3)/side)
            g=round(238+aligned[i]+wash+rng.gauss(0,4))
            data.extend([max(0,min(255,g))]*3)
    head=struct.pack(">2I5B",side,side,8,2,0,0,0)
    return b"\x89PNG\r\n\x1a\n"+chunk(b'IHDR',head)+chunk(b'IDAT',zlib.compress(data,9))+chunk(b'IEND',b'')

class Model:
    def __init__(self,near):
        self.near=near
        self.data=bytearray()
        self.doc=dict(asset=dict(version="2.0",generator="Wings of Peace / N5 art"),scene=0,
            scenes=[dict(nodes=[0])],nodes=[],meshes=[],materials=[],bufferViews=[],accessors=[])
        if near:
            self.doc.update(images=[dict(name="Brushed_alloy",mimeType="image/png",bufferView=self.view(grain()))],
                            textures=[dict(source=0)])
        self.finishes=[]
        for name,tint,metal,rough in [
            ("Satin_titanium","b7b4b4",.65,.42),
            ("Rolled_edge","e3ded6",.76,.32),
            ("Shadow_return","646064",.09,.94),
            ("Distant_alloy","dad5ca",.53,.5)]:
            factors=[linear(c) for c in rgb(tint)]
            self.finishes.append(factors)
            pbr=dict(baseColorFactor=factors+[1.],metallicFactor=metal,roughnessFactor=rough)
            if near and name!='Shadow_return':pbr["baseColorTexture"]=dict(index=0)
            self.doc["materials"].append(dict(name=name,pbrMetallicRoughness=pbr))
    def push(self,key,value):
        a=self.doc[key]
        a.append(value)
        return len(a)-1
    def node(self,name,parent=None,**props):
        index=self.push('nodes',dict(name=name,**props))
        if parent is not None:self.doc['nodes'][parent].setdefault('children',[]).append(index)
        return index
    def view(self,b,**config):
        self.data.extend(b'\0'*(-len(self.data)%4))
        view=self.push('bufferViews',dict(buffer=0,byteOffset=len(self.data),byteLength=len(b),**config))
        self.data.extend(b)
        return view
    def mesh(self,name,groups):
        prim=[]
        for mat,faces in sorted(groups.items()):
            lookup={}
            buf=bytearray()
            indices=[]
            low=[100.]*3
            high=[-100.]*3
            for face in faces:
                for point,normal,color,uv in face:
                    shade=tuple(round(min(1,linear(value)/factor)*65535)
                                for value,factor in zip(color,self.finishes[mat]))
                    key=struct.pack("<6f4H",*point,*normal,*shade,65535)
                    if self.near and mat!=2:key+=struct.pack("<2f",*uv)
                    if key not in lookup:
                        lookup[key]=len(lookup)
                        buf.extend(key)
                        for k,v in enumerate(point):
                            value=struct.unpack('<f',struct.pack('<f',v))[0]
                            low[k]=min(low[k],value)
                            high[k]=max(high[k],value)
                    indices.append(lookup[key])
            stride=40 if self.near and mat!=2 else 32
            view=self.view(buf,byteStride=stride,target=34962)
            def attribute(offset,typ,ctype=5126,**data):
                return self.push('accessors',dict(bufferView=view,byteOffset=offset,
                    componentType=ctype,type=typ,count=len(lookup),**data))
            attr=dict(POSITION=attribute(0,'VEC3',min=low,max=high),NORMAL=attribute(12,'VEC3'),
                      COLOR_0=attribute(24,'VEC4',5123,normalized=True))
            if self.near and mat!=2:attr['TEXCOORD_0']=attribute(32,'VEC2')
            ind=self.view(struct.pack('<%dH'%len(indices),*indices),target=34963)
            acc=self.push('accessors',dict(bufferView=ind,componentType=5123,type='SCALAR',count=len(indices)))
            prim.append(dict(attributes=attr,indices=acc,material=mat))
        return self.push('meshes',dict(name=name,primitives=prim))
    def save(self,path):
        self.data.extend(b'\0'*(-len(self.data)%4))
        self.doc["buffers"]=[dict(byteLength=len(self.data))]
        used=sorted({p['material'] for m in self.doc['meshes'] for p in m['primitives']})
        self.doc['materials']=[self.doc['materials'][i] for i in used]
        for mesh in self.doc['meshes']:
            for p in mesh['primitives']:p['material']=used.index(p['material'])
        js=json.dumps(self.doc,separators=(',',':')).encode()
        js+=b' '*(-len(js)%4)
        header=struct.pack('<4s3I4s',b'glTF',2,28+len(js)+len(self.data),len(js),b'JSON')
        path.write_bytes(header+js+struct.pack('<I4s',len(self.data),b'BIN\0')+self.data)
        tri=sum(self.doc['accessors'][p['indices']]['count']//3 for node in self.doc['nodes']
                if 'mesh' in node for p in self.doc['meshes'][node['mesh']]['primitives'])
        assert tri<=(60000 if self.near else 5000) and path.stat().st_size<5_000_000
        print(path.name,tri,path.stat().st_size)

class Surface:
    def __init__(self,model,origin=(0,0,0)):
        self.model=model
        self.groups=defaultdict(list)
        self.origin=origin
    def quad(self,p,c,mat=0,uv=None,normals=None):
        if normals is None:
            n=unit(cross(sub(p[2],p[0]),sub(p[3],p[1])))
            normals=[n]*4
        if uv is None:uv=[(0.,0.)]*4
        if isinstance(c,str):c=rgb(c)
        if isinstance(c[0],int):c=[c]*4
        verts=[(sub(v,self.origin),n,t,tex) for v,n,t,tex in zip(p,normals,c,uv)]
        out=self.groups[mat if self.model.near or mat==2 else 3]
        out.append((verts[0],verts[1],verts[2]))
        out.append((verts[0],verts[2],verts[3]))
    def save(self,name):
        return self.model.mesh(name,self.groups)
    def lathe(self,profile,steps):
        for (z,r,col,mat),(zz,rr,other,_) in zip(profile,profile[1:]):
            for i in range(steps):
                a,b=TAU*i/steps,TAU*(i+1)/steps
                def norm(t):return unit(((zz-z)*cos(t),(zz-z)*sin(t),r-rr))
                pts=[polar(a,r,z),polar(b,r,z),polar(b,rr,zz),polar(a,rr,zz)]
                u=i*8/steps
                v=(i+1)*8/steps
                self.quad(pts,[rgb(col)]*2+[rgb(other)]*2,mat,[(u,z),(v,z),(v,zz),(u,zz)],
                          [norm(a),norm(b),norm(b),norm(a)])

def make_shell(key,near,out):
    x,y,exit_z,r,L=FITS[key]
    count,seam,base,lip,metal,wash=STYLES[key]
    model=Model(near)
    root=model.node('N5_'+key,translation=[0,0,0])
    family=key[:5]
    early=family=='mig25'
    wide=key=='mig31'
    sector=TAU/count
    # The two levels share mounting planes, panel centres and sculpted edge radii.
    begin=L*seam
    length=L-begin
    def envelope(t):
        arc=.013 if early else (.027 if wide else .023)
        return base+(lip-base)*t+arc*sin(pi*t)
    def Z(t):return begin+length*t
    def profile(knots):
        return [(z,r*rad,shade,mat) for z,rad,shade,mat in knots]
    shoulder=Surface(model)
    high=min(base+.016,.999 if key=='mig25p' else base+.016)
    if near:
        cuff=[
            (-.045*r,base-.038,"393e45",2),(-.018*r,base-.002,"69696a",0),
            (0.,high,"a5a3a0",1),(.065*begin,high,"aea99d",1),
            (.086*begin,base-.005,"484b52",0),(.12*begin,base-.004,"47494d",0),
            (.145*begin,base+.001,"939694",0),(.45*begin,base+.001,"776f66" if early else "747883",0)]
        if key=='mig25p':
            cuff.extend([(.455*begin,base-.008,"473f3e",0),(.467*begin,base-.008,"5c544f",0),
                         (.47*begin,base+.001,"9e9c97",1),(.64*begin,base+.001,"716861",0)])
        cuff.extend([
            (.75*begin,base-.002,"595653",0),(.775*begin,base-.008,"242327",2),
            (.823*begin,base-.008,"454142",0),(.846*begin,high,"a39c8f",1),
            (.92*begin,high,"898681",1),(.958*begin,base-.002,"494845",0),
            (.975*begin,base-.03,"282729",2),(1.00*begin,base-.035,"202023",2)])
    else:
        cuff=[(-.045*r,base-.028,"47484a",0),(.02*begin,high,"b4b1a8",1),
              (.75*begin,base+.001,"676668",0),(.88*begin,high,"979595",1),
              (begin,base-.035,"333134",2)]
    # Only the turned-back edge is visible in the aperture. Both ends are open.
    under=[(Z(t),envelope(t)-.035,"29282a" if t<.8 else "3f3936",2)
           for t in ([.2,.4,.6,.79,.95,.989] if near else [.5,.975])]
    aperture=.742 if key=='mig25' else .731
    if key=='mig25':
        # A shallow proud rim surrounds the existing flush tail paint.
        under.extend([(L+.013,.929,"343335",2),(L+.015,.835,"302d2e",2),
                      (L+.014,.756,"1d1c1e",2)])
        back=[(L-.056,.742,"111113",2),(-.045*r,.742,"111113",2),
              (-.045*r,base-.038 if near else base-.028,"393e45",2)]
    elif near:
        back=[(Z(.989),lip-.057,"797267",0),(Z(.97),lip-.078,"504a45",2),
              (Z(.86),lip-.107,"3e3938",2),(Z(.78),lip-.124,"2a292c",2),
              (Z(.69),max(aperture+.007,lip-.156),"1c1a1c",2),
              (Z(.62),aperture,"111115",2),(begin*.35,aperture,"0b0b0d",2),
              (-.045*r,aperture,"121215",2),(-.045*r,base-.038,"393e45",2)]
    else:
        back=[(Z(.975),lip-.068,"59524f",2),(Z(.63),aperture,"161518",2),
              (-.045*r,aperture,"101012",2),(-.045*r,base-.028,"393e45",2)]
    shoulder.lathe(profile(cuff+under+back),count*(6 if near else 2))

    def rivet(mesh,theta,rad,z,size):
        # shallow embossed detail on the exterior band
        def point(t,k,h):
            a=theta+cos(t)*size*k/rad
            return polar(a,rad+h*size,z+sin(t)*size*k)
        steps=8
        for n in range(steps):
            a,b=TAU*n/steps,TAU*(n+1)/steps
            for w,v,h,j,shade,mat in [(1.,.71,0.,.34,"464346",0),(.71,.43,.34,.33,"b5ad9d",1),
                                      (.43,.34,.33,.12,"38373b",0)]:
                mesh.quad([point(a,w,h),point(b,w,h),point(b,v,j),point(a,v,j)],shade,mat)
    if near:
        for i in range(count):
            a=i*sector
            for d in ([-.32,.32] if wide else [0.]):
                rivet(shoulder,a+d*sector,r*(base+.0014),begin*.30,r*.011)
            for t0,t1,f in [(.16,.446,.002),(.47,.74,.001)]:
                if key=='mig25p' and t0>.45:continue
                a0=a+.49*sector
                a1=a0+sector*.014
                u=r*(base+f)
                shoulder.quad([polar(a0,u,t0*begin),polar(a1,u,t0*begin),
                               polar(a1,u,t1*begin),polar(a0,u,t1*begin)],"36353a",2)
    ring=shoulder.save("Casing")
    pivot=[r*(base-.014),0,begin]

    def plate(variant):
        panel=Surface(model,pivot)
        rng=random.Random(121+variant)
        tint=blend(metal,wash,[.12,.51,.34,.79,.05][variant])
        brightness=[.99,.96,1.055,.94,1.035][variant]
        def pos(u,t,offset=0):
            # folded metal edges with a slight crown across each panel
            rr=envelope(t)+offset
            return polar(sector*u,r*rr,Z(t))
        def strip(u,v,a,b,delta,top,color,mat=0,shine=1):
            c=tone(color,shine)
            coords=[(u,a),(v,a),(v,b),(u,b)]
            panel.quad([pos(u,a,delta),pos(v,a,delta),pos(v,b,top),pos(u,b,top)],c,mat,coords)
        if near:
            columns=[-.479,-.452,-.406,-.186,.186,.406,.452,.479]
            offsets=[-.021,-.005,0,.003,.003,0,-.005,-.021]
            rows=[(.0,.84),(.035,.60),(.126,.87),(.21,1.03),(.56,1.),(.76,.94),
                  (.86,.89),(.942,.88),(.965,.78),(.978,1.17),(1.,1.23)]
        else:
            columns=[-.47,0,.47]
            offsets=[-.009,.003,-.009]
            rows=[(0.,.63),(.48,1.06),(.925,.89),(1.,1.22)]
        # Each strip is continuous at the joins, including the narrow side returns.
        def skin(u,t,offset):
            trim=.012 if wide else .026 if not early else .009
            short=trim*max(0,(abs(u)-.406)/.073)
            zt=t-short*max(0,(t-.942)/.058)
            width=(.925+.075*t if not early else .97+.03*t)
            return pos(u*width,zt,offset)
        def paint(t,j,k):
            c=blend(metal,wash,.63) if .72<t<.95 else tint
            if t>=.978:c=blend("a49889","bdb4a9",variant*.12)
            if t==0:c=rgb("47474b")
            edge=[.54,1.18,.96,1.02,.94,1.12,.49][j] if near else [1.,.93][j]
            return tone(c,k*brightness*edge*rng.uniform(.987,1.013))
        for j,(u,v) in enumerate(zip(columns,columns[1:])):
            ua,va=offsets[j:j+2]
            for (a,f),(b,g) in zip(rows,rows[1:]):
                colors=[paint(a,j,f)]*2+[paint(b,j,g)]*2
                panel.quad([skin(u,a,ua),skin(v,a,va),skin(v,b,va),skin(u,b,ua)],colors,
                           1 if a>=.965 or (near and j in (1,5)) else 0,
                           [(.8*u,a),(.8*v,a),(.8*v,b),(.8*u,b)])
            if key=='mig25':
                folds=[(.967,.022,"897f71"),(.94,.044,"b3a89a"),(.915,.045,"8c8377"),
                       (.89,.031,"595352"),(.808,.026,"383536"),(.777,.033,"544d49"),(.751,.03,"1c1b1e")]
                if not near:folds=folds[1::2]+[folds[-1]]
            elif near:
                folds=[(lip-.007,.003,"b2ada1"),(lip-.026,.003,"958878"),
                       (lip-.046,.001,"69625c"),(lip-.056,-.006,"494547"),(lip-.061,-.069*length,"373536")]
            else:
                folds=[(lip-.055,0.,"857969"),(lip-.06,-.072*length,"383637")]
            first,last=skin(u,1,ua),skin(v,1,va)
            color="a39b8b"
            for index,(rad,depth,next_color) in enumerate(folds):
                def rolled(q):
                    z=L+depth-min(.006,length*.01)*max(0,(abs(q)-.402)/.077)
                    return polar(q*sector,r*rad,z)
                next_a,next_b=rolled(u),rolled(v)
                panel.quad([first,last,next_b,next_a],
                           [tone(color,brightness)]*2+[tone(next_color,brightness)]*2,1 if index<=1 else 0)
                first,last,color=next_a,next_b,next_color
            if near:
                panel.quad([skin(v,0,va),skin(u,0,ua),skin(u,0,-.04),skin(v,0,-.04)],"454342")
        if near:
            for side in (-1,1):
                u=side*.479
                for (a,_),(b,_) in zip(rows,rows[1:]):
                    pts=[skin(u,a,-.021),skin(u,a,-.044),skin(u,b,-.044),skin(u,b,-.021)]
                    if side<0:pts.reverse()
                    panel.quad(pts,"4a4440")
            # Family-specific stamped surfaces: ridges, folded shoulders, and exposed edges.
            def ridge(center,width,sections):
                for (a,wa,ha),(b,wb,hb) in zip(sections,sections[1:]):
                    for j,(u,v) in enumerate([(-1,-.68),(-.68,.68),(.68,1)]):
                        def patch(q,t,w,h):
                            return pos(center+q*width*w,t,-.002 if abs(q)>.8 else h)
                        shade=[.64,1.16,1.34][j]
                        if wide and j==1:shade=.73
                        panel.quad([patch(u,a,wa,ha),patch(v,a,wa,ha),patch(v,b,wb,hb),patch(u,b,wb,hb)],
                                   tone(tint,shade),0,[(u*.24,a),(v*.24,a),(v*.24,b),(u*.24,b)])
            if family=='mig29':
                ridge(0,.174,[(.04,.82,.003),(.08,1,.023),(.23,1,.029),(.4,.68,.025),(.55,.34,.02),(.59,.28,.001)])
                strip(-.109,.109,.135,.166,.032,.033,"c0b4a6",1)
                rivet(panel,0,(envelope(.203)+.029)*r,Z(.203),.013*r)
            elif wide:
                ridge(0,.33,[(.065,1,.002),(.105,1,.022),(.315,1,.026),(.41,.84,.024),(.46,.66,.002)])
                for d in (-1,1):
                    ridge(d*.326,.04,[(.19,1,0),(.26,1,.016),(.52,1,.018),(.84,.84,.014),(.87,.6,0)])
                    rivet(panel,sector*d*.168,(envelope(.181)+.024)*r,Z(.181),.015*r)
                strip(-.22,.22,.225,.251,.029,.03,"aca294",1)
            else:
                for d in (-1,1):
                    ridge(.289*d,.064,[(.053,.55,.002),(.1,1,.011),(.32,1,.012),(.6,.88,.01),(.72,.81,.008),(.74,.68,.001)])
                strip(-.31,.31,.056,.08,.006,.007,"aaa394",1)
                for d in (-1,1):
                    rivet(panel,d*sector*.147,(envelope(.141)+.004)*r,Z(.141),.011*r)
            # Smoky segmented return. It leaves the complete viewing aperture empty.
            for j in range(0 if key=='mig25' else 3):
                a=-.5+j/3
                b=a+1/3-.013
                for t,h,v,k,shade in [(.963,lip-.081,.862,lip-.112,"48413d"),
                                       (.862,lip-.112,.783,lip-.13,"332e2d")]:
                    panel.quad([polar(sector*a,r*h,Z(t)),polar(sector*b,r*h,Z(t)),
                                polar(sector*b,r*k,Z(v)),polar(sector*a,r*k,Z(v))],
                               tone(shade,[.85,1.04,.96][j]),2)
        return panel.save('Panel_finish_'+str(variant))
    meshes=[plate(i) for i in range(5 if near else 2)]
    for side,offset in enumerate((-x,x),1):
        branch=model.node('Nozzle_'+str(side),root,translation=[offset,y,round(exit_z-L,7)])
        model.node('Exhaust_'+str(side),branch,translation=[0,0,L],extras=dict(visualAnchor=True))
        model.node('Collar_'+str(side),branch,mesh=ring)
        for n in range(count):
            a=sector*n
            var=(n*3+n//4+side)%len(meshes)
            model.node(f'Petal_{side}_{n:02d}',branch,mesh=meshes[var],translation=list(polar(a,pivot[0],begin)),
                rotation=[0,0,sin(a/2),cos(a/2)],extras=dict(axis=[0,-1,0]))
    model.save(out/(key+('-near.glb' if near else '-far.glb')))

if __name__=='__main__':
    export=Path(__file__).resolve().parent/'out'
    export.mkdir(exist_ok=True)
    for kind in FITS:
        for high_detail in (True,False):
            make_shell(kind,high_detail,export)

