"""N11 | Standalone exterior art, Python 3.10+, no runtime dependencies.
Run this file in an empty output folder to regenerate the eight GLBs.
Coordinates are specific to the V175M9 art. No assembly or simulation code.
"""
from math import cos, sin, tau, sqrt
from pathlib import Path
import json
import struct


def linear(hex_color):
    def channel(i):
        v = int(hex_color[i:i+2], 16) / 255
        return v / 12.92 if v < 0.04045 else ((v + .055) / 1.055) ** 2.4
    return tuple(channel(i) for i in (0, 2, 4))


def sub(a, b):
    return tuple(x-y for x, y in zip(a, b))


def unit(v):
    size = sqrt(sum(x*x for x in v))
    assert size > 1e-10
    return tuple(x/size for x in v)


def cross(a, b):
    x, y, z = a
    i, j, k = b
    return y*k-z*j, z*i-x*k, x*j-y*i


def arc(angle, radius, z):
    return radius*cos(angle), radius*sin(angle), z


def blend(a, b, t):
    return [x+(y-x)*t for x, y in zip(a, b)]


class Surface:
    """One indexed mesh. Pigment variation is baked into linear vertex colours."""
    def __init__(self, base, metal, rough):
        self.base = linear(base)
        self.metal, self.rough = metal, rough
        self.positions, self.normals, self.colors, self.indices = [], [], [], []

    def vertex(self, point, normal, color):
        self.positions.append(point)
        self.normals.append(normal)
        self.colors.append(tuple(min(1, c/b) for c, b in zip(color, self.base)))

    def strip(self, front, back, colors, smooth=True):
        # Keep each fold sharp along its length while rounding over the circumference.
        edges = [sub(t, s) for s, t in zip(front, back)]
        normal = [unit(cross(sub(front[i+1], front[i]), edges[i])) for i in range(len(front)-1)]
        closed = sum(x*x for x in sub(front[0], front[-1])) < 1e-14
        for i in range(len(front)-1):
            offset = len(self.positions)
            for j in (i, i+1):
                n = normal[i]
                if smooth and (closed or 0 < j < len(front)-1):
                    n = unit(blend(normal[j-1], normal[j % len(normal)], .5))
                self.vertex(front[j], n, colors[0])
                self.vertex(back[j], n, colors[1])
            self.indices.extend(offset+x for x in (0, 2, 1, 1, 2, 3))

    def band(self, steps, profile, start=0, width=tau, smooth=True):
        # Rows are depth, radius, colour of strip; a pair of colours makes a wash.
        angles = [start+width*i/steps for i in range(steps+1)]
        rings = [[arc(a, r, z) for a in angles] for z, r, *_ in profile]
        for row, front, back in zip(profile, rings, rings[1:]):
            stops = row[2] if isinstance(row[2], tuple) else (row[2],)*2
            self.strip(front, back, list(map(linear, stops)), smooth)

    def plaque(self, center, sections, resolution, face, shoulder, sides, edge):
        # Raised strip of enamel or metal. At its ends the corners taper.
        faces = []
        for z, radius, half_angle, height in sections:
            angles = [center+half_angle*(2*i/resolution-1) for i in range(resolution+1)]
            faces.append([arc(a, radius+height, z) for a in angles])
        inner = [[arc(center+h*s, r, z) for s in (-1,1)] for z,r,h,_ in sections]
        for i, (a,b) in enumerate(zip(faces,faces[1:])):
            color = face[i] if isinstance(face, list) else face
            stops = color if isinstance(color, tuple) else (color,color)
            self.strip(a,b,list(map(linear,stops)))
            for j in (0,-1):
                outer = [a[j],b[j]]
                low = [inner[i][j],inner[i+1][j]]
                if j == -1:
                    self.strip(low,outer,[linear(sides),linear(shoulder)])
                else:
                    self.strip(outer,low,[linear(shoulder),linear(sides)])
        for i in (0,-1):
            z,r,h,_ = sections[i]
            low = [arc(center+h*(2*k/resolution-1),r,z) for k in range(resolution+1)]
            if i == 0:
                self.strip(low,faces[i],[linear(sides),linear(shoulder)])
            else:
                self.strip(faces[i],low,[linear(edge),linear(shoulder)])

    def rivet(self, a, z, r, size):
        # Small flush highlights recessed in the surrounding paint.
        center = arc(a,r,z)
        def cap(scale, bias):
            pts=[]
            for i in range(7):
                u=tau*i/6
                t=size*scale*cos(u)
                pts.append((center[0]-sin(a)*t+bias*cos(a),
                            center[1]+cos(a)*t+bias*sin(a),z+size*scale*sin(u)))
            return pts
        out=cap(1,0)
        mid=cap(.71,size*.22)
        self.strip(out,mid,[linear('25272b'),linear('635f59')],False)
        for j in range(6):
            n=arc(a,1,0)
            first=len(self.positions)
            for p in (mid[j],mid[j+1],arc(a,r+size*.22,z)):
                self.vertex(p,n,linear('a5a099'))
            self.indices.extend((first,first+1,first+2))


