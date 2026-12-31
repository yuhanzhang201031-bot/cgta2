"""N2 original, hollow decorative rings for the V175M9 art coordinate system.
Run with Python 3.10+, NumPy and Pillow. Only creates the four sibling GLBs.
The game adapter reads material factors, so the contrast survives texture removal.
"""
from collections import defaultdict
from pathlib import Path
from math import cos, sin, pi, sqrt
from io import BytesIO
import struct
import json
import numpy as np
from PIL import Image

OUT = Path(__file__).resolve().parent
# X,Y,Z are from the supplied art sheet. The ring starts before the listed lip.
ART = dict(fa18e=(.58,-.08,9.15,.48), f14d=(1.25,-.42,9.55,.52))
SPAN = .62 * 1.2  # V175M9 models_air.ts ringTrim
SURFACES = {
    'Titanium': ('736d67', .69, .48),
    'Slate': ('615f60', .61, .53),
    'Oxide': ('6a6059', .58, .56),
    'DullSteel': ('626365', .67, .5),
    'Seal': ('21222a', .35, .71),
    'Graphite': ('292b30', .32, .72),
    'Recess': ('36383e', .39, .68),
    'Fold': ('51515a', .55, .54),
    'Smoke': ('565155', .56, .53),
    'ShadowSteel': ('67636a', .64, .5),
    'BluedEdge': ('6a6b73', .69, .46),
    'Patina': ('635851', .64, .49),
    'DarkBand': ('47464a', .68, .49),
    'Steel': ('969699', .72, .42),
    'LightEdge': ('ada391', .7, .41),
    'Rim': ('c4b9a7', .63, .39),
    'Worn': ('948d82', .62, .46),
    'Silver': ('9b948a', .64, .44),
    'Cold': ('8e8e94', .68, .46),
    'Alloy': ('928981', .64, .49),
    'Bronze': ('918278', .64, .49),
    'Nickel': ('857c75', .67, .44),
    'Satin': ('9a9186', .63, .44),
    'Pewter': ('6c6969', .62, .51),
    'Charcoal': ('191b20', .20, .8),
    'Return': ('61574e', .45, .65),
    'Bead': ('cdc5b7', .70, .39),
}
def linear(h):
    return [round(((int(h[i:i+2],16)/255+.055)/1.055)**2.4,6) for i in (0,2,4)]+[1]

def brushed():
    # Original directional grain with scattered faint wear. No text or decal.
    rng=np.random.default_rng(718)
    w,h=384,512
    def noise(a,b):
        return np.asarray(Image.fromarray(rng.standard_normal((b,a)).astype('f')).resize((w,h),Image.Resampling.BICUBIC))
    y=np.linspace(0,1,h)[:,None]
    grain=4*noise(w,h)+5*noise(w,5)+2.5*noise(70,10)+2*noise(6,32)
    v=238+grain*1.34-10*np.exp(-((y-.85)/.1)**2)
    edge=np.abs(np.linspace(-1,1,w)[None,:])
    v-=18*edge**5+8*noise(10,4)*edge**3
    shade=np.stack([v+2*y,v,v+2-4*y],axis=2).clip(0,255).astype('uint8')
    out=BytesIO()
    Image.fromarray(shade).save(out,format="PNG",compress_level=8)
    return out.getvalue()

