"""N6 | Freestanding, open cosmetic tail trims for Wings of Peace V175M9.
Python 3.10+ with numpy and Pillow. Run from this directory to rebuild art/*.glb.
Only game art coordinates are used. All shape subdivisions, bevels, hues and
wear patterns are artistic choices, not specifications or mechanical data.
"""
import hashlib
import io
import json
import math
from pathlib import Path
import struct
import numpy as np
from PIL import Image

# Game anchors in part coordinates. Tail edge = z + LENGTH. X is the half spacing.
LENGTH = .806
PROFILES = {
    'j16':  dict(style='WS10', x=1.4, y=-.5, z=9.65, r=.56,  count=18, tip=.934, cuff=.278, tone='bdb9af', band='827d79', seed=16),
    'j11b': dict(style='WS10', x=1.4, y=-.5, z=9.65, r=.544, count=18, tip=.914, cuff=.248, tone='b9afa1', band='888078', seed=11),
    'j15':  dict(style='AL31', x=1.4, y=-.5, z=9.65, r=.544, count=16, tip=.873, cuff=.312, tone='8f9090', band='756f68', seed=15),
    'su34': dict(style='AL31', x=1.45,y=-.52,z=9.93, r=.58,  count=16, tip=.886, cuff=.293, tone='96918d', band='79797b', seed=34),
}
HERE = Path(__file__).resolve().parent

def linear(hex_code):
    return [round(((c / 255 + .055)/1.055)**2.4, 6) for c in bytes.fromhex(hex_code)]

def worn_steel(seed):
    """Tile of drawn grain and broad tonal mottling, generated from noise."""
    rnd = np.random.default_rng(seed)
    size = (512, 512)
    def field(w, h):
        patch = np.clip(127 + rnd.normal(0, 37, (h, w)), 0, 255).astype('uint8')
        return (np.array(Image.fromarray(patch).resize(size, Image.Resampling.BICUBIC), float)-127)/37
    grain = field(400, 18)*4.8 + field(50, 12)*5 + field(512, 512)*3.2 + field(12, 8)*6
    stain = field(9, 7)
    diffuse = np.stack([230+grain+stain*4,231+grain,232+grain-stain*5], axis=2)
    rough = np.stack([grain*0+255,213-grain*1.65+field(16, 5)*10,245-grain*.27], axis=2)
    for rgb in (diffuse, rough):
        out = io.BytesIO()
        Image.fromarray(np.clip(rgb,0,255).astype('uint8')).save(out,format='PNG')
        yield out.getvalue()

