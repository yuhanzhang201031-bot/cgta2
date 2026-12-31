"""N12 • editable static trim for the V175M9 art meshes. Python 3, stdlib."""
from pathlib import Path
from math import pi, tau, cos, sin, hypot, atan2
import json
import struct

ROOT = Path(__file__).resolve().parent
STYLE = {
    # socket, shoulder, turn, mouth, rolled width, number of fixed skin panels,
    # finish, edge highlight, recess. These are proportions of the game's art.
    'Sabre':    (1.012, .982, .70, .880, .056, 8, '69727a', 'c3c8cd', '252a2e'),
    'Dog':      (1.004, .957, .64, .844, .063, 8, '69727a', 'c3c8cd', '252a2e'),
    'Fagot':    (1.023, .967, .62, .910, .082, 6, '69727a', 'abb4bc', '252a2e'),
    'Fresco':   (1.015, .978, .48, .882, .072,12, '736e68', 'b8b5ad', '2a2826'),
    'Farmer':   (1.004, .947, .43, .839, .063,10, '66696a', 'b4b2ae', '222629'),
    'Meteor':   (1.125,1.022, .66, .948, .054, 6, '777b79', 'd0d0c8', '282b2c'),
    'Hunter':   (1.032, .941, .76, .876, .048, 8, '626b71', 'b7bec1', '222930')
}

def linear(code):
    return [((int(code[i:i+2],16)/255+.055)/1.055)**2.4 for i in (0,2,4)]

def finish(name, code, metal, rough):
    return dict(name=name, pbrMetallicRoughness=dict(
        baseColorFactor=linear(code)+[1], metallicFactor=metal, roughnessFactor=rough))

def palette(style):
    base,glint,shade=STYLE[style][-3:]
    tint={'Sabre':'868482','Dog':'807e7b','Fagot':'767577','Fresco':'867c70',
          'Farmer':'786e67','Meteor':'858787','Hunter':'7a8284'}[style]
    return [finish('Brushed steel',base,.58,.41), finish('Rolled edge',glint,.67,.29),
            finish('Seam',shade,.26,.68), finish('Patina',tint,.53,.48),
            finish('Recess','191c20',.12,.86), finish('Worn edge','969695',.56,.34)]

class Scene:
    def __init__(self,key,style,lod):
        self.data=bytearray()
        self.doc={'asset':{'version':'2.0','generator':'N12 / static exterior trim'},
                  'scene':0, 'scenes':[{'nodes':[0]}], 'nodes':[], 'meshes':[],
                  'accessors':[], 'bufferViews':[], 'materials':palette(style)}
        self.node('N12_'+key+'_'+lod,None)

    def node(self,name,parent,at=(0,0,0)):
        nodes=self.doc['nodes']
        index=len(nodes)
        if parent is not None:
            nodes[parent].setdefault('children',[]).append(index)
        nodes.append(dict(name=name,translation=at))
        return index

    def accessor(self,values,kind):
        scalar=kind=='SCALAR'
        code='H' if scalar else ('B' if kind=='VEC4' else 'f')
        count=len(values)
        flat=values if scalar else [c for vec in values for c in vec]
        b=struct.pack('<'+str(len(flat))+code,*flat)
        views=self.doc['bufferViews']
        views.append(dict(buffer=0,byteOffset=len(self.data),byteLength=len(b),
                          target=34963 if scalar else 34962))
        self.data+=b
        self.data+=b'\0'*(-len(self.data)%4)
        item=dict(bufferView=len(views)-1, componentType={'H':5123,'B':5121,'f':5126}[code],
                  type=kind,count=count)
        if kind=='VEC4':
            item['normalized']=True
        elif not scalar:
            item.update(min=list(map(min,zip(*values))),max=list(map(max,zip(*values))))
        self.doc['accessors'].append(item)
        return len(self.doc['accessors'])-1

    def mesh(self,name,parent,batch,at=(0,0,0)):
        node=self.node(name,parent,at)
        primitives=[]
        for mat,(pos,norm,color,faces) in batch.items():
            attr={'POSITION':self.accessor(pos,'VEC3'),'NORMAL':self.accessor(norm,'VEC3'),
                  'COLOR_0':self.accessor(color,'VEC4')}
            primitives.append(dict(attributes=attr,indices=self.accessor(faces,'SCALAR'),material=mat))
        self.doc['nodes'][node]['mesh']=len(self.doc['meshes'])
        self.doc['meshes'].append(dict(name=name,primitives=primitives))

    def export(self,path):
        self.doc['buffers']=[dict(byteLength=len(self.data))]
        meta=json.dumps(self.doc,separators=(',',':')).encode('ascii')
        meta+=b' '*(-len(meta)%4)
        path.write_bytes(struct.pack('<4sIIII',b'glTF',2,28+len(meta)+len(self.data),len(meta),0x4E4F534A)
                         +meta+struct.pack('<I4s',len(self.data),b'BIN\0')+self.data)