class Glb:
    def __init__(self, code, far):
        self.code = code
        self.far = far
        self.data = bytearray()
        self.g = dict(asset=dict(version="2.0",generator="N11 / Codex / exterior art"),
                      scene=0,scenes=[dict(nodes=[0])],nodes=[],meshes=[],materials=[],
                      buffers=[],bufferViews=[],accessors=[])
        self.node(None,code + ('_far' if far else '_near'))
        self.surfaces = {}
        self.materials = {}

    def node(self, parent, name, origin=None, angle=0, mesh=None, rotation=None):
        nodes=self.g['nodes']
        index=len(nodes)
        node=dict(name=name)
        if origin is not None:
            node['translation']=origin
        if angle:
            node['rotation']=[0,0,sin(angle/2),cos(angle/2)]
        if rotation is not None:
            node['rotation']=rotation
        if mesh is not None:
            node['mesh']=mesh
        nodes.append(node)
        if parent is not None:
            nodes[parent].setdefault('children',[]).append(index)
        return index

    def accessor(self, data, kind):
        scalar=kind=='index'
        assert not scalar or max(data)<65535
        while len(self.data)%4:
            self.data.append(0)
        start=len(self.data)
        if scalar:
            self.data.extend(struct.pack('<%dH' % len(data),*data))
        else:
            for p in data:
                self.data.extend(struct.pack('<fff',*p))
        view=dict(buffer=0,byteOffset=start,byteLength=len(self.data)-start,target=34963 if scalar else 34962)
        a=dict(bufferView=len(self.g['bufferViews']),count=len(data),type='SCALAR' if scalar else 'VEC3',
               componentType=5123 if scalar else 5126)
        if kind=='position':
            xyz=list(zip(*struct.iter_unpack('<fff',self.data[start:])))
            a.update(min=list(map(min,xyz)),max=list(map(max,xyz)))
        self.g['bufferViews'].append(view)
        self.g['accessors'].append(a)
        return len(self.g['accessors'])-1

    def mesh(self, label, surface, scale, pivot=(0,0,0)):
        if label in self.surfaces:
            return self.surfaces[label]
        key=(surface.base,surface.metal,surface.rough)
        if key not in self.materials:
            self.materials[key]=len(self.g['materials'])
            pbr=dict(baseColorFactor=list(surface.base)+[1],metallicFactor=surface.metal,roughnessFactor=surface.rough)
            self.g['materials'].append(dict(name=self.code+'_'+label,pbrMetallicRoughness=pbr))
        vertices=[tuple((v-p)*scale for v,p in zip(x,pivot)) for x in surface.positions]
        attrs=dict(POSITION=self.accessor(vertices,'position'),NORMAL=self.accessor(surface.normals,'normal'),
                   COLOR_0=self.accessor(surface.colors,'color'))
        prim=dict(attributes=attrs,material=self.materials[key],indices=self.accessor(surface.indices,'index'),mode=4)
        idx=len(self.g['meshes'])
        self.g['meshes'].append(dict(name=self.code+'_'+label,primitives=[prim]))
        self.surfaces[label]=idx
        return idx

    def save(self):
        g=self.g
        while len(self.data)%4:
            self.data.append(0)
        g['buffers'].append(dict(byteLength=len(self.data)))
        desc=json.dumps(g,separators=(',',':'),allow_nan=False).encode()
        desc+=b' '*(-len(desc)%4)
        raw=struct.pack('<4sII',b'glTF',2,28+len(desc)+len(self.data))
        raw+=struct.pack('<I4s',len(desc),b'JSON')+desc+struct.pack('<I4s',len(self.data),b'BIN\0')+self.data
        name=self.code+('-far.glb' if self.far else '-near.glb')
        count=sum(g['accessors'][p['indices']]['count']//3 for n in g['nodes'] if 'mesh' in n
                  for p in g['meshes'][n['mesh']]['primitives'])
        print(name, count,'triangles,',len(raw),'bytes,',len(g['nodes']),'nodes')
        assert count <= (5000 if self.far else 60000) and len(raw)<=5000000
        Path(__file__).with_name(name).write_bytes(raw)