class Document:
    def __init__(self, name, seed, near):
        self.data = bytearray()
        self.g = dict(asset=dict(version='2.0',generator='N6 original art / build.py'),
                      scene=0, scenes=[dict(nodes=[0])], nodes=[dict(name=name,children=[])],
                      meshes=[], materials=[], bufferViews=[], accessors=[])
        if near:
            self.g['images'] = [dict(bufferView=self.view(data),mimeType='image/png') for data in worn_steel(seed)]
            self.g['textures'] = [dict(source=i) for i in range(2)]
        self.near = near
        self.mats = {}

    def material(self,name,color,metal,rough,grain=False):
        pbr = dict(baseColorFactor=linear(color)+[1], metallicFactor=metal, roughnessFactor=rough)
        if self.near and grain:
            pbr.update(baseColorTexture={'index':0}, metallicRoughnessTexture={'index':1})
        self.mats[name]=len(self.g['materials'])
        self.g['materials'].append(dict(name=name,pbrMetallicRoughness=pbr))

    def node(self,name,parent,**props):
        idx=len(self.g['nodes'])
        self.g['nodes'][parent].setdefault('children',[]).append(idx)
        self.g['nodes'].append(dict(name=name,**props))
        return idx

    def view(self,content,target=None):
        view=dict(buffer=0,byteOffset=len(self.data),byteLength=len(content))
        if target: view['target']=target
        self.data.extend(content)
        self.data.extend(b'\0'*(-len(self.data)%4))
        self.g['bufferViews'].append(view)
        return len(self.g['bufferViews'])-1

    def accessor(self,arr,kind,position=False):
        indices = kind=='SCALAR'
        data = np.asarray(arr,dtype='<u2' if indices else '<f4')
        view = self.view(data.tobytes(),34963 if indices else 34962)
        a=dict(bufferView=view,componentType=5123 if indices else 5126,count=len(data),type=kind)
        if position:
            a.update(min=data.min(axis=0).tolist(),max=data.max(axis=0).tolist())
        self.g['accessors'].append(a)
        return len(self.g['accessors'])-1

    def mesh(self,name,batch):
        if not self.near:
            # A single primitive per far object. Bake swatches into vertex colour
            # while retaining a useful base colour for simplified viewers.
            target='Band' if name=='TrimBand' else 'Steel'
            def base(key):
                return self.g['materials'][self.mats[key]]['pbrMetallicRoughness']['baseColorFactor'][:3]
            merged,indices=[],[]
            reference=base(target)
            for key,(verts,idx) in batch.items():
                scale=[v/t for v,t in zip(base(key),reference)]
                indices.extend(i+len(merged) for i in idx)
                for v in verts:
                    gain=.58 if key=='Return' else .84
                    shade=tuple(min(1,c*s*gain) for c,s in zip(v[6:9],scale))
                    merged.append(v[:6]+shade+v[9:])
            batch={target:(merged,indices)}
        primitives=[]
        for key,(verts,idx) in batch.items():
            assert len(verts)<65536
            v=np.asarray(verts)
            attrib=dict(POSITION=self.accessor(v[:,0:3],'VEC3',True),
                        NORMAL=self.accessor(v[:,3:6],'VEC3'),
                        COLOR_0=self.accessor(v[:,6:9],'VEC3'))
            if 'baseColorTexture' in self.g['materials'][self.mats[key]]['pbrMetallicRoughness']:
                attrib['TEXCOORD_0']=self.accessor(v[:,9:11],'VEC2')
            primitives.append(dict(attributes=attrib,indices=self.accessor(idx,'SCALAR'),material=self.mats[key]))
        self.g['meshes'].append(dict(name=name,primitives=primitives))
        return len(self.g['meshes'])-1

    def save(self,file):
        used=sorted({p['material'] for m in self.g['meshes'] for p in m['primitives']})
        for mesh in self.g['meshes']:
            for primitive in mesh['primitives']:
                primitive['material']=used.index(primitive['material'])
        self.g['materials']=[self.g['materials'][i] for i in used]
        self.g['buffers']=[dict(byteLength=len(self.data))]
        metadata=json.dumps(self.g,ensure_ascii=True,separators=(',',':')).encode()
        metadata+=b' '*(-len(metadata)%4)
        header=struct.pack('<4sII',b'glTF',2,28+len(metadata)+len(self.data))
        binary=header+struct.pack('<I4s',len(metadata),b'JSON')+metadata
        binary+=struct.pack('<I4s',len(self.data),b'BIN\0')+self.data
        file.write_bytes(binary)
        print(file.name,len(binary),hashlib.sha256(binary).hexdigest())

def unit(v):
    length=math.sqrt(sum(c*c for c in v))
    assert length>1e-10
    return tuple(c/length for c in v)

def normal(a,b,c):
    x,y,z = (b[i]-a[i] for i in range(3))
    u,v,w = (c[i]-a[i] for i in range(3))
    return unit((y*w-z*v,z*u-x*w,x*v-y*u))

def tint(value,factor):
    return tuple(min(1,max(0,v*factor)) for v in value)

