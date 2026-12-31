"""N1 — static, original game art. Run with Python 3.10+, NumPy and Pillow.
The game-space origin and painted-ring scale are from V175M9. All contour
fractions, palette, wear, and facet counts are artistic choices only.
"""
from pathlib import Path
import struct, json, math, io
from collections import defaultdict
from math import cos, sin, pi, tau
import numpy as np
from PIL import Image

OUT = Path(__file__).resolve().parent / "models"
OUT.mkdir(exist_ok=True)
LENGTH = 1.15 * .62   # game ringTrim paint extent
ANCHOR = [0,-.02,7.50]

def linear(col):
    c = np.array(bytes_to_rgb(col)) / 255.
    return np.where(c <= .04045, c/12.92, ((c+.055)/1.055)**2.4).tolist()

def bytes_to_rgb(col):
    return [int(col[a:a+2],16) for a in (0,2,4)]

def metal_grain():
    """Tileable monochrome brush noise. Blue and green store metal and roughness."""
    rng = np.random.default_rng(458)
    fine = rng.normal(size=(256,256))
    warp = rng.normal(size=(1,256))
    mottling = np.zeros_like(fine)
    for density, weight in [(8,3.6),(16,2.4),(32,2.6),(64,2.3)]:
        block = rng.normal(size=(density,density))
        x = np.arange(256) * density / 256.
        lo = x.astype(int)
        hi = (lo+1)%density
        t = (1-np.cos((x-lo)*pi))*.5
        row = block[:,lo]*(1-t) + block[:,hi]*t
        mottling += weight*(row[lo,:]*(1-t[:,None]) + row[hi,:]*t[:,None])
    value = np.uint8(np.clip(229 + 4*warp + 3.2*fine + mottling,176,255))
    rough = np.uint8(np.clip(211 + 10*warp + 8*fine + 1.9*mottling,132,255))
    for channels in (value,np.dstack((np.zeros_like(rough),rough,np.full_like(rough,250)))):
        stream=io.BytesIO()
        Image.fromarray(channels).save(stream,format="PNG")
        yield stream.getvalue()

