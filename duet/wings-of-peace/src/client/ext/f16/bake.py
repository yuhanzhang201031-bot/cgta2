"""F16 | AC3D display art → static glTF. Modified 2026-12-26. GPL-2.0. See SOURCES.md."""
from pathlib import Path
import re, json, struct, math, hashlib, io, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT=Path(__file__).resolve().parent
items=json.loads((ROOT/'provenance.json').read_text())
def parts(item):
    data=(ROOT/'originals'/Path(item['path']).name).read_bytes()
    assert hashlib.sha1(b'blob '+str(len(data)).encode()+b'\0'+data).hexdigest()==item['blob']
    for chunk in data.decode('latin1').split('OBJECT poly')[1:]:
        name=re.search(r'name "(.*)"',chunk)[1]
        if name.lower().startswith(('propblur','propdisc')): continue
        origin=re.search(r'loc (.*)',chunk)
        v=re.search(r'numvert (\d+)\s+(.*?)numsurf ',chunk,re.S)
        if not v:continue
        pts=np.fromstring(v[2],sep=' ').reshape(-1,3)
        assert len(pts)==int(v[1])
        if origin:pts+=np.fromstring(origin[1],sep=' ')
        triangles=[]
        for face in chunk.split('refs ')[1:]:
            lines=face.splitlines()
            indices=[int(t.split()[0]) for t in lines[1:1+int(lines[0])]]
            triangles.extend([indices[0],a,b] for a,b in zip(indices[1:],indices[2:]))
        if triangles: yield name,pts[:,[2,1,0]]*[1,1,-1],np.asarray(triangles)

def inspect():
    for item in items:
        print(item['id'])
        for name,p,t in parts(item):
            print(name,len(t),*[','.join('%g'%round(x,2) for x in span) for span in zip(p.min(0),p.max(0))])
if __name__=='__main__' and '--inspect' in sys.argv:inspect()

# The profiles below are decorative silhouettes. They only close empty sockets in
# standalone museum meshes. No rigging, controls, dynamics or instrument logic.
def ornament(x,y,z,profile,color,steps=24,angle=0):
    theta=np.arange(steps)*2*math.pi/steps
    points=[]; faces=[]
    for i,(depth,r,s) in enumerate(profile):
        a,b=r*np.cos(theta),s*np.sin(theta)
        points.extend(zip(x+a*math.cos(angle)-b*math.sin(angle),
                          y+a*math.sin(angle)+b*math.cos(angle),np.full(steps,z+depth)))
        if i:
            for k in range(steps):
                a=(i-1)*steps+k;b=(i-1)*steps+(k+1)%steps
                faces.extend(((a,b,b+steps),(a,b+steps,a+steps)))
    return color,np.array(points),np.array(faces,dtype=int)

def medallion(x,y,z,r,name,depth=.05):
    p=[(-depth,.001,.001),(-depth,r*.93,r*.93),(0,r,r),(.01,.9*r,.9*r),(.01,.001,.001)]
    return ornament(x,y,z,p,name)
def prop(x,y,z,r,n,angle):
    for i in range(n):
        a=angle+2*i*math.pi/n
        points=np.array([[-.025,.03],[-.065,.46],[-.044,.92],[-.01,1],[.018,.995],[.043,.935],[.049,.68],[.006,.09]])*r
        def layer(d):return [[x+u*math.cos(a)-v*math.sin(a),y+v*math.cos(a)+u*math.sin(a),z+d] for u,v in points]
        faces=[]
        for j in range(1,7):faces.extend([(0,j+1,j),(8,j+8,j+9)])
        for j in range(8):
            k=(j+1)%8;faces.extend([(j,k,k+8),(j,k+8,j+8)])
        yield '@blade',np.array(layer(.012*r)+layer(-.012*r)),np.array(faces)
    yield medallion(x,y,z+.06*r,.115*r,'@polish',.15*r)