class Surface:
    """Build one angular panel or a complete ring around a local Z axis."""
    def __init__(self,spec,near,pivot=(0,0,0)):
        self.r=spec['r']
        self.step=math.tau/spec['count']
        self.near=near
        self.pivot=pivot
        self.batch={}
        self.uv_shift=0

    def point(self,u,r,z,color):
        angle=u*self.step
        x=self.r*r*math.cos(angle)-self.pivot[0]
        y=self.r*r*math.sin(angle)
        return (x,y,z-self.pivot[2]),color,(u*.53+.5+self.uv_shift,z/LENGTH)

    def face(self,mat,points,radial=False):
        verts,idx=self.batch.setdefault(mat,([],[]))
        start=len(verts)
        n=normal(*(p[0] for p in points[:3]))
        for xyz,c,uv in points:
            direction=n
            if radial:
                radius=math.hypot(xyz[0]+self.pivot[0],xyz[1])
                radial_dot=((xyz[0]+self.pivot[0])*n[0]+xyz[1]*n[1])/radius
                direction=unit((radial_dot*(xyz[0]+self.pivot[0])/radius,radial_dot*xyz[1]/radius,n[2]))
            verts.append(xyz+direction+c+uv)
        idx.extend((start,start+1,start+2))
        if len(points)==4:
            idx.extend((start,start+2,start+3))

    def strip(self,mat,lower,upper,smooth=False):
        for a,b,c,d in zip(lower,lower[1:],upper[1:],upper):
            self.face(mat,[a,b,c,d],smooth)

    def sweep(self,key,z0,r0,z1,r1,n,start,end,c=(1,1,1),d=None):
        u=np.linspace(start,end,n+1)
        self.strip(key,[self.point(a,r0,z0,c) for a in u],[self.point(a,r1,z1,d or c) for a in u],True)

def make_bands(spec,near):
    shell=Surface(spec,near)
    count=spec['count']
    cuff=spec['cuff']
    pale=spec['style']=='WS10'
    rim=1.055 if pale else 1.068
    mid=cuff*(.57 if pale else .37)
    # Axial stations of the visible rolled collar. The last path returns along
    # the dark reverse surface of the sheet, leaving a through opening.
    sections=[
        (-.042,1.017,'Band'),(-.008,1.067,'Edge'),(.009,1.079,'Band'),
        (mid-.018,rim,'Edge'),(mid-.012,rim+.007,'Band'),(mid-.003,rim+.006,'Joint'),
        (mid+.002,rim-.016,'Joint'),(mid+.01,rim-.015,'Edge'),(mid+.015,rim,'Band'),
        (cuff-.044,1.046,'Band'),(cuff-.028,1.043,'Edge'),(cuff-.019,1.045,'Joint'),
        (cuff-.013,1.039,'Band'),(cuff-.005,1.042,'Edge'),(cuff,1.034,'Joint'),
        (cuff,1.002,'Shade'),(cuff-.022,.975,'Shade'),
        (.202,.89,'Shade'),(.176,.813,'Shade'),(.164,.738,'Shade'),
        (.124,.738,'Shade'),(-.042,.975,'Joint'),(-.042,1.017,'Band')]
    if not near:
        sections=[sections[k] for k in [0,2,3,6,8,13,16,19,20,21,22]]
    segments=count*(6 if near else 2)
    for (z,r,mat),(zz,rr,_) in zip(sections,sections[1:]):
        if mat=='Shade':
            light=lambda v: tint((.88,.90,1),max(.18,min(.92,(v-.694)*2.9)))
            shell.sweep(mat,z,r,zz,rr,segments,0,count,light(r),light(rr))
        else:
            shell.sweep(mat,z,r,zz,rr,segments,0,count)
    if near:
        # Faint joins in the forward strip, with a pair of recessed pin marks.
        for i in range(0,count,2):
            where=i+.17
            r_at=lambda v: 1.079+(rim-1.079)*(v-.009)/(mid-.027)
            for z0,z1 in [(.014,mid-.023)]:
                shell.sweep('Joint',z0,r_at(z0)+.002,z1,r_at(z1)+.002,1,where-.005,where+.005)
            for du in [-.05,.05]:
                v=mid-.041
                ring=[shell.point(where+du+.019*math.cos(a),r_at(v+.004*math.sin(a))+.0025,
                                  v+.004*math.sin(a),(.68,.64,.62)) for a in np.linspace(0,math.tau,9)]
                center=shell.point(where+du,r_at(v)+.0026,v,(.53,.48,.46))
                for a,b in zip(ring,ring[1:]):
                    shell.face('Joint',[center,a,b])
    return shell