class Asset:
    def __init__(self, airframe, near):
        self.airframe = airframe
        self.near = near
        self.data = bytearray()
        self.doc = {
            "asset":{"version":"2.0","generator":"N1 / original static exterior art"},
            "scene":0, "scenes":[{"nodes":[0]}],
            "nodes":[{"name":airframe.upper()+"_N1","children":[1]},
                     {"name":"Nozzle_1","translation":ANCHOR,"children":[]}],
            "meshes":[], "materials":[], "bufferViews":[], "accessors":[]
        }
        if near:
            self.doc["images"] = [{"name":n,"mimeType":"image/png","bufferView":self.view(blob)}
                                  for n,blob in zip(("Brush","Satin"),metal_grain())]
            self.doc["textures"] = [{"source":0},{"source":1}]
        self.palette = {}
        self.library = {}
        self.triangles = 0

    def view(self,raw,target=None):
        entry={"buffer":0,"byteOffset":len(self.data),"byteLength":len(raw)}
        if target:
            entry["target"]=target
        self.data.extend(raw)
        self.data.extend(b"\0"*((-len(self.data))%4))
        self.doc["bufferViews"].append(entry)
        return len(self.doc["bufferViews"])-1

    def array(self,values,kind):
        indices = kind=="SCALAR"
        a = np.asarray(values,dtype="<u2" if indices else "<f4")
        assert np.isfinite(a).all()
        desc={"bufferView":self.view(a.tobytes(),34963 if indices else 34962),
              "componentType":5123 if indices else 5126,"count":len(a),"type":kind}
        if kind=='VEC3':
            desc.update(min=a.min(axis=0).tolist(),max=a.max(axis=0).tolist())
        self.doc["accessors"].append(desc)
        return len(self.doc["accessors"])-1

    def metal(self,name,color,metal,rough,grain=True):
        factor=linear(color)
        pbr={"baseColorFactor":factor+[1],"metallicFactor":metal,"roughnessFactor":rough}
        if self.near and grain:
            pbr.update(baseColorTexture={"index":0},metallicRoughnessTexture={"index":1})
        elif grain:
            pbr.update(baseColorFactor=[v*.79 for v in factor]+[1],roughnessFactor=rough*.83)
        self.palette[name]=len(self.doc["materials"])
        self.doc["materials"].append({"name":name,"pbrMetallicRoughness":pbr})

    def far_surface(self,geometry):
        """One primitive per named node while keeping all the shared colour breaks."""
        base=[.68,.68,.68]
        merged=Surface()
        xyz,nrm,tints,uv,idx=merged.chunks['Distant']
        for mat,(p,n,c,tex,ids) in geometry.chunks.items():
            values=self.doc["materials"][self.palette[mat]]["pbrMetallicRoughness"]
            factor=np.array(values['baseColorFactor'][:3])/base
            start=len(xyz)
            xyz.extend(p)
            nrm.extend(n)
            tints.extend(np.clip(np.array(c)*factor,0,1))
            idx.extend(start+i for i in ids)
        return merged

    def instance(self,name,geometry,center=0,anchor=(0,0,0),key=None):
        key = key or name
        if key not in self.library:
            primitives=[]
            if not self.near:
                geometry=self.far_surface(geometry)
            for mat,buf in geometry.chunks.items():
                pos,normal,tint,uv,idx=buf
                assert len(pos)<65535 and max(idx)<len(pos)
                att={"POSITION":self.array(pos,'VEC3'),"NORMAL":self.array(normal,'VEC3'),
                     "COLOR_0":self.array(tint,'VEC3')}
                if self.near and mat != "Recess":
                    att['TEXCOORD_0']=self.array(uv,'VEC2')
                primitives.append({"attributes":att,"indices":self.array(idx,'SCALAR'),
                                   "material":self.palette[mat]})
            self.library[key]=len(self.doc["meshes"])
            self.doc["meshes"].append({"name":key,"primitives":primitives})
        mesh=self.library[key]
        self.triangles+=sum(self.doc["accessors"][p["indices"]]["count"]//3
                            for p in self.doc["meshes"][mesh]["primitives"])
        node={"name":name,"mesh":mesh}
        if center or any(anchor):
            node["translation"]=[anchor[0]*cos(center),anchor[0]*sin(center),anchor[2]]
            node["rotation"]=[0,0,sin(center/2),cos(center/2)]
        self.doc["nodes"][1]["children"].append(len(self.doc["nodes"]))
        self.doc["nodes"].append(node)

    def output(self):
        if not self.near:
            self.doc['materials']=[{'name':'Distant','pbrMetallicRoughness':{
                'baseColorFactor':[.68,.68,.68,1], 'metallicFactor':.73,'roughnessFactor':.415}}]
        self.doc["buffers"]=[{"byteLength":len(self.data)}]
        meta=json.dumps(self.doc,separators=(',',':')).encode()
        meta+=b' '*((-len(meta))%4)
        size=28+len(meta)+len(self.data)
        assert size<=5000000 and self.triangles <= (60000 if self.near else 5000)
        lod="near" if self.near else "far"
        path=OUT/f"{self.airframe}-{lod}.glb"
        path.write_bytes(struct.pack("<4sIII4s",b"glTF",2,size,len(meta),b"JSON")+meta+
                         struct.pack("<I4s",len(self.data),b"BIN\0")+self.data)
        print(path.name,self.triangles,'triangles',size,'bytes')

class Surface:
    def __init__(self,origin=(0,0,0)):
        self.origin=np.array(origin)
        self.chunks=defaultdict(lambda:[[],[],[],[],[]])

    def strip(self,mat,low,high,smooth=0):
        """Join two ordered vertex rows. Preserve the creases between profile steps."""
        xyz,nrm,color,tex,indices=self.chunks[mat]
        base=len(xyz)
        assert len(low)==len(high)
        a,b=[np.array([v[0] for v in row]) for row in (low,high)]
        normals=np.cross(np.diff((a+b)*.5,axis=0),((b-a)[1:]+(b-a)[:-1])*.5)
        lengths=np.linalg.norm(normals,axis=1)
        assert lengths.min()>1e-10
        normals/=lengths[:,None]
        for k,n in enumerate(normals):
            for j,row in [(k,low),(k+1,low),(k+1,high),(k,high)]:
                coord,shade,uv=row[j]
                blend=n
                if smooth and 0<j<len(normals):
                    blend=(1-smooth)*n + smooth*.5*(normals[j-1]+normals[j])
                xyz.append(np.array(coord)-self.origin)
                nrm.append(blend/np.linalg.norm(blend))
                color.append([shade]*3 if np.isscalar(shade) else shade)
                tex.append(uv)
            i=base+4*k
            indices.extend([i,i+1,i+2,i+2,i+3,i])

    def turn(self,segments,profile,radius):
        for (d0,h0,mat,t0),(d1,h1,_,t1) in zip(profile,profile[1:]):
            def row(z,h,value):
                return [((radius*h*cos(a),radius*h*sin(a),z*LENGTH),value,(a*2,z*4))
                        for a in np.linspace(0,tau,segments+1)]
            self.strip(mat,row(d0,h0,t0),row(d1,h1,t1),1)