def details(k):
    wheels={'nyp':(1.64,-.895,2.325,.185),'hp42':(4.59,-3.08,4.805,.36),
            'beech17':(1.2,-1.425,2.115,.127),'dh88':(1.56,-1.305,2.045,.113),
            'electra':(2.41,-2.065,-2.575,.204)}
    if k in wheels:
        x,y,z,r=wheels[k]
        for i in (-1,1):
            for shade,step,radius in [('@polish',.015,1),('@band',.034,.63),('@polish',.055,.25)]:
                name,pts,faces=medallion(0,0,r*step,r*radius,shade,.42*r)
                yield name,pts[:,[2,1,0]]*[i,1,-i]+[x*i,y,z],faces
    if k=='dox':
        for j,x in enumerate([-9.28,-5.58,-1.87,1.87,5.58,9.28]):
            yield ornament(x,2.0,7.25,[(-1.53,.1,.7),(-.85,.21,1.12),(.78,.23,1.12),(1.5,.1,.8)],'@post',10)
            yield ornament(x,3.07,7.25,[(-2.5,.28,.31),(-2.32,.54,.57),(-1.45,.6,.62),(1.45,.6,.62),(2.32,.54,.57),(2.5,.28,.31)],'@cowl',16)
            for side in (-1,1):
                yield medallion(x,3.07,7.25+side*2.39,.49,'@band',.22)
                yield from prop(x,3.07,7.25+side*2.62,1.57,4,.14+j*.37+side*.17)
    if k=='electra':
        for i in (-1,1):
            yield medallion(2.11*i,-.525,-1.1,.46,'@dark',.23)
            yield from prop(2.11*i,-.525,-.93,1.405,2,.8+i*.38)
    params={'nyp':(.115,3.68,.59),'beech17':(-.04,3.44,.409),'geebee':(.12,2.20,.416)}
    if k in params:
        y,z,r=params[k]
        yield medallion(0,y,z,r,'@dark',.145)
        for i in range(9):
            a=i*math.pi/4.5
            yield ornament(math.cos(a)*.78*r,y+math.sin(a)*.78*r,z,
                        [(-.115,.36*r,.118*r),(.025,.33*r,.13*r),(.085,.25*r,.09*r),(.095,.004,.004)],'@post',8,a)
        yield medallion(0,y,z+.085,.49*r,'@polish',.18)
    if k=='nyp':
        for i in (1,-1):
            pts=[[i*.525,.32,.62],[i*.525,.69,.62],[i*.523,.685,1.315],[i*.525,.32,1.315]]
            yield '@glass',np.array(pts),np.array([(0,1,2),(0,2,3)])
    if k=='hp42':
        for x,y in [(-1.9,2.5),(1.9,2.5),(-3.84,-.95),(3.84,-.95)]:
            yield medallion(x,y,6.1,.64,'@dark',.27)
    if k=='dh88':
        for x in (-1.47,1.47):yield medallion(x,-.39,3.28,.18,'@band',.11)