def make_panel(spec,near,index):
    pale=spec['style']=='WS10'
    tip=spec['tip']
    start=spec['cuff']-.023
    length=LENGTH-start
    base=1.016
    pivot=(spec['r']*base,0,start)
    panel=Surface(spec,near,pivot)
    panel.uv_shift=(index*.381966+spec['seed']*.123)%1
    variation=math.sin(index*4.2+spec['seed'])
    slot=.956 + .038*variation
    plate='Titanium' if index%4 in (1,2) else 'Steel'
    def r(t):
        return base+(tip-base)*t+(.006 if pale else .024)*math.sin(t*math.pi)
    def width(t):
        if pale:
            return .491-.036*t*t-.022*max(0,(t-.961)/.039)
        return .461-.038*t+.011*math.sin(t*4)-.02*max(0,(t-.968)/.032)
    def z(t):
        return start+length*t
    def crown(f):
        if pale:
            return .008*(1-f*f)-.008*max(0,(abs(f)-.91)/.09)
        return .022*(1-f*f)+.012*max(0,(abs(f)-.58)/.24)*(1 if abs(f)<.9 else 0)-.008*max(0,(abs(f)-.93)/.07)
    def point(f,t,col,offset=0):
        return panel.point(f*width(t),r(t)+crown(f)+offset,z(t),col)
    cols=[-1,-.91,-.76,-.56,0,.56,.76,.91,1] if near else [-1,-.79,0,.79,1]
    if pale:
        rows=[(0,(.33,.31,.30)),(.07,(.70,.73,.78)),(.14,(.92,.9,.82)),(.23,(.97,.96,.94)),
              (.35,(.88,.89,.90)),(.65,(.97,.96,.91)),(.84,(.93,.90,.85)),(.96,(.74,.69,.65)),
              (.989,(.64,.60,.58)),(1,(.64,.60,.58))]
    else:
        rows=[(0,(.40,.40,.44)),(.08,(.56,.58,.70)),(.18,(.73,.76,.91)),(.26,(.95,.82,.67)),
              (.35,(.92,.88,.79)),(.60,(.86,.85,.87)),(.82,(.82,.79,.77)),(.96,(.62,.63,.67)),
              (.986,(.53,.53,.55)),(1,(.55,.54,.51))]
    if not near:
        rows=[rows[k] for k in [0,2,6,9]]
    def row(t,color):
        return [point(f,t,tint(color,slot*(.56 if abs(f)==1 else 1))) for f in cols]
    for (t,a),(tt,b) in zip(rows,rows[1:]):
        panel.strip('Edge' if t>.98 else plate,row(t,a),row(tt,b))
    # Each side wall turns inward. The tips have a narrow polished return.
    for edge in [-1,1]:
        for (t,_),(tt,_) in zip(rows,rows[1:]):
            v=[point(edge,t,(.78,.75,.73)),point(edge,tt,(.86,.86,.85)),
               panel.point(edge*width(tt),r(tt)-.041,z(tt),(.34,.33,.33)),
               panel.point(edge*width(t),r(t)-.041,z(t),(.28,.27,.27))]
            panel.face('Joint',v if edge==-1 else v[::-1])
    border=[point(f,1,(.83,.81,.79)) for f in cols]
    lip=[panel.point(f*width(1),tip-.041,LENGTH,(.47,.46,.44)) for f in cols]
    if near:
        fold=[panel.point(f*width(1),tip-.012,LENGTH,(1,.98,.95)) for f in cols]
        panel.strip('Edge',border,fold)
        panel.strip(plate,fold,lip)
    else:
        panel.strip('Edge',border,lip)
    # Shaded visual return of the same sheet. No disc, fan or cap.
    inward=[(1,.78),(.98,.70),(.9,.45),(.72,.23),(.43,.08),(0,.015)] if near else [(1,.78),(.72,.23),(0,.02)]
    def inner_row(t,shade):
        return [panel.point(f*width(t),r(t)-.041,z(t),tint((1,.94,.86),shade*(.58 if abs(f)==1 else 1))) for f in cols]
    for (t,c),(tt,d) in zip(inward,inward[1:]):
        panel.strip('Return',inner_row(t,c),inner_row(tt,d))
    panel.strip('Joint',inner_row(0,.1),row(0,(.35,.35,.35)))
    # One alternating recessed overlap fills the angular gap to the next panel.
    gaps=[0,.21,.60,.93,.989] if near else [0,.55,.989]
    for a,b in zip(gaps,gaps[1:]):
        panel.sweep('Joint',z(a),r(a)-.022,z(b),r(b)-.022,2,.35,.65)
        panel.sweep('Shade',z(b),r(b)-.046,z(a),r(a)-.046,2,.35,.65)
    panel.sweep('Edge',z(.989),r(.989)-.022,z(.989),r(.989)-.046,2,.35,.65)
    if near:
        # Small pressed marks and bevels are on the outer skin only.
        def stamp(f,t,span):
            facets=8
            def loop(scale,rise,color):
                return [point(f+math.cos(a)*span*scale,t+math.sin(a)*span*scale*.16,color,rise)
                        for a in np.linspace(0,math.tau,facets+1)]
            outer=loop(1,.002,(.56,.55,.53))
            glint=loop(.78,.004,(.90,.89,.89))
            inside=loop(.56,.0042,(.48,.46,.44))
            panel.strip('Edge',outer,glint)
            panel.strip('Joint',glint,inside)
            center=point(f,t,(.68,.65,.64),.004)
            for v,w in zip(inside,inside[1:]):
                panel.face('Joint',[center,v,w])
        if pale:
            for f in (-.50,.50):
                stamp(f,.125,.057)
                stamp(f,.215,.045)
            stamp(0,.772,.040)
        else:
            for f in (-.41,.41):
                stamp(f,.115,.060)
                stamp(f,.847,.038)
            # Narrow axial stepped shoulders on the darker set.
            for f in [-.73,.73]:
                for a,b in [(.13,.30),(.30,.56),(.56,.84),(.84,.933)]:
                    def shoulder(t):
                        return [point(f+v,t,(s,s,s),h) for v,s,h in
                                [(-.048,.45,.002),(-.021,.9,.011),(.021,.80,.011),(.048,.36,.002)]]
                    panel.strip(plate,shoulder(a),shoulder(b))
    return panel,pivot

