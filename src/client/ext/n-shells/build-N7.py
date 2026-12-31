"""N7. Original static ring ornament artwork for Wings of Peace."""
import math as m
import json,struct
from pathlib import Path
from collections import defaultdict

ART=Path('art')
ART.mkdir(exist_ok=True)
# These are attachment locations in the game's art space. Local +Z faces the viewer from astern.
catalog={
 'j20': ([-.62,.62],-.05,10.60,.52,.806,16),
 'j35': ([-.62,.62],-.05,9.45,.52,.806,16),
 'j10a':([0],-1.26,8.06,.43,.7,18),
 'j10c':([0],-.02,8.45,.50,.744,14)
}
# Base colours are specified in sRGB for readability.
finishes={
 'j20': ['515e6f','5a6677','465163','788594','96a0ab','363d49','afa594','766d6a','455063'],
 'j35': ['818588','888e93','727880','a6a8a6','b2b6b8','494d54','c3b797','867d70','555769'],
 'j10a':['867a6c','7a746d','726559','a39682','b6ad9a','4c4039','bbaa95','80695b','5a535b'],
 'j10c':['656d75','777a7e','6b6b70','8c9094','a2a5a4','3f434a','c0b9a2','807368','515365']
}
baseNames=['Steel','SteelWash','Smoked','Satin','Edge','Fold','Alloy','Patina','Oxide','Well','Carbon','Recess','Inset','Seam','Nickel','Scuff','RimDark','InnerBevel']
common=['151922','242832','363237','504949','292a30','b4b2ac','938673','574e49','766960']
def linear(c):
    s=int(c,16)/255
    return round(s/12.92 if s<=.04045 else ((s+.055)/1.055)**2.4,6)
def sub(a,b):
    return [x-y for x,y in zip(a,b)]
def normal(a,b,c):
    (x,y,z),(p,q,r)=sub(b,a),sub(c,a)
    v=[y*r-z*q,z*p-x*r,x*q-y*p]
    w=m.hypot(*v)
    assert w>1e-10,(a,b,c)
    return tuple(round(i/w,7) for i in v)
