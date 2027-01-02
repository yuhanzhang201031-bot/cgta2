"""What each converted cockpit takes from its source and how it is finished."""
import re,numpy as np
from fgconv import lin
from fgmesh import posed
import os
UP=os.environ.get('FG_UPSTREAM','upstream') # where the source repositories are cloned, see README
Y=os.path.abspath(UP+'/su-27sk')
def paint(a,target,level=1.):
    """Repaints the blue-grey cockpit paint of the source textures in the grey-green of the real aircraft; lettering, knobs and lamps keep their colour."""
    r,g,b=a[...,0],a[...,1],a[...,2];mx=a[...,:3].max(-1);mn=a[...,:3].min(-1);sat=(mx-mn)/np.maximum(mx,1)
    w=np.clip((b-r-5)/9,0,1)*np.clip((b-g+6)/6,0,1)*np.clip((.72-sat)/.12,0,1)*np.clip((mx-30)/26,0,1)
    L=.3*r+.59*g+.11*b;t=np.array(target,float);t/=.3*t[0]+.59*t[1]+.11*t[2];a=a.copy()
    for i in range(3):a[...,i]+=(L*t[i]*level-a[...,i])*w
    return a
def su27():
    LIVE=['su-27/instrumentation/ASI/airspeed-kmh','su-27/instrumentation/UV-30-3/indicated-altitude-m','su-27/instrumentation/Rdr.Altimeter/altitude','velocities/vertical-speed-fps','engines/engine/n2','engines/engine[1]/n2','engines/engine/egt-degf','engines/engine[1]/egt-degf','orientation/pitch-deg','orientation/roll-deg','orientation/heading-deg','orientation/alpha-deg','fdm/jsbsim/forces/load-factor','instrumentation/slip-skid-ball/indicated-slip-skid','instrumentation/turn-indicator/indicated-turn-rate','instrumentation/magnetic-compass/indicated-heading-deg','controls/flight/elevator','controls/flight/aileron','controls/flight/rudder','controls/engines/engine/throttle','controls/engines/engine[1]/throttle','instrumentation/clock/indicated-sec','consumables/fuel/total-fuel-kg','consumables/fuel/tank[1]/level-kg','controls/gear/gear-down']
    nom={'constants/zero':0,'sim/current-view/internal':1,'instrumentation/clock/indicated-sec':36610,LIVE[0]:750,LIVE[1]:3000,LIVE[2]:600,'engines/engine/n2':86,'engines/engine[1]/n2':86,'engines/engine/egt-degf':1100,'engines/engine[1]/egt-degf':1100,'orientation/alpha-deg':3,'fdm/jsbsim/forces/load-factor':1,'controls/engines/engine/throttle':.6,'controls/engines/engine[1]/throttle':.6,'consumables/fuel/total-fuel-kg':5200,'consumables/fuel/tank[1]/level-kg':2600}
    T=lambda i:(i['tex'] or '').split('/')[-1]
    def kind(m):
        n,t=m['name'],T(m)
        if re.search(r'AO.?map|AO-map|shadow',t,re.I) or n.endswith('/shadow'):return None
        if 'hudglass' in n:return 'hud'
        if n.endswith('IPV.ekran'):return 'screen'
        if n.endswith('IPV.ekran.Off'):return None
        if n.endswith('canopy.glass') or n.endswith('/object.001') or (re.search('glass',n,re.I) and (m['T'].max()>.5 or re.search('glass',t,re.I))):return 'glass'
        return 'solid'
    def extra(items):
        h=next(i for i in items if i['kind']=='hud')['W'].reshape(-1,3);s=next(i for i in items if i['kind']=='screen');lo,hi=h.min(0),h.max(0)
        r=lambda a:[round(float(x),5) for x in np.asarray(a).reshape(-1)]
        return dict(hud=dict(c=r((lo+hi)/2),w=round(float(hi[0]-lo[0]),4),h=round(float(hi[1]-lo[1]),4)),screen=dict(p=r(s['W']),u=r(s['U'])),canopy=True,plate=dict(p=[-.3875,-.240,.34],n=[.937,.337,-.094],w=.17),tub=[[-.52,-1.4,-1.5],[.52,.08,1.44]])
    def retouch(t,a):
        f=t.split('/')[-1]
        if 'Flanker_P01' in f:
            g=a[...,:3].mean(-1,keepdims=True);a[...,:3]=(a[...,:3]*.55+g*.45)*[1.5,1.56,1.5]+6;return a
        if 'cockpit_9-12' in f:return paint(a,(120,131,136),1.06)
        if 'panel-front' in f:return paint(a,(95,118,117),1.24)
        if re.search('leds',f,re.I):g=a[...,:3].mean(-1,keepdims=True);a[...,:3]=(a[...,:3]*.45+g*.55)*.42+14;return a # lamps are out in normal flight
        if 'Belt' in f:a[...,:3]*=.33;return a
        if f in('texture.png','grey-blue-flood.png','K-36DM.png'):return None
        return paint(a,(95,118,117),1.2)
    def mt(i,C):
        n,t=i['name'],T(i);f=lin(np.repeat(np.minimum(1,C.mean(1,keepdims=True)/.8),3,1)) if i['tex'] else lin(C);r,m,g=.62,0,.34 if i['tex'] else 0
        last=n.split('/')[-1]
        if re.search('crew|Sphere\\.0',last):r,m,f=.38,1,np.full_like(f,.42)
        elif re.search('abric|flood|cushion|Belt',t+last):r,g=1.,0
        elif 'seat2' in n or 'K-36' in t:r,g=.7,0
        elif 'Flanker' in t:r,g=.55,0
        elif re.search('ezel|hud|IPV|mfd|Cap|extrusion',n):r=.72
        elif re.search('lever|witch|oggle|andle',last) and not i['tex']:r,m,f=.3,1,np.maximum(f,.3)
        elif re.search('nob|utton',last):r=.42
        elif 'stick' in n.lower():r,g=.5,0
        if re.search('cockpit-GND|dark-space',n):r,g,f=.95,0,np.full_like(f,.02)
        return r,m,g,f
    def add():
        # the deck between the hood and the foot of the windscreen, which the source leaves to its exterior
        nx,nz=14,8;X=np.linspace(-1,1,nx+1);Z=np.linspace(.70,1.46,nz+1);G=np.array([[(x*(.47-.10*(z-.7)),-.205+.075*(z-.7)-.20*x*x,z) for x in X] for z in Z]);T=[]
        for a in range(nz):
            for b in range(nx):p,q,r,t=G[a,b],G[a,b+1],G[a+1,b+1],G[a+1,b];T+=[(p,r,q),(p,t,r)]
        P=np.array(T);N=np.cross(P[:,1]-P[:,0],P[:,2]-P[:,0]);N*=np.sign(N[:,1:2]);N/=np.linalg.norm(N,axis=1,keepdims=True);n=len(P)
        # and the dark space past the pedals, closed on all sides
        v=np.array([[x,y,z] for x in(-.42,.42) for y in(-1.02,-.54) for z in(.66,1.36)]);B=v[np.array([(1,3,7),(1,7,5),(0,1,5),(0,5,4),(0,2,3),(0,3,1),(4,5,7),(4,7,6)])];M=np.cross(B[:,1]-B[:,0],B[:,2]-B[:,0]);M/=np.linalg.norm(M,axis=1,keepdims=True)
        mk=lambda name,P,N,c:dict(name=name,tex=None,ops=[],P=P,N=np.repeat(N[:,None],3,1),U=np.zeros((len(P),3,2)),C=np.full((len(P),3),c),T=np.zeros(len(P)),E=np.zeros((len(P),3)),two=np.ones(len(P),bool))
        return [mk('/deck/windscreen-deck',P,N,.13),mk('/deck/dark-space',B,M,.02)]
    return dict(id='su27',add=add,root=Y,xml='Models/SU-27.xml',eye=(5.23,0,1.372),props=nom,live=LIVE,drop=[r'/pilot'],drop2=[r'HULL_Ariels',r'SPO-15LM.xml/(Threat|Izl|losig|SOff|MNF|SPO-15LM.SOff)','/Pilot'],
        lo=(-.78,-1.25,-1.5),hi=(.78,.62,1.5),glasslimit=1.7,kind=kind,extra=extra,retouch=retouch,mat=mt,glass=lambda i:1 if re.search('canopy.glass|object.001',i['name']) else 0,
        poses=[{'controls/flight/elevator':1,'controls/flight/aileron':1,'controls/engines/engine/throttle':0,'controls/engines/engine[1]/throttle':0},{'controls/flight/elevator':-1,'controls/flight/aileron':-1,'controls/engines/engine/throttle':1,'controls/engines/engine[1]/throttle':1}],
        err=(.00045,.0016),cell=(.13,.4),atlas=(4096,2048),density=1500,
        credit=dict(name='Su-27SK cockpit',authors='Yanes Bechir and contributors (FGUK team; FGPRC team)',repo='https://github.com/yanes19/SU-27SK',commit='925cb5317f3c66fa323a9e186e24d574e0b0881d',license='GPL-3.0-or-later'))
SETS={'su27':su27()}
