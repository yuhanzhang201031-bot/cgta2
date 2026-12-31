# buildings, roads, bridges, runways, surface classes on the core window (game metres: x east, z south, origin = window centre)
import sys; sys.path.insert(0,'/root/w/tools')
from common import *
import numpy as np, shapely, shapely.ops, pyarrow.parquet as pq, time, pickle
from pyproj import Transformer
from concurrent.futures import ProcessPoolExecutor
t=time.time(); T=Transformer.from_crs(4326,2193,always_xy=True); CE,CN=E0+102400,N0+102400
def geo(tb): 
    g=shapely.from_wkb(np.array(tb['geometry'].to_pylist(),dtype=object)); return shapely.transform(g,lambda p:(lambda e,n:np.column_stack([e-CE,CN-n]))(*T.transform(p[:,0],p[:,1])))
H=np.load(D+'/core_h.npy',mmap_mode='r+')
def hat(x,z):
    gx=np.clip((np.asarray(x)+102400)/6.25,0,32767.99); gz=np.clip((np.asarray(z)+102400)/6.25,0,32767.99); i=gx.astype(int); j=gz.astype(int); fx=gx-i; fz=gz-j
    h=lambda a,b:H[b,a].astype(np.float32)/10
    return (h(i,j)*(1-fx)+h(i+1,j)*fx)*(1-fz)+(h(i,j+1)*(1-fx)+h(i+1,j+1)*fx)*fz
# ---- airfields: name, x, z, heading (deg from +z(south) toward +x), length, width, team ; apron side = right-hand side
AF=[]
def runway(name,e,n,brg,L,W,team,flip):
    # brg: true bearing-like angle atan2(dE,dN); in game (z south) a direction (dE,dN) is (dx,dz)=(dE,-dN)
    a=np.radians(brg+(180 if flip else 0)); dx,dz=np.sin(a),-np.cos(a); AF.append(dict(name=name,x=e-CE,z=CN-n,heading=float(np.arctan2(dx,dz)),length=L,width=W,team=team))
runway('delta',1717400-33500,5448400-37500,0.5,1600,45,0,False)  # not a real airfield: gives the first side a base as near the front as the valley one
runway('capital',1751214,5423391,4.1,1900,45,0,False)
runway('north',1803085,5546670,110.5,2440,45,0,False)
runway('coast',1767432,5469878,1.4,1500,40,0,True)
runway('valley',1672534,5403539,86.6,1600,45,1,False)
runway('bay',1618771,5428269,41.1,1500,45,1,False)
runway('plains',1677084,5400695,136.2,1100,40,1,False)
def patch(cx,cz,w,l,hd,y,blend):
    r=np.hypot(w,l)/2+blend; i0,i1=[int(np.clip((v+102400)/6.25,0,32768)) for v in(cx-r,cx+r)]; j0,j1=[int(np.clip((v+102400)/6.25,0,32768)) for v in(cz-r,cz+r)]
    X=np.arange(i0,i1+1)*6.25-102400-cx; Z=(np.arange(j0,j1+1)*6.25-102400-cz)[:,None]; s,c=np.sin(hd),np.cos(hd)
    al=X*s+Z*c; ac=X*c-Z*s; e=np.hypot(np.maximum(0,abs(ac)-w/2),np.maximum(0,abs(al)-l/2)); k=1-np.clip(e/blend,0,1); k=k*k*(3-2*k)
    q=H[j0:j1+1,i0:i1+1].astype(np.float32); H[j0:j1+1,i0:i1+1]=np.round(q*(1-k)+y*10*k).astype(np.int16)
for a in AF:
    s,c=np.sin(a['heading']),np.cos(a['heading']); u=np.linspace(-.5,.5,80)*a['length']; y=float(np.median(hat(a['x']+s*u,a['z']+c*u))); a['y']=round(max(y,3.0),1)
    ends=hat(a['x']+s*u[[0,-1]],a['z']+c*u[[0,-1]]); side=[float(np.median(hat(a['x']+k*c*140+s*u*.5,a['z']-k*s*140+c*u*.5))) for k in(1,-1)]
    # put the apron on the flatter/drier side
    if abs(side[1]-y)+(50 if side[1]<1 else 0)<abs(side[0]-y)+(50 if side[0]<1 else 0): a['heading']=float((a['heading']+np.pi+np.pi)%(2*np.pi)-np.pi); s,c=-s,-c
    print(a['name'],round(a['x']),round(a['z']),round(np.degrees(a['heading'])),'y',a['y'],'ends',ends.round(1),'sides',np.round(side,1))
    if not os.path.exists(D+'/af_done') or a['name']=='delta': patch(a['x']+c*140,a['z']-s*140,170,a['length']*.6,a['heading'],a['y'],70); patch(a['x'],a['z'],a['width']+45,a['length']+140,a['heading'],a['y'],90)
