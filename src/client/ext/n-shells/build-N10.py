"""N10 | Wings of Peace • game-space ornament source. Run in this folder with Python 3, NumPy and Pillow."""
import io, json, hashlib, math, struct
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

BASE = Path(__file__).resolve().parent
SLOTS = json.loads((BASE / 'slots.json').read_text(encoding='utf-8'))
TAU = math.tau
# Art direction per silhouette. Colors in sRGB, sizes relative to the game's art bounding boxes.
# count, last edge radius, collar extent, cover onset, stagger, finish palette
STYLE = {
 'mig21': (24,.867,.245,.263,.007, ('87928e','493d36','b38d62','ccc3a4','867461','667377','4b555e','cfaa6a')),
 'mig23': (14,.834,.297,.312,.044, ('76755e','343c48','777f88','cac3ac','535e6d','747d8b','3e485c','cb7d49')),
 'su15':  (20,.872,.222,.249,.009, ('a5b0af','435452','aab7ae','e2d6b7','818b92','929692','586676','568f86')),
 'su17':  (12,.896,.259,.279,.031, ('808261','403c38','97855f','d8bd90','81705c','645c51','565666','c69759')),
 'su24':  (16,.852,.314,.336,.026, ('909da7','364453','859cac','c8cbbe','606e7b','778592','445369','7baea9'))
}
def tone(h, weight=1.):
    return tuple((int(h[i:i+2],16)/255)**2.2 * weight for i in (0,2,4))

def mul(c, gain):
    return tuple(v*gain for v in c)

def blend(a,b,u):
    return tuple(x*(1-u)+y*u for x,y in zip(a,b))

