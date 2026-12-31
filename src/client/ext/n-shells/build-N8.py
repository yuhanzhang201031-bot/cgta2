"""N8  •  original decorative shell meshes. Python 3 + NumPy, no game dependencies.
Coordinates and scale describe only the supplied V175M9 art. Local X points out
from a panel, local Y follows the seam tangent and local Z points aft.
"""
from pathlib import Path
from math import sin, cos, pi
import json
import struct
import numpy as np

OUT = Path(__file__).resolve().parent / "models"
# half separation, height, attachment, end station, reference radius, panel count
SHAPES = {
    "typhoon": (.420, -.050, 7.298, 7.980, .440, 12),
    "rafale":  (.450, -.050, 6.953, 7.630, .430, 16),
    "gripen":  (.000, -.020, 6.399, 7.050, .440, 10),
    "m2000":   (.000, -.020, 6.467, 7.180, .480, 20),
}
# Material swatches are sRGB. Stored as linear baseColorFactors.
PALETTE = {
    "typhoon": ("a69886","aea398","998f82","a59c94","aaa7a0","756c64","80796e"),
    "rafale":  ("595c61","616367","55585c","606166","888b8e","484a4e","605b58"),
    "gripen":  ("b8aa99","b1a491","bbad9b","b4aa9e","99999a","857761","9c907a"),
    "m2000":   ("898583","8d837c","817f81","96908a","b3b2ab","685a53","87817b"),
}

def linear(hex_value):
    s = np.array(list(bytes.fromhex(hex_value))) / 255
    return np.where(s < .04045, s / 12.92, ((s + .055) / 1.055)**2.4)

class BinaryScene:
    def __init__(self, art, far):
        self.far = far
        self.data = bytearray()
        self.doc = dict(asset={"version":"2.0","generator":"N8 original shell art"},
                        scene=0, scenes=[{"name":art,"nodes":[]}], nodes=[], meshes=[],
                        materials=[], accessors=[], bufferViews=[], buffers=[])
        self.swatch = {}
        self.color = {}
        for key, tint in zip(["plate0","plate1","plate2","plate3","band","hem","rail"],PALETTE[art]):
            self.material(key,tint,.72 if key!="band" else .63,.42 if key!="hem" else .46)
        for key,tint,metal,rough in [
            ("edge","c5bcae",.76,.36), ("thread","929396",.68,.43),
            ("joint","403d3b",.60,.55), ("seam","24262a",.43,.57),
            ("return","4e4946",.48,.68), ("shade","29272b",.31,.82),
            ("deep","12151a",.12,.93), ("recess","474347",.26,.83), ("satin","b5b1ad",.61,.52)]:
            self.material(key,tint,metal,rough)

    def material(self, name, col, metal, rough):
        self.color[name] = linear(col)
        self.swatch[name] = len(self.doc["materials"])
        self.doc["materials"].append(dict(name=name, pbrMetallicRoughness=dict(
            baseColorFactor=[round(x,6) for x in self.color[name]]+[1.0],
            metallicFactor=metal, roughnessFactor=rough)))

    def node(self, name, parent=None, **kw):
        i=len(self.doc["nodes"])
        self.doc["nodes"].append(dict(name=name,**kw))
        if parent is None:
            self.doc["scenes"][0]["nodes"].append(i)
        else:
            self.doc["nodes"][parent].setdefault("children",[]).append(i)
        return i

    def attribute(self, arr, kind, component, normalized=False, bounds=False):
        while len(self.data)%4:
            self.data.append(0)
        blob=arr.tobytes()
        index=len(self.doc["bufferViews"])
        self.doc["bufferViews"].append(dict(buffer=0,byteOffset=len(self.data),
            byteLength=len(blob),target=34963 if kind=="SCALAR" else 34962))
        self.data.extend(blob)
        item=dict(bufferView=index,componentType=component,count=len(arr),type=kind)
        if bounds:
            item.update(min=arr.min(axis=0).tolist(),max=arr.max(axis=0).tolist())
        if normalized:
            item["normalized"]=True
        self.doc["accessors"].append(item)
        return len(self.doc["accessors"])-1

    def save(self, file):
        used=sorted({p["material"] for m in self.doc["meshes"] for p in m["primitives"]})
        for mesh in self.doc["meshes"]:
            for p in mesh["primitives"]:
                p["material"]=used.index(p["material"])
        self.doc["materials"]=[self.doc["materials"][i] for i in used]
        self.doc["buffers"]=[{"byteLength":len(self.data)}]
        info=json.dumps(self.doc,separators=(",",":")).encode("utf8")
        info+=b' '*(-len(info)%4)
        self.data.extend(b'\0'*(-len(self.data)%4))
        size=28+len(info)+len(self.data)
        file.write_bytes(struct.pack("<4sIIII",b"glTF",2,size,len(info),0x4e4f534a)+info+
                         struct.pack("<II",len(self.data),0x004e4942)+self.data)
        assert size<=5_000_000
        faces=sum(self.doc["accessors"][p["indices"]]["count"]//3
                  for m in self.doc["meshes"] for p in m["primitives"])
        assert faces<=(5000 if self.far else 60000)
        print(file.name,faces,size)