def palette(doc,pw):
    doc.palette['Distant']=0
    doc.metal('Recess','34363b',.59,.55,False)
    doc.metal('Collar','9e9d9c' if pw else 'aaabae',.79,.435)
    doc.metal('Edge','cbc4b7' if pw else 'bcbaba',.84,.37)
    if pw:
        doc.metal('Oxide','887564',.67,.55)
    doc.metal('Return','706966' if pw else '676262',.54,.64)
    doc.metal('Join','5d5653' if pw else '555865',.72,.475)
    colors=('a99886','ada08e','a4a19e','a5998e') if pw else ('646a70','646367','707278','5f6165')
    for i,c in enumerate(colors):
        doc.metal('Foil'+str(i),c,.78,.50 if pw else .47)

def collar(doc,r,pw,n):
    s=Surface()
    depth=.224 if pw else .305
    if doc.near:
        profile=[
          (-.082,1.038,'Join',.67),(-.074,1.072,'Edge',.93),(-.061,1.076,'Collar',1.),
          (-.015,1.076,'Recess',.66),(-.010,1.056,'Recess',.58),(.002,1.056,'Edge',.62),
          (.010,1.081,'Edge',.83),(.024,1.081,'Collar',1),(.034,1.077,'Collar',.96),
          (depth-.105,1.064,'Join',.78),(depth-.097,1.063,'Recess',.63),
          (depth-.091,1.055,'Recess',.66),(depth-.082,1.055,'Edge',.85),
          (depth-.075,1.071,'Oxide' if pw else 'Join',1),
          (depth-.026,1.063,'Edge',.78),(depth-.018,1.069,'Edge',.83),
          (depth-.009,1.069,'Join',.95),(depth,1.055,'Recess',.60),
          (depth,.985,'Recess',.63),(depth-.05,.978,'Recess',.54),
          (-.077,.98,'Join',.59),(-.082,.99,'Join',.72),(-.082,1.038,'Join',.67)]
    else:
        profile=[(-.082,1.038,'Edge',.67),(-.061,1.076,'Collar',1),
                 (depth-.095,1.064,'Join',.73),(depth-.075,1.071,'Oxide' if pw else 'Join',.89),
                 (depth-.027,1.063,'Edge',.80),(depth,1.055,'Recess',.95),
                 (depth,.978,'Recess',.58),(-.082,.98,'Join',.52),(-.082,1.038,'Join',.67)]
    s.turn(n*(8 if doc.near else 3),profile,r)
    # Small, flush highlights on the broad metal band.
    if doc.near:
        for k in range(n):
            for a in [(k+q)*tau/n for q in (-.33,.33)]:
                def arc(width,relief,shade):
                    verts=[]
                    for phi in np.linspace(0,tau,11):
                        z=.067 + width*sin(phi)*r/LENGTH
                        angle=a+width*cos(phi)
                        h=1.077-.013*(z-.034)/(depth-.139)+relief
                        verts.append(((r*h*cos(angle),r*h*sin(angle),z*LENGTH),shade,(phi*.02,z)))
                    return verts
                s.strip('Join',arc(.0185,.0008,.8),arc(.013,.002,.54))
                s.strip('Edge',arc(.013,.002,.7),arc(.010,.004,.92))
                s.strip('Collar',arc(.010,.004,.8),arc(.001,.0045,.68))
            def seam(z,rad):
                return [((r*rad*cos(a),r*rad*sin(a),LENGTH*z),.82,(a,z))
                        for a in [(k+.49)*tau/n,(k+.51)*tau/n]]
            s.strip('Join',seam(.034,1.078),seam(depth-.105,1.065))
    doc.instance('Collar_1',s)
    return depth