def brushed_finish():
    """Generate wrapping abrasive grain and sparse scratches. R/G/B are base color multipliers."""
    rng=np.random.default_rng(17509)
    w,h=512,256
    grain=rng.normal(0,3.4,(h,w))+rng.normal(0,2.7,(h,1))
    for scale,amount in [(16,3.1),(64,2.6),(128,1.8)]:
        a=rng.normal(size=(h//scale,w//scale))
        p=np.pad(a,1,mode='wrap').astype('float32')
        layer=Image.fromarray(p).resize((w+2*scale,h+2*scale),Image.Resampling.BICUBIC)
        grain+=amount*np.asarray(layer)[scale:-scale,scale:-scale]
    scratch=Image.new('L',(w,h),128)
    brush=ImageDraw.Draw(scratch)
    for _ in range(150):
        x=int(rng.integers(18,w-50)); y=int(rng.integers(4,h-5))
        brush.line([(x,y),(x+int(rng.integers(3,46)), y+int(rng.integers(-2,3)))],fill=int(rng.integers(73,157)))
    grain+=np.asarray(scratch,dtype=float)-128
    out=io.BytesIO()
    Image.fromarray(np.clip(233+grain,0,255).astype('uint8')).convert('RGB').save(out,format='PNG',optimize=True)
    return out.getvalue()

class PatchSet:
    def __init__(self,name,metal,rough):
        self.name=name
        self.metal,self.rough=metal,rough
        self.points=[]
        self.indices=[]
        self.seams=[]

    def grid(self,rows,cols,sample,loop=False):
        """Angular tangent crossed with the longitudinal tangent gives the visible face."""
        offset=len(self.points)
        for j in range(rows):
            for i in range(cols+1):
                xyz,c,uv=sample(j,i/cols)
                self.points.append((*xyz,*c,*uv))
                if j and i:
                    d=offset+j*(cols+1)+i
                    a=d-cols-2
                    self.indices.extend([(a,a+1,d),(a,d,d-1)])
        if loop:
            for j in range(rows):
                k=offset+j*(cols+1)
                self.seams.append((k,k+cols))

    def finish(self,scale):
        data=np.asarray(self.points,dtype=float)
        pos=data[:,:3]*scale
        idx=np.asarray(self.indices,dtype=int)
        a,b,c=pos[idx].transpose(1,0,2)
        fn=np.cross(b-a,c-a)
        good=np.linalg.norm(fn,axis=1)>1e-11
        idx=idx[good]
        fn=fn[good]
        normals=np.zeros_like(pos)
        for corner in range(3):
            np.add.at(normals,idx[:,corner],fn)
        for first,last in self.seams:
            normals[first]=normals[last]=normals[first]+normals[last]
        length=np.linalg.norm(normals,axis=1)
        assert length.min()>1e-12, self.name
        normals/=length[:,None]
        assert len(pos)<65536
        return (pos.astype('<f4'),normals.astype('<f4'),np.clip(data[:,3:6],0,1).astype('<f4'),
                data[:,6:].astype('<f4'),idx.astype('<u2'))

def shapes(art,near):
    n,edge,band,begin,step,colors=STYLE[art]
    paint,smoke,metal,glint,satin,slate,blue,mark=[tone(h) for h in colors]
    r=SLOTS[art]['r']
    depth=SLOTS[art]['depth']
    groups=[]
    def part(name,m,rough):
        obj=PatchSet(name,m,rough)
        groups.append(obj)
        return obj
    skin=part('Collar',.53 if near else .63,.50 if near else .43)
    plates=part('Scales',.69,.39) if near else skin
    bevel=part('RolledEdge',.77,.31) if near else skin
    dark=part('OpenShade',.65,.88)
    detail=part('Relief',.60,.44) if near else skin
    count=n*(5 if near else 2)
    def point(a,t,s):
        return math.cos(a)*s,math.sin(a)*s,t
    def profile(group,rows):
        def sample(j,u):
            t,s,c=rows[j]
            shade=1+.028*math.cos(TAU*(11*u+t*.05))+.017*math.cos(TAU*7*u)
            if group is dark:
                shade*=1+.12*math.cos(TAU*n*u+.13)
            elif not near:
                shade*=.83
            return point(TAU*u,t,s),mul(c,shade),(u*3,t)
        group.grid(len(rows),count,sample,True)
    def curve(t):
        u=(t-begin)/(1-begin)
        if art=='mig21':
            return .976+(.876-.976)*min(1,u*1.27)
        if art=='mig23':
            return .979-.081*u-.074*u*u
        if art=='su15':
            return .975-.112*u+.008*math.sin(math.pi*u)
        if art=='su17':
            return .975-.154*min(1,u*1.42)+.062*max(0,(u-.71)/.29)
        return .979-.144*u+.014*math.sin(u*TAU)
    # Outer form and seam bed. The leading face remains open.
    if near:
        profile(skin,[(0,.988,smoke),(.018,1.001,paint),(.05,1.004,paint),
             (band*.51,1.004,mul(paint,.85)),(band*.54,.993,smoke),
             (band*.60,.993,smoke),(band*.63,1.004,metal),
             (band-.036,1.004,metal),(band-.023,.997,mul(smoke,.69)),
             (band,.985,smoke),(begin,.955,mul(smoke,.50))])
        profile(bevel,[(band-.049,1.003,smoke),(band-.043,1.012,glint),
              (band-.025,1.012,metal),(band-.016,1.004,metal),(band-.012,.993,smoke)])
        profile(bevel,[(.029,1.003,smoke),(.038,1.011,metal),(.055,1.011,glint),(.063,1.002,smoke)])
        if art in ('mig21','su24'):
            profile(bevel,[(.075,1.003,smoke),(.081,1.008,mark),(.098,1.008,mark),(.102,1.003,smoke)])
    else:
        profile(skin,[(0,.993,paint),(band*.6,1.005,paint),(band*.84,1.008,metal),(begin,.955,smoke)])
    milestones=[0,.36,.7,.86,1.] if near else [0,.70,1.]
    profile(skin,[(t,curve(t)-.021,mul(smoke,.43)) for t in [begin+(1-begin)*v for v in milestones]])
    # A curved lip turns toward an open, color-graded recess, with no end face.
    lip=[(.939,edge-.039,smoke),(.949,edge-.013,blue),(.976,edge-.010,metal),(.990,edge,glint),
         (1.002,edge+.001,metal),(1.012,edge-.009,glint),(1.015,edge-.021,glint),
         (1.015,edge-.047,metal),(1.009,edge-.059,satin),(.987,edge-.066,smoke)]
    profile(bevel,lip if near else [lip[0],lip[3],lip[6],lip[7],lip[-1]])
    dusk=tone('13171d')
    wall=[(.987,edge-.066,mul(smoke,.84)),(.958,edge-.068,mul(blue,.64)),(.925,edge-.076,mul(blue,.41)),
          (.894,edge-.075,mul(smoke,.92)),(.881,edge-.084,mul(satin,.39)),(.865,edge-.091,mul(smoke,.45)),
          (.812,edge-.093,mul(smoke,.37)),(.725,edge-.111,mul(blue,.20)),(.64,edge-.137,mul(smoke,.26)),
          (.578,edge-.17,mul(slate,.18)),(.533,edge-.188,mul(smoke,.15)),(.428,edge-.25,dusk),
          (.297,.505,mul(dusk,.48)),(.150,.370,mul(dusk,.31)),(.065,.173,mul(dusk,.22)),(.016,.039,mul(dusk,.17))]
    profile(dark,wall if near else [wall[i] for i in [0,2,4,7,10,12,15]])

    pitch=TAU/n
    def badge(a,span,rows,segments=4,group=detail):
        def sample(j,u):
            t,s,c=rows[j]
            angle=a+span*(u-.5)
            return point(angle,t,s),c,(angle*.48,t)
        group.grid(len(rows),segments,sample)
    def tack(a,t,rad):
        rows=[(1.001,rad*1.25,mul(smoke,.4)),(1.005,rad*1.15,smoke),
              (1.009,rad*.85,glint),(1.014,rad*.67,metal),(1.014,rad*.12,satin)]
        def sample(j,u):
            h,w,c=rows[j]
            angle=a+math.cos(TAU*u)*w
            z=t+math.sin(TAU*u)*w*r/depth
            return point(angle,z,h),c,(u,t+j*.016)
        detail.grid(len(rows),9,sample,True)
    def cover(i):
        centered=(i+.5)*pitch
        alt=1 if i%2==0 else -1
        tint=[satin,slate,blend(satin,slate,.38),blend(satin,blue,.44),satin,blend(slate,smoke,.33)][i%6]
        offset=step*(1+alt)/2
        low=begin+offset*.44
        high=.975-offset
        if art=='mig21': high=.963-offset
        if art=='su17': high=.966-offset
        start=mul(metal,.79)
        hot=blend(blue,tint,.25)
        # Axial bands and a subtle beveled edge, with a different silhouette for each family.
        rows=[(0,.86,-.027,smoke),(.037,.97,0,start),(.096,.978,.006,blend(tint,metal,.37)),
              (.26,.988,.009,tint),(.51,.954,.008,mul(tint,.87)),(.68,.954,.006,blend(tint,hot,.56)),
              (.795,.936,.005,hot),(.904,.912,.005,blend(hot,metal,.32)),
              (.951,.908,.006,blend(satin,tint,.39)),(.986,.833,.004,mul(metal,.92)),(1,.803,-.023,smoke)]
        across=[0,.044,.103,.295,.50,.705,.897,.956,1]
        if not near:
            rows=[rows[j] for j in (0,2,5,8,10)]
            across=[0,.22,.78,1]
        def shape(j,u):
            v,width,lift,color=rows[j]
            f=across[round(u*(len(across)-1))]
            edge_dist=min(f,1-f)*2
            t=low+(high-low)*v
            drift=0
            if art=='mig23':
                width*=1-.145*v
                t-=.053*(1-edge_dist)*v**4
            elif art=='su15':
                drift=.070*(v-.5)
                width*=.923+.039*math.sin(v*math.pi)
            elif art=='su17':
                width*=.961+.039*v
                t-=.039*edge_dist*v**5
            elif art=='su24':
                drift=alt*.04*(v-.5)
                width*=1-.122*max(0,(v-.63)/.37)
                t-=.042*max(0,alt*(f-.5))*v**4
            angle=centered+pitch*((f-.5)*width+drift)
            body=curve(t)
            bevel_width=min(1,edge_dist*9)
            raised=[.009,.023,.011,.017,.016][list(STYLE).index(art)]
            radius=body+lift+raised*math.sin(f*math.pi)-.019*(1-bevel_width)
            if not near:
                color=mul(color,.79)
                radius=body+lift+.009*math.sin(f*math.pi)-.010*(1-bevel_width)
            light=.71+.29*bevel_width
            if near and (f==.044 or f==.956):
                color=blend(color,glint,.30)
            color=mul(color,light*(.97+.032*math.cos(i*4.36+v*9+f)))
            return point(angle,t,radius),color,(angle*.48,t)
        plates.grid(len(rows),len(across)-1,shape)
        if not near:
            return
        # Narrow raised strips follow the surface of selected plates.
        def strip(side,v0,v1,sw,center_color):
            seq=[(0,-.009,smoke),(.045,.002,glint),(.128,.011,center_color),(.58,.009,center_color),
                 (.858,.008,blend(center_color,blue,.32)),(.952,.005,metal),(1,-.009,smoke)]
            def sample(j,u):
                v,h,c=seq[j]
                v=v0+(v1-v0)*v
                t=low+(high-low)*v
                offset=side*(1-.16*v)+(u-.5)*sw
                a=centered+pitch*offset
                gain=math.sin(math.pi*u)
                if art=='su15': a+=pitch*.07*(v-.5)
                if art=='su24': a+=pitch*alt*.04*(v-.5)
                s=curve(t)+(.028 if art in ('mig23','su24') else .021)+h+.009*gain
                if j in (0,len(seq)-1) or u==0 or u==1:
                    s=curve(t)-.006
                return point(a,t,s),mul(c,.64+.46*gain),(a*.48,t)
            detail.grid(len(seq),6,sample)
        if art=='mig21':
            if i%3==0: strip(0,.02,.54,.16,blend(mark,metal,.63))
            if i%2==0: badge(centered,pitch*.72,[(.124,1.005,mark),(.136,1.005,mark)])
        elif art=='mig23':
            strip(0,.052,.863 if alt==1 else .642,.24,blend(slate,metal,.55))
            if alt==1: strip(-.30,.078,.44,.062,satin)
        elif art=='su15':
            if i%2==0: strip(0,.024,.79,.175,metal)
            badge(centered,pitch*.76,[(.063,1.005,mark),(.081,1.005,mark)])
        elif art=='su17':
            for side in (-.27,.27): strip(side,.066,.69,.115,blend(satin,mark,.35))
            strip(0,.032,.38,.34,metal)
        else:
            if alt==1:
                for side in (-.225,.225): strip(side,.026,.73,.143,metal)
            else: strip(0,.024,.52,.32,slate)
            badge(centered,pitch*.79,[(band*.64,1.005,blue),(band*.74,1.005,blue)])
        # Punched edge, panel breaks and small enamel index marks.
        tack(centered,.104 if art!='su15' else .092,.017 if art!='su17' else .021)
        badge(i*pitch,.010,[(.018,1.005,smoke),(band*.51,1.005,smoke)],1)
        if i%(n//2)==0 or i==(n//4):
            for dx in (-.21,.21):
                badge(centered+dx*pitch,pitch*.068,[(.062,1.006,mark),(band*.526,1.006,mark)],2)
        if i%2==0:
            badge(centered,pitch*.42,[(band-.013,.999,smoke),(band+.004,1.003,metal),
                 (begin+.03,1.008,glint),(begin+.071,1.002,satin),(begin+.089,.977,smoke)])
        # Painted slivers within the shadow soften the transition from the silver lip.
        badge(centered,pitch*.84,[(.974,edge-.069,mul(blue,.90)),(.92,edge-.079,mul(satin,.40)),
                     (.898,edge-.078,mul(slate,.30))],4,dark)
        glaze=blend(blue,metal,.33 if i%2==0 else .12)
        badge(centered,pitch*.80,[(.843,edge-.096,mul(glaze,.31)),
                   (.817,edge-.100,mul(blue,.27)),(.74,edge-.118,mul(glaze,.20)),
                   (.66,edge-.140,mul(glaze,.096)),(.642,edge-.143,mul(blue,.09))],5,dark)
        if i%2==0:
            badge(centered,pitch*.55,[(.56,edge-.184,mul(mark,.11)),
              (.55,edge-.193,mul(glint,.09)),(.53,edge-.198,mul(smoke,.09))],4,dark)
    for i in range(n): cover(i)
    return [(obj.name,obj.metal,obj.rough,obj.finish([r,r,depth])) for obj in groups]

def glb(art,near):
    lod='near' if near else 'far'
    slot=SLOTS[art]
    groups=shapes(art,near)
    doc={'asset':{'version':'2.0','generator':'Wings of Peace / N10 • original tail ornaments'},
         'scene':0,'scenes':[{'nodes':[0]}],'nodes':[{'name':f'N10_{art}_{lod}','children':[]}],
         'materials':[],'meshes':[],'buffers':[{}],'bufferViews':[],'accessors':[]}
    blob=bytearray()
    def view(data,target=None):
        while len(blob)%4: blob.append(0)
        entry={'buffer':0,'byteOffset':len(blob),'byteLength':len(data)}
        if target: entry['target']=target
        doc['bufferViews'].append(entry)
        blob.extend(data)
        return len(doc['bufferViews'])-1
    def acc(array,role):
        isindex=role=='indices'
        kind='SCALAR' if isindex else ('VEC2' if role=='TEXCOORD_0' else 'VEC3')
        info={'bufferView':view(array.tobytes(),34963 if isindex else 34962),
              'componentType':5123 if isindex else 5126,'count':int(array.size if isindex else len(array)),'type':kind}
        if role=='POSITION':
            info.update(min=array.min(axis=0).tolist(),max=array.max(axis=0).tolist())
        doc['accessors'].append(info)
        return len(doc['accessors'])-1
    if near:
        doc['images']=[{'name':'N10_Brushed','mimeType':'image/png','bufferView':view(brushed_finish())}]
        doc['textures']=[{'source':0}]
    tri=0
    for i,(name,m,rough,(pos,norm,col,uv,idx)) in enumerate(groups):
        attrs={'POSITION':acc(pos,'POSITION'),'NORMAL':acc(norm,'NORMAL'),'COLOR_0':acc(col,'COLOR_0')}
        pbr={'metallicFactor':m,'roughnessFactor':rough}
        if near and name!='OpenShade':
            attrs['TEXCOORD_0']=acc(uv,'TEXCOORD_0')
            pbr['baseColorTexture']={'index':0}
        doc['materials'].append({'name':f'{art}_{name}','pbrMetallicRoughness':pbr})
        prim={'attributes':attrs,'indices':acc(idx,'indices'),'material':i}
        doc['meshes'].append({'name':name,'primitives':[prim]})
        tri+=len(idx)
    for j,centre in enumerate(slot['centres']):
        side='C' if len(slot['centres'])==1 else ('Xneg' if centre[0]<0 else 'Xpos')
        anchor={'name':f'{art}_{side}','translation':centre,'children':[]}
        doc['nodes'][0]['children'].append(len(doc['nodes']))
        doc['nodes'].append(anchor)
        for i,(name,*_) in enumerate(groups):
            anchor['children'].append(len(doc['nodes']))
            doc['nodes'].append({'name':f'{art}_{side}_{name}','mesh':i})
    tri*=len(slot['centres'])
    doc['buffers'][0]['byteLength']=len(blob)
    while len(blob)%4: blob.append(0)
    payload=json.dumps(doc,separators=(',',':'),ensure_ascii=True).encode()
    payload+=b' '*(-len(payload)%4)
    out=struct.pack('<4sII',b'glTF',2,len(payload)+len(blob)+28)+struct.pack('<I4s',len(payload),b'JSON')+payload
    out+=struct.pack('<I4s',len(blob),b'BIN\0')+blob
    assert tri<=(60000 if near else 5000) and len(out)<=5000000
    name=art+'-'+lod+'.glb'
    (BASE/'models'/name).write_bytes(out)
    return dict(file=name,triangles=tri,bytes=len(out),sha256=hashlib.sha256(out).hexdigest())

if __name__=='__main__':
    (BASE/'models').mkdir(exist_ok=True)
    metrics=[glb(art,lod) for art in STYLE for lod in (True,False)]
    (BASE/'models.json').write_text(json.dumps(metrics,indent=2),encoding='utf8')
    for item in metrics: print(item['file'],item['triangles'],item['bytes'])

