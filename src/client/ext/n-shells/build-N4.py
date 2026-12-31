"""N4 | Editable, static shell artwork. Standard library only. Run in the art folder."""
from collections import defaultdict
from pathlib import Path
from math import sin, cos, tau, sqrt
import json
import struct

# The sockets are reading points on V175M9's game art. The rest are visual choices.
# id: x, y, anchor Z, nominal radius, painted length, panel count, end relief, collar end
looks = {
    'su35':   (1.40, -.50, 9.650, .560, .806, 19, .041, .265),
    'su30sm': (1.40, -.50, 9.650, .544, .806, 16, .050, .320),
    'su57':   (1.30, -.45, 9.306, .520, .744, 15, .108, .215),
}
# Diffuse paint in sRGB, metallic and roughness. No transparency or emission.
colors = {
    'Oxide':('373842',.43,.67), 'Shadow':('21242b',.19,.84),
    'Recess':('383b42',.40,.68), 'InnerRim':('665f5c',.41,.62),
    'Pewter':('939497',.68,.46), 'Steel':('80858c',.64,.43),
    'Fold':('a5a29b',.72,.42), 'Edge':('b3ab99',.72,.38),
    'Worn':('887869',.59,.55), 'Graphite':('535a65',.56,.52),
    'Slate':('676f7c',.62,.47), 'Brushed':('737682',.65,.45),
    'BlueSteel':('697583',.64,.48), 'Bronze':('837566',.61,.52),
    'Nickel':('958c83',.67,.42), 'Gunmetal':('635f62',.59,.54),
    'Smoke':('454752',.50,.57), 'Frost':('939ca3',.67,.40),
}
palettes = {
    'su35': ('Steel','Brushed','Nickel','BlueSteel','Steel','Brushed','Slate'),
    'su30sm': ('Gunmetal','Bronze','Nickel','Worn','Gunmetal','Brushed','Bronze'),
    'su57': ('Slate','Graphite','Brushed','BlueSteel','Slate','Graphite','Slate'),
}

def linear(byte):
    unit = byte / 255
    return unit/12.92 if unit <= .04045 else ((unit+.055)/1.055)**2.4

def normal(a,b,c):
    x,y,z = (v-u for u,v in zip(a,b))
    i,j,k = (v-u for u,v in zip(a,c))
    n = (y*k-z*j,z*i-x*k,x*j-y*i)
    m = sqrt(sum(t*t for t in n))
    assert m > 1e-11
    return tuple(t/m for t in n)

class Surface:
    def __init__(self):
        self.faces = defaultdict(list)

    def quad(self,material,a,b,c,d,tint=(1,1,1,1)):
        # Surface corners run around the circumference, then along the axis.
        n=normal(a,b,d)
        self.faces[material].append(((a,b,c,d),n,tint))