# The four groups below are V175M9 art stations. Each nozzle faces local +Z.
# Radius and depth are drawing controls for this specific game mesh only.
MODELS={
    'b1b':   (.39, .403, 18, [ (2.19,-.58,13.50), (3.11,-.58,13.50) ]),
    'tu22m': (.67, .3224, 16, [ (.9,-.09,18.6776) ]),
    'h6k':   (.64, .2356, 6, [ (2.10,.01,6.10) ]),
    'b52h':  (.39, .165, 4, [ (9.735,-4.099,-6.496), (10.80,-4.088,-6.505),
                               (17.638,-4.311,-.567), (18.703,-4.299,-.576) ])
}


def fairing(code, count, far):
    paint=Surface('d5d5d5',.27,.53)
    trim=Surface('dddcd9',.70,.39)
    if code=='b1b':
        profile=[(-.75,1.146,'484f56'),(-.58,1.149,'4b5259'),(-.20,1.119,'434b53'),
                 (-.18,1.121,'777d81'),(-.162,1.124,'30373e'),(-.147,1.119,'444c56'),
                 (-.012,1.097,'757e84'),(.009,1.079,'272a30'),(.009,1.015,'202327'),(-.015,.979)]
        seams=[(-.538,1.148),(-.111,1.113)]
        flange=[(.01,1.071,'777875'),(.033,1.068,'b3afa3'),(.041,1.044,'555559'),
                (.090,1.029,'969284'),(.103,1.026,'383a3d'),(.103,.966)]
    elif code=='tu22m':
        profile=[(-.83,1.207,'8e969a'),(-.64,1.197,'9da4a8'),(-.32,1.173,'737d85'),
                 (-.30,1.175,'535e64'),(-.289,1.174,'a8afb4'),(-.10,1.139,'bfc4c6'),
                 (-.057,1.12,'626668'),(-.042,1.104,'44494b'),(-.042,1.014),]
        seams=[(-.335,1.175),(-.108,1.144)]
        flange=[(-.045,1.117,'66696c'),(-.009,1.108,'a2a29f'),(.014,1.093,'47484d'),
                (.018,1.077,'73726e'),(.071,1.062,'beb7a9'),(.082,1.055,'4c4846'),(.082,.98)]
    elif code=='h6k':
        profile=[(-.91,1.39,'a3abb0'),(-.69,1.35,'a1acb3'),(-.48,1.283,'b9c2c6'),
                 (-.452,1.281,'747e83'),(-.44,1.279,'a6afb7'),(-.25,1.258,'919ea6'),
                 (.042,1.235,'b7bec0'),(.060,1.208,'737579'),(.078,1.134,'393e44'),(.078,1.01)]
        seams=[(-.49,1.289),(.03,1.236)]
        flange=[(.059,1.181,'989795'),(.081,1.166,'b2aba4'),(.087,1.143,'585858'),
                (.091,1.114,'8c8278'),(.112,1.098,'aca69a'),(.124,1.081,'504f50'),(.124,1.01)]
    else:
        profile=[(-.92,1.178,'494c51'),(-.731,1.171,'596168'),(-.32,1.113,'525b61'),
                 (-.293,1.109,'2f3439'),(-.271,1.105,'59636b'),(-.106,1.074,'6b757c'),
                 (-.044,1.049,'9e9e99'),(-.027,1.034,'45494a'),(-.027,.965)]
        seams=[(-.661,1.164),(-.148,1.087)]
        flange=[(-.033,1.047,'737575'),(.007,1.045,'96968d'),(.013,1.036,'3e3d40'),
                (.036,1.018,'797675'),(.07,1.017,'a9a8a2'),(.081,1.011,'525050'),(.081,.957)]
    if far:
        steps={'b1b':24,'tu22m':32,'h6k':30,'b52h':16}[code]
        if code=='h6k':
            paint.band(steps,[profile[0],profile[2],profile[6],(.084,1.175,'776e64'),(.124,1.08,'494744'),(.124,.94)])
        else:
            paint.band(steps,[profile[0],(*profile[-3][:2],flange[0][2]),(.079,flange[-2][1],'45474a'),(.079,.94)])
        return paint,None
    steps={'b1b':72,'tu22m':80,'h6k':96,'b52h':64}[code]
    paint.band(steps,profile)
    trim.band(steps,flange)
    panels={'b1b':9,'tu22m':8,'h6k':12,'b52h':8}[code]
    def coat_radius(z):
        for left,right in zip(profile,profile[1:]):
            if left[0]<=z<=right[0]:
                return blend(left[:2],right[:2],(z-left[0])/(right[0]-left[0]))[1]
        raise ValueError(z)
    for i in range(panels):
        a=tau*(i+.5)/panels
        z0=seams[0][0]
        z1=seams[1][0]
        zs=[z0]+[p[0] for p in profile if z0<p[0]<z1]+[z1]
        paint.band(1,[(z,coat_radius(z)+.002,'3e454b') for z in zs],a-.003,.006)
        for z in (z0+.038,z1-.038):
            for direction in (-1,1):
                trim.rivet(a+direction*.045,z,coat_radius(z)+.001,.0125)
    return paint,trim