def tint(value):
    v=max(0,min(255,round(value*255)))
    return (v,v,v,255)

def ribbon(batch,mat,rows,reverse=False):
    positions,normals,colors,indices=batch.setdefault(mat,([],[],[],[]))
    start=len(positions)
    for row in rows:
        for p,n,c in row:
            positions.append(p)
            normals.append(n)
            colors.append(tint(c))
    width=len(rows[0])
    for j in range(len(rows)-1):
        for k in range(start+j*width,start+(j+1)*width-1):
            a,b=k+1,k+width
            if reverse:
                indices.extend((k,b,a,a,b,b+1))
            else:
                indices.extend((k,a,b,a,b+1,b))

def ring(batch,sections,steps):
    # Each row defines an open circle. The return at the edge leaves a through-hole.
    for (z0,r0,_,v0),(z1,r1,material,v1) in zip(sections,sections[1:]):
        dz,dr=z1-z0,r1-r0
        length=hypot(dz,dr)
        rows=[]
        for z,r,v in ((z0,r0,v0),(z1,r1,v1)):
            row=[]
            for i in range(steps+1):
                angle=tau*i/steps
                x,y=cos(angle),sin(angle)
                wear=.978+.012*cos(7*angle+3*z)+.009*sin(13*angle)
                row.append(((r*x,r*y,z),(x*dz/length,y*dz/length,-dr/length),v*wear))
            rows.append(row)
        ribbon(batch,material,rows)

def panels(scene,parent,number,count,z0,z1,r0,r1,unit,fasteners):
    slope=(r1-r0)/(z1-z0)
    norm=hypot(1,slope)
    dark=lambda i: .81+.07*sin(i*12.3)+.065*cos(i*4.72)
    for i in range(count):
        mid=(i+.5)*tau/count
        half=pi/count
        rows=[]
        pivot=(r0*cos(mid),r0*sin(mid),z0)
        for t,offset,shade in ((0,.002,.48),(.018,.010,.96),(.96,.011,.93),(1,.003,.54)):
            row=[]
            for j in range(17):
                adj=.003 if j in (0,16) else offset
                edge=.66 if j in (0,16) else 1
                ang=mid+(half-.0022)*(j-8)/8
                x,y=cos(ang),sin(ang)
                radius=r0+(r1-r0)*t+unit*adj
                point=(radius*x-pivot[0],radius*y-pivot[1],t*(z1-z0))
                row.append((point,(x/norm,y/norm,-slope/norm),dark(i)*shade*edge))
            rows.append(row)
        batch={}
        ribbon(batch,3,rows)
        scene.mesh('Petal_%d_%02d'%(number,i+1),parent,batch,pivot)
        for sign in (-1,1):
            angle=mid+sign*half*.69
            x,y=cos(angle),sin(angle)
            at=.19
            z=z0+(z1-z0)*at
            r=r0+(r1-r0)*at+unit*.0108
            for ra,rb,ha,hb,mat,lum in ((.019,.0145,.0006,.0023,2,.84),
                    (.0145,.009,.0023,.006,1,.88),(.009,.002,.006,.0045,5,.76),
                    (.002,.00015,.0045,.004,2,.7)):
                bands=[]
                for radius,h in ((ra,ha),(rb,hb)):
                    row=[]
                    for j in range(13):
                        a=tau*j/12
                        u=unit*radius*cos(a)
                        v=unit*radius*sin(a)
                        d=r+(unit*h+slope*v)/norm
                        normal=(x/norm,y/norm,-slope/norm)
                        row.append(((x*d-y*u,y*d+x*u,z+(v-slope*unit*h)/norm),normal,lum))
                    bands.append(row)
                ribbon(fasteners,mat,bands)

def saddle(scene,parent,x,y,unit,steps):
    # Two halves of the thin rim around the paired openings in the base mig19 skin.
    # Stop on the centre seam so that the two independent pieces meet without overlap.
    batch={}
    outline=[]
    corners=[atan2(edge-y,-x)%tau for edge in (-.462,.462)]
    angles=[i*tau/steps for i in range(steps+1)]
    for a in sorted(angles+corners):
        u,v=cos(a),sin(a)
        lo,hi=0.,1.
        for _ in range(28):
            r=(lo+hi)*.5
            px,py=x+u*r,y+v*r
            inside=(abs(px)/.742)**2.4+(abs(py)/.462)**2.4<=1
            if inside and px*x>=0:
                lo=r
            else:
                hi=r
        outline.append((u,v,lo))
    for t1,t2,z1,z2,mat,luma in [(0,.03,-.018,.003,0,.7),(.03,.10,.003,.008,5,.8),
                                 (.10,.86,.008,.024,3,.93),(.86,1,.024,.024,2,.72)]:
        rows=[]
        for t,z in ((t1,z1),(t2,z2)):
            row=[]
            for u,v,limit in outline:
                r=limit+(unit*.969-limit)*t
                row.append(((r*u,r*v,z),(.28*u,.28*v,.96),luma))
            rows.append(row)
        ribbon(batch,mat,rows)
    scene.mesh('Saddle_'+str(1 if x<0 else 2),parent,batch)

