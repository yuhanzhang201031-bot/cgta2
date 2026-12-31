"""N3 • nonfunctional decorative tail shells. Python 3.10+ standard library.
Run in a clean folder with python make_n3.py. Units match the V175M9 art.
All dimensions here are visual fits to the game meshes.
"""
import json
import math
import struct
from collections import defaultdict
from pathlib import Path

COUNT = 15
STEP = math.tau / COUNT
# Root of trim, colour break, first panel radius, trailing radius, reach, notch.
FIT = {
    'f35a': (-.020, 7.044, .588, .520, .806, .150),
    'f35c': (-.690, 5.561, .739, .495, 1.157, .125),
}
SWATCHES = {
    'FarMetal': ('ffffff', .55, .53),
    'Graphite': ('3c4149', .48, .61),
    'Rim': ('b3aca1', .73, .39),
    'Satin': ('8e8d8c', .67, .46),
    'Ash': ('706e70', .62, .51),
    'Recess': ('343338', .39, .68),
    'Shade': ('4d4a48', .26, .78),
    'Weathered': ('79726a', .59, .57),
    'Joint': ('54565a', .58, .49),
}
def linear(rgb):
    return [((int(rgb[i:i+2],16)/255+.055)/1.055)**2.4 for i in (0,2,4)]

def vnormal(a,b,c):
    u,v = [[x-y for x,y in zip(p,a)] for p in (b,c)]
    n = [u[1]*v[2]-u[2]*v[1], u[2]*v[0]-u[0]*v[2], u[0]*v[1]-u[1]*v[0]]
    return tuple(x/math.hypot(*n) for x in n)

def point(a,r,z):
    return (r*math.cos(a),r*math.sin(a),z)

class Shape:
    """Flat facet strips. Shared edge positions, split normals for bevels."""
    def __init__(self):
        self.batches=defaultdict(list)
        self.faces=defaultdict(list)

    def quad(self,material,p,q,r,s,brightness=1,reverse=False):
        vs=[p,q,r,s]
        levels=list(brightness) if isinstance(brightness,tuple) else [brightness]*4
        if reverse:
            vs.reverse()
            levels.reverse()
        normal=vnormal(*vs[:3])
        ix=len(self.batches[material])
        self.faces[material].extend(ix+i for i in (0,1,2,0,2,3))
        for xyz,tone in zip(vs,levels):
            self.batches[material].append((xyz,normal,(tone,tone,tone)))

    def triangle(self,material,vs,tone):
        ix=len(self.batches[material])
        self.faces[material].extend((ix,ix+1,ix+2))
        n=vnormal(*vs)
        self.batches[material].extend((v,n,(tone,tone,tone)) for v in vs)

    def combine_finish(self):
        """One draw per far mesh. Preserve the palette in vertex colour."""
        combined=Shape()
        for material,verts in self.batches.items():
            target='FarMetal'
            base=len(combined.batches[target])
            rgb=linear(SWATCHES[material][0])
            for p,n,c in verts:
                tone=tuple(a*b for a,b in zip(c,rgb))
                combined.batches[target].append((p,n,tone))
            combined.faces[target].extend(base+i for i in self.faces[material])
        return combined

    def band(self,sections,count):
        for (z0,r0,m,v0),(z1,r1,_,v1) in zip(sections,sections[1:]):
            for k in range(count):
                a,b=math.tau*k/count,math.tau*(k+1)/count
                self.quad(m,point(a,r0,z0),point(b,r0,z0),point(b,r1,z1),point(a,r1,z1),(v0,v0,v1,v1))

