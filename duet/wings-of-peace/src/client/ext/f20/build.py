"""F20 • editable static artwork. Rebuild using Python 3.11+ and NumPy.
See LICENSES.md for separate model provenance. Coordinates here are arbitrary
illustration units; exported models use +Y up, +Z portrait nose.
"""
import math,json,struct,base64,gzip
from pathlib import Path
import numpy as np
from math import cos,sin,pi

W='f5f7f3';ICE='d9e7eb';B='1c3046';D='192530:3';STEEL='92a3ac:2';GL='164868:1';GOLD='eeaa44:2';R='dc392d';A='f8ac2b';T='00a3a0';N='204876';K='2a3746:3'
def unit(v):
    return v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-12)

def band(tris,field,steps):
    # Cut paint masks exactly on the surface. Split, don't offset or duplicate.
    left=tris
    for threshold,color in steps:
        if not len(left):break
        if threshold is None:
            yield left,color
            break
        w=field(*left.transpose(2,0,1))-threshold
        lo=w.max(1)<=0
        hi=(w.min(1)>=0)&~lo
        mixed=~(lo|hi)
        low=[left[lo]];high=[left[hi]]
        for tri,d in zip(left[mixed],w[mixed]):
            a=[];b=[]
            for i in range(3):
                if d[i-1]*d[i]<0:
                    p=tri[i-1]+(tri[i]-tri[i-1])*d[i-1]/(d[i-1]-d[i])
                    a.append(p);b.append(p)
                if d[i]<=0:a.append(tri[i])
                if d[i]>=0:b.append(tri[i])
            for half,p in ((low,a),(high,b)):
                half.append(np.asarray([[p[0],p[i],p[i+1]]for i in range(1,len(p)-1)]))
        yield np.concatenate(low),color
        left=np.concatenate(high)