# Side artwork, wing artwork and static material swatches share one generated
# square texture. The original AC UVs and third-party livery files are unused.
# base, accent, edge, lettering, fuselage range (aft, nose, low, high), wing range.
styles={
 'nyp': ('c8cfd0','24394b','b3844a','122939',(-4.23,3.88,-.56,1.51),(.38,2.72),'N X - 2 1 1'),
 'dox': ('d5d8cc','173957','bd4f2d','173957',(-20.2,20.2,-5.25,1.6),(-.7,9.5),'D - 1 9 2 9'),
 'hp42': ('d9d5c6','513638','b48139','402930',(-14.1,14.1,-2.89,3.16),(.3,5.7),'G - A A G X'),
 'mc72': ('c52b21','cf8833','f6d47c','fff3d9',(-4.15,3.25,-.18,1.68),(-.04,1.75),'M C . 7 2'),
 'geebee': ('fff2d7','cd2120','27242a','242431',(-2.78,2.42,-.62,1.4),(-.42,1.52),'N R 2 1 0 0'),
 'beech17': ('113e47','ecac43','f6e0a7','ffde90',(-4.14,3.74,-.87,1.74),(-.7,2.68),'B E E C H'),
 'dh88': ('a61928','f7ebcf','b78042','fff3d6',(-4.4,4.45,-.48,1.56),(-1.21,2.71),'G - A C S S'),
 'electra': ('c7d2d4','ba3029','213347','212f3a',(-11.85,.05,-1.2,1.82),(-5.99,-2.01),'N R 1 6 0 2 0')
}
def paint(k):
    base,ink,edge,letter,side,span,reg=styles[k]
    base,ink,edge,letter=('#'+s for s in [base,ink,edge,letter])
    atlas=Image.new('RGB',(2048,1024),base)
    d=ImageDraw.Draw(atlas)
    def line(pts,c,w=1):
        d.line(pts,fill=c,width=w,joint='curve')
    def box(x,y,r,b,c):d.rectangle((x,y,r,b),fill=c)
    record=[]
    def label(x,y,msg,size,c,stroke=0):
        f=ImageFont.truetype('DejaVuSans-Bold.ttf',size)
        if y<384:
            record.append((x,y,msg,f,c,stroke));return
        d.text((x,y),msg,fill=c,font=f,anchor='mm',stroke_width=stroke,stroke_fill=base)
    def shade(c,b,f=.25):
        return tuple(int(int(c[j:j+2],16)*(1-f)+int(b[j:j+2],16)*f) for j in (1,3,5))
    # Port and starboard sides each receive legible lettering.
    def body():
        box(0,0,1023,383,base)
        if k in ['nyp','dox','hp42','electra']:
            for x in range(32,1022,67):
                line([(x,0),(x,380)],shade(base,ink,.18),1)
                line([(x+1,0),(x+1,380)],shade(base,'#ffffff',.74))
                for y in range(9,383,10):d.point((x+3,y),fill=ink)
            for y in range(42,382,75):line([(2,y),(1022,y)],shade(base,ink,.14))
        if k=='nyp':
            box(0,4,150,365,'#aab9bd')
            for y in range(0,365,11):
                for x in range(y%2*6,145,12):
                    d.arc((x,y,x+13,y+12),65,250,fill='#d3dad9',width=2)
            line([(3,268),(235,269),(845,177)],ink,4)
            line([(3,275),(235,276),(845,184)],edge,2)
            label(126,215,'SPIRIT',21,letter);label(126,239,'OF ST. LOUIS',11,letter)
            label(570,208,'N Y P',27,letter);label(960,126,'211',24,letter)
        if k=='dox':
            d.polygon([(0,213),(254,291),(625,260),(1023,92),(1023,383),(0,383)],ink)
            line([(0,201),(254,279),(625,248),(1023,80)],edge,6)
            box(0,130,710,139,ink);box(930,10,1018,93,edge)
            label(233,214,'D O R N I E R   D o   X',20,letter);label(965,52,'X',46,'#ffffff')
        if k=='hp42':
            line([(0,310),(575,302),(915,174)],ink,9)
            line([(0,318),(575,310),(915,182)],edge,3)
            label(400,229,'I M P E R I A L   A I R W A Y S',17,letter,1)
            label(112,283,'HANNIBAL',9,letter);label(675,228,'G-AAGX',19,letter)
            box(909,0,925,188,ink);box(926,0,937,188,edge)
        if k=='geebee':
            d.polygon([(0,0),(819,0),(637,108),(478,132),(312,131),(182,200),(0,188)],ink)
            d.polygon([(0,383),(707,383),(552,293),(448,281),(271,278),(178,190),(0,181)],ink)
            for y in (99,195,291):d.ellipse((39,y-52,280,y+52),fill=ink,outline=edge,width=3)
            box(0,35,191,367,ink);label(497,204,'11',119,letter)
            label(776,216,'GEE BEE',21,letter);box(918,0,1023,362,ink)
            label(960,118,'R',41,base)
        if k=='mc72':
            box(0,172,478,235,ink);box(0,232,478,236,edge)
            for x in range(12,475,6):line([(x,176),(x,229)],edge,1)
            label(690,207,'M . C . 7 2',21,letter);box(917,0,951,264,'#1c875f');box(952,0,982,264,'#f8f3d7')
            line([(58,269),(712,254),(902,193)],edge,3)
        if k=='beech17':
            d.polygon([(0,0),(214,0),(242,129),(688,185),(966,104),(651,218),(246,182),(85,274),(0,275)],ink)
            line([(0,286),(240,192),(657,227),(990,100)],edge,4)
            line([(0,318),(455,264),(754,212)],ink,4)
            box(945,2,1021,254,ink);label(530,237,'B E E C H',16,letter);label(913,85,'17',33,letter)
        if k=='dh88':
            line([(0,279),(256,264),(795,242),(981,188)],edge,4)
            label(283,229,'GROSVENOR HOUSE',16,letter)
            label(714,211,'G-ACSS',36,letter)
            d.ellipse((907,60,992,146),fill=ink);label(950,100,'34',41,base)
        if k=='electra':
            d.polygon([(0,146),(93,126),(320,134),(884,185),(320,164),(87,159),(0,185)],ink)
            line([(0,231),(562,228),(867,168)],edge,6)
            label(666,182,'E L E C T R A',13,letter,1);box(868,0,1023,67,ink)
            label(930,97,'NR16020',17,letter)
    body()
    # Mirror the placement of markings about the centreline, not the glyphs.
    # Each right side uses an atlas coordinate chosen for the viewer's direction.
    # Separate lettering is drawn by reversing the label positions.
    left=atlas.crop((0,0,1024,384))
    atlas.paste(left.transpose(Image.Transpose.FLIP_LEFT_RIGHT),(1024,0))
    for x,y,msg,f,c,w in record:
        for u in [x,2047-x]:d.text((u,y),msg,fill=c,font=f,anchor='mm',stroke_width=w,stroke_fill=base)
    # Wing panels and caps
    box(0,396,2047,878,base)
    wh=shade(base,'#fff5cf',.58)
    for x in range(10,2045,39):
        line([(x,398),(x,877)],shade(base,letter,.15))
        line([(x+1,398),(x+1,877)],wh)
    for y in [472,768,778]:
        line([(0,y),(2047,y)],shade(base,letter,.32))
    for side in (1,-1):
        X=lambda x: x if side==1 else 2047-x
        def stripe(a,b,c):box(min(X(a),X(b)),399,max(X(a),X(b)),873,c)
        if k=='mc72':
            stripe(93,739,ink)
            for x in range(98,739,8):line([(X(x),410),(X(x),863)],edge,2)
            for x in [164,348,514,715]:stripe(x,x+9,base)
        elif k=='geebee':
            d.polygon([(X(0),398),(X(1022),398),(X(1022),546),(X(508),534),(X(147),618),(X(22),827),(X(0),827)],ink)
            line([(X(1020),554),(X(510),542),(X(149),626),(X(34),837)],edge,5)
            stripe(0,71,ink)
        elif k=='beech17':
            stripe(0,173,ink);stripe(190,206,edge);stripe(221,239,ink)
            d.polygon([(X(5),397),(X(1023),397),(X(1023),490),(X(194),535)],ink)
        elif k=='dh88':
            stripe(0,57,ink);stripe(74,86,edge)
        elif k=='electra':
            stripe(0,116,ink);stripe(131,150,edge)
        elif k=='hp42':
            stripe(0,47,ink);stripe(58,65,edge)
        elif k=='dox':
            stripe(0,113,edge);stripe(124,133,ink)
        elif k=='nyp':
            stripe(0,22,ink)
    cx,cy,fs={'nyp':(456,599,89),'dox':(386,622,62),'hp42':(465,603,83),
       'mc72':(473,595,59),'geebee':(501,689,71),'beech17':(535,626,60),
       'dh88':(503,599,90),'electra':(448,599,56)}[k]
    label(cx,cy,reg,fs,letter)
    if k in ['geebee','dh88']:
        cx,cy=1587,662 if k=='geebee' else 584
        d.ellipse((cx-81,cy-81,cx+81,cy+81),fill=ink)
        label(cx,cy-1,'11' if k=='geebee' else '34',89,base)
    palette={'skin':base,'band':ink,'gilt':edge,'blade':'#282d31','post':'#667782','polish':'#c9d2d6','glass':'#26556a','dark':'#24313b','rubber':'#22242a','cowl':'#a3aeb1','lamp':'#fa6145','trim':'#e9cd82'}
    swatches={}
    for n,(key,color) in enumerate(palette.items()):
        box(13+n*160,888,158+n*160,1020,color)
        swatches[key]=[(85+n*160)/2048,950/1024]
    out=io.BytesIO()
    atlas.save(out,format='PNG',compress_level=8)
    return out.getvalue(),swatches