class Glb:
    def __init__(self,name):
        self.bin=bytearray()
        self.data={'asset':{'version':'2.0','generator':'Wings of Peace / N3 original game art'},
                   'scene':0,'scenes':[{'name':name,'nodes':[0]}],
                   'nodes':[],'meshes':[],'materials':[],'buffers':[],'bufferViews':[],'accessors':[]}
        self.mat_ids={}

    def add(self,kind,obj):
        self.data[kind].append(obj)
        return len(self.data[kind])-1

    def material(self,name):
        if name not in self.mat_ids:
            color,metal,rough=SWATCHES[name]
            pbr={'baseColorFactor':linear(color)+[1],'metallicFactor':metal,'roughnessFactor':rough}
            self.mat_ids[name]=self.add('materials',{'name':'N3_'+name,'pbrMetallicRoughness':pbr})
        return self.mat_ids[name]

    def array(self,seq,indices=False):
        self.bin.extend(b'\0'*(-len(self.bin)%4))
        raw=b''.join(struct.pack('<H',v) if indices else struct.pack('<3f',*v) for v in seq)
        view=self.add('bufferViews',{'buffer':0,'byteOffset':len(self.bin),'byteLength':len(raw),
                                     'target':34963 if indices else 34962})
        self.bin.extend(raw)
        info={'bufferView':view,'count':len(seq),'type':'SCALAR' if indices else 'VEC3',
              'componentType':5123 if indices else 5126}
        if not indices:
            rounded=list(struct.iter_unpack('<3f',raw))
            info.update(min=list(map(min,zip(*rounded))),max=list(map(max,zip(*rounded))))
        return self.add('accessors',info)

    def mesh(self,name,shape):
        primitives=[]
        for material,verts in shape.batches.items():
            attrs={key:self.array(seq) for key,seq in zip(('POSITION','NORMAL','COLOR_0'),zip(*verts))}
            indices=shape.faces[material]
            primitives.append({'attributes':attrs,'indices':self.array(indices,True),'mode':4,
                               'material':self.material(material)})
        return self.add('meshes',{'name':name,'primitives':primitives})

    def save(self,filename):
        self.bin.extend(b'\0'*(-len(self.bin)%4))
        self.add('buffers',{'byteLength':len(self.bin)})
        doc=json.dumps(self.data,separators=(',',':')).encode()
        doc+=b' '*(-len(doc)%4)
        head=struct.pack('<4sIII4s',b'glTF',2,28+len(doc)+len(self.bin),len(doc),b'JSON')
        Path(filename).write_bytes(head+doc+struct.pack('<I4s',len(self.bin),b'BIN\0')+self.bin)