class Surface:
    def __init__(self, scene, node):
        self.scene,self.node=scene,node
        self.groups={}

    def patch(self, key, rows, shades=1., reverse=False):
        pts=np.asarray(rows,dtype=float)
        h,w,_=pts.shape
        p=pts.reshape(-1,3)
        i,j=np.indices((h-1,w-1))
        a=(i*w+j).ravel()
        faces=np.vstack([np.column_stack(t) for t in [(a,a+1,a+w+1),(a,a+w+1,a+w)]])
        if reverse:
            faces=faces[:,::-1]
        e,f,g=p[faces].transpose(1,0,2)
        n=np.cross(f-e,g-e)
        assert np.min(np.linalg.norm(n,axis=1))>1.e-12, key
        normals=np.zeros_like(p)
        for k in range(3):
            np.add.at(normals,faces[:,k],n)
        normals/=np.linalg.norm(normals,axis=1,keepdims=True)
        rgb=np.broadcast_to(np.array(shades,dtype=float),(h,w,3)).reshape(-1,3)
        if self.scene.far and key not in ("recess","deep"):
            rgb=rgb*self.scene.color[key]/self.scene.color["satin"]
            key="satin"
        elif self.scene.doc["nodes"][self.node]["name"].startswith("Petal_"):
            # Batch details that use the same finish within each independent panel.
            packed={"rail":"edge","thread":"edge","hem":"edge","seam":"joint"}.get(key,key)
            rgb=rgb*self.scene.color[key]/self.scene.color[packed]
            key=packed
        self.groups.setdefault(key,[]).append((p,normals,rgb,faces))

    def finish(self):
        scene=self.scene
        mesh={"name":scene.doc["nodes"][self.node]["name"]+"_surface","primitives":[]}
        scene.doc["nodes"][self.node]["mesh"]=len(scene.doc["meshes"])
        scene.doc["meshes"].append(mesh)
        for key,items in self.groups.items():
            pos,norm,col,faces=zip(*items)
            p=np.vstack(pos).astype("<f4")
            ns=np.vstack(norm).astype("<f4")
            assert np.isfinite(ns).all() and len(p)<65536
            c=np.clip(np.vstack(col)*255+.5,0,255).astype("u1")
            c=np.column_stack([c,np.full(len(c),255,dtype="u1")])
            offset=np.cumsum([0]+[len(v) for v in pos[:-1]])
            index=np.concatenate([v+o for v,o in zip(faces,offset)]).astype("<u2").ravel()
            attributes={"POSITION":scene.attribute(p,"VEC3",5126,bounds=True),
                        "NORMAL":scene.attribute(ns,"VEC3",5126),
                        "COLOR_0":scene.attribute(c,"VEC4",5121,normalized=True)}
            mesh["primitives"].append(dict(attributes=attributes,indices=scene.attribute(index,"SCALAR",5123),
                                            material=scene.swatch[key]))