class ArtFile:
    def __init__(self):
        self.bytes=bytearray()
        self.doc={
            'asset':{'version':'2.0','generator':'Wings of Peace / N4 original shell artwork'},
            'scene':0,'scenes':[{'nodes':[]}],'nodes':[], 'meshes':[],
            'materials':[],'accessors':[], 'bufferViews':[]
        }
        self.palette={}

    def material(self,label):
        if label not in self.palette:
            rgb,metal,rough=colors[label]
            base=[linear(n) for n in bytes.fromhex(rgb)]+[1.0]
            self.palette[label]=len(self.doc['materials'])
            self.doc['materials'].append({'name':label,'pbrMetallicRoughness':{
                'baseColorFactor':base,'metallicFactor':metal,'roughnessFactor':rough}})
        return self.palette[label]

    def block(self,values,kind,fmt,component,bounds=False):
        while len(self.bytes)%4:
            self.bytes.append(0)
        size=len(values[0])
        binary=struct.pack('<'+str(len(values)*size)+fmt, *(s for row in values for s in row))
        views=self.doc['bufferViews']
        views.append({'buffer':0,'byteOffset':len(self.bytes),'byteLength':len(binary),
                      'target':34963 if kind=='SCALAR' else 34962})
        self.bytes.extend(binary)
        access={'bufferView':len(views)-1,'componentType':component,'count':len(values),'type':kind}
        if bounds:
            rounded=list(struct.iter_unpack('<fff', binary))
            access.update(min=list(map(min,zip(*rounded))),max=list(map(max,zip(*rounded))))
        if fmt=='B':
            access['normalized']=True
        self.doc['accessors'].append(access)
        return len(self.doc['accessors'])-1

    def mesh(self,label,surface):
        groups=[]
        for paint,faces in surface.faces.items():
            xyz,normals,tints,indices=[],[],[],[]
            for pts,n,tint in faces:
                start=len(xyz)
                xyz.extend(pts)
                normals.extend([n]*4)
                for v in tint:
                    rgb=(v,v,v) if isinstance(v,(int,float)) else v
                    tints.append(tuple(round(255*max(0,min(1,t))) for t in rgb)+(255,))
                indices.extend((start+k,) for k in (0,1,3,1,2,3))
            attrs={'POSITION':self.block(xyz,'VEC3','f',5126,True),
                   'NORMAL':self.block(normals,'VEC3','f',5126),
                   'COLOR_0':self.block(tints,'VEC4','B',5121)}
            groups.append({'attributes':attrs,'indices':self.block(indices,'SCALAR','H',5123),
                           'material':self.material(paint)})
        self.doc['meshes'].append({'name':label,'primitives':groups})
        return len(self.doc['meshes'])-1

    def node(self,name,**kwargs):
        self.doc['nodes'].append(dict(name=name,**kwargs))
        return len(self.doc['nodes'])-1

    def save(self,path):
        while len(self.bytes)%4:
            self.bytes.append(0)
        self.doc['buffers']=[{'byteLength':len(self.bytes)}]
        header=json.dumps(self.doc,separators=(',',':')).encode()
        header+=b' '*(-len(header)%4)
        glb=struct.pack('<4sIII4s',b'glTF',2,len(header)+len(self.bytes)+28,len(header),b'JSON')
        path.write_bytes(glb+header+struct.pack('<I4s',len(self.bytes),b'BIN\0')+self.bytes)