def make_shell(plane,far):
    y,z,base,lip,depth,notch=FIT[plane]
    lod='far' if far else 'near'
    file=Glb(plane+'_'+lod)
    file.add('nodes',{'name':plane.upper()+'_N3','children':[1]})
    root={'name':'Nozzle_1','translation':[0,y,z],'children':[]}
    file.add('nodes',root)

    def addpart(name,mesh,**transform):
        root['children'].append(file.add('nodes',dict(name=name,mesh=mesh,**transform)))

    # Surface profile follows each game's pre-existing art.
    start=.14*depth
    end=depth-notch
    outer=base-.006
    def radius(t):
        return outer+(lip-outer)*t+.010*math.sin(math.pi*t)
    def scale_to_z(s):
        return start+s*(end-start)

    band=Shape()
    if far:
        sections=[(-.035,base-.009,'Joint',.75),(.04,base+.009,'Satin',1),
                  (start,outer+.004,'Joint',.88),(start+.015,outer-.02,'Graphite',.62),
                  (end-.007,lip-.021,'Shade',.9),(end-.007,lip-.046,'Shade',.7),
                  (-.035,base-.104,'Graphite',.14),(-.035,base-.009,'Graphite',.75)]
    else:
        sections=[(-.038,base-.018,'Joint',.65),(-.014,base+.001,'Satin',.9),
                  (.013,base+.006,'Ash',1),(.028,base+.006,'Graphite',.77),
                  (.032,base+.002,'Graphite',.5),(.040,base+.002,'Rim',.63),
                  (.044,base+.006,'Joint',1),(start*.70,base+.004,'Rim',.83),
                  (start*.76,base+.006,'Satin',1),(start-.016,base+.003,'Rim',.9),
                  (start-.008,outer+.003,'Graphite',.75),(start-.004,outer-.011,'Recess',.58),
                  (start+.016,outer-.019,'Recess',.47),(scale_to_z(.57),radius(.57)-.019,'Recess',.69),
                  (end-.002,lip-.019,'Ash',.6),(end-.002,lip-.044,'Shade',.88),
                  (end-.035,lip-.047,'Shade',.75),(scale_to_z(.55),radius(.55)-.068,'Shade',.49),
                  (start+.08,outer-.089,'Shade',.21),(-.038,base-.106,'Graphite',.11),
                  (-.038,base-.018,'Joint',.65)]
    # The C mesh has a baked rim. Keep it behind a rolled dark edge.
    # Both variants have an open centre, including the far LOD.
    a_version=plane=='f35a'
    inner=.468 if a_version else .416
    back=.394 if a_version else .366
    if far:
        sections=sections[:5]+[(end-.007,inner,'Shade',.8),
                              (.38*end,back,'Shade',.26),
                              (-.035,back,'Graphite',.12),sections[-1]]
    else:
        sections=sections[:15]+[
            (end-.002,inner+.012,'Ash',.76),
            (end-.009,inner+.004,'Shade',.92),
            (end-.022,inner,'Shade',.89),
            (.89*end,inner-.009,'Shade',.70),
            (.86*end,inner-.015,'Graphite',.34),
            (.83*end,inner-.015,'Shade',.53),
            (.62*end,(inner+back)*.5,'Shade',.37),
            (.35*end,back,'Shade',.22),
            (-.038,back,'Graphite',.09),sections[-1]]
    band.band(sections,COUNT*(4 if far else 8))
    if far:
        band=band.combine_finish()
    addpart('Trim_01',file.mesh('Trim',band))

    # Each leaf's local X is radial and local Y runs across the leaf.
    # The local origin is the crease at its base.
    leaf=Shape()
    def edge(u):
        return end+notch*(1-abs(u)/.976)
    def at(u,s,offset=0):
        axial=start+s*(edge(u)-start)
        t=(axial-start)/(end-start)
        radial=radius(min(1,t))-.008*max(0,t-1)
        fold=(.007*(1-abs(u))-.006*max(0,(abs(u)-.88)/.096))*(1-.60*s)
        x,yy,zz=point(u*STEP/2,radial+offset+fold,axial)
        return x-outer,yy,zz-start
    widths=[-.976,-.84,0,.84,.976] if far else [-.976,-.923,-.86,-.77,-.44,-.11,0,.11,.44,.77,.86,.923,.976]
    # Toned panel fields, a shallow raised centre, and a worn bevel along the V.
    profile=[(0,0,'Satin',.69),(.54,.004,'Satin',1),(.93,.002,'Weathered',.85),
             (1,-.003,'Rim',1),(1,-.029,'Shade',.86),(0,-.030,'Joint',.22),(0,0,'Satin',.69)]
    if not far:
        profile=[(0,-.007,'Joint',.42),(.018,.001,'Rim',.95),(.035,.004,'Ash',.8),
                 (.072,.004,'Satin',.92),(.20,.006,'Satin',1),(.49,.004,'Satin',.93),
                 (.73,.002,'Satin',.85),(.87,.001,'Weathered',.84),(.952,.000,'Ash',.82),
                 (.978,.000,'Rim',.92),(1,-.004,'Rim',1),(1,-.022,'Ash',.82),
                 (.988,-.030,'Shade',.97),(.89,-.030,'Shade',.77),(.51,-.030,'Shade',.42),
                 (0,-.029,'Joint',.18),(0,-.007,'Joint',.42)]
    for left,right in zip(widths,widths[1:]):
        u=abs((left+right)*.5)
        for (s,h,m,v),(t,k,_,w) in zip(profile,profile[1:]):
            trim=m
            if s<t<.96 and u>.858:
                trim='Joint' if u>.92 else 'Ash'
            tone=(1-.20*u**4)*(.97 if left>=0 else 1)
            leaf.quad(trim,at(left,s,h),at(right,s,h),at(right,t,k),at(left,t,k),
                      (tone*v,tone*v,tone*w,tone*w))
    # Close the lateral edges with a fan over the local section.
    for sign in (-1,1):
        u=sign*.976
        mid=at(u,.49,-.013)
        for (s,h,_,v),(t,k,_,w) in zip(profile,profile[1:]):
            a,b=at(u,s,h),at(u,t,k)
            leaf.triangle('Joint',(b,a,mid) if sign>0 else (a,b,mid),.59)

    if not far:
        # Fine pressed edges and two subtle dots of finish at the shoulder.
        def skin(s):
            for (t,h,_,_),(t1,h1,_,_) in zip(profile,profile[1:]):
                if t<=s<=t1 and t1>t:
                    return h+(h1-h)*(s-t)/(t1-t)
            raise ValueError(s)

        for side in (-1,1):
            cuts=[(.25,.0003),(.29,.003),(.49,.004),(.73,.003),(.865,.0003)]
            for (s,h),(t,k) in zip(cuts,cuts[1:]):
                for u,v,d,e,m in [(.74,.77,0,1,'Satin'),(.77,.82,1,1,'Ash'),(.82,.85,1,0,'Joint')]:
                    leaf.quad(m,at(side*u,s,skin(s)+h*d),at(side*v,s,skin(s)+h*e),
                              at(side*v,t,skin(t)+k*e),at(side*u,t,skin(t)+k*d),.94,reverse=side<0)
            def dot(a,size,lift):
                u=side*.63+math.cos(a)*size/(outer*STEP*.5)
                s=.125+math.sin(a)*size/(edge(u)-start)
                return at(u,s,skin(s)+lift)
            for i in range(10):
                a,b=math.tau*i/10, math.tau*(i+1)/10
                leaf.quad('Joint',dot(a,.008,.0004),dot(b,.008,.0004),
                          dot(b,.005,.0011),dot(a,.005,.0011))
                leaf.triangle('Ash',(dot(0,0,.0012),dot(a,.005,.0011),dot(b,.005,.0011)),.94)
    if far:
        leaf=leaf.combine_finish()
    leaf_index=file.mesh('Serration',leaf)
    for i in range(COUNT):
        a=math.pi/2+i*STEP
        addpart('Petal_%02d'%(i+1),leaf_index,translation=list(point(a,outer,start)),
                rotation=[0,0,math.sin(a/2),math.cos(a/2)])
    file.save(f'{plane}-{lod}.glb')

if __name__=='__main__':
    for code in FIT:
        for far in (False,True):
            make_shell(code,far)