def interp(x, knots):
    a,b=zip(*knots)
    return float(np.interp(x,a,b))

class Design:
    def __init__(self, model, far):
        self.model,self.far=model,far
        self.half,self.height,self.z,self.end,self.r,self.count=SHAPES[model]
        self.length=self.end-self.z
        self.step=2*pi/self.count
        self.glb=BinaryScene(model,far)
        self.start={"typhoon":.32,"rafale":.205,"gripen":.145,"m2000":.235}[model]
        self.root=self.glb.node("N8_"+model,extras={"lod":"far" if far else "near","nose":"-Z","up":"+Y"})

    def shape(self, v):
        profiles={
            "typhoon":[(-.06,1.047),(.24,1.065),(.34,1.057),(.52,1.030),(.83,.967),(1,.943)],
            "rafale":[(-.06,1.060),(.17,1.067),(.26,1.05),(.48,1.037),(.86,1.002),(1,.988)],
            "gripen":[(-.06,1.060),(.12,1.065),(.28,1.054),(.5,1.024),(.80,.967),(1,.901)],
            "m2000":[(-.06,1.064),(.21,1.073),(.32,1.04),(.58,1.035),(.87,1.020),(1,.997)]}
        return interp(v,profiles[self.model])

    def point(self, angle, r, v):
        x,y=self.r*r*cos(angle),self.r*r*sin(angle)
        if self.half:
            # Only the facing side of a twin is tucked in. Smooth, bounded blend.
            limit=self.half-.007
            width=.069 if self.model=="typhoon" else .046
            d=x*self.inward-(limit-width)
            if d>0:
                x=self.inward*(limit-width+width*np.tanh(d/width))
        return np.array([x,y,self.length*v])

    def strip(self, surface, key, samples, steps, a=0., b=2*pi, reverse=False):
        angles=np.linspace(a,b,steps+1)
        rows=[[self.point(theta,r,v) for theta in angles] for v,r,shade in samples]
        shades=[[[shade]*3 for theta in angles] for v,r,shade in samples]
        surface.patch(key,rows,shades,reverse)

    def casing(self, parent):
        # An open folded edge. There is no face spanning the opening.
        n=self.count*(3 if self.far else 8)
        s=Surface(self.glb,self.glb.node("Trim_"+str(self.slot),parent))
        start=self.start
        band=self.shape(start)
        if self.far:
            self.strip(s,"band",[(-.055,1.036,.40),(.025,1.074,.84),(start,band+.008,.73),
                                 (start+.002,band-.041,.38)],n)
        else:
            self.strip(s,"joint",[(-.055,1.036,.38),(-.009,1.065,.49),(.021,1.069,.90)],n)
            self.strip(s,"band",[(.021,1.069,.83),(.032,1.08,1),
                     (start*.46,1.082,.85),(start*.74,band+.015,.69),
                     (start*.76,band+.003,.36)],n)
            self.strip(s,"seam",[(start*.76,band+.003,.75),(start*.816,band+.002,.54)],n)
            self.strip(s,"edge",[(start*.816,band+.002,.72),(start*.843,band+.013,.93),
                        (start*.943,band+.014,.80),(start*.978,band+.008,.90),
                        (start*.991,band-.004,.69)],n)
            self.strip(s,"joint",[(start*.991,band-.004,.82),(start+.01,band-.054,.42)],n)
            for i in range(self.count):
                a=(i+.5)*self.step
                self.strip(s,"joint",[(.034,1.081,.55),(start*.46,1.084,.8),
                           (start*.732,band+.019,.5)],1,a-.0039,a+.0039)
                for side in (-1,1):
                    theta=a+side*self.step*.14
                    self.stud(s,theta,start*.46,1.083,.010,False)

        # Recessed seam skin and painted falloff down the open return.
        end={"typhoon":.942,"rafale":.986,"gripen":.947,"m2000":.986}[self.model]
        sections=[start-.025,(start+end)*.5,end] if self.far else [start-.035,start+.04,.5,.7,.85,end]
        base=[(v,self.shape(v)-.059,.68 if v<.75 else .83) for v in sections]
        self.strip(s,"seam",base,n)
        self.strip(s,"joint",[(end,self.shape(end)-.059,.86),(end-.003,self.shape(end)-.093,.68)],n)
        a=self.shape(end)-.093
        if self.far:
            self.strip(s,"recess",[(end-.003,a,.66),(.75,.838,.37),(.3,.810,.13),(-.055,.782,.08)],n)
            # The low-detail game fuselage is narrower ahead of the opening.
            # This extension overlaps its outer surface but leaves the center open.
            self.strip(s,"deep",[(-.055,.782,.84),(-.40,.733,.67),(-.86,.685,.40)],n)
            waist=.986 if self.half else .87
            self.strip(s,"band",[(-.86,.803,.32),(-.36,waist,.49),(-.055,1.036,.39)],n)
            self.strip(s,"deep",[(-.86,.685,.24),(-.86,.803,.50)],n)
        else:
            self.strip(s,"return",[(end-.003,a,.65),(end-.022,a-.007,.83),
                                 (.835,min(.884,a-.008),.33),(.778,.847,.24)],n,reverse=False)
            self.strip(s,"shade",[(.778,.847,.90),(.72,.842,.67),(.56,.823,.47),(.44,.813,.28)],n,reverse=False)
            self.strip(s,"deep",[(.44,.813,.59),(.24,.794,.48),(.10,.780,.34),(-.055,.818,.27)],n,reverse=False)
            for i in range(self.count):
                theta=(i+.5)*self.step
                self.strip(s,"seam",[(end-.025,a-.010,.99),(.835,min(.884,a-.008)-.003,.75),
                          (.778,.844,.39),(.72,.839,.32),(.56,.820,.2)],1,theta-.008,theta+.008,False)
                self.strip(s,"hem",[(end-.027,a-.011,.43),(.835,min(.884,a-.008)-.004,.23),
                          (.778,.843,.125)],1,theta+.008,theta+.013,False)
            self.strip(s,"deep",[(-.055,.818,.27),(-.055,1.036,.67)],n)
        s.finish()

    def stud(self, surface, alpha, v, r, size, onleaf):
        # Tiny flat metal fastener with a rolled rim.
        rows=[]
        for scale,lift in [(1.,.0002),(.78,.0036),(.48,.0038),(.33,.0015)]:
            row=[]
            for a in np.linspace(0,2*pi,7):
                p=self.point(alpha+scale*size*cos(a),r+lift,v+scale*size*sin(a)*self.r/self.length)
                row.append(self.local(p) if onleaf else p)
            rows.append(row)
        surface.patch("edge",rows,[[[q]*3]*7 for q in [.38,.93,.91,.18]])
        # A dark inset head covers only this small rivet.
        rows=[]
        for vshift in (-.40,.40):
            row=[]
            for ang in (-.40,.40):
                p=self.point(alpha+size*ang,r+.0012,v+size*vshift*self.r/self.length)
                row.append(self.local(p) if onleaf else p)
            rows.append(row)
        surface.patch("joint",rows,.85)

    def local(self,p):
        return self.basis@(p-self.pivot)

    def width(self,t):
        if self.model=="typhoon":
            return interp(t,[(0,.452),(.055,.464),(.40,.420),(.94,.335),(1,.318)])
        if self.model=="gripen":
            return interp(t,[(0,.474),(.4,.484),(.88,.450),(.91,.416),(.985,.416),(1,.390)])
        if self.model=="rafale":
            return .486-.012*t
        return .478-.008*t

    def tail(self,u):
        if self.model=="typhoon":
            return 1.-.018*max(0,(abs(u)-.72)/.28)
        if self.model=="gripen":
            return 1.-.025*max(0,(abs(u)-.85)/.15)
        if self.model=="rafale":
            return 1.-.007*max(0,(abs(u)-.87)/.13)
        return 1.-.007*max(0,(abs(u)-.74)/.26)

    def radius(self,u,t):
        v=self.start+(self.tail(u)-self.start)*t
        a=abs(u)
        # Each family gets its own folds, bevel width and surface crown.
        if self.model=="typhoon":
            bevel=interp(a,[(0,.018),(.42,.017),(.73,.009),(.88,.003),(.96,.002),(1,-.012)])
        elif self.model=="rafale":
            bevel=interp(u,[(-1,-.012),(-.94,.001),(-.84,.003),(.68,.003),(.84,.009),(.955,.008),(1,-.006)])
        elif self.model=="gripen":
            bevel=interp(a,[(0,.013),(.49,.010),(.84,.002),(.952,.001),(1,-.008)])
        else:
            bevel=interp(u,[(-1,-.008),(-.91,.001),(-.77,.002),(.60,.003),(.78,.008),(.94,.008),(1,-.004)])
        fold=interp(t,[(0,-.017),(.026,0),(.054,.003),(.91,0),(.98,.001),(1,-.006)])
        return self.shape(v)+bevel+fold

    def at(self,u,t,lift=0):
        v=self.start+(self.tail(u)-self.start)*t
        return self.local(self.point(self.alpha+u*self.width(t)*self.step,self.radius(u,t)+lift,v))

    def petal(self,parent,i):
        self.alpha=i*self.step
        a=self.alpha
        self.pivot=self.point(a,self.radius(0,0),self.start)
        self.basis=np.array([[cos(a),sin(a),0],[-sin(a),cos(a),0],[0,0,1]])
        node=self.glb.node(f"Petal_{self.slot}_{i:02d}", parent,translation=self.pivot.tolist(),
                           rotation=[0.,0.,sin(a/2),cos(a/2)])
        s=Surface(self.glb,node)
        if self.far:
            uu=[-1,0,1]
            tt=[0,.38,.89,1]
        else:
            uu={
                "typhoon":[-1,-.96,-.88,-.73,-.58,-.42,-.24,0,.24,.42,.58,.73,.88,.96,1],
                "rafale":[-1,-.94,-.84,-.65,-.39,-.15,0,.22,.46,.68,.84,.955,1],
                "gripen":[-1,-.952,-.84,-.68,-.49,-.31,-.13,0,.13,.31,.49,.68,.84,.952,1],
                "m2000":[-1,-.91,-.77,-.48,-.25,0,.24,.41,.60,.78,.94,1]}[self.model]
            tt=[0,.026,.054,.11,.19,.27,.38,.49,.58,.67,.78,.86,.90,.935,.966,.98,1]
            if self.model=="gripen":tt=[*tt[:12],.88,.91,.955,.985,1]
        colors=[]
        for t in tt:
            row=[]
            for j,u in enumerate(uu):
                shade=interp(t,[(0,.25),(.026,.64),(.065,.78),(.38,.86),(.68,.79),(.86,.69),(.965,.54),(1,.84)])
                shade*=interp(abs(u),[(0,1),(.71,.98),(.90,.91),(.96,1),(1,.59)])
                stain=np.clip((t-.33)*1.4,0,1)
                grain=1+.046*sin(j*16.4+i*19.3)+.028*cos(j*31.7+i*7.6+t*34)
                tint=np.array([1.-.09*stain,1.-.078*stain,1.+.014*stain])
                if self.model in ["gripen","m2000"]:
                    tint=np.array([1.,1.-.08*stain,1.-.14*stain])
                row.append(shade*grain*tint)
            colors.append(row)
        key="plate"+str((i*3+i//4)%4)
        s.patch(key,[[self.at(u,t) for u in uu] for t in tt],colors)
        # The exposed underside of each plate is separate from the seam skin.
        bottom=-.041 if self.model!="typhoon" else -.053
        for u in [-1,1]:
            s.patch("joint",[[self.at(u,t),self.at(u,t,bottom)] for t in tt],.79,reverse=u<0)
        underneath=[0,.054,.27,.58,.86,.91,.98,1] if not self.far else [0,.89,1]
        s.patch("joint",[[self.at(u,t,bottom) for u in uu] for t in underneath],.75,True)
        s.patch("seam",[[self.at(u,0,b) for u in uu] for b in [0,bottom]],.8,True)
        s.patch("hem",[[self.at(u,1,b) for u in uu] for b in ([0,bottom] if self.far else [0,-.009,bottom])],
                .83 if self.far else [[[c]*3]*len(uu) for c in [1,.94,.46]])
        if not self.far:
            self.finish_panel(s,i)
        s.finish()

    def finish_panel(self,s,i):
        def rim(key,u1,u2,t0,t1,height,shade):
            lengths=[t0,t0+.12*(t1-t0),(t0+t1)*.5,t1-.12*(t1-t0),t1]
            rr=[(u1,.0013),(u1+(u2-u1)*.2,height),(u2-(u2-u1)*.22,height),(u2,.0013)]
            s.patch(key,[[self.at(u,t,h) for u,h in rr] for t in lengths],
                    [[[shade*c]*3 for c in [.55,.91,1,.64]] for t in lengths])
        def pin(u,t,scale=.011):
            angle=self.alpha+u*self.width(t)*self.step
            v=self.start+(self.tail(u)-self.start)*t
            self.stud(s,angle,v,self.radius(u,t)+.0017,scale,True)
        if self.model=="typhoon":
            for sign in [-1,1]:
                rim("rail",sign*.78-.054,sign*.78+.054,.066,.84,.009,.79)
                pin(sign*.51,.101,.014)
                pin(sign*.55,.893,.009)
            rim("rail",-.27,.27,.015,.098,.014,.90)
            rim("joint",-.19,.19,.042,.07,.016,.82)
        elif self.model=="rafale":
            rim("rail",.72,.84,.047,.91,.005,.84)
            for u in [-.62,.54]:
                pin(u,.087,.009)
                pin(u,.883,.007)
            for u in [-.55,.49]:
                for j in range(2):
                    pin(u,.248+j*.064,.0055)
        elif self.model=="gripen":
            for sign in [-1,1]:
                rim("hem",sign*.86-.026,sign*.86+.026,.033,.846,.004,.71)
                pin(sign*.6,.08,.011)
            rim("rail",-.22,.22,.023,.073,.008,.87)
            rim("hem",-.20,.20,.955,.99,.004,.67)
        else:
            rim("rail",.75,.90,.043,.963,.0075,.83)
            rim("joint",-.94,-.865,.054,.92,.003,.81)
            pin(-.42,.086,.009)
            pin(.34,.086,.009)
            pin(.34,.898,.007)
        # Hand-authored, interrupted fine edge wear, no emissive elements.
        for side in [-1,1]:
            u=side*(.77+.031*sin(9*i))
            rim("thread",u-.008,u+.008,.11+.07*cos(i),.33+.05*sin(i),.0025,.57)
            rim("hem",u-.017,u+.017,.76+.046*cos(3*i),.91,.002,.54)

    def build(self):
        for slot,x in enumerate(([-self.half,self.half] if self.half else [0]),start=1):
            self.slot=slot
            self.inward=1 if x<0 else -1
            node=self.glb.node("Nozzle_"+str(slot),self.root,translation=[x,self.height,self.z])
            self.casing(node)
            for i in range(self.count):
                self.petal(node,i)
        self.glb.save(OUT/(self.model+("-far.glb" if self.far else "-near.glb")))

if __name__=="__main__":
    OUT.mkdir(parents=True,exist_ok=True)
    for aircraft in SHAPES:
        for distant in [False,True]:
            Design(aircraft,distant).build()

