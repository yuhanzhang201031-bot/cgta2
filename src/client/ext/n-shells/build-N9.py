"""N9 | Original static game-art shells. Python 3.10+, no external input.
Run in an empty directory with python build_n9.py. Coordinates belong to the
V175M9 art assets. All decorative profiles and cuts are artist's choices.
"""
from pathlib import Path
from math import sin, cos, tau, sqrt, pi
import struct, json

# game-art station, tip, radius, horizontal offset, y, panel count
SPEC = {
    'f4e':  (8.704663, 9.45, .48, .60, -.30, 16),
    'f104': (7.918, 8.32, .48, 0, 0, 24),
    'f105': (9.295, 9.79, .58, 0, 0, 4),
    'f106': (10.235, 10.73, .58, 0, 0, 20),
    'f8':   (7.815305, 8.26, .50, 0, 0, 12),
}
# accent colours modulate the base metal in linear space
def rgb(s):
    def lin(v): return v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4
    return tuple(lin(x/255) for x in bytes.fromhex(s))
def mul(c,k):
    return tuple(min(1.,x*k) for x in c)
def tone(s):
    if isinstance(s,str): return rgb(s)
    if isinstance(s,tuple): return s
    return (s,s,s)
def sub(a,b):return tuple(x-y for x,y in zip(a,b))
def cross(a,b):
    x,y,z=a
    u,v,w=b
    return (y*w-z*v,z*u-x*w,x*v-y*u)
def unit(a):
    r=sqrt(sum(x*x for x in a))
    assert r>1e-12
    return tuple(x/r for x in a)
def normal(a,b,c):return unit(cross(sub(b,a),sub(c,a)))
def polar(a,r,z):return (cos(a)*r,sin(a)*r,z)

class Document:
    def __init__(self):
        self.bin=bytearray()
        self.data=dict(asset=dict(version='2.0',generator='N9 / open tail studies'),
                       scene=0,scenes=[dict(nodes=[])],nodes=[],meshes=[],
                       materials=[],accessors=[],bufferViews=[])
        self.mats={}
        self.parts={}
    def put(self,k,d):
        a=self.data[k]
        a.append(d)
        return len(a)-1
    def node(self,name,parent=None,**kw):
        i=self.put('nodes',dict(name=name,**kw))
        if parent is None: self.data['scenes'][0]['nodes'].append(i)
        else: self.data['nodes'][parent].setdefault('children',[]).append(i)
        return i
    def material(self,name,color,metal,rough):
        if name not in self.mats:
            self.mats[name]=self.put('materials',dict(name=name,
                pbrMetallicRoughness=dict(baseColorFactor=[*rgb(color),1],
                                         metallicFactor=metal,roughnessFactor=rough)))
        return self.mats[name]
    def access(self,arr,fmt,kind,target):
        b=self.bin
        while len(b)%4:b.append(0)
        i=len(b)
        pack=struct.Struct('<'+fmt)
        for p in arr:b.extend(pack.pack(*p))
        v=self.put('bufferViews',dict(buffer=0,byteOffset=i,byteLength=len(b)-i,target=target))
        a=dict(bufferView=v,count=len(arr),componentType={'f':5126,'H':5123,'B':5121}[fmt[-1]],type=kind)
        if fmt=='4B':a['normalized']=True
        if kind=='VEC3':
            a.update(min=list(map(min,zip(*arr))),max=list(map(max,zip(*arr))))
        return self.put('accessors',a)
    def write(self,file):
        b=self.bin
        self.data['buffers']=[dict(byteLength=len(b))]
        while len(b)%4:b.append(0)
        j=json.dumps(self.data,separators=(',',':')).encode()
        j+=b' '*(-len(j)%4)
        total=28+len(b)+len(j)
        file.write_bytes(struct.pack('<4sIII4s',b'glTF',2,total,len(j),b'JSON')+j+
                         struct.pack('<I4s',len(b),b'BIN\0')+b)