def panels(doc,r,pw,n,depth):
    """Broad overlapping facets on a hollow shell. Origin on each forward fold."""
    start=depth-.005
    anchor=(r*1.035,0,start*LENGTH)
    step=tau/n
    edge=.929 if pw else .986
    inner=edge-(.049 if pw else .058)
    if doc.near:
        section=[(start,1.043,'Join',.54),
                 (start+.017,1.054,'Edge',.77),
                 (start+.026,1.065,'Foil',.91),
                 (start+.068,1.061,'Foil',.89),
                 (.52,1.023 if pw else 1.042,'Foil',1),
                 (.76,.961 if pw else 1.005,'Foil',.93),
                 (.91,edge+.008,'Foil',.78),
                 (.94,edge+.006,'Oxide' if pw else 'Join',.71),
                 (.975,edge+.004,'Edge',.75),
                 (.993,edge,'Edge',1),
                 (1,edge-.008,'Edge',.8)]
        columns=[-.48,-.455,-.417,-.383,-.34,-.24,-.10,0,.10,.24,.34,.383,.417,.455,.48]
        lift=([-.022,-.009,.002,.006,.0,.001,.005,.006,.005,.001,0,.006,.002,-.009,-.022]
              if pw else [-.028,-.008,.003,.003,.004,.006,.010,.012,.010,.006,.004,.003,.003,-.008,-.028])
    else:
        section=[(start,1.049,'Foil',.75),(.52,1.025 if pw else 1.04,'Foil',1),
                 (.925,edge+.01,'Join',.76),(.977,edge+.006,'Edge',.85),(1,edge-.008,'Edge',1)]
        columns=[-.478,-.39,0,.39,.478]
        lift=[-.02,.003,.005 if pw else .012,.003,-.02]
    for index in range(n):
        variant=(index*7+index//3)%4
        s=Surface(anchor)
        outside,inside=[],[]
        for d,h,mat,brightness in section:
            t=(d-start)/(1-start)
            front,back=[],[]
            for j,u in enumerate(columns):
                # The shoulders are clipped with short straight bevels.
                bevel=max(0,(abs(u)-.34)/.14)
                tip_cut=(.022 if pw else .011)*bevel
                z=LENGTH*(d-tip_cut*max(0,(t-.68)/.32))
                angle=step*u*(1-(.085 if pw else .018)*t)
                flat=1+.63*(1/cos(angle)-1)
                radius=r*(h+lift[j])*flat
                dim=.53 if j in (0,len(columns)-1) else (.82 if abs(u)>.40 else 1)
                tone=brightness*dim
                tint=[tone,tone*(1-.052*t),min(1.,tone*(1-.079*t+.04*sin(t*2*pi)))]
                uv=(u*.70+.5+.28*variant,t*1.4+.13*variant)
                front.append(((radius*cos(angle),radius*sin(angle),z),tint,uv))
                rr=r*(.965+(inner-.965)*t)*flat
                shade=(.21+.7*t**3)*(.56 if abs(u)>.406 else .96)
                back.append(((rr*cos(angle),rr*sin(angle),z),shade,uv))
            outside.append(front)
            inside.append(back)
        for j in range(len(section)-1):
            mat=section[j][2]
            if mat=='Foil':
                mat+=str(variant)
            s.strip(mat,outside[j],outside[j+1],.52 if pw else .78)
            s.strip('Return',inside[j+1],inside[j],.65)
        s.strip('Edge',outside[-1],inside[-1])
        s.strip('Recess',inside[0],outside[0])
        s.strip('Join',[row[0] for row in outside],[row[0] for row in inside])
        s.strip('Join',[row[-1] for row in inside],[row[-1] for row in outside])
        doc.instance(f'Petal_{index+1:02d}',s,index*step,anchor,f'Panel_{variant+1}')
    # Short dark reveals join the sides of the coloured facets, leaving the axis clear.
    joint=Surface()
    for k in range(n):
        def joint_row(depth,h,shade):
            return [((r*h*cos(a),r*h*sin(a),LENGTH*depth),shade,(u,depth))
                    for u in (-.098,0,.098) for a in [(k+.5+u)*step]]
        d2=.959 if pw else .971
        path=[(start-.004,.996,'Join',.5),(.53,.995 if pw else 1.008,'Join',.87),
              (d2,edge-.016,'Edge',.87),(d2,inner+.003,'Return',.63),
              (start-.004,.957,'Recess',.30),(start-.004,.996,'Join',.5)]
        for (d,h,m,v),(d1,h1,_,v1) in zip(path,path[1:]):
            joint.strip(m,joint_row(d,h,v),joint_row(d1,h1,v1))
    doc.instance('Seam_1',joint)

def make(airframe,near):
    pw=airframe in ('f16a','f16b')
    n=16 if pw else 12
    r=.443 if pw else .46
    doc=Asset(airframe,near)
    palette(doc,pw)
    start=collar(doc,r,pw,n)
    panels(doc,r,pw,n,start)
    doc.output()

if __name__=='__main__':
    for name in ('f16a','f16b','f16c','f16d'):
        for near in (True,False):
            make(name,near)