def build(aircraft,near):
    p=PROFILES[aircraft]
    level='near' if near else 'far'
    doc=Document(f'N6_{aircraft}_{level}',p['seed'],near)
    doc.material('Band',p['band'],.67,.57,True)
    doc.material('Edge','bcb7ad' if p['style']=='WS10' else 'a19d97',.76,.42,True)
    doc.material('Steel',p['tone'],.64,.53 if near else .60,True)
    doc.material('Titanium','b3b4b3' if p['style']=='WS10' else '868994',.62,.55,True)
    doc.material('Shade','292a2f',.27,.79)
    doc.material('Joint','423f40',.52,.65)
    doc.material('Return','746e65' if p['style']=='WS10' else '676469',.32,.77,True)
    ring=doc.mesh('TrimBand',make_bands(p,near).batch)
    panels=[]
    for i in range(p['count']):
        surface,pivot=make_panel(p,near,i)
        mesh=doc.mesh(f'Fold_{i+1:02}',surface.batch)
        panels.append((mesh,pivot))
    for side,sign in [(1,-1),(2,1)]:
        root=doc.node(f'Nozzle_{side}',0,translation=[sign*p['x'],p['y'],p['z']])
        doc.node(f'Band_{side}',root,mesh=ring)
        for i,(mesh,(radius,_,base)) in enumerate(panels):
            angle=math.tau*(i+.5)/len(panels)
            doc.node(f'Petal_{side}_{i+1:02}',root,mesh=mesh,
                     translation=[radius*math.cos(angle),radius*math.sin(angle),base],
                     rotation=[0,0,math.sin(angle/2),math.cos(angle/2)])
    directory=HERE/'art'
    directory.mkdir(exist_ok=True)
    doc.save(directory/f'{aircraft}-nozzles-{level}.glb')

if __name__=='__main__':
    for aircraft in PROFILES:
        for near in [True,False]:
            build(aircraft,near)