open(D+'/af_done','w').write('1'); json.dump(AF,open(D+'/airfields.json','w'),indent=1); H.flush()
def onrunway(x,z,pad=0):
    m=np.zeros(np.shape(x),bool)
    for a in AF:
        s,c=np.sin(a['heading']),np.cos(a['heading']); dx,dz=x-a['x'],z-a['z']; al=dx*s+dz*c; ac=dx*c-dz*s
        m|=(abs(ac)<a['width']/2+25+pad)&(abs(al)<a['length']/2+80+pad); m|=(abs(ac-140)<85+pad)&(abs(al)<a['length']*.3+pad)
    return m
# ---- buildings
b=pq.read_table(D+'/ov_building.parquet'); g=geo(b); cls=np.array([c or '' for c in b['class'].to_pylist()]); sub=np.array([c or '' for c in b['subtype'].to_pylist()]); oh=np.array([h or 0 for h in b['height'].to_pylist()],np.float32)
ar=shapely.area(g); ok=(ar>14)&(shapely.get_type_id(g)>=3); env=shapely.oriented_envelope(g[ok]); idx=np.nonzero(ok)[0]
R=[]  # x,z,w,d,rot,src
def rects(p,src,A,depth):
    q=shapely.oriented_envelope(p)
    if q.geom_type!='Polygon': return
    c=np.array(q.exterior.coords); u=c[1]-c[0]; v=c[2]-c[1]; w,d=np.hypot(*u),np.hypot(*v)
    if w<1.5 or d<1.5: return
    fill=p.area/max(q.area,1e-6)
    if fill<.74 and p.area>160 and depth<3:
        # cut across the long side in two and fit each half
        ctr=c[:4].mean(0); L=u/w if w>d else v/d; S=np.array([-L[1],L[0]]); f=max(w,d)
        for sg in(-1,1):
            half=shapely.Polygon([ctr+S*f,ctr-S*f,ctr-S*f+L*sg*f,ctr+S*f+L*sg*f]).intersection(p)
            for h in (half.geoms if hasattr(half,'geoms') else [half]):
                if h.geom_type=='Polygon' and h.area>12: rects(h,src,A,depth+1)
        return
    k=np.sqrt(min(1,max(.55,fill))); ctr=c[:4].mean(0); R.append((ctr[0],ctr[1],w*k,d*k,np.arctan2(-u[1],u[0]),src))
for i,p in zip(idx,g[ok]):
    if p.geom_type=='MultiPolygon': 
        for q in p.geoms: rects(q,i,q.area,0)
    else: rects(p,i,p.area,0)
R=np.array(R); print('rects',len(R),round(time.time()-t),flush=True)
k=(abs(R[:,0])<102390)&(abs(R[:,1])<102390)&~onrunway(R[:,0],R[:,1]); R=R[k]; src=R[:,5].astype(int)
np.savez(D+'/rects.npz',R=R,cls=cls[src],sub=sub[src],oh=oh[src],area=ar[src])
# ---- roads
s=pq.read_table(D+'/ov_segment.parquet'); gs=geo(s); sc=[c or '' for c in s['class'].to_pylist()]; st=s['subtype'].to_pylist(); fl=s['road_flags'].to_pylist()
W={'motorway':11,'trunk':9.5,'primary':9,'secondary':8,'tertiary':7.5,'residential':7,'unclassified':6.5,'living_street':5.5,'service':4,'track':3.2,'unknown':5}
KI={'motorway':0,'trunk':0,'primary':1,'secondary':1,'tertiary':1,'residential':2,'unclassified':1,'living_street':2,'service':3,'track':4,'unknown':3}
roads=[]; bridges=[]
for q,c,ty,f in zip(gs,sc,st,fl):
    if ty=='rail': kind,w=5,4
    elif ty=='road' and c in W: kind,w=KI[c],W[c]
    else: continue
    if q.geom_type!='LineString': continue
    L=q.length; br=[]; tun=False
    for e in f or []:
        v=e.get('values') or []; a,bb=(e.get('between') or [0,1])
        if 'is_bridge' in v: br.append((a or 0,1 if bb is None else bb))
        if 'is_tunnel' in v: tun=True
    if tun: continue
    p=np.array(q.simplify(.4).coords)
    roads.append((kind,w,p))
    for a,bb in br:
        if (bb-a)*L<8: continue
        m=np.array(shapely.ops.substring(q,a,bb,normalized=True).coords) if hasattr(shapely,'ops') else None
        bridges.append((m[0],m[-1],w,m))
pickle.dump((roads,bridges),open(D+'/roads.pkl','wb')); print('roads',len(roads),'bridges',len(bridges),round(time.time()-t))