class File:
    def __init__(self,name,far):
        self.data=bytearray()
        self.idx={}
        self.doc={'asset':{'version':'2.0','generator':'Wings of Peace / Codex N2 original art'},
                  'scene':0,'scenes':[{'nodes':[0]}], 'nodes':[], 'meshes':[], 'materials':[],
                  'bufferViews':[], 'accessors':[]}
        self.far=far
        self.root=self.node(name)
        if not far:
            view=self.view(brushed())
            self.doc['images']=[{'bufferView':view,'mimeType':'image/png','name':'SatinGrain'}]
            self.doc['textures']=[{'source':0}]
    def put(self,table,item):
        self.doc[table].append(item)
        return len(self.doc[table])-1
    def view(self,data,target=None):
        self.data+=bytes(-len(self.data)%4)
        v=dict(buffer=0,byteOffset=len(self.data),byteLength=len(data))
        if target:v['target']=target
        self.data+=data
        return self.put('bufferViews',v)
    def accessor(self,a,kind,position=False):
        ix=kind=='SCALAR'
        arr=np.asarray(a,dtype='<u2' if ix else '<f4')
        acc=dict(bufferView=self.view(arr.tobytes(),34963 if ix else 34962),componentType=5123 if ix else 5126,count=len(arr),type=kind)
        if position:acc.update(min=arr.min(axis=0).tolist(),max=arr.max(axis=0).tolist())
        return self.put('accessors',acc)
    def material(self,n):
        if n not in self.idx:
            color,metal,rough=SURFACES[n]
            pbr=dict(baseColorFactor=linear(color),metallicFactor=metal,roughnessFactor=rough)
            if not self.far:pbr['baseColorTexture']={'index':0}
            self.idx[n]=self.put('materials',dict(name=n,pbrMetallicRoughness=pbr))
        return self.idx[n]
    def node(self,name,parent=None,**kw):
        index=self.put('nodes',dict(name=name,**kw))
        if parent is not None:self.doc['nodes'][parent].setdefault('children',[]).append(index)
        return index
    def save(self,path):
        self.data+=bytes(-len(self.data)%4)
        self.doc['buffers']=[{'byteLength':len(self.data)}]
        raw=json.dumps(self.doc,separators=(',',':')).encode()
        raw+=b' '*(-len(raw)%4)
        path.write_bytes(struct.pack('<4s4I',b'glTF',2,28+len(raw)+len(self.data),len(raw),0x4e4f534a)+raw+struct.pack('<I4s',len(self.data),b'BIN\0')+self.data)

class Surface:
    def __init__(self):
        self.groups=defaultdict(list)
    def quad(self,color,a,b,c,d,inside=False):
        self.groups[color].append([d,c,b,a] if inside else [a,b,c,d])
    def mesh(self,glb,name):
        prim=[]
        for color,patches in self.groups.items():
            xyzuv=np.array(patches,dtype='f8')
            xyz=xyzuv[:,:,:3]
            normal=np.cross(xyz[:,2]-xyz[:,0],xyz[:,3]-xyz[:,1])
            length=np.linalg.norm(normal,axis=1,keepdims=True)
            assert length.min()>1e-11,(name,color,length.min())
            normal=normal/length
            attr={'POSITION':glb.accessor(xyz.reshape(-1,3),'VEC3',True),
                  'NORMAL':glb.accessor(normal.repeat(4,axis=0),'VEC3')}
            if not glb.far:attr['TEXCOORD_0']=glb.accessor(xyzuv[:,:,3:].reshape(-1,2),'VEC2')
            elements=(np.arange(len(patches))[:,None]*4+[0,1,2,0,2,3]).ravel()
            assert elements.max()<65536
            prim.append(dict(attributes=attr,indices=glb.accessor(elements,'SCALAR'),material=glb.material(color)))
        return glb.put('meshes',dict(name=name,primitives=prim))

def profile(surface,rows,sectors,inside=False):
    """Rows run around the part. Each sweep uses the destination row's finish."""
    for (z0,r0,_),(z1,r1,color) in zip(rows,rows[1:]):
        for j in range(sectors):
            def p(i,z,r):
                a=2*pi*i/sectors
                return cos(a)*r,sin(a)*r,z,i/sectors*13,z/SPAN
            surface.quad(color,p(j,z0,r0),p(j+1,z0,r0),p(j+1,z1,r1),p(j,z1,r1),inside)

def make_ring(glb,cat,r,n):
    # The continuous backing turns in at its lip. The entire centre is open.
    part=Surface()
    count=n*(3 if glb.far else 8)
    cuff=.205 if cat else .262
    rows=[(-.045,1.054,'Graphite'),(.012,1.065,'DarkBand'),
          (.038,1.072,'Steel'),(cuff-.035,1.058,'Recess' if cat else 'DullSteel'),
          (cuff-.019,1.070,'LightEdge' if cat else 'Cold'),(cuff,1.067,'Steel'),
          (cuff+.013,1.019,'Recess')]
    if not glb.far:
        rows[2:3]=[(.018,1.074,'LightEdge'),(.026,1.074,'Worn'),(.034,1.067,'DarkBand'),
                   (.044,1.064,'Graphite'),(.055,1.065,'BluedEdge')]
        rows[-3:-3]=[(cuff-.032,1.053,'Graphite'),(cuff-.025,1.056,'Recess')]
    # Use a separate patch group for each collar segment and its flush seam.
    def point(j,a,z,w):
        theta=(j+a)*2*pi/n
        return cos(theta)*w*r,sin(theta)*w*r,z*SPAN,a,j*.37+z
    for j in range(n):
        for (z0,r0,_),(z1,r1,c) in zip(rows,rows[1:]):
            cuts=[0,.5,1] if glb.far else [0,.018,.033,.265,.50,.735,.97,.984,1]
            for u,v in zip(cuts,cuts[1:]):
                color=c
                if z1>0.055 and z1<=cuff-.035+1e-5:
                    if u==0 and not glb.far:color='Charcoal'
                    elif v==1 and not glb.far:color='Fold'
                    elif j%3==1 and not glb.far:color='DarkBand' if cat else 'Pewter'
                part.quad(color,point(j,u,z0,r0),point(j,v,z0,r0),point(j,v,z1,r1),point(j,u,z1,r1))
    end=.945 if cat else .841
    sleeve=[(cuff-.012,1.019,'Graphite'),(.52,.997 if cat else .945,'Recess'),
            (.91,end+.006,'Seal'),(.958,end,'DarkBand'),(.963,end-.012,'Titanium'),
            (.959,end-.027,'Return'),(.80,end-.024,'Recess'),(.4,.875 if cat else .823,'Seal'),
            (.04,.869 if cat else .815,'Charcoal')]
    if glb.far:sleeve=[sleeve[i] for i in (0,1,3,5,7,8)]
    profile(part,[(z*SPAN,rr*r,c) for z,rr,c in sleeve],count)
    return part.mesh(glb,'Annular_backing')