class Surface:
    def __init__(self,doc,base=(0,0,0)):
        self.doc=doc
        self.base=base
        self.lookup={}
        self.indices=[]
        self.v=[]
        self.n=[]
        self.c=[]
    def point(self,p,n,c):
        p=sub(p,self.base)
        key=(p,n,c)
        if key not in self.lookup:
            self.lookup[key]=len(self.v)
            self.v.append(p)
            self.n.append(n)
            self.c.append(tuple(round(255*x) for x in tone(c))+(255,))
        return self.lookup[key]
    def quad(self,a,b,c,d,tint,ns=None,colors=None):
        if ns is None:ns=[normal(a,b,d)]*4
        if colors is None:colors=[tint]*4
        i,j,k,l=(self.point(p,n,t) for p,n,t in zip((a,b,c,d),ns,colors))
        self.indices.extend(((i,),(j,),(k,),(i,),(k,),(l,)))
    def ring(self,steps,path,flutes=0):
        # path = (radius, z, shade of the following strip)
        for (r,z,c),(s,w,_) in zip(path,path[1:]):
            for i in range(steps):
                a,b=tau*i/steps,tau*(i+1)/steps
                n0=unit(polar(a,w-z,r-s))
                n1=unit(polar(b,w-z,r-s))
                colors=None
                if flutes and w<z:
                    # soft edge shadows from the repeating seams on the rolled edge
                    num=steps//flutes
                    def shade(j):
                        sector,part=divmod(j,num)
                        shade=(.55 if part==0 else .88 if part==1 else 1.)
                        return mul(tone(c),shade*(.86,.98,.89,1.)[sector%4])
                    colors=[shade(i),shade(i+1),shade(i+1),shade(i)]
                self.quad(polar(a,r,z),polar(b,r,z),polar(b,s,w),polar(a,s,w),
                          c,[n0,n1,n1,n0],colors)
    def pin(self,a,r,z,rad,col=.84):
        # low relief decoration sitting on a plate
        def pt(t,x,d):
            return (cos(a)*x-sin(a)*cos(t)*d,sin(a)*x+cos(a)*cos(t)*d,z+sin(t)*d)
        count=8
        for i in range(count):
            u,v=i*tau/count,(i+1)*tau/count
            for (x,d),(y,e),t in [((r-.52*rad,rad),(r+.14*rad,rad),.19),
                                   ((r+.14*rad,rad),(r+.40*rad,rad*.67),col)]:
                self.quad(pt(u,x,d),pt(v,x,d),pt(v,y,e),pt(u,y,e),t)
            n=polar(a,1,0)
            for p in (pt(u,r+.40*rad,rad*.67),pt(v,r+.40*rad,rad*.67),pt(0,r+.40*rad,0)):
                self.indices.append((self.point(p,n,.63),))
    def mesh(self,name,mat):
        v=self.doc.access
        attrs=dict(POSITION=v(self.v,'3f','VEC3',34962),NORMAL=v(self.n,'3f','VEC3',34962),
                   COLOR_0=v(self.c,'4B','VEC4',34962))
        idx=v(self.indices,'H','SCALAR',34963)
        return self.doc.put('meshes',dict(name=name,primitives=[dict(attributes=attrs,indices=idx,material=mat)]))