def build(id,level,out):
    far=level=='far'
    x,y,z,r,length,count,relief,join=looks[id]
    step=tau/count
    deep=id=='su57'
    warm=id=='su30sm'
    edge='Frost' if deep else 'Edge'
    doc=ArtFile()
    collar=Surface()
    first=1.036 if deep else 1.046
    tip=.962 if deep else (.979 if warm else .968)
    half=.478 if warm else .473
    def point(i,rho,t):
        return (cos(step*i)*rho*r,sin(step*i)*rho*r,t*length)

    def path(shape,segments):
        for idx in range(count*segments):
            u,v=idx/segments,(idx+1)/segments
            for (a,b,_,c),(d,e,mat,f) in zip(shape,shape[1:]):
                def lining_value(coord,shade):
                    if far or b>=.92 or e>=.92 or mat!='Oxide':
                        return shade
                    flank=abs(coord-round(coord))
                    return shade*(1-.56*(flank*2)**5)
                tone=(lining_value(u,c),lining_value(v,c),lining_value(v,f),lining_value(u,f))
                collar.quad(mat,point(u,b,a),point(v,b,a),point(v,e,d),point(u,e,d),tone)

    # The closed profile turns back along the inside of the hollow decorative band.
    belt='Graphite' if deep else ('Bronze' if warm else 'Brushed')
    if far:
        profile=[(-.082,1.035,None,.65),(.02,1.083,belt,.8),(.078,1.080,belt,1),
                 (join-.04,1.05,belt,.58),(join,1.054,'Pewter',.97),
                 (join,1.018,'Recess',.72),(.78,.94,'Recess',1),
                 (.78,.891,'Oxide',.71),(.213,.740,'Shadow',.69),(-.082,.804,'Shadow',.44),(-.082,1.035,'Recess',.65)]
    else:
        profile=[(-.082,1.03,None,.52),(-.008,1.064,'Recess',.66),
                 (.009,1.082,'Steel',.82),(.027,1.082,edge,.88),
                 (.037,1.061,'Graphite',.79),(.046,1.061,'Recess',.51),
                 (.056,1.078,belt,.94),(.088,1.078,belt,1),
                 (.099,1.062,'Slate',.82),(.105,1.056,'Recess',.67)]
        if warm:
            profile.extend([(.132,1.059,'Graphite',1),(.143,1.074,'Nickel',1),
                            (.172,1.074,'Steel',1),(.181,1.056,'Worn',.82)])
        profile.extend([(join-.066,1.049,belt,.87),(join-.048,1.053,'Recess',.86),
                        (join-.041,1.065,'Steel',.98),(join-.012,1.065,edge,.79),
                        (join,1.056,'Pewter',1),(join,1.018,'Recess',.63),
                        (join+.04,1.011,'Recess',.78),(.65,.963,'Oxide',.97),
                        (.82,.929,'Recess',.68),(.82,.892,'Oxide',.63),
                        (.65,.874,'Oxide',.50),(.308,.800,'Shadow',.66),(.223,.780,'Shadow',.65),(.213,.740,'Shadow',.52),
                        (.08,.804,'Shadow',.33),(-.082,.804,'Shadow',.21),
                        (-.082,1.03,'Recess',.52)])
    path(profile,2 if far else 6)
    if not far:
        # Low relief on the front band catches light even in a small rear view.
        for sector in range(count):
            for position in (-.34,.34):
                center=sector+position
                axis=join-.086
                def inset(index,scale,height):
                    angle=tau*index/8
                    return point(center+.052*scale*cos(angle),height,axis+.014*scale*sin(angle))
                for k in range(8):
                    collar.quad('Recess',inset(k,1.16,1.054),inset(k+1,1.16,1.054),
                                inset(k+1,.81,1.060),inset(k,.81,1.060))
                    collar.quad('Steel',inset(k,.81,1.060),inset(k+1,.81,1.060),
                                inset(k+1,.43,1.064),inset(k,.43,1.064))
    collar_mesh=doc.mesh('Band',collar)
    meshes={}
    def panel(ink):
        surface=Surface()
        anchor=first*r
        def flat(u,rho,t):
            px,py,pz=point(u,rho,t-join)
            return px-anchor,py,pz
        def end(u):
            s=abs(u)/half
            if deep:
                return 1-relief*max(0,(s-.38)/.62)
            if warm:
                return 1-relief*s*s
            return 1-relief*max(0,(s-.54)/.46)
        def form(u,t):
            w=abs(u)/half
            body=first+(tip-first)*t
            if deep:
                return body+.016*(1-w)+.022*max(0,1-abs(w-.58)*4)-.013*w**6
            if warm:
                return body+.018*(1-w*w)-.020*w**7+.008*sin(t*3.14159)
            return body+.013*(1-w)+.022*max(0,1-abs(u+.12)*6)-.017*w**8
        def pos(u,t,extra=0):
            return flat(u,form(u,t)+extra,join+(end(u)-join)*t)
        def shade(u,t):
            # Hand-picked tonal variation, with darker seams and a cooler middle.
            w=abs(u)/half
            shade=.93-.37*w**6
            shade*=min(1,.56+3*t)
            if t>.86:
                shade*=.90
            if warm:
                return (shade,shade*(.87+.10*t),shade*(.76+.22*t))
            if deep:
                return (.85*shade,.94*shade,shade)
            return (shade*(.86+.14*t),shade*.94,shade*(1-.17*t))
        if far:
            cuts=[-half,-.18,0,.18,half]
            heights=[(0,0),(.81,0),(.955,0),(1,-.008)]
        else:
            cuts=[-half,-.439,-.375,-.28,-.18,-.12,0,.12,.18,.28,.375,.439,half]
            heights=[(0,-.013),(.035,.004),(.073,.004),(.086,-.004),
                     (.125,0),(.24,0),(.58,0),(.79,0),(.885,0),(.909,-.006),
                     (.937,-.006),(.95,.002),(.986,.002),(1,-.008)]
        for u,v in zip(cuts,cuts[1:]):
            for (a,b),(d,e) in zip(heights,heights[1:]):
                mat=ink
                if a>=.95: mat=edge
                elif .885<=a<.937: mat='Graphite'
                elif not far and (u>=.439 or v<=-.439): mat='Slate' if deep else 'Gunmetal'
                elif not far and a<.035: mat='Recess'
                tint=(shade(u,a),shade(v,a),shade(v,d),shade(u,d)) if mat==ink else (1,1,.88,.88)
                surface.quad(mat,pos(u,a,b),pos(v,a,b),pos(v,d,e),pos(u,d,e),tint)
            # A folded border and its shaded back face. Nothing spans the centre.
            def back(s,t):
                bend=.005*(abs(s)/half)**3
                return flat(s,.930-(1-t)*.089+bend,join+(end(s)-join)*t)
            surface.quad(edge,pos(u,1,-.008),pos(v,1,-.008),back(v,1),back(u,1),(1,1,.53,.53))
            inner=[(1,1),(.73,.59),(.05,.28)] if far else [(1,.97),(.977,.66),(.952,.61),(.937,.74),(.86,.56),(.79,.5),(.69,.45),(.52,.31),(.05,.15)]
            for (a,b),(d,e) in zip(inner,inner[1:]):
                mat='InnerRim' if a>=.94 else 'Oxide'
                if not far and a==.952:
                    mat='Recess'
                def patina(s,brightness):
                    gain=brightness*(1-.63*(abs(s)/half)**6)
                    return (gain,gain*.92,gain*.85)
                surface.quad(mat,back(u,a),back(v,a),back(v,d),back(u,d),
                             (patina(u,b),patina(v,b),patina(v,e),patina(u,e)))
        # A slim darker overlap in each joint keeps the background out of the seams.
        for sign in (-1,1):
            u=sign*half
            for (a,b),(d,e) in zip(heights,heights[1:]):
                pts=[pos(u,a,b),pos(u,d,e),back(u,d),back(u,a)]
                if sign<0: pts.reverse()
                surface.quad('Recess',*pts)
        for u,v in [(half-.033,.5),(.5,1-half+.033)]:
            for a,d in zip((0,.6),(.6,1)):
                def under(w,s):
                    return flat(w,1.009+(.942-1.009)*s,join+(1-relief-join-.005)*s)
                def lining(w,s):
                    return flat(w,.876+.052*s,join+(1-relief-join-.005)*s)
                surface.quad('Recess',under(u,a),under(v,a),under(v,d),under(u,d))
                surface.quad('Shadow',lining(v,a),lining(u,a),lining(u,d),lining(v,d))
            surface.quad('Smoke',under(u,1),under(v,1),lining(v,1),lining(u,1))
        if not far:
            # The thin stamped strip changes width down the panel.
            mid=0 if warm else (.27 if deep else -.12)
            widths=[(.065,.085,-.004),(.080,.083,.009),(.19,.062,.011),(.52,.048,.007),(.75,.031,.005),(.795,.022,-.002)]
            for (a,w,h),(d,w2,h2) in zip(widths,widths[1:]):
                for l,m,height1,height2 in [(-1,-.69,-.006,0),(-.69,0,0,.003),(0,.69,.003,0),(.69,1,0,-.006)]:
                    paint='BlueSteel' if deep else ('Nickel' if warm else 'Pewter')
                    surface.quad(paint,pos(mid+l*w,a,h+height1),pos(mid+m*w,a,h+height2),
                                 pos(mid+m*w2,d,h2+height2),pos(mid+l*w2,d,h2+height1),(.65,.85,.91,.74))
        return doc.mesh('Plate_'+ink,surface)

    for side in (1,2):
        children=[]
        parent=doc.node('Nozzle_'+str(side),translation=[-x if side==1 else x,y,z],children=children)
        doc.doc['scenes'][0]['nodes'].append(parent)
        children.append(doc.node('Collar_'+str(side),mesh=collar_mesh))
        for i in range(count):
            theta=step*i
            palette=palettes[id]
            ink=palette[i%len(palette)]
            if ink not in meshes:
                meshes[ink]=panel(ink)
            children.append(doc.node(f'Petal_{side}_{i+1:02d}',mesh=meshes[ink],
                                     translation=[first*r*cos(theta),first*r*sin(theta),join*length],
                                     rotation=[0,0,sin(theta/2),cos(theta/2)]))
    doc.save(out/f'{id}-{level}.glb')

if __name__=='__main__':
    from tempfile import mkdtemp
    destination=Path(mkdtemp(prefix='N4-',dir=Path(__file__).resolve().parent))
    print(destination)
    for name in looks:
        for lod in ['near','far']:
            build(name,lod,destination)