def make_petal(glb,cat,r,n,variant):
    # A faceted metal face with shallow returns. The empty spaces between
    # neighbouring pieces reveal a darker, set-back band, never a cap.
    part=Surface()
    start=.211 if cat else .267
    pivot=1.04*r
    h=pi/n
    tones=['Silver','Alloy','Satin','Nickel'] if cat else ['Slate','DullSteel','Titanium','Pewter']
    tone=tones[variant]
    if cat:
        # Broader shoulders, a dark reveal at the root and a cropped step.
        levels=[(0,.84,'Recess'),(.021,.91,'Fold'),(.042,.938,'BluedEdge'),
                (.078,.937,'Pewter'),(.21,.917,'Alloy'),(.43,.876,tone),(.61,.806,tone),
                (.757,.732,tone),(.788,.70,'Alloy'),(.797,.61,'Pewter'),(.835,.593,'Nickel'),
                (.94,.576,'Alloy'),(.989,.565,'Pewter'),(1,.553,'LightEdge')]
        if glb.far:levels=[levels[i] for i in (0,3,6,8,9,13)]
    else:
        # Tapered smaller rim and a lightly rounded centre fold.
        levels=[(0,.895,'Recess'),(.018,.950,'Fold'),(.036,.96,'ShadowSteel'),
                (.07,.96,'Pewter'),(.13,.96,'DullSteel'),(.38,.956,tone),(.61,.956,tone),
                (.76,.95,'Titanium'),(.866,.94,'Oxide'),(.92,.92,'Patina'),
                (.957,.91,'Pewter'),(.98,.895,'Smoke'),(.99,.861,'BluedEdge'),(1,.835,'LightEdge')]
        if glb.far:levels=[levels[i] for i in (0,3,5,7,10,13)]
    cuts=[-1,-.83,0,.83,1] if glb.far else [-1,-.956,-.919,-.83,-.67,-.39,-.08,0,.08,.39,.67,.83,.919,.956,1]
    def panel(u,t,width,below=0):
        a=u*width*h
        rr=(1.064-.064*t+.015*sin(pi*t)) if cat else (1.057-.170*t+.009*sin(pi*t))
        # Counter the arc in the centre to catch a broad highlight.
        bulge=(.008 if cat else .012)*(1-abs(u))
        edge=max(0,(abs(u)-.919)/.081)
        rr+=bulge-.009*edge-below
        z=t*(1-start)-(.008 if cat else .018)*t**7*abs(u)**3
        return rr*r*cos(a)-pivot,rr*r*sin(a),SPAN*z,u*.47+.5,t+.125*variant
    for i,((t0,w0,_),(t1,w1,base)) in enumerate(zip(levels,levels[1:])):
        for a,b in zip(cuts,cuts[1:]):
            f=abs((a+b)*.5)
            color=base
            if not glb.far and .055<t1<.98:
                if f>.95:color='DarkBand' if cat else 'Recess'
                elif f>.90:color='Pewter' if cat else 'Smoke'
                elif f>.82 and t1>.2:color='Titanium' if cat else 'Smoke'
                elif f<.08 and not cat and t1<.87:color='Pewter'
            if glb.far and f>.85:color='Titanium' if cat else 'DarkBand'
            elif glb.far and t1==1:color='Worn' if cat else 'Oxide'
            part.quad(color,panel(a,t0,w0),panel(b,t0,w0),panel(b,t1,w1),panel(a,t1,w1))
        for side in (-1,1):
            part.quad('ShadowSteel' if cat else 'Fold',panel(side,t0,w0),panel(side,t0,w0,.030),
                      panel(side,t1,w1,.030),panel(side,t1,w1),side<0)
    for a,b in zip(cuts,cuts[1:]):
        for j in (0,-1):
            t,w,_=levels[j]
            part.quad('Rim' if j else 'Recess',panel(a,t,w),panel(b,t,w),panel(b,t,w,.030),
                      panel(a,t,w,.030),inside=(j==0))
        # Back faces and short, subdued return along the opening.
        for (t0,w0,_),(t1,w1,_) in zip(levels,levels[1:]):
            part.quad('Return' if t1>.935 else 'Graphite',panel(a,t0,w0,.030),panel(b,t0,w0,.030),
                      panel(b,t1,w1,.030),panel(a,t1,w1,.030),True)
    if not glb.far:
        def width_at(t):
            for (ta,wa,_),(tb,wb,_) in zip(levels,levels[1:]):
                if ta<=t<=tb:return wa+(wb-wa)*(t-ta)/(tb-ta)
        # Small pressed catches on the narrow shell, flush fasteners on both.
        def boss(mid,t,wu,wt):
            def pt(angle,scale,raise_by):
                v=t+wt*scale*sin(angle)
                u=mid+wu*scale*cos(angle)
                return panel(u,v,width_at(v),-raise_by)
            for k in range(8):
                a=k*pi/4
                b=a+pi/4
                for q0,q1,r0,r1,col in ((1,.75,.0006,.003,'BluedEdge'),(.75,.42,.003,.003,'Bead'),(.42,.16,.003,.001,'DarkBand')):
                    part.quad(col,pt(a,q0,r0),pt(b,q0,r0),pt(b,q1,r1),pt(a,q1,r1))
        for side in [-1,1]:
            boss(side*.75,.056,.038,.0075)
            if not cat:
                boss(side*.76,.907,.042,.008)
                # Slim raised edge, stepped and chamfered on all sides.
                for (v0,r0,wd0),(v1,r1,wd1) in zip(
                    [(.936,0,.035),(.945,.012,.058),(.988,.012,.058)],
                    [(.945,.012,.058),(.988,.012,.058),(.999,.002,.042)]):
                    def catch(i,v,w,up):
                        return panel(side*.68+[-1,-.64,.64,1][i]*w,v,width_at(v), -up if i in (1,2) else .002)
                    for i,col in enumerate(['Fold','Steel','Recess']):
                        part.quad(col,catch(i,v0,wd0,r0),catch(i+1,v0,wd0,r0),catch(i+1,v1,wd1,r1),catch(i,v1,wd1,r1))
    return part.mesh(glb,'Folded_skin_'+str(variant)),pivot,start*SPAN