# Profile values below are fractions of the independent art part.
# shoulder radius / tip radius / root of overlays / scallop depth / seam
CUTS={
    'f4e':  (1.047,.917,.175,.020,.048),
    'f104': (1.113,.901,.425,.038,.057),
    'f105': (1.114,1.012,.204,.055,.016),
    'f106': (1.079,.885,.623,.016,.051),
    'f8':   (1.072,.941,.369,.071,.046),
}
PALETTE={
    'f4e':  ('8a8582','837d79','817e7e','b5ae9f'),
    'f104': ('a8a5a0','a59f99','94969a','c6c7c6'),
    'f105': ('878a82','83877f','7e8786','aaa99e'),
    'f106': ('93989d','a7a8a8','9ea2a5','c1c7c8'),
    'f8':   ('938578','8d8077','898380','ada8a2'),
}
def make(key,far):
    start,end,R,off,Y,N=SPEC[key]
    A,B,T,scallop,gap=CUTS[key]
    L=end-start
    d=Document()
    base_colors=PALETTE[key]
    plate=[d.material('Brushed_'+str(i),v,.64,.42+.027*i) for i,v in enumerate(base_colors[:3])]
    band=d.material('Rolled_alloy',base_colors[3],.72,.36)
    dark=d.material('Shadowed_fold','534f50',.46,.61)
    wide=key=='f105'
    slender=key=='f106'
    twin=key=='f4e'
    step=tau/N
    # annular skin. rounded, recessed and polished strips, no face across the opening.
    sections=(32 if twin else 48) if far else (128 if N!=24 else 144)
    def rings(name,mat,path,pins=None):
        f=Surface(d)
        flutes=(24 if wide else N) if name=='Open_return' and not far else 0
        f.ring(flutes*(8 if flutes!=12 else 12) if flutes else sections,[(r*R,z*L,c) for r,z,c in path],flutes)
        if pins and not far:
            n,pr,pz,rd=pins
            for i in range(n):f.pin((i+.5)*tau/n,pr*R,L*pz,rd*R)
        return f.mesh(name,mat)
    # Fixed forward cuff. The F-106 receives the widest smooth shoulder.
    P=A-.025
    if far:
        cuff=[(.90,-.027,.55),(P,-.027,.9),(A,.04,.64),(A-.008,T-.02,.8),
              (A-.026,T+.04,.35),(A-.079,T+.04,.12),(.90,-.027,0)]
    else:
        cuff=[(.88,-.035,.39),(P-.009,-.035,.73),(P,.005,.95),(A-.005,.018,1),
              (A,.033,.72),(A,.065,.45),(A-.006,.073,.17),(A-.006,.091,.86),
              (A,.096,'e5e5e2'),(A-.006,T-.066,.78),(A-.005,T-.058,.35),
              (A-.011,T-.051,.20),(A-.011,T-.042,.79),(A-.004,T-.036,1),
              (A-.005,T-.015,.72),(A-.016,T+.005,.37),(A-.059,T+.009,.18),
              (.88,-.035,0)]
        if slender:
            cuff=[(r-.092*max(0.,z)/T,z,c) for r,z,c in cuff]
        if key=='f8':
            cuff[8:10]=[(A,.096,'ccc0b0'),(A-.003,.154,.47),(A-.018,.165,.19),
                        (A-.018,.196,.77),(A,.208,.92),(A-.005,T-.066,.64)]
    if slender and far:cuff=[(r-.092*max(0.,z)/T,z,c) for r,z,c in cuff]
    collar=rings('Cuff',band,cuff,(24 if N<16 else N*2,A-.003-(.054 if slender else 0),T*.55,.012) if not twin else None)
    A-=.092 if slender else 0
    # strip below the edges of the plates. Shoulders wrap around to an open return.
    q=.810 if wide else B-.064
    h=.765 if wide else B-.104
    if far:
        fold=[(A-.050,T-.05,.6),(B-.043,.92,.83),(q,.956,.95),(h,.937,.55),
              (h,.76,.47),(.727,-.01,.21),(.879,-.017,.2),(A-.050,T-.05,0)]
    else:
        fold=[(A-.052,T-.052,.35),(A-.052,T+.03,.45),(B-.052,.866,.72),(B-.050,.895,.48),
              (B-.058,.908,.84),(B-.058,.926,.81),(q+.020,.932,.67),(q+.011,.946,.93),
              (q+.005,.96,'feeee3'),(q-.008,.964,.72),(h+.008,.961,.49),(h,.948,.65),
              (h,.92,.37),(h+.008,.915,.59),(h+.009,.879,.4),(h+.004,.866,.50),
              (h+.004,.790,.29),(.749,.60,.16),(.741,.30,.072),(.727,.04,.032),
              (.727,-.017,.13),(.891,-.017,.2),(A-.052,T-.052,0)]
    return_mesh=rings('Open_return',dark,fold)
    # Wide shell gets a narrow separate segmented reveal along the rolled rim.
    trim=None
    if wide:
        f=Surface(d)
        n=24
        for i in range(n):
            path=[(.97,.895,.34),(.952,.946,.57),(.929,.968,.92),(.851,.969,.68),
                  (.828,.955,.48),(.822,.925,.22)]
            for (r,z,k),(s,w,_) in zip(path,path[1:]):
                count=2 if far else 6
                for j in range(count):
                    a=(i+.02+.96*j/count)*tau/n
                    b=(i+.02+.96*(j+1)/count)*tau/n
                    f.quad(polar(a,R*r,L*z),polar(b,R*r,L*z),polar(b,R*s,L*w),polar(a,R*s,L*w),
                           k*(.93 if i%3==0 else 1.0))
        trim=f.mesh('Satin_reveal',plate[2])
    # Artwork for an overlay, in a local tangent frame with the origin at its root.
    pr=(A-.033)*R
    pz=T*L
    cache={}
    def panel(variant):
        if variant in cache:return cache[variant]
        f=Surface(d,(pr,0,pz))
        def position(x,u,height):
            a=x*.5*step*(1-gap)
            # piecewise curves define a slightly crowned surface and steeper lip
            bulge={'f4e':.018,'f104':.007,'f105':.016,'f106':.006,'f8':.035}[key]
            radius=A-.017+(B-A+.017)*u+bulge*sin(u*pi)+height
            z=T+u*(1-T)-scallop*(abs(x)**(5 if wide else 3))*u**3
            return polar(a,R*radius,L*z)
        if far:
            xs=[-1,0,1] if not wide else [j/6 for j in range(-6,7)]
            path=[(0,-.039,.3),(0,0,.79),(.86,0,.72),(.98,-.008,.94),(1,-.049,.3),(.83,-.055,.24),(0,-.039,0)]
        else:
            xs=[-1,-.932,-.81,-.73,-.57,-.34,0,.34,.57,.73,.81,.932,1]
            if wide:xs=[-1,-.98,-.95,-.93,-.89,-.86]+[i/16 for i in range(-13,14)]+[.86,.89,.93,.95,.98,1]
            if key=='f104': xs=[-1,-.887,-.71,-.61,-.43,0,.43,.61,.71,.887,1]
            path=[(0,-.043,.22),(0,-.008,.91),(.028,.003,.86),(.07,.003,.58),
                  (.085,-.002,.65),(.156,0,.78),(.27,0,.85),(.38,0,.81),(.68,0,.76),
                  (.845,-.001,.65),(.904,-.002,.56),(.924,-.003,.49),(.953,0,.79),
                  (.98,0,1),(1,-.012,.88),(1,-.036,.45),(.98,-.048,.27),(.89,-.054,.23),
                  (.5,-.050,.24),(0,-.043,0)]
        def relief(x,u):
            if far or u>.98 or u<=0:return 0
            t=abs(x)
            side=-.014 if t>.99 else 0
            reach=max(0,min(1,(u-.07)/.117,(.96-u)/.125))
            if wide:
                return side+reach*(.009 if .93<=t<=.95 else -.011 if t<=.86 else 0)
            if key=='f4e':
                return side+reach*(.022 if .73<=t<=.81 else -.010 if t<=.57 else 0)
            if key=='f104':
                return side+reach*(.014 if t<=.43 else -.007 if t>=.71 else 0)
            if key=='f106':
                return side+reach*(.011 if .73<=t<=.81 else -.003 if t<=.34 else 0)
            return side+reach*(.014 if t<=.34 else -.009 if .57<=t<=.73 else 0)
        def vertex(i,x):
            u,H,_=path[i]
            return position(x,u,H+(relief(x,u) if i<14 else 0))
        for i,(u,H,shade) in enumerate(path[:-1]):
            for j,(x,y) in enumerate(zip(xs,xs[1:])):
                a,b,c,e=vertex(i,x),vertex(i,y),vertex(i+1,y),vertex(i+1,x)
                t=abs((x+y)/2)
                k=shade
                if not far and i<14:
                    if t>.969:k*=.48
                    if .16<u<.92:
                        if key=='f4e' and .62<t<.73:k*=.59
                        if key=='f104' and t>.68:k*=.63
                        if wide and .865<t<.90:k*=.49
                        if key=='f8' and .55<t<.76:k*=.60
                    k*=1 if x<0 else .96
                tonecol=mul(rgb('e2d3c6' if .84<u<.95 else 'f2f3f7' if u<.38 else 'f3f0ec'),k)
                if not far or wide:
                    n=normal(a,b,e)
                    def swivel(t):
                        r=(t-(x+y)/2)*.5*step*(1-gap)
                        return (n[0]*cos(r)-n[1]*sin(r),n[0]*sin(r)+n[1]*cos(r),n[2])
                    f.quad(a,b,c,e,tonecol,[swivel(x),swivel(y),swivel(y),swivel(x)])
                else:f.quad(a,b,c,e,tonecol)
        # Connect the two radial edges to the underside along matching stations.
        for x in [-1,1]:
            upper,lower=1,len(path)-1
            end_face=4 if far else 14
            last_lower=end_face if far else end_face+1
            while upper<end_face or lower>last_lower:
                a,b=vertex(upper,x),vertex(lower,x)
                if upper<end_face and (lower==last_lower or path[upper+1][0]<=path[lower-1][0]):
                    upper+=1
                    c=vertex(upper,x)
                else:
                    lower-=1
                    c=vertex(lower,x)
                if upper==lower:break
                if x<0:a,b=b,a
                n=normal(a,b,c)
                for p in (a,b,c):f.indices.append((f.point(p,n,.25),))
        if not far:
            pins=([-.92,-.63,-.31,0,.31,.63,.92] if wide else [-.45,.45] if key in ('f4e','f8') else [0])
            for u in ([.125,.83] if wide else [.122]):
                for x in pins:
                    a=x*.5*step*(1-gap)
                    px,py,z=position(x,u,relief(x,u)-.001)
                    f.pin(a,sqrt(px*px+py*py),z,.0115 if wide else .014 if twin else .012)
        cache[variant]=f.mesh('Fold_'+str(variant),plate[variant])
        return cache[variant]
    for side,x in enumerate(([-off,off] if twin else [0]),1):
        root=d.node('Nozzle_'+str(side),translation=[x,Y,start])
        d.node('Cuff_'+str(side),root,mesh=collar)
        d.node('OpenHem_'+str(side),root,mesh=return_mesh)
        if trim is not None:d.node('Inset_'+str(side),root,mesh=trim)
        for i in range(N):
            ang=step*(i+(0 if wide else .5))
            idx=(0,1,0,2,1,0,2)[i%7]
            d.node(f'Petal_{side}_{i+1:02d}',root,mesh=panel(idx),
                   translation=list(polar(ang,pr,pz)),rotation=[0,0,sin(ang/2),cos(ang/2)])
    return d
if __name__=='__main__':
    folder=Path('art')
    folder.mkdir(exist_ok=True)
    for id in SPEC:
        for lod in ('near','far'):
            doc=make(id,lod=='far')
            dst=folder/(id+'-'+lod+'.glb')
            doc.write(dst)
            data=doc.data
            count=sum(data['accessors'][p['indices']]['count']//3 for n in data['nodes'] if 'mesh' in n
                      for p in data['meshes'][n['mesh']]['primitives'])
            print(dst,count,dst.stat().st_size)