def build_socket(scene,asset,index,point,lod):
    x,y,z,unit=point
    parent=scene.node('Nozzle_'+str(index),0,[x,y,z])
    style=asset['style']
    mount,shoulder,cut,lip,wall,n,*_=STYLE[style]
    mount=asset.get('mount',mount)
    shoulder=asset.get('shoulder',shoulder)
    lip=asset.get('lip',lip)
    length=asset['depth']
    end=asset['overhang']
    start=end-length
    base=unit*mount
    rim=unit*lip
    edge=unit*(lip-wall)
    steps=120 if lod=='near' else 40
    def z_at(f):
        return start+length*f
    def outline(f):
        return unit*(mount+(shoulder-mount)*(f-.06)/(cut-.06))
    if asset.get('saddle'):
        saddle(scene,parent,x,y,unit,steps)
    bands={}
    z0,z1=z_at(.105),z_at(cut-.055)
    r0,r1=outline(.105),outline(cut-.055)
    throat=min(edge-unit*.047,unit*.707)
    inset=asset['inset']
    profile=[
        (start,base*.986,0,.52), (z_at(.025),base,0,.73),
        (z_at(.06),base,5,.95), (z_at(.075),base*.99,2,.68),
        (z0,r0,0,.76), (z1,r1,0,.75), (z_at(cut-.03),unit*shoulder,5,.95),
        (z_at(cut-.015),unit*(shoulder-.012),2,.54),
        (z_at(cut),unit*(shoulder-.017),2,.42)]
    if style in ('Dog','Farmer','Fresco'):
        profile += [(z_at(cut+.025),unit*(shoulder-.036),0,.72),
                    (z_at(cut+.05),unit*(shoulder-.043),1,.86),
                    (z_at(cut+.077),unit*(shoulder-.042),0,.78),
                    (z_at(cut+.10),unit*(shoulder-.064),2,.67)]
    elif style=='Fagot':
        profile += [(z_at(cut+.04),unit*(shoulder-.019),3,.93),
                    (z_at(cut+.09),unit*(shoulder-.018),5,.82),
                    (z_at(cut+.106),unit*(shoulder-.027),2,.64)]
    elif style=='Meteor':
        profile += [(z_at(cut+.014),unit*(shoulder-.046),2,.51),
                    (z_at(cut+.04),unit*(lip+.008),5,.85)]
    elif style=='Hunter':
        profile += [(z_at(.78),unit*(shoulder-.024),0,.82),
                    (z_at(.82),unit*(lip+.015),5,.94),
                    (z_at(.83),unit*(lip+.012),2,.72)]
    else:
        profile += [(z_at(cut+.025),unit*(shoulder-.041),5,.79)]
    profile += [
        (z_at(.883),rim+unit*.009,0,.98),
        (z_at(.902),rim+unit*.004,3,.86),
        (z_at(.915),rim,2,.62),
        (z_at(.928),rim+unit*.005,5,.88),
        (z_at(.957),rim+unit*.004,0,.94),
        (z_at(.977),rim,1,.98),
        (z_at(.991),rim-unit*.009,1,1),
        (end,rim-unit*.018,5,.93),
        (end,edge+unit*.012,0,.94),
        (z_at(.993),edge+unit*.003,1,.97),
        (z_at(.979),edge,5,.82),
        (z_at(.94),edge-unit*.002,0,.58),
        (end-(end+inset)*.48,edge-unit*.021,2,.66),
        (end-(end+inset)*.80,throat+unit*.009,2,.37),
        (-inset,throat,4,.47),
        (min(start,-inset-.025),throat-unit*.016,4,.22),
        (min(start,-inset-.025),base*.87,2,.25),
        (start,base*.986,2,.26)]
    if lod=='far':
        profile[5]=(z1,r1,3,.72)
        profile=[profile[i] for i in (0,2,4,5,6,8,-18,-15,-12,-11,-10,-8,-6,-4,-3,-2,-1)]
    ring(bands,profile,steps)
    scene.mesh('Collar_'+str(index),parent,bands)
    if lod=='near':
        pins={}
        panels(scene,parent,index,n,z0,z1,r0,r1,unit,pins)
        scene.mesh('Studs_'+str(index),parent,pins)

def main():
    assets=json.loads((ROOT/'anchors.json').read_text('utf8'))
    out=ROOT/'models'
    out.mkdir(exist_ok=True)
    for key,asset in assets.items():
        for lod in ['near','far']:
            scene=Scene(key,asset['style'],lod)
            for index,p in enumerate(asset['anchors'],1):
                build_socket(scene,asset,index,p,lod)
            scene.export(out/(key+'-'+lod+'.glb'))

if __name__=='__main__':
    main()