def export(key,far):
    x,y,z,r=ART[key]
    cat=key=='f14d'
    n=12
    lod='far' if far else 'near'
    glb=File('N2_'+key+'_'+lod,far)
    back=make_ring(glb,cat,r,n)
    leaves=[make_petal(glb,cat,r,n,i) for i in range(4)]
    for slot in (1,2):
        base=glb.node('Nozzle_'+str(slot),glb.root,translation=[x*(-1 if slot==1 else 1),y,round(z-SPAN,6)])
        glb.node('Collar_'+str(slot),base,mesh=back)
        for i in range(n):
            theta=(i+(.5 if cat else 0))*2*pi/n
            variant=[1,0,3,1,2,0,1,3,2,0,2,1][i]
            leaf,pivot,depth=leaves[variant]
            glb.node(f'Petal_{slot}_{i:02d}',base,mesh=leaf,translation=[pivot*cos(theta),pivot*sin(theta),depth],
                     rotation=[0,0,sin(theta*.5),cos(theta*.5)])
    out=OUT/f'{key}-{lod}.glb'
    glb.save(out)
    doc=glb.doc
    tri=sum(doc['accessors'][prim['indices']]['count']//3 for node in doc['nodes'] if 'mesh' in node
            for prim in doc['meshes'][node['mesh']]['primitives'])
    print(out.name,tri,out.stat().st_size)
    assert tri<=(5000 if far else 60000) and out.stat().st_size<5_000_000

if __name__=='__main__':
    for key in ART:
        for far in (True,False):
            export(key,far)