def classify(name,key):
    n=name.lower()
    if n.startswith('@'):return n[1:]
    if n in ('tourvitre','tourfixe','tour'):return 'polish'
    if n.startswith(('vitr','glass','windshield','cockpitglass','verriere','noseglass')):return 'glass'
    if n.startswith(('roue','wheel','brakeline')):return 'rubber'
    if n.startswith(('aile2','ailes2','profondeur','elevator','hstab','elevtab')):return 'skin'
    if n.startswith(('aile','volet','wing','flap','aileron')) and 'boot' not in n:return 'wing'
    if n.startswith(('fuselage','porte','paxdoor','nose','direction','derive','rudder','vstab','cockpithatch')):return 'body'
    if n.startswith('capot'):return 'body'
    if n=='helice' or n.startswith('helice'):return 'blade'
    if n.startswith(('bol','gear','axe','attache','support','suspension','cadre','appuis')):return 'polish'
    if n in ('sousfloteurs','wingboot') or n.startswith('echapp'):return 'dark'
    if n=='moteurs':return 'dark' if key=='hp42' else 'skin'
    if n=='nez' and key=='nyp':return 'body'
    if n=='fuseaux':return 'cowl'
    if n.startswith(('lamp','beacon','strobe','phare')):return 'lamp'
    if n in ('flotteurs','floteurs','cache'):return 'band' if key in ['geebee','dox'] else 'skin'
    if n=='aubans':return 'band'
    if n in ('trous','exhaust','cables','antenne','soutiens'):return 'dark'
    return 'post'