class Model:
    def __init__(self,key,level):
        self.key,self.far=key,level=='far'
        self.LOD=level
        self.xs,self.y,self.end,self.r,self.h,self.n=catalog[key]
        self.root=round(self.end-self.h,6)
        self.flare={'j20':1.066,'j35':1.067,'j10a':1.35,'j10c':1.065}[key]
        self.tip={'j20':.953,'j35':.967,'j10a':1.,'j10c':.962}[key]
        self.pivot=(self.r*(self.flare-.012),0,self.h*.195)
        self.doc={'asset':{'version':'2.0','generator':'N7 | Original game artwork'},'scene':0,
            'scenes':[{'nodes':[0]}],'nodes':[{'name':'N7_'+key,'children':[]}],
            'meshes':[],'materials':[],'buffers':[],'bufferViews':[],'accessors':[]}
        self.raw=bytearray()
        self.materials={}
        self.tris=[]
        self.meshParts=defaultdict(list)
        self.basis=(0,0,0)
    def material(self,i):
        if i not in self.materials:
            color=(finishes[self.key]+common)[i]
            metallic,roughness=(.66,.395) if i<9 else (.33,.68)
            if i in [4,6,14,15]: metallic,roughness=.76,.31
            if i in [5,8,13]: metallic,roughness=.54,.55
            self.materials[i]=len(self.doc['materials'])
            self.doc['materials'].append({'name':self.key+'_'+baseNames[i],
                'pbrMetallicRoughness':{'baseColorFactor':[linear(color[k:k+2]) for k in (0,2,4)]+[1],
                 'metallicFactor':metallic,'roughnessFactor':roughness}})
        return self.materials[i]
    def face(self,color,*pts):
        pts=[tuple(round(x,8) for x in sub(p,self.basis)) for p in pts]
        n=normal(*pts[:3])
        # Keep bevels sharp and shade the slightly twisted end facets independently.
        self.meshParts[color].append([(p+n) for p in pts[:3]])
        if len(pts)==4:
            n2=normal(pts[0],pts[2],pts[3])
            self.meshParts[color].append([(pts[i]+n2) for i in (0,2,3)])
    def accessor(self,values,ctype,role):
        while len(self.raw)%4:self.raw.append(0)
        vector=role!='indices'
        fmt='f' if vector else ('I' if ctype==5125 else 'H')
        seq=[v for pt in values for v in pt] if vector else values
        piece=struct.pack('<'+str(len(seq))+fmt,*seq)
        views=self.doc['bufferViews']
        views.append({'buffer':0,'byteOffset':len(self.raw),'byteLength':len(piece),'target':34962 if vector else 34963})
        self.raw.extend(piece)
        entry={'bufferView':len(views)-1,'count':len(values),'componentType':ctype,'type':'VEC3' if vector else 'SCALAR'}
        if role=='POSITION':
            for key,func in [('min',min),('max',max)]:entry[key]=[func(a) for a in zip(*values)]
        self.doc['accessors'].append(entry)
        return len(self.doc['accessors'])-1
    def mesh(self,label):
        primitives=[]
        total=0
        if self.far:
            # One primitive per independent node in the distant file. Bake its colour variation.
            if not self.doc['materials']:
                self.doc['materials'].append({'name':self.key+'_TintedMetal',
                    'pbrMetallicRoughness':{'metallicFactor':.53,'roughnessFactor':.485}})
            faces=[]
            for c,group in self.meshParts.items():
                color=(finishes[self.key]+common)[c]
                rgb=tuple(linear(color[k:k+2]) for k in (0,2,4))
                faces.extend([[p+rgb for p in tri] for tri in group])
            self.meshParts={0:faces}
        for c,faces in self.meshParts.items():
            total+=len(faces)
            table={}
            indices=[table.setdefault(v,len(table)) for f in faces for v in f]
            a=self.accessor([v[:3] for v in table],5126,'POSITION')
            b=self.accessor([v[3:6] for v in table],5126,'NORMAL')
            ix=self.accessor(indices,5123 if len(table)<=65535 else 5125,'indices')
            attrs={'POSITION':a,'NORMAL':b}
            if self.far:attrs['COLOR_0']=self.accessor([v[6:] for v in table],5126,'COLOR_0')
            primitives.append({'attributes':attrs,'indices':ix,'material':0 if self.far else self.material(c)})
        self.doc['meshes'].append({'name':label,'primitives':primitives})
        self.tris.append(total)
        self.meshParts=defaultdict(list)
        return len(self.tris)-1
    def node(self,parent,name,xyz,mesh=None,turn=None):
        nodes=self.doc['nodes']
        nodes[parent].setdefault('children',[]).append(len(nodes))
        node={'name':name,'translation':[round(v,8) for v in xyz]}
        if mesh is not None:node['mesh']=mesh
        if turn is not None:node['rotation']=[0,0,m.sin(turn/2),m.cos(turn/2)]
        nodes.append(node)
        return len(nodes)-1
    def path(self,angle,r,t):
        return (self.r*r*m.cos(angle), self.r*r*m.sin(angle), self.h*t)
    def join(self,rings,paints):
        assert len(paints)==len(rings)-1
        for a,b,c in zip(rings,rings[1:],paints):
            for i in range(len(a)-1):
                color=c(i) if callable(c) else c
                self.face(color,a[i],a[i+1],b[i+1],b[i])
    def fixed(self):
        f=self.flare
        if self.far:
            section=[(f,-.075),(f+.02,.10),(f,.22),(.839,.22),(.817,.055),(.81,-.075),(f,-.075)]
            colors=[2,5,10,9,9,9]
            if self.key!='j10a':
                section=[(.96,-.46),(1.055,-.25),(f,-.075),(f+.02,.10),(f,.22),(.839,.22),(.79,.117),(.72,.06),(.69,-.24),(.96,-.46)]
                colors=[5,0,2,5,10,10,9,9,9]
        else:
            section=[(f-.011,-.084),(f+.008,-.026),(f+.016,.006),(f+.016,.022),
                     (f+.005,.03),(f+.006,.055),(f+.013,.06),(f+.01,.123),
                     (f+.005,.131),(f-.007,.141),(f-.009,.171),(f+.005,.178),
                     (f+.005,.195),(f-.012,.225),(.83,.225),(.824,.08),(.808,.051),
                     (.808,-.084),(f-.011,-.084)]
            colors=[5,0,4,1,13,4,2,3,5,13,7,6,5,10,9,10,9,9]
        ns=self.n*(4 if self.far else 8)
        self.join([[self.path(m.tau*j/ns,rr,t) for j in range(ns+1)] for rr,t in section],colors)
        if self.far:return
        # A row of lapped edge bands around the forward attachment seam.
        for j in range(self.n):
            theta=m.tau*j/self.n
            def track(rr,t,width):
                return [self.path(theta+m.pi*i*width/self.n,rr,t) for i in [-1,-.5,0,.5,1]]
            self.join([track(f+.016,.059,.958),track(f+.024,.064,.931),track(f+.022,.119,.931),track(f+.013,.129,.96)],[4,1 if j%3 else 0,5])
            for sign in (-1,1):
                ang=theta+sign*.70*m.pi/self.n
                self.pin(ang,f+.021,.091,.012)
    def pin(self,angle,rr,t,size):
        def circle(dr,scale):
            ring=[]
            for i in range(9):
                a=m.tau*i/8
                ring.append(self.path(angle+size*m.cos(a)*scale/rr,rr+dr,t+size*m.sin(a)*scale*self.r/self.h))
            return ring
        self.join([circle(-.003,1.04),circle(.0035,.99),circle(.005,.74),circle(.004,.45)],[5,14,3])
        rim=circle(.004,.45)
        for a,b in zip(rim,rim[1:]):self.face(13,self.path(angle,rr+.004,t),a,b)
    def shape(self,u):
        x=abs(u)
        if self.key=='j20':return .198*x
        if self.key=='j35':return .078*max(0.,(x-.50)*2)
        if self.key=='j10a':return .011*max(0.,(x-.76)/.24)
        return .079*x**1.35
    def petal(self,variant):
        f=self.flare
        self.basis=self.pivot
        us=[-1,-.5,0,.5,1] if self.far else [-1,-.935,-.835,-.50,-.16,0,.16,.50,.835,.935,1]
        face=[0,1,2][variant]
        end=self.tip
        def line(t,r,cut,relief=0.,breadth=.99998):
            def xyz(u):
                x=abs(u)
                if self.key=='j20':wrinkle=.013*(1-x)-.024*max(0,(x-.83)/.17)
                elif self.key=='j35':wrinkle=.014*min(1.,x*6)-.02*max(0,(x-.82)/.18)
                elif self.key=='j10a':wrinkle=.016*max(0,(x-.50)*2)-.02*max(0,(x-.935)/.065)
                else:wrinkle=.018*(1-x**1.4)-.022*max(0,(x-.83)/.17)
                return self.path(u*m.pi/self.n*breadth,r+relief*wrinkle,t-cut*self.shape(u))
            return [xyz(u) for u in us]
        if self.far:
            rings=[line(.176,f,0),line(.39 if self.key=='j10a' else .305,f-.005,0,.7),line(.865,end+.029,.91,.9),line(.946,end+.009,1,.68),
                   line(1,end,1),line(.995,end-.053,1),line(.77,.877,.75),line(.18,.835,0)]
            colors=[5,lambda i:3 if i==0 else (2 if i==3 else face),8,6,4,12,9]
        else:
            crease={'j20':.34,'j35':.38,'j10a':.39,'j10c':.335}[self.key]
            middle=f+(end-f)*.48
            if self.key=='j10a':middle-=.041
            if self.key=='j35':middle-=.012
            rings=[line(.176,f-.008,0),line(.205,f+.015,0,.5),line(.225,f+.022,0,.8),
                   line(.266,f+.018,0,1),line(crease,f-.002,0,1),line(.61,middle,.23,1),
                   line(.847,end+.031,.84,1),line(.892,end+.015,.95,.94),
                   line(.90,end+.006,.95,.95),line(.918,end+.006,.96,.94),
                   line(.926,end+.013,.97,.8),line(.968,end+.009,1,.50),line(.990,end+.005,1,.29),
                   line(1,end,1),line(.997,end-.029,1),line(.985,end-.041,1),
                   line(.925,end-.057,1),line(.83,.889,.89),line(.761,.88,.70),
                   line(.72,.866,.57),line(.54,.858,.26),line(.526,.855,.25),
                   line(.496,.858,.235),line(.265,.836,0),line(.176,.831,0)]
            def folds(i):
                if i in [0,9]:return 5
                if i in [1,8]:return 3 if self.key!='j10a' else 6
                if i in [4,5] and self.key=='j35':return 5
                return face
            def main(i):
                if i in [0,9]:return 5
                if i in [1,8]:return 0 if self.key=='j10a' else 3
                if i in [4,5] and self.key=='j35':return 2
                if i in [2,3,4] and self.key=='j20':return 1 if variant==0 else 0
                return face
            def lining(i):return 10 if i in [0,1,8,9] else 11
            colors=[13,4,7,folds,main,main,8,5,13,3,7,6,4,14,16,17,12,lining,16,10,12,11,9,9]
        self.join(rings+[rings[0]],colors+[10])
        # End surfaces across the narrow gap between neighbouring separate panels.
        inside=4 if self.far else 13
        for k in [0,-1]:
            outer=[row[k] for row in rings[:inside+1]]
            inner=[row[k] for row in rings[:inside:-1]]
            ia=ib=0
            while ia<len(outer)-1 or ib<len(inner)-1:
                a,b=outer[ia],inner[ib]
                if ib==len(inner)-1 or (ia<len(outer)-1 and outer[ia+1][2]<=inner[ib+1][2]):
                    ia+=1
                    tri=[a,b,outer[ia]]
                else:
                    ib+=1
                    tri=[a,b,inner[ib]]
                if k==0:tri.reverse()
                self.face(13 if not self.far else 5,*tri)
        if self.far:return
        # Shallow ribs with chamfered shoulders, drawn directly on the outer facets.
        def surface(u,z):
            j=next(j for j in range(len(us)-1) if us[j]<=u<=us[j+1])
            def sample(row):
                x=(u-us[j])/(us[j+1]-us[j])
                return [a+(b-a)*x for a,b in zip(row[j],row[j+1])]
            a=sample(rings[1])
            for row in rings[2:14]:
                b=sample(row)
                if b[2]>=z*self.h:
                    t=(z*self.h-a[2])/(b[2]-a[2])
                    return [i+(k-i)*t for i,k in zip(a,b)]
                a=b
            raise ValueError(z)
        def relief(u,z,h):
            x,y,d=surface(u,z)
            a=u*m.pi/self.n
            return (x+h*self.r*m.cos(a),y+h*self.r*m.sin(a),d)
        def strip(center,width,start,stop,height):
            sections=[]
            for z,w,h in [(start,.64,.05),(start+.019,1,.95),(crease+.025,1,1),(.585,.8,.75),(stop-.03,.55,.56),(stop,.32,.03)]:
                sections.append([relief(center+u*width*w,z,height*h*lift+.0016) for u,lift in [(-1,0),(-.65,1),(.65,1),(1,0)]])
            self.join(sections,[lambda i:[4,3 if self.key!='j10a' else 7,5][i]]*(len(sections)-1))
        if self.key=='j20':strip(0,.095,.271,.796,.012)
        elif self.key=='j35':
            for side in (-1,1):strip(side*.48,.082,.255,.814,.012)
        elif self.key=='j10a':
            for side in (-1,1):strip(side*.71,.089,.249,.855,.014)
        else:strip(0,.19,.261,.832,.018)
        for u in (-.36,.36):
            x,y,_=surface(u,.245)
            self.pin(m.atan2(y,x),m.hypot(x,y)/self.r,.245,.013)
    def save(self):
        self.fixed()
        collar=self.mesh('Band')
        panels=[]
        for variant in range(3):
            self.petal(variant)
            panels.append(self.mesh('Panel_'+str(variant)))
        for num,x in enumerate(self.xs,1):
            group=self.node(0,f'Nozzle_{num}',(x,self.y,self.root))
            self.node(group,f'Exhaust_{num}',(0,0,self.h))
            self.node(group,f'Band_{num}',(0,0,0),collar)
            for j in range(self.n):
                a=m.tau*(j+.5)/self.n
                pivot=(self.pivot[0]*m.cos(a),self.pivot[0]*m.sin(a),self.pivot[2])
                v=[0,1,0,2,1,0,2,0,1][(j+num-1)%9]
                self.node(group,f'Petal_{num}_{j:02}',pivot,panels[v],a)
        while len(self.raw)%4:self.raw.append(0)
        self.doc['buffers'].append({'byteLength':len(self.raw)})
        directory=json.dumps(self.doc,separators=(',',':')).encode()
        directory+=b' '*(-len(directory)%4)
        size=28+len(directory)+len(self.raw)
        blob=struct.pack('<4sIII4s',b'glTF',2,size,len(directory),b'JSON')+directory+struct.pack('<I4s',len(self.raw),b'BIN\0')+self.raw
        count=sum(self.tris[e['mesh']] for e in self.doc['nodes'] if 'mesh' in e)
        print(self.key,self.LOD,count,len(blob))
        assert count<=(5000 if self.far else 60000) and size<=5000000
        (ART/f'{self.key}-{self.LOD}.glb').write_bytes(blob)
if __name__=='__main__':
    for key in catalog:
        for detail in ('near','far'):
            Model(key,detail).save()