def rim(code, count, end, far):
    # Profile wraps only around the visible cut edge. The axis has no triangles.
    bore=Surface('aaa8a5',.43,.66)
    radius={'b1b':.918,'tu22m':.917,'h6k':.932,'b52h':.882}[code]
    inner={'b1b':.871,'tu22m':.852,'h6k':.891,'b52h':.825}[code]
    root={'b1b':.987,'tu22m':1.029,'h6k':1.04,'b52h':.997}[code]
    recess=.78 if code=='b52h' else .737
    if far:
        steps={'b1b':36,'tu22m':32,'h6k':36,'b52h':20}[code]
        bore.band(steps,[(.034,root,'524f4e'),(end,radius+.010,'847f76'),
                         (end,inner,('3a3838','101012')),(end*.26,recess,'0b0c0f'),(-.20,recess-.025)])
        return bore,root,radius
    steps={'b1b':72,'tu22m':80,'h6k':96,'b52h':64}[code]
    start=.035
    bore.band(steps,[(start,root,'403d3a'),(end-.032,radius,'625c55'),(end-.01,radius-.003,'9f9a8f'),
                     (end,radius-.012,'68635e'),(end,inner+.009,'96948c'),(end-.01,inner,('686560','484644')),
                     (end*.84,inner-.003,('484644','26272b')),(end*.50,inner-.016,('26272b','101116')),
                     (end*.24,recess,('101116','08090c')),(-.24,recess-.025)])
    return bore,root,radius