def clean(p,t):
    normal=np.cross(p[t[:,1]]-p[t[:,0]],p[t[:,2]]-p[t[:,0]])
    length=np.linalg.norm(normal,axis=1)
    t=t[length>1.e-10]
    # Filter duplicate faces after welding neighbouring vertices.
    t=t[np.unique(np.sort(t,axis=1),axis=0,return_index=True)[1]]
    inds,inv=np.unique(t,return_inverse=True)
    return p[inds],inv.reshape(-1,3)

def reduce_part(p,t,width,far):
    if far and len(t)>54:
        resolution=width/(58 if len(t)>850 else 78)
        cell=np.clip(np.ptp(p,axis=0)/3.2,1.e-6,resolution)
        # Keep the two sides of a thin surface in distinct clusters.
        grid=np.round((p-(p.min(0)+p.max(0))/2)/cell)
        _,remap=np.unique(grid,axis=0,return_inverse=True)
        remap=remap.flatten()
        sums=np.zeros((remap.max()+1,3));np.add.at(sums,remap,p)
        q=sums/np.bincount(remap)[:,None]
        q,f=clean(q,remap[t])
        if len(f)>3:return q,f
    return clean(p,t)

def normals(p,t):
    u,v,w=(p[t[:,i]] for i in range(3))
    raw=np.cross(v-u,w-u)
    raw/=np.linalg.norm(raw,axis=1)[:,None]
    # Angle weighted vertex normals. Keep the bevels on the small curved shells.
    nn=np.zeros_like(p)
    for i in range(3):
        a=p[t[:,(i+1)%3]]-p[t[:,i]]
        b=p[t[:,(i+2)%3]]-p[t[:,i]]
        angle=np.arctan2(np.linalg.norm(np.cross(a,b),axis=1),np.sum(a*b,axis=1))
        np.add.at(nn,t[:,i],raw*angle[:,None])
    lens=np.linalg.norm(nn,axis=1)
    nn[lens<1.e-6]=[0,1,0]
    return nn/np.linalg.norm(nn,axis=1)[:,None]

