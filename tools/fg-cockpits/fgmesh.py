"""Triangles with creased normals in the seat frame (+z ahead, +y up, +x to the pilot's left, pilot's eye at the origin)."""
import numpy as np,math
from fgload import rot,tr,D
def tri(poly):
    n=len(poly)
    if n==3:return [(0,1,2)]
    P=np.array(poly);N=np.zeros(3)
    for i in range(n):N+=np.cross(P[i],P[(i+1)%n])
    l=np.linalg.norm(N)
    if l<1e-14:return []
    N/=l;a=np.cross(N,[1,0,0] if abs(N[0])<.9 else [0,1,0]);a/=np.linalg.norm(a);b=np.cross(N,a);Q=np.stack([P@a,P@b],1)
    cr=lambda o,p,q:(p[0]-o[0])*(q[1]-o[1])-(p[1]-o[1])*(q[0]-o[0])
    if all(cr(Q[i-1],Q[i],Q[(i+1)%n])>-1e-12 for i in range(n)):return [(0,i,i+1) for i in range(1,n-1)]
    idx=list(range(n));out=[];guard=0
    while len(idx)>3 and guard<4*n:
        guard+=1
        for k in range(len(idx)):
            i,j,l2=idx[k-1],idx[k],idx[(k+1)%len(idx)]
            if cr(Q[i],Q[j],Q[l2])<=1e-14:continue
            if any(cr(Q[i],Q[j],Q[m])>1e-12 and cr(Q[j],Q[l2],Q[m])>1e-12 and cr(Q[l2],Q[i],Q[m])>1e-12 for m in idx if m not in(i,j,l2)):continue
            out.append((i,j,l2));idx.pop(k);break
        else:
            k=next((k for k in range(len(idx)) if abs(cr(Q[idx[k-1]],Q[idx[k]],Q[idx[(k+1)%len(idx)]]))<=1e-14),0);idx.pop(k)
    if len(idx)==3:out.append(tuple(idx))
    return out
def frame(eye,pitch=0):
    """FlightGear (x aft, y right, z up) -> seat"""
    M=np.eye(4);M[:3,:3]=[[0,-1,0],[0,0,1],[-1,0,0]];return rot([1,0,0],pitch*D)@M@tr(-np.array(eye,float))
def build(objs,S):
    """returns list of dict(name,tex,ops,P,N,U,C,trans,emis)"""
    R=S[:3,:3];out=[]
    for o in objs:
        V=o['V']@R.T+S[:3,3];F=o['F'];T=[];uv=[];mi=[];sm=[];two=[]
        for m,shade,ts,refs in F:
            poly=[V[r[0]] for r in refs]
            for t in tri(poly):
                if o['flip']:t=t[::-1]
                T.append([refs[i][0] for i in t]);uv.append([(o['off'][0]+refs[i][1]*o['rep'][0],o['off'][1]+refs[i][2]*o['rep'][1]) for i in t]);mi.append(m);sm.append(shade);two.append(ts)
        if not T:continue
        T=np.array(T);uv=np.array(uv,float);P=V[T];fn=np.cross(P[:,1]-P[:,0],P[:,2]-P[:,0]);A=np.linalg.norm(fn,axis=1);ok=A>1e-14
        T,uv,P,fn,A=T[ok],uv[ok],P[ok],fn[ok],A[ok];mi=np.array(mi)[ok];sm=np.array(sm)[ok];two=np.array(two)[ok]
        if not len(T):continue
        un=fn/A[:,None]
        # weld by position for smoothing, crease angle per object
        key=np.round(V*1e5).astype(np.int64);_,w=np.unique(key,axis=0,return_inverse=True);w=w.reshape(-1);W=w[T];cosc=math.cos(min(o['crease'],75)*D)
        N=np.repeat(un[:,None,:],3,1)
        if sm.any():
            order=np.argsort(W.reshape(-1),kind='stable');fl=order//3;vid=W.reshape(-1)[order];starts=np.r_[0,np.flatnonzero(np.diff(vid))+1,len(vid)]
            for a,b in zip(starts[:-1],starts[1:]):
                if b-a<2 or b-a>400:continue
                f=fl[a:b];c=order[a:b]%3;g=un[f]@un[f].T>=cosc;s=sm[f]
                nn=(g&s[:,None]&s[None,:]).astype(float)@fn[f];ln=np.linalg.norm(nn,axis=1);q=s&(ln>1e-14)
                N[f[q],c[q]]=nn[q]/ln[q][:,None]
        mats=o['mats'];rgb=np.array([m.get('rgb',[1,1,1]) for m in mats]);tr_=np.array([m.get('trans',[0])[0] for m in mats]);em=np.array([m.get('emis',[0,0,0]) for m in mats]);sh=np.array([m.get('shi',[10])[0] for m in mats])
        ops=[xf(q,S) for q in o['ops']]
        out.append(dict(name=o['name'],tex=o['tex'],ops=ops,P=P,N=N,U=uv,C=rgb[mi],T=tr_[mi],E=em[mi],two=two))
    return out
def xf(o,S):
    o=dict(o);R=S[:3,:3]
    if 'c' in o:o['c']=S[:3,:3]@np.array(o['c'])+S[:3,3]
    if o['t']!='textranslate' and 'a' in o:o['a']=R@np.array(o['a'])
    if 'R' in o:o['R']=R@o['R']
    return o
def val(o,props):
    v=props.get(o['p'],0) if o['p'] else 0
    if 'tab' in o and o['tab']:
        t=o['tab'];xs=[a for a,b in t];ys=[b for a,b in t];r=float(np.interp(v,xs,ys))
    else:r=v*o['f']
    if o['t']!='textranslate':r+=o.get('o',0)
    else:r+=o.get('o',0)
    if 'min' in o:r=max(r,o['min'])
    if 'max' in o:r=min(r,o['max'])
    return r
def mat(o,props):
    if o['t'] in('rotate','knob','slider'):return tr(o['c'])@rot(o['a'],val(o,props)*D)@tr(-np.array(o['c']))
    if o['t']=='translate':return tr(np.array(o['a'])*val(o,props))
    if o['t']=='scale':
        v=props.get(o['p'],0) if o['p'] else 0;s=[v*f+q for f,q in o['s']];K=np.eye(4);K[:3,:3]=o['R']@np.diag(s)@o['R'].T;return tr(o['c'])@K@tr(-np.array(o['c']))
    return np.eye(4)
def posed(m,props):
    M=np.eye(4)
    for o in m['ops']:M=M@mat(o,props)
    P=m['P']@M[:3,:3].T+M[:3,3];I=np.linalg.pinv(M[:3,:3]);N=m['N']@I;N/=np.maximum(np.linalg.norm(N,axis=2,keepdims=True),1e-9)
    U=m['U'].copy()
    for o in m['ops']:
        if o['t']=='textranslate':
            v=val(o,props);st=o['step']
            if st:v=math.floor(v/st)*st
            U+=np.array(o['a'])*v
    return P,N,U