class Art:
    def __init__(self,far=False):
        self.far=far
        self.groups=[]
    def mesh(self,v,f,col,cell=0):
        v=np.asarray(v,float);f=np.asarray(f,int)
        if self.far and cell>0:
            # Weld by cell within a single painted component, preserving its boundary.
            _,u=np.unique(np.round(v/cell).astype(int),axis=0,return_inverse=True)
            u=u.reshape(-1)
            v=np.array([np.bincount(u,t)for t in v.T]).T/np.bincount(u)[:,None]
            f=u[f];f=f[np.unique(np.sort(f,axis=1),axis=0,return_index=True)[1]]
        t=v[f]
        if isinstance(col,tuple):
            if self.far and len(col[1])>4:
                field,steps=col
                kept=[steps[0]]+[s for j,s in enumerate(steps[1:-1]) if s[0]-steps[j][0]>.083 and s[1]!=steps[j][1]]+[steps[-1]]
                col=(field,kept)
            for tri,paint in band(t,*col):
                if len(tri):self.groups.append((tri,paint))
        else:self.groups.append((t,col))
    def rings(self,rs,col,caps=True):
        v=np.array(rs)
        m,n,_=v.shape
        f=[]
        for j in range(m-1):
            for i in range(n):
                a=j*n+i;b=j*n+(i+1)%n
                f.extend([[a,b,a+n],[b,b+n,a+n]])
        if caps:
            top=(m-1)*n
            for i in range(1,n-1):f.extend([[0,i+1,i],[top,top+i,top+i+1]])
        self.mesh(v.reshape(-1,3),f,col)
    def tube(self,a,b,r,col,tip=None,segments=14):
        a,b=np.array(a),np.array(b)
        if self.far:segments=16 if segments>=32 else min(7,segments)
        d=unit(b-a)
        f=unit(np.cross(d,[0,1,0]if abs(d[1])<.8 else[0,0,1]))
        g=np.cross(d,f)
        circle=np.array([f*cos(i*2*pi/segments)+g*sin(i*2*pi/segments)for i in range(segments)])
        self.rings([a+circle*r,b+circle*(r if tip is None else tip)],col)
    def orb(self,c,r,col,segments=20):
        n=8 if self.far else segments
        self.rings([[np.array(c)+np.array(r)*[cos(a)*cos(h),sin(h),sin(a)*cos(h)]for a in np.arange(n)*2*pi/n]for h in np.linspace(-pi/2,pi/2,n//2+1)],col,False)
    def loft(self,stations,col,power=1,segments=24):
        # (longitudinal, centre height, half width, half height, offset)
        n=8 if self.far else segments
        rounded=lambda a:np.sign(a)*abs(a)**power
        self.rings([[[row[0],row[1]+row[3]*rounded(sin(t)),(row[4]if len(row)>4 else 0)+row[2]*rounded(cos(t))]for t in np.arange(n)*2*pi/n] for row in stations],col)
    def box(self,c,d,col):
        x,y,z=c;a,b,h=np.array(d)*.5
        self.rings([[[x+i*a,y+j*b,z+k*h]for j,k in [(1,1),(-1,1),(-1,-1),(1,-1)]] for i in [-1,1]],col)
    def rotor(self,c,r,angle,col,tip=None,wide=1):
        for s in [-1,1]:
            line=np.array([cos(angle),0,sin(angle)])*s
            across=np.array([-sin(angle),0,cos(angle)])*s
            rings=[]
            for h,w,sweep in [(.02,.027,0),(.22,.073,.02),(.7,.067,0),(.95,.037,-.04),(1,.009,-.052)]:
                if self.far and h==.95:continue
                rings.append([np.array(c)+r*(line*h+across*(w*wide*a+sweep)+[0,b*.013+.014*h,0])for a,b in [(-1,0),(0,1),(1,0),(0,-.55)]])
            ink=(lambda x,y,z: ((x-c[0])*line[0]+(z-c[2])*line[2])/r,[(.86,col),(None,tip)])if tip and not self.far else col
            self.rings(rings,ink)
    def finish(self,key,bounds=None):
        # Bake normals with hard seams. Pack each finish separately for direct GPU upload.
        parts={}
        allv=np.vstack([t.reshape(-1,3)for t,_ in self.groups])
        if bounds is None:
            bounds=((allv.min(0)+allv.max(0))/2,np.ptp(allv,axis=0).max()/2)
        mid,scale=bounds
        for t,paint in self.groups:
            if not len(t):continue
            t=((t-mid)/scale)[:,:,[2,1,0]]*[1,1,-1]
            q=np.rint(t*26000).astype(np.int32)
            cross=np.cross(q[:,1].astype(float)-q[:,0],q[:,2].astype(float)-q[:,0])
            valid=np.linalg.norm(cross,axis=1)>1
            if not valid.any():continue
            q=q[valid];normal=unit(cross[valid])
            ids,inv=np.unique(q.reshape(-1,3),axis=0,return_inverse=True)
            inv=inv.reshape(-1)
            faces=normal.repeat(3,0)
            avg=unit(np.array([np.bincount(inv,a)for a in faces.T]).T)[inv]
            normals=np.where(((avg*faces).sum(1)>.74)[:,None],avg,faces)
            rgb,_,k=paint.partition(':')
            rgb=np.array([int(rgb[i:i+2],16)for i in (0,2,4)])
            packed=np.column_stack((q.reshape(-1,3),np.rint(normals*127),np.tile(rgb,(len(inv),1)))).astype(np.int16)
            parts.setdefault(int(k or 0),[]).append(packed)
        enc=lambda a:base64.b64encode(a.tobytes()).decode()
        data=[]
        for k,blocks in sorted(parts.items()):
            verts,indices=np.unique(np.vstack(blocks),axis=0,return_inverse=True)
            assert len(verts)<65536 and np.abs(verts[:,:3]).max()<31000
            data.append([k,enc(verts[:,:3].astype('<i2')),enc(verts[:,3:6].astype('i1')),enc(verts[:,6:].astype('u1')),enc(indices.astype('<u2'))])
        return data,bounds

def donors(a,key):
    parts=json.loads(gzip.decompress(Path('shells',key+'.json.gz').read_bytes()))['parts']
    far=a.far
    for name,v,f in parts:
        n=name.lower()
        color=W
        if key=='c152':
            cell=.109
            if 'window' in n or 'windshield'in n:
                if 'door-window'in n:continue
                color=GL
            elif n in ['fuselage','fuselage_lower','ldoor-ext','rdoor-ext']:
                color=(lambda x,y,z:y-.043*x+.172,[(-.21,ICE),(-.105,W),(-.064,N),(-.028,W),(.079,'dd432a'),(.108,'feaa3b'),(None,W)])
            elif 'wing' in n or 'aileron' in n:
                color=(lambda x,y,z:np.abs(z)+.15*(x-2),[(4.13,W),(4.21,N),(4.29,W),(4.49,R),(4.63,W),(None,R)])
            elif n in ['vtail','rudder']:
                color=(lambda x,y,z:y+.28*(x-6),[(.45,W),(.57,N),(.66,W),(1.13,R),(1.22,W),(None,R)])
            elif n=='propeller_slow':
                color=(lambda x,y,z:abs(z),[(.83,D),(.88,W),(.95,R),(None,A)])
                cell=.031
            elif n=='cone':color=R
            elif 'wheel' in n:
                color=STEEL if '_'in n[6:]else D
                cell=.075
            elif n.startswith('fairing'):color=(lambda x,y,z:y-.08*(x%2),[(-1.12,R),(None,W)])
            elif 'strut'in n or 'handle'in n:color=ICE
            elif 'navlight'in n:color=R if 'left'in n else T
            elif n=='wingfix':cell=.025
            if far and ('cover'in n or 'handle'in n or 'navlight'in n):continue
        elif key=='p2006t':
            cell=.119
            if n.startswith('vitr'):color='163852:1'
            elif n in ['fuselage','direction','porteg','ported','portea','portead','porteag','portetraind','portetraing']:
                color=(lambda x,y,z:y+.41-.052*x-.046*np.maximum(x+.5,0)**2,
                  [(-.29,B),(-.12,'107e8b'),(-.068,W),(.004,B),(.04,'40cbca'),(.38,W),(.56,T),(.62,W),(None,B)])
            elif n in ['ailes','ailerond','ailerong']:
                color=(lambda x,y,z:np.abs(z)+.23*x,[(4.38,W),(4.47,'1c535f'),(4.6,W),(4.81,T),(5.11,W),(None,B)])
            elif n.startswith('helice'):
                color=(lambda x,y,z:abs(y-.275),[(.73,B),(.784,'30d3d2'),(None,W)])
                cell=.045
            elif n.startswith('bol'):color='5b838a:2'
            elif n=='moteurs':color=(lambda x,y,z:y+.06*x,[(.03,B),(.097,'13abaf'),(None,W)])
            elif n.startswith('roue'):color=D
            elif n.startswith('axe'):color=STEEL;cell=.047
            elif n=='trous':color=K;cell=.046
            elif n=='lampes':color='ffdf7a:2'
        elif key=='ask21':
            k=int(n);cell=.107
            if k in [25,26]:color='22506b:1';cell=.063
            elif k in [22,23,24]:color=D;cell=.08
            elif k in [2,3]:color='3a4551';cell=.055
            elif k in [6,10,11]:
                color=(lambda x,y,z:y+.095-.089*(x+4)+np.minimum(0,x+3.42)*2,
                       [(-.17,'f04826'),(-.071,'ff7b2c'),(-.017,'222e54'),(.007,W),(.045,'e73722'),(.92,W),(1.013,'f65f2a'),(1.074,W),(None,'ff6729')])
            elif k in [0,1]or k>=27:
                color=(lambda x,y,z:abs(z)-.23*x,[(6.91,W),(7.03,B),(7.12,W),(7.34,'ff6425'),(7.57,W),(None,'fc5228')])
            elif k in [5,21]:color=(lambda x,y,z:abs(z),[(1.17,W),(1.25,B),(1.34,W),(None,'fb5326')])
            else:color=ICE
        else:
            cell=.011
            part,mat=n.split('/')
            color={'foil_silver':'e0c590:2','aluminum':'cfd3d3:2','gunmetal':'37475a:2',
              'carbon fiber':D,'gunmetal_dark':K,'blades':'273446','grey_brushed':STEEL,
              'gold':GOLD,'chopper_sp':'223e71:4'}[mat]
            if part.startswith('leg'):
                cell=.008
                color='555970:2' if mat=='gunmetal' else ('ea9142:2' if mat=='aluminum' else D)
            if mat=='blades':
                color=(lambda x,y,z:np.sqrt(x*x+z*z),[(.535,'243346'),(.555,'dadfd1'),(None,'e99136')]);cell=.015
            elif part=='bus'and mat=='foil_silver':
                color=(lambda x,y,z:y,[(.139,'af6327:2'),(.151,'f7b554:2'),(.222,'e9d5ae:2'),(None,GOLD)])
            elif part=='solar_panel':cell=.009
        a.mesh(v,f,color,cell)
    if key=='ingenuity':
        if not far:
            for j in range(-4,5):
                a.box([-.001,.4812,j*.044],[.156,.0013,.0023],STEEL)
            a.box([-.001,.4813,0],[.003,.0016,.409],STEEL)
            for s in [-1,1]:
                a.box([s*.077-.002,.192,0],[.006,.088,.138],'c88a32:2')
                for i in range(-2,3):a.box([s*.081-.002,.19,i*.027],[.002,.079,.0025],'f5ca65:2')
    if key=='c152':
        a.loft([(1.21,.158,.227,.024),(1.286,.162,.388,.051),(1.52,.157,.457,.046)],B,segments=12)
        for s in (-1,1):
            a.tube([2.4,-.39,.35*s],[2.41,-.58,.396*s],.037,ICE)
            if not far:
                a.tube([2.43,-.996,s*1.2],[2.43,-.996,s*1.238],.083,STEEL)
                a.tube([.827,-1.051,.006],[.827,-1.051,s*.083],.065,STEEL)
    if key=='p2006t':
        for s in (-1,1):
            a.tube([-.59,-1.181,s*.958],[-.59,-1.181,s*1.06],.115,STEEL)
            a.tube([-3.495,-1.255,0],[-3.495,-1.255,s*.083],.095,STEEL)
            a.tube([-3.46,-1.23,0],[-3.46,-.97,0],.038,STEEL)

def diamond(a):
    far=a.far
    blue='1458ad'; sky='26c1d0'
    paint=(lambda x,y,z:y+.16-.049*x-.06*np.maximum(x-.38,0)**2,
           [(-.28,blue),(-.18,sky),(-.149,W),(-.076,blue),(-.038,W),(.017,sky),(.38,W),(.5,sky),(.6,W),(None,blue)])
    a.loft([(-2.91,.05,.187,.19),(-2.82,.055,.33,.29),(-2.52,.02,.39,.345),(-1.75,-.025,.515,.435),
      (-1.31,-.03,.586,.465),(-.44,-.05,.612,.495),(.01,-.008,.56,.45),(.44,.036,.445,.38),
      (1.08,.078,.27,.23),(1.82,.114,.156,.154),(3.09,.16,.123,.122),(3.74,.18,.083,.066),(3.9,.19,.018,.027)],paint,.89)
    a.loft([(-1.78,.225,.325,.14),(-1.63,.238,.447,.234),(-1.32,.256,.516,.418),(-1.03,.275,.53,.518),
            (-.65,.301,.523,.526),(-.34,.331,.476,.451),(-.1,.35,.425,.28),(.16,.38,.25,.113),(.29,.37,.08,.042)],
           (lambda x,y,z:x-.28*y,[(-.64,'173952:1'),(-.585,W),(-.262,GL),(None,W)]))
    for s in [-1,1]:
        def wing(stations,col):
            a.rings([[[x+c*u,y+t*v,s*z]for u,v in [(0,0),(.06,.68),(.31,1),(.68,.64),(.99,.07),(1,-.05),(.57,-.39),(.18,-.5),(.023,-.27)]] for z,x,y,c,t in stations],col)
        wing([(.18,-1.24,-.282,1.63,.19),(1.17,-1.07,-.24,1.46,.167),(3.17,-.83,-.09,1.15,.119),
          (4.81,-.63,.07,.88,.074),(5.19,-.52,.135,.72,.056),(5.34,-.33,.216,.44,.041),(5.41,-.226,.337,.285,.027)],
          (lambda x,y,z:abs(z)+.34*x,[(3.86,W),(3.99,sky),(4.09,W),(4.26,blue),(4.41,W),(4.93,blue),(5.04,W),(None,sky)]))
        wing([(.01,3.06,1.416,.905,.083),(1.2,3.29,1.46,.68,.056),(1.65,3.43,1.47,.46,.025)],
            (lambda x,y,z:abs(z),[(1.33,W),(None,blue)]))
        if not far:
            a.tube([.09,-.15,2.22*s],[.05,.108,4.96*s],.008,'90a4ac')
            a.orb([-.356,.19,5.29*s],[.085,.038,.058],R if s>0 else T)
            for x in [-2.48,-2.32,-2.16]:a.orb([x,.026,.442*s],[.037,.084,.018],B,10)
        a.tube([-.43,-.359,s*.38],[-.121,-1.059,s*1.21],.091,ICE,.056)
        a.tube([-2.85,.075,0],[-2.87,.815*s+.075,.512*s],.072,(lambda x,y,z:abs(y-.075),[(.69,B),(None,sky)]),.036,8)
    a.rings([[[x+c*u,y,t*v] for u,v in [(0,0),(.2,1),(.78,.46),(1,0),(.78,-.46),(.2,-1)]]for x,y,c,t in [(2.12,.088,1.7,.113),(2.57,.41,1.28,.088),(3.23,1.469,.634,.054)]],paint)
    a.loft([(-3.29,.078,.017,.017),(-3.18,.078,.118,.118),(-2.902,.078,.197,.197)],blue)
    a.tube([-2.34,-.208,0],[-2.15,-1.14,0],.057,STEEL)
    for x,z in [(-.115,1.21),(-.115,-1.21),(-2.15,0)]:
        a.orb([x,-1.15,z],[.175,.174,.08],D,14)
        a.loft([(x-.283,-1.056,.013,.024,z),(x-.16,-1.03,.125,.131,z),(x+.047,-1.02,.157,.169,z),(x+.427,-1.02,.026,.034,z)],
               (lambda x,y,z:y,[(-1.071,blue),(-1.04,sky),(None,W)]),segments=12)

def phantom(a):
    pearl='f4f4ed';m='a2adb1:2'
    a.loft([(-1.041,.06,.225,.122),(-.87,.078,.578,.271),(-.56,.09,.726,.341),(.46,.10,.737,.366),(.894,.059,.621,.315),(1.06,.041,.44,.22),(1.10,.038,.31,.168)],pearl,.71)
    a.loft([(-.642,-.109,.477,.159),(-.346,-.178,.6,.208),(.562,-.164,.629,.178),(.99,-.108,.46,.159)],'e0e5e4',.72,14)
    for side in (-1,1):
        for end in (-1,1):
            d=np.array([end,0,side])
            across=np.array([-side,0,end])
            rs=[]
            for distance,y,r,w in [(.404,.09,.36,.302),(.88,.052,.266,.198),(1.23,.043,.176,.122),(1.59,.107,.137,.107),(1.85,.139,.149,.115),(2,.151,.074,.061)]:
                rs.append([d*distance+across*r*cos(q)+[0,y+w*sin(q),0]for q in np.arange(6 if a.far else 16)*(2*pi/(6 if a.far else 16))])
            paint=(lambda x,y,z:abs(x)+abs(z),[(2.37,pearl),(2.48,GOLD),(2.55,pearl),(2.61,GOLD),(None,pearl)]) if end<0 else pearl
            a.rings(rs,paint)
            v=1.83*d
            a.tube(v+[0,.117,0],v+[0,.253,0],.192,ICE,.168)
            a.tube(v+[0,.235,0],v+[0,.443,0],.148,m,.119)
            a.tube(v+[0,.42,0],v+[0,.555,0],.084,K)
            a.orb(v+[0,.515,0],[.133,.067,.127],pearl,12)
            a.rotor(v+[0,.508,0],1.39,.311*end-.7*side+.52,pearl,'9fa9b4',1.22)
            a.orb(v+[0,.021,0],[.126,.06,.126],T if end>0 else R,12)
            a.tube([end*.758,-.059,.805*side],[end*.846,-1.315,1.19*side],.093,pearl,.061)
            a.tube([end*.773,-.192,.854*side],[end*.779,-.25,.87*side],.097,'8596a1')
            a.orb([end*1.02,-1.33,side*1.19],[.14,.059,.079],K,10)
        a.tube([-1.177,-1.277,side*1.19],[1.177,-1.277,side*1.19],.082,pearl)
        if not a.far:
            a.orb([-.97,.01,.315*side],[.102,.07,.088],D,12)
            a.orb([.956,.036,.482*side],[.105,.055,.125],D,12)
            for j in range(5):a.orb([.42+.057*j,.018,.734*side],[.014,.063,.012],B,8)
    a.tube([-.374,-.235,0],[-.392,-.638,0],.23,m,.172)
    a.orb([-.344,-.667,0],[.244,.201,.284],m,12)
    a.loft([(-.942,-.831,.187,.17),(-.881,-.83,.283,.229),(-.523,-.83,.283,.217),(-.463,-.83,.225,.173)],pearl,.57,16)
    for x,y,r,col in [(-1.02,-.929,.178,m),(-1.039,-1.013,.151,B),(-1.055,-1.036,.124,'123449:1'),(-1.059,-1.053,.072,'117296:1')]:
        a.tube([x,-.827,0],[y,-.827,0],r,col)
    a.orb([-.074,.45,0],[.178,.021,.174],GOLD,12)

def meteo(a):
    coal='384456';lead='606f80:2';sun='ff9626'
    for y,b,r,s,col in [(-.641,-.37,.716,.985,coal),(-.37,.089,.985,1.04,lead),(.089,.151,1.04,1.04,D),(.15,.235,1.036,1.019,sun),(.235,.355,1.019,.88,coal),(.351,.41,.879,.798,D),(.41,.445,.786,.738,lead),(.443,.69,.738,.18,coal),(.688,.711,.18,.112,lead)]:
        a.tube([0,y,0],[0,b,0],r,col,s,36)
    for j in range(6):
        theta=j*pi/3+.16
        d=np.array([cos(theta),0,sin(theta)])
        for r,t,w,col in [(.844,2.69,.085,K),(.96,1.26,.126,coal),(2.437,2.708,.099,lead),(2.32,2.389,.091,sun)]:
            a.tube(d*r,d*t,w,col)
        v=d*2.69
        a.tube(v+[0,-.171,0],v+[0,.247,0],.145,coal,.124,16)
        a.tube(v+[0,.139,0],v+[0,.19,0],.141,sun)
        a.orb(v+[0,.276,0],[.099,.139,.099],lead,12)
        a.rotor(v+[0,.318,0],1.19,theta+.76+.43*(j%2),D,sun,1.54)
        if j%2==1:
            p=d*.58+[0,-.435,0];q=d*1.19+[0,-1.19,0]
            a.tube(p,q,.08,K,.046)
            a.tube(q,q+[0,-.091,0],.087,sun)
        if not a.far:
            w=np.array([cos(theta+.48),0,sin(theta+.48)])
            a.tube(w*.988+[0,-.152,0],w*1.055+[0,-.152,0],.091,D)
            a.tube(w*1.052+[0,-.152,0],w*1.06+[0,-.152,0],.046,GOLD)
            for k in range(3):
                v=d*(.52+.078*k)+[0,.533-.026*k,0]
                a.orb(v,[.019,.031,.019],'85909b:2',8)
    a.tube([.62,.31,.22],[.654,1.252,.225],.022,K)
    a.tube([.654,1.217,.225],[.661,1.35,.225],.042,sun)
    a.tube([0,-.84,0],[0,-.62,0],.294,lead,.43)
    a.tube([0,-.86,0],[0,-.826,0],.282,sun)

def helios(a):
    # Painted ribbon with a broad raised arc and tile inlays.
    far=a.far
    def height(z):return .013*z*z+.057*max(0,abs(z)-6)**2
    def ribbon(u,v,h,tint):
        grid=np.linspace(-10,10,17 if far else 65)
        a.rings([[[u,height(z)+h-.009,z],[v,height(z)+h-.009,z],[v,height(z)+h,z],[u,height(z)+h,z]]for z in grid],tint)
    top=.087
    grid=np.linspace(-10,10,17 if far else 65)
    a.rings([[[x,height(z)+h,z]for x,h in [(-.551,.026),(-.508,.074),(-.413,.085),(.404,.085),(.553,.014),(.55,-.012),(.019,-.073),(-.429,-.052),(-.526,-.022)]]for z in grid],ICE)
    ribbon(-.417,.404,top,'192e59:4')
    if not far:
        for x in [-.29,-.15,-.01,.13,.27]:ribbon(x,x+.004,.089,'8192ac:2')
        for i,z in enumerate(np.linspace(-9.92,9.92,129)):
            major=i%16==0
            a.box([-.009,height(z)+.091,z],[.816,.007,.029 if major else .006],ICE if major else '526986:2')
    for i in [-8,-4,0,4,8]:
        y=height(i)
        a.loft([(-.516,y-.176,.032,.112,i),(-.294,y-.259,.109,.312,i),(.131,y-.314,.103,.365,i),(.555,y-.403,.073,.321,i),(.987,y-.567,.02,.125,i)],
               (lambda x,y,z:y-height(i),[(-.575,'ec7124'),(-.495,A),(None,W)]),segments=12)
        a.orb([.107,y-.649,i],[.125,.122,.046],K,10)
    for i,z in enumerate([-9.2,-7.85,-6.49,-5.14,-3.78,-2.36,-.91,.91,2.36,3.78,5.14,6.49,7.85,9.2]):
        y=height(z)
        a.loft([(-1.036,y,.024,.031,z),(-.931,y,.084,.082,z),(-.473,y,.069,.071,z),(-.186,y,.021,.029,z)],(lambda x,y,z:x,[(-.93,A),(None,W)]),segments=10)
        angle=1.1*i+.22
        d=np.array([0,cos(angle),sin(angle)])
        for s in [-1,1]:
            a.tube([-.918,y,z],np.array([-.918,y,z])+s*.465*d,.026,D,.016,6)
            if not far:a.tube(np.array([-.918,y,z])+s*.399*d,np.array([-.918,y,z])+s*.47*d,.017,A,segments=6)

def build():
    Path('mesh').mkdir(exist_ok=True)
    for key,func in [('c152',None),('da20',diamond),('p2006t',None),('ask21',None),('phantom4',phantom),('mm670',meteo),('ingenuity',None),('helios',helios)]:
        b=None
        for far in [False,True]:
            a=Art(far)
            if func:func(a)
            else:donors(a,key)
            data,b=a.finish(key,b)
            suffix='far'if far else'near'
            doc='// F20 | 2026-12-26 | Modified static art • see LICENSES.md and build.py\n'
            name='f20-'+key+'-'+suffix
            src=doc+'(globalThis.F20Meshes ??= Object.create(null))['+json.dumps(name)+']='+json.dumps(data,separators=(',',':'))+';\n'
            Path('mesh',key+'-'+suffix+'.js').write_text(src,encoding='utf-8')
            print(name,sum(len(base64.b64decode(g[-1]))//6 for g in data),len(src.encode()),flush=True)
if __name__=='__main__': build()