def build_mesh(k,parts_list,far,swatches):
    all_points=np.concatenate([s[1] for s in parts_list])
    mid=(all_points.max(0)+all_points.min(0))/2
    width=np.ptp(all_points,axis=0)[0]
    a,b,c,d=styles[k][4];e,f=styles[k][5]
    groups={};sourceCounts={}
    for name,p,t in parts_list:
        mat=classify(name,k)
        if far and (name.lower().startswith(('trous','antenne','echapp','pito','beacon','socl','poignees','brakeline','nosebolt','pate','lamp','strobe','patte','suspension','cable')) or (name=='moteurs' and k=='hp42')):continue
        detail=.3 if mat=='glass' or name in ('axes','structure','fuselage','barresmoteurs') else (.49 if mat=='post' else 1)
        p,t=reduce_part(p,t,width*detail,far)
        if not len(t):continue
        n=normals(p,t)
        metal='enamel'
        if mat in ('post','cowl','polish','gilt','trim'):metal='steel'
        if mat in ('blade','rubber','dark'):metal='charcoal'
        if mat=='glass':metal='glass'
        if k in ['nyp','dox','hp42','electra'] and mat in ('body','wing','skin'):metal='alloy'
        if mat=='wing':
            uv=np.column_stack((np.clip(.5-p[:,0]/width,.004,.996),
                                 (402+464*np.clip((f-p[:,2])/(f-e),0,1))/1024))
        elif mat=='body':
            # Split shared points at the longitudinal texture seam.
            side=(p[t,0].mean(1)<0)
            ids,inv=np.unique(t+side[:,None]*len(p),return_inverse=True)
            t=inv.reshape(-1,3)
            q=ids%len(p);flip=ids>=len(p)
            p,n=p[q],n[q]
            uu=(5+1014*np.clip((b-p[:,2])/(b-a),0,1))/2048
            uv=np.column_stack((np.where(flip,1-uu,uu),(4+374*np.clip((d-p[:,1])/(d-c),0,1))/1024))
        else:uv=np.tile(swatches[mat],(len(p),1))
        attrs=np.column_stack(((p-mid)*2/width,n,uv))
        if not name.startswith('@'):sourceCounts[metal]=sourceCounts.get(metal,0)+t.size
        groups.setdefault(metal,[]).append((attrs,t))
    out={}
    for kind,meshes in groups.items():
        v=[];ind=[];offset=0
        for p,t in meshes:
            v.append(p);ind.append(t+offset);offset+=len(p)
        out[kind]=(np.concatenate(v),np.concatenate(ind))
    return out,sourceCounts