def petal(code, count, root, radius, end, far, alternate):
    part=Surface('c5c2bb',.73 if code!='h6k' else .60,.38 if code=='b1b' else .43)
    step=tau/count
    a=step*.5
    def under(z):
        return root+(radius-root)*(z-.035)/(end-.067)
    def row(z,w,h):
        return (z,under(z)-.007,a*w,h+.007)
    def emboss(z,w,h):
        return (z,under(z)+h-.006,a*w,.014)
    if code=='b1b':
        colors=['534d48','655c55','635e57'] if alternate else ['595d60','666567','706861']
        rows=[row(.078,.915,.047),row(.137,.952,.044),row(.57,.924,.038),
              row(.79,.915,.030),row(end-.061,.872,.027),row(end-.018,.782,.016)]
        face=['97948a',(colors[0],colors[1]),('766c60',colors[1]),(colors[1],colors[2]),'a39d90']
    elif code=='tu22m':
        tone='76716e' if alternate else '696563'
        rows=[row(.063,.875,.050),row(.127,.970,.055),row(.197,.972,.047),
              row(end-.066,.955,.038),row(end-.030,.904,.035),row(end-.009,.863,.017)]
        face=['948c82','595659',('85817e',tone),('5f5b56','726e6b'),'b1aa9d']
    elif code=='h6k':
        rows=[row(.100,.997,.037),row(.154,.997,.038),row(.178,.997,.022),
              row(end-.075,.994,.026),row(end-.027,.994,.029),row(end-.012,.994,.011)]
        face=['75716b','9b9486',('5b5550','766c62'),'928979','b9b2a6']
    else:
        rows=[row(.059,.996,.025),row(.164,.996,.032),row(.192,.996,.021),
              row(end-.100,.996,.021),row(end-.039,.996,.016),row(end-.017,.996,.009)]
        face=[('575659','646161'),'797875',('454443','5b5651'),'393838','a19d94']
    pivot=(rows[0][1],0,rows[0][0])
    if far:
        res={'b1b':2,'tu22m':2,'h6k':6,'b52h':5}[code]
        part.band(res,[(rows[0][0],under(rows[0][0])+.050,face[2]),
                       (end-.035,radius+.044,'978f86'),(end-.005,radius+.016,'87817a'),
                       (end-.005,radius+.004)],-a*.982,step*.982,False)
        return part,pivot
    res={'b1b':4,'tu22m':5,'h6k':16,'b52h':16}[code]
    part.plaque(0,rows,res,face,'a49e96','322f2e','79746c')
    if code=='b1b':
        # Thin raised rails break up the narrow bronze-gray leaves.
        for side in (-1,1):
            part.plaque(a*side*.734,[emboss(.141,.074,.046),emboss(.185,.105,.048),
                         emboss(.675,.074,.038),emboss(.758,.041,.031)],1,
                         ['a9a69d','938e85','747473'],'89877e','35363a','625f59')
        part.plaque(0,[emboss(.096,.32,.050),emboss(.159,.39,.048),emboss(.246,.27,.049)],
                    3,['86837c','716c66'],'b1b0a7','373330','9c988e')
        for z in (.173,.858):
            part.rivet(0,z,under(z)+(.058 if z<.5 else .031),.018)
        for z,h in [(.316,.046),(.347,.046),(.744,.036)]:
            part.band(2,[(z,under(z)+h,'393836'),(z+.011,under(z+.011)+h)],-a*.55,a*1.10)
    elif code=='tu22m':
        for side in (-1,1):
            part.plaque(a*side*.812,[emboss(.116,.076,.055),emboss(.166,.089,.055),
                         emboss(.365,.074,.041),emboss(.431,.032,.035)],1,
                         ['938b81','81776a','615b57'],'aaa6a2','3d3a39','756d65')
            part.rivet(a*side*.502,.154,under(.154)+.055,.014)
        part.band(4,[(.204,under(.204)+.050,'4a4747'),(.213,under(.213)+.050)],-a*.72,a*1.44)
    elif code=='h6k':
        for t in (-.84,-.42,0,.42,.84):
            part.rivet(a*t,.143,under(.143)+.040,.012)
    else:
        for t in (-.80,-.40,0,.40,.80):
            part.rivet(a*t,.103,under(.103)+.032,.014)
    return part,pivot

def build(code, far):
    glb=Glb(code,far)
    scale,depth,count,anchors=MODELS[code]
    end=depth/scale
    paint,trim=fairing(code,count,far)
    bore,root,radius=rim(code,count,end,far)
    plates=[]
    for variant in range(2 if code in ('b1b','tu22m') else 1):
        plate,pivot=petal(code,count,root,radius,end,far,variant)
        plates.append((glb.mesh('Brushed'+str(variant),plate,scale,pivot),pivot))
    for pair,(x,y,z) in enumerate(anchors):
        for side in (-1,1):
            number=2*pair+(2 if side==1 else 1)
            suffix=str(number)
            rotation=None
            if code=='b52h':
                # Small cant visible on the original paired art mesh.
                a,b=.0431/2,(.0127 if pair%2==0 else -.0127)*side/2
                rotation=[sin(a)*cos(b),cos(a)*sin(b),sin(a)*sin(b),cos(a)*cos(b)]
            nozzle=glb.node(0,'Nozzle_'+suffix,[side*x,y,z],rotation=rotation)
            glb.node(nozzle,'Exhaust_'+suffix,[0,0,depth])
            glb.node(nozzle,'Nacelle_'+suffix,mesh=glb.mesh('Enamel',paint,scale))
            if trim:
                glb.node(nozzle,'Band_'+suffix,mesh=glb.mesh('Satin',trim,scale))
            glb.node(nozzle,'Lip_'+suffix,mesh=glb.mesh('Edge',bore,scale))
            for i in range(count):
                mesh,pivot=plates[(i%3==1)%len(plates)]
                angle=tau*(i+.5)/count
                mount=arc(angle,pivot[0]*scale,pivot[2]*scale)
                glb.node(nozzle,'Petal_%s_%02d' % (suffix,i+1),mount,angle,mesh)
    glb.save()


if __name__=='__main__':
    for model in MODELS:
        for distant in (False,True):
            build(model,distant)