surface={'enamel':(.17,.31),'steel':(.68,.33),'charcoal':(.05,.73),'glass':(.38,.14),'alloy':(.43,.4)}
def glb(item,mesh,png,lod,sourceCounts):
    data=bytearray()
    desc={'asset':{'version':'2.0','generator':'Wings of Peace / F16 static gallery • 2026-12-26',
              'copyright':'GPL v2. See SOURCES.md and COPYING. '+item['repository']+' @ '+item['revision']},
          'scene':0,'scenes':[{'nodes':[0]}],'nodes':[{'mesh':0,'name':'f16-'+item['id']+'-'+lod}],
          'meshes':[{'primitives':[]}],'accessors':[],'bufferViews':[],'materials':[],
          'textures':[{'source':0,'sampler':0}],'samplers':[{'wrapS':33071,'wrapT':33071,'magFilter':9729,'minFilter':9987}]}
    def emit(payload,target=None):
        while len(data)%4:data.append(0)
        view={'buffer':0,'byteOffset':len(data),'byteLength':len(payload)}
        if target:view['target']=target
        desc['bufferViews'].append(view);data.extend(payload)
        return len(desc['bufferViews'])-1
    def access(a,ty,bounds=False):
        indices=ty=='SCALAR'
        component=(5123 if a.max()<65535 else 5125) if indices else 5126
        arr=a.astype({5123:'<u2',5125:'<u4',5126:'<f4'}[component])
        view=emit(arr.tobytes(),34963 if indices else 34962)
        accessor={'bufferView':view,'componentType':component,'count':len(a),'type':ty}
        if bounds:accessor.update(min=arr.min(0).tolist(),max=arr.max(0).tolist())
        desc['accessors'].append(accessor)
        return len(desc['accessors'])-1
    for j,(material,(attrs,t)) in enumerate(mesh.items()):
        metallic,rough=surface[material]
        desc['materials'].append({'name':material,'doubleSided':True,'pbrMetallicRoughness':{
            'metallicFactor':metallic,'roughnessFactor':rough,'baseColorTexture':{'index':0}}})
        attributes={'POSITION':access(attrs[:,:3],'VEC3',True),
                    'NORMAL':access(attrs[:,3:6],'VEC3'),'TEXCOORD_0':access(attrs[:,6:8],'VEC2')}
        desc['meshes'][0]['primitives'].append({'attributes':attributes,'indices':access(t.flatten(),'SCALAR'),'material':j,'extras':{'originalIndexCount':sourceCounts.get(material,0)}})
    desc['images']=[{'bufferView':emit(png),'mimeType':'image/png'}]
    while len(data)%4:data.append(0)
    desc['buffers']=[{'byteLength':len(data)}]
    js=json.dumps(desc,separators=(',',':')).encode()
    js+=b' '*(-len(js)%4)
    return struct.pack('<4s4I',b'glTF',2,len(data)+len(js)+28,len(js),0x4e4f534a)+js+struct.pack('<II',len(data),0x004e4942)+data
def run():
    import base64
    out=ROOT/'data';out.mkdir(exist_ok=True)
    results={}
    with (out/'offline.js').open('w') as bundle:
        bundle.write('// Static preview payload, generated by bake.py. GPL v2. See SOURCES.md.\nwindow.F16_GLB={\n')
        for item in items:
            k=item['id']
            png,swatches=paint(k)
            objects=[*parts(item),*details(k)]
            for lod in ('near','far'):
                geometry,sourceCounts=build_mesh(k,objects,lod=='far',swatches)
                binary=glb(item,geometry,png,lod,sourceCounts)
                name=k+'-'+lod
                (out/(name+'.glb')).write_bytes(binary)
                bundle.write("'"+name+"':'"+base64.b64encode(binary).decode()+"',\n")
                count=sum(len(t) for _,t in geometry.values())
                results[name]={'triangles':count,'vertices':sum(len(a) for a,_ in geometry.values()),
                               'bytes':len(binary),'sha256':hashlib.sha256(binary).hexdigest()}
                print(name,count,len(binary))
        bundle.write('};\n')
    (out/'metrics.json').write_text(json.dumps(results,indent=2)+'\n')
if __name__=='__main__' and '--inspect' not in sys.argv:run()

