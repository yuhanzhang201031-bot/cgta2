"""Converts a FlightGear cockpit to the game's compact form: one .bin (meta + geometry near/far) and one .webp atlas.
usage: FG_UPSTREAM=<clones> python3 fgconv.py su27 ../../src/client/render/cockpitModels   (needs numpy, Pillow, moderngl, a display or xvfb-run, gcc, node)"""
import sys,os,json,re,struct,subprocess,math,numpy as np
from PIL import Image
from fgload import Loader,rot,tr
from fgmesh import build,frame,posed,mat,val
from fgvis import visible
HERE=os.path.dirname(os.path.abspath(__file__))
FULL=lambda n:np.ones(n,bool)
def cmat(o,props):return mat(o,props)
def conj(o,C):
    """op expressed after the constant transform C in front of it"""
    q=dict(o)
    if o['t'] in('rotate','knob','slider'):q['a']=C[:3,:3]@o['a'];q['a']/=np.linalg.norm(q['a']);q['c']=C[:3,:3]@np.array(o['c'])+C[:3,3]
    elif o['t']=='translate':q['a']=C[:3,:3]@o['a']
    return q
def split(m,props,live):
    """constant operations go into the geometry, live ones stay as a chain (outermost first)"""
    C=np.eye(4);ch=[];du=np.zeros(2)
    for o in m['ops']:
        if o['t']=='textranslate':
            if o['p'] in live:ch.append(o)
            else:
                v=val(o,props);st=o['step'];du+=np.array(o['a'])*(math.floor(v/st)*st if st else v)
        elif o['p'] in live and o['t']!='scale':ch.append(conj(o,C))
        else:C=C@mat(o,props)
    P=m['P']@C[:3,:3].T+C[:3,3];N=m['N']@np.linalg.pinv(C[:3,:3]);N/=np.maximum(np.linalg.norm(N,axis=2,keepdims=True),1e-9)
    return P,N,m['U']+du,ch
def chainmat(ch,props):
    M=np.eye(4)
    for o in ch:
        if o['t']!='textranslate':M=M@mat(o,props)
    return M
def jop(o):
    t={'rotate':'r','knob':'r','slider':'r','translate':'t','textranslate':'x'}[o['t']];r={'t':t,'p':o['p'],'a':[round(float(x),5) for x in o['a']]}
    if t=='r':r['c']=[round(float(x),5) for x in o['c']]
    if o.get('tab'):r['tab']=[[round(a,4),round(b,4)] for a,b in o['tab']]
    elif o.get('f',1)!=1:r['f']=o['f']
    if o.get('o'):r['o']=o['o']
    for k in('min','max'):
        if k in o:r[k]=o[k]
    if t=='x' and o.get('step'):r.update(step=o['step'],scroll=o.get('scroll',0))
    return r
def subdivide(P,N,U,keep,lim,ulim=.95):
    """midpoint splits of long edges (decided per edge, so neighbours stay watertight)"""
    for _ in range(8):
        e=np.stack([np.linalg.norm(P[:,(i+1)%3]-P[:,i],axis=1) for i in range(3)],1);u=np.stack([np.abs(U[:,(i+1)%3]-U[:,i]).max(1) for i in range(3)],1)
        d=np.linalg.norm(P.mean(1),axis=1);L=lim*np.maximum(.45,d)[:,None]
        # an edge's limit must not depend on the triangle: use its midpoint distance
        md=np.stack([np.linalg.norm((P[:,(i+1)%3]+P[:,i])/2,axis=1) for i in range(3)],1);L=lim*np.maximum(.45,md);s=(e>L)|(u>ulim);k=s.sum(1)
        if not s.any():break
        out=[];A=np.concatenate([P,N,U],2)
        out.append((A[k==0],keep[k==0]))
        for q in range(1,4):
            ix=np.flatnonzero(k==q)
            if not len(ix):continue
            a=A[ix];sp=s[ix]
            # rotate so that the first split edge pattern is canonical
            if q==1:r=sp.argmax(1)
            elif q==2:r=((~sp).argmax(1)+1)%3
            else:r=np.zeros(len(ix),int)
            a=np.stack([a[np.arange(len(a)),(r+j)%3] for j in range(3)],1);v0,v1,v2=a[:,0],a[:,1],a[:,2];m01,m12,m20=(v0+v1)/2,(v1+v2)/2,(v2+v0)/2
            if q==1:T=[(v0,m01,v2),(m01,v1,v2)]
            elif q==2:T=[(v0,m01,v2),(m01,m12,v2),(m01,v1,m12)]
            else:T=[(v0,m01,m20),(m01,v1,m12),(m20,m12,v2),(m01,m12,m20)]
            for t in T:out.append((np.stack(t,1),keep[ix]))
        A=np.concatenate([o[0] for o in out]);keep=np.concatenate([o[1] for o in out]);P,N,U=A[...,:3],A[...,3:6],A[...,6:8];N=N/np.maximum(np.linalg.norm(N,axis=2,keepdims=True),1e-9)
    return P,N,U,keep
def weld(*arr):
    """rows to unique rows; arr quantised ints"""
    A=np.concatenate([a.reshape(len(arr[0]),-1).astype(np.int64) for a in arr],1);v=np.ascontiguousarray(A).view(np.dtype((np.void,A.dtype.itemsize*A.shape[1]))).reshape(-1)
    _,first,inv=np.unique(v,return_index=True,return_inverse=True);return first,inv.reshape(-1)
def ao(occ,P,N,maxd=.35,bias=.0015,rays=160):
    f='/tmp/ao.in';o='/tmp/ao.out'
    if not os.path.exists(HERE+'/ao'):subprocess.run(['gcc','-O3','-ffast-math','-o',HERE+'/ao',HERE+'/ao.c','-lm','-lpthread'],check=True)
    with open(f,'wb') as h:
        h.write(struct.pack('<3i2f',len(occ),len(P),rays,maxd,bias));h.write(occ.astype('<f4').tobytes());h.write(np.concatenate([P,N],1).astype('<f4').tobytes())
    subprocess.run([HERE+'/ao',f,o],check=True);return np.fromfile(o,'<f4').reshape(-1,5)
# ---------------------------------------------------------------- atlas
def lin(c):c=np.asarray(c,float);return np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
class Atlas:
    def __init__(s,cfg):s.cfg=cfg;s.T={};s.full=set()
    def img(s,t):
        if t not in s.T:
            im=Image.open(t).convert('RGBA');f=s.cfg['retouch'](t,np.asarray(im).astype(np.float32)) if s.cfg.get('retouch') else None
            s.T[t]=dict(im=im if f is None else Image.fromarray(np.clip(f,0,255).astype(np.uint8),'RGBA'))
        return s.T[t]
    def add(s,t,U,P,full=False):
        """U n,3,2 (v up, already inside one tile), P positions; remembers the used area and the density wanted"""
        d=s.img(t);d.setdefault('use',[]).append((U,P));
        if full:s.full.add(t)
    def pack(s,W,H,den):
        R=[]
        for t,d in s.T.items():
            if 'use' not in d:continue
            U=np.concatenate([u for u,p in d['use']]);P=np.concatenate([p for u,p in d['use']]);w,h=d['im'].size
            G=max(w,h)/240;gw,gh=max(1,round(w/G)),max(1,round(h/G));M=np.zeros((gh,gw),bool)
            lo=U.min(1);hi=U.max(1);x0=np.clip(np.floor(lo[:,0]*gw-.3),0,gw-1).astype(int);x1=np.clip(np.floor(hi[:,0]*gw+.3),0,gw-1).astype(int);y0=np.clip(np.floor((1-hi[:,1])*gh-.3),0,gh-1).astype(int);y1=np.clip(np.floor((1-lo[:,1])*gh+.3),0,gh-1).astype(int)
            for a,b,c,e in zip(x0,x1,y0,y1):M[c:e+1,a:b+1]=True
            if t in s.full:M[:]=True
            # connected areas -> rectangles, merged while they overlap
            lab=np.full(M.shape,-1);rect=[]
            for y,x in zip(*np.nonzero(M)):
                if lab[y,x]>=0:continue
                st=[(y,x)];lab[y,x]=len(rect);r=[x,y,x,y]
                while st:
                    yy,xx=st.pop();r=[min(r[0],xx),min(r[1],yy),max(r[2],xx),max(r[3],yy)]
                    for a,b in((yy+1,xx),(yy-1,xx),(yy,xx+1),(yy,xx-1)):
                        if 0<=a<gh and 0<=b<gw and M[a,b] and lab[a,b]<0:lab[a,b]=len(rect);st.append((a,b))
                rect.append(r)
            ch=True
            while ch:
                ch=False
                for i in range(len(rect)):
                    for j in range(i):
                        a,b=rect[i],rect[j];u=[min(a[0],b[0]),min(a[1],b[1]),max(a[2],b[2]),max(a[3],b[3])];ar=lambda r:(r[2]-r[0]+1)*(r[3]-r[1]+1)
                        if ar(u)<=1.15*(ar(a)+ar(b)):rect[j]=u;rect.pop(i);ch=True;break
                    if ch:break
            # texels per radian seen from the eye, per rectangle
            e1,e2=P[:,1]-P[:,0],P[:,2]-P[:,0];cr=np.cross(e1,e2);ce=P.mean(1);D=np.linalg.norm(ce,axis=1);A=np.abs((cr*ce).sum(1))/D/2/D**2
            uu=U*[w,h];a2=np.abs((uu[:,1,0]-uu[:,0,0])*(uu[:,2,1]-uu[:,0,1])-(uu[:,2,0]-uu[:,0,0])*(uu[:,1,1]-uu[:,0,1]))/2
            cx=U[...,0].mean(1)*gw;cy=(1-U[...,1].mean(1))*gh
            for r in rect:
                q=(cx>=r[0])&(cx<=r[2]+1)&(cy>=r[1])&(cy<=r[3]+1)
                if not q.any():continue
                # area-weighted density of the larger faces
                dens=math.sqrt(a2[q].sum()/max(A[q].sum(),1e-7)) if A[q].sum()>0 else 1e5
                k=min(1,den/max(dens,1));bx=(r[0]/gw*w,r[1]/gh*h,(r[2]+1)/gw*w,(r[3]+1)/gh*h);R.append([t,bx,k])
        for g in range(40):
            f=.96**g;L=sorted([(max(4,math.ceil((b[2]-b[0])*k*f)),max(4,math.ceil((b[3]-b[1])*k*f)),t,b) for t,b,k in R],key=lambda r:-r[1]);pad=3;ok=True
            # skyline packing
            sky=[0]*(W//4);place=[]
            for w,h,t,b in L:
                n=-(-(w+2*pad)//4);best=None
                if n>len(sky):ok=False;break
                for x in range(0,len(sky)-n+1):
                    y=max(sky[x:x+n])
                    if best is None or y<best[0]:best=(y,x)
                y,x=best
                if y+h+2*pad>H-8:ok=False;break
                for i in range(x,x+n):sky[i]=y+h+2*pad
                place.append((t,b,x*4+pad,y+pad,w,h))
            if ok:break
        else:raise SystemExit('atlas full')
        im=np.zeros((H,W,4),np.uint8)
        for t,b,x,y,w,h in place:
            a=s.T[t]['im'].resize((w,h),Image.LANCZOS,box=b);im[y-pad:y+h+pad,x-pad:x+w+pad]=np.pad(np.asarray(a),((pad,pad),(pad,pad),(0,0)),'edge')
        im[H-8:,:]=255;s.size=(W,H);s.place=place;s.image=Image.fromarray(im,'RGBA');print('atlas scale',round(f,3),'rects',len(place),'fill',round(sum(w*h for *_,w,h in place)/W/H,2));return s.image
    def uv(s,t,U):
        w,h=s.T[t]['im'].size;W,H=s.size;c=np.stack([U[...,0].mean(1)*w,(1-U[...,1].mean(1))*h],1);out=np.full(U.shape,np.nan)
        for e,(q,b,x,y,rw,rh) in [(e,p) for e in(1,8,40,200) for p in s.place]:
            if q!=t:continue
            i=(c[:,0]>=b[0]-e)&(c[:,0]<=b[2]+e)&(c[:,1]>=b[1]-e)&(c[:,1]<=b[3]+e)&np.isnan(out[:,0,0])
            px=np.clip(U[i][...,0]*w,b[0],b[2]);py=np.clip((1-U[i][...,1])*h,b[1],b[3]);out[i,:,0]=(x+(px-b[0])/(b[2]-b[0])*rw)/W;out[i,:,1]=1-(y+(py-b[1])/(b[3]-b[1])*rh)/H
        return out
    def rect(s,t):
        q=[p for p in s.place if p[0]==t];_,b,x,y,w,h=q[0];return [x/s.size[0],1-(y+h)/s.size[1],w/s.size[0],h/s.size[1]]
def octa(N):
    n=N/np.maximum(np.abs(N).sum(1,keepdims=True),1e-9);x,y=n[:,0].copy(),n[:,1].copy();q=n[:,2]<0;sg=lambda v:np.where(v>=0,1.,-1.);a=(1-np.abs(y[q]))*sg(x[q]);b=(1-np.abs(x[q]))*sg(y[q]);x[q],y[q]=a,b;return np.stack([x,y],1)
# ---------------------------------------------------------------- main
def load(c):
    l=Loader(c['root'],c['props'],c['drop']);l.load(os.path.join(c['root'],c['xml']));print('\n'.join(sorted(set(l.log))[:10]))
    return [m for m in build(l.out,frame(c['eye'],c.get('pitch',0))) if not any(re.search(d,m['name']) for d in c['drop2'])]
def convert(c,out):
    import pickle,time;t0=time.time();props=c['props'];pk=f'/tmp/load-{c["id"]}.pkl'
    if os.path.exists(pk) and not os.environ.get('FRESH'):ms=pickle.load(open(pk,'rb'))
    else:ms=load(c);pickle.dump(ms,open(pk,'wb'))
    print('loaded',round(time.time()-t0))
    if c.get('add'):ms=ms+c['add']()
    live=set(c['live']);items=[];glass=[]
    for m in ms:
        P,N,U,ch=split(m,props,live);M=chainmat(ch,props);W=P@M[:3,:3].T+M[:3,3];n=len(P)
        kind=c['kind'](m);ok=((W>=c['lo'])&(W<=(c['hi'] if kind!='glass' else c['hi'][:2]+(c['glasslimit'],)))).all((1,2))
        if kind is None or not ok.any():continue
        two=m['two'];C=m['C'];it=dict(name=m['name'],tex=m['tex'],P=P[ok],N=N[ok],U=U[ok],ch=ch,C=C[ok],T=m['T'][ok],E=m['E'][ok],W=W[ok],kind=kind,two=two[ok]);items.append(it)
    # ---- what can be seen (several stick and throttle positions for the moving parts)
    solid=[i for i in items if i['kind']!='glass' and i['kind']!='screen' and i['kind']!='hud']
    seen=[np.zeros(len(i['P']),bool) for i in solid]
    cache=f'/tmp/vis-{c["id"]}-{sum(len(i["P"]) for i in solid)}.npy'
    if os.path.exists(cache):
        k=np.load(cache);o=0
        for a in seen:a[:]=k[o:o+len(a)];o+=len(a)
    else:
        for pose in [{}]+c['poses']:
            q={**props,**pose};v=visible([((i['P']@chainmat(i['ch'],q)[:3,:3].T+chainmat(i['ch'],q)[:3,3]),i['U'],i['tex'],False) for i in solid],None,eyes=c.get('eyes'))
            for a,b in zip(seen,v):a|=b
        np.save(cache,np.concatenate(seen))
    occ=np.concatenate([i['W'] for i in solid]+[c['block']] if 'block' in c else [i['W'] for i in solid])
    tot=sum(len(i['P']) for i in solid)
    for i,v in zip(solid,seen):
        if i['ch'] and len(i['P'])<900:v[:]=True
        for k in('P','N','U','C','T','E','W','two'):i[k]=i[k][v]
    print('source triangles',tot,'visible',sum(len(i['P']) for i in solid))
    solid=[i for i in solid if len(i['P'])]
    # faces that show their back to the pilot are turned round
    for i in solid:
        f=np.cross(i['W'][:,1]-i['W'][:,0],i['W'][:,2]-i['W'][:,0]);back=(f*(i['W'].mean(1)-[0,.038,0])).sum(1)>0
        if i['ch']:back&=i['two']
        for k in('P','N','U','W'):i[k][back]=i[k][back][:,::-1]
        n=(i['N'][back]*f[back][:,None,:]).sum(2)>0;i['N'][back]=np.where(n[...,None],-i['N'][back],i['N'][back])
    # ---- simplify
    job=[struct.pack('<I',len(solid))]
    for i in solid:
        n=len(i['P']);p=i['P'].reshape(-1,3);nn=i['N'].reshape(-1,3);u=i['U'].reshape(-1,2);_,mi=np.unique(np.round(i['C']*50).astype(int),axis=0,return_inverse=True)
        fi,inv=weld(np.round(p*2e5),np.round(nn*60),np.round(u*8192),np.repeat(mi.reshape(-1),3)[:,None]);T=inv.reshape(-1,3);T=T[(T[:,0]!=T[:,1])&(T[:,1]!=T[:,2])&(T[:,2]!=T[:,0])]
        i['v']=(p[fi],nn[fi],u[fi],i['C'].repeat(3,0)[fi])
        d=max(.35,np.percentile(np.linalg.norm(i['W'].reshape(-1,3),axis=1),10))
        # uv error in metres: how much surface one uv unit covers
        a3=np.linalg.norm(np.cross(i['P'][:,1]-i['P'][:,0],i['P'][:,2]-i['P'][:,0]),axis=1).sum();e=i['U'];au=np.abs((e[:,1,0]-e[:,0,0])*(e[:,2,1]-e[:,0,1])-(e[:,2,0]-e[:,0,0])*(e[:,1,1]-e[:,0,1])).sum();wu=min(3,math.sqrt(a3/au)) if au>1e-7 and i['tex'] else 0
        big=c['detail'](i) if 'detail' in c else 1
        job+=[struct.pack('<2I4f',len(fi),T.size,d*c['err'][0]*big,d*c['err'][1]*big,d*c.get('wn',.0022),wu*.5),p[fi].astype('<f4').tobytes(),np.concatenate([nn[fi],u[fi]],1).astype('<f4').tobytes(),T.astype('<u4').tobytes()]
    open('/tmp/s.in','wb').write(b''.join(job));print(subprocess.run(['node',HERE+'/simp.mjs','/tmp/s.in','/tmp/s.out'],capture_output=True,text=True).stdout.strip())
    b=open('/tmp/s.out','rb').read();o=0
    for i in solid:
        a,f=struct.unpack_from('<2I',b,o);o+=8;i['I']=[np.frombuffer(b,'<u4',a,o).reshape(-1,3),np.frombuffer(b,'<u4',f,o+a*4).reshape(-1,3)];o+=(a+f)*4
    # ---- groups
    groups=[];key={}
    for i in solid+[i for i in items if i['kind']=='glass']:
        if not i['ch']:i['g']=-1;continue
        k=json.dumps([jop(q) for q in i['ch']])+('|'+i['tex'] if any(q['t']=='textranslate' for q in i['ch']) else '')
        if k not in key:key[k]=len(groups);groups.append(dict(name=i['name'].split('/')[-1],ops=[jop(q) for q in i['ch']],rect=i['tex'] if '|' in k[-400:] and any(q['t']=='textranslate' for q in i['ch']) else None))
        i['g']=key[k]
    # ---- expand both levels to triangles, split large faces for the baked light, collect
    rows=[];at=Atlas(c)
    for i in solid:
        p,n,u,col=i['v'];M=chainmat(i['ch'],props)
        for lod in(0,1):
            I=i['I'][lod]
            if not len(I):continue
            P,N,U,k=p[I],n[I],u[I],np.arange(len(I));cc=col[I[:,0]]
            if not i['tex']:U=U*0
            P,N,U,k=subdivide(P,N,U,k,c['cell'][lod] if i['g']<0 else 9)
            U=U-np.floor(U.min(1)+1e-4)[:,None,:] if i['tex'] and i['kind']!='x' else U
            W=P@M[:3,:3].T+M[:3,3];WN=N@M[:3,:3].T
            if i['tex'] and lod==0:at.add(i['tex'],np.clip(U,0,1),W,full=any(q['t']=='textranslate' for q in i['ch']))
            rows.append(dict(i=i,lod=lod,P=P,N=N,U=U,W=W,WN=WN,C=cc[k]))
    at.pack(*c['atlas'],c['density']);
    V=[];F=([],[])
    for r in rows:
        i=r['i'];n=len(r['P']);rough,metal,glow,colr=c['mat'](i,r['C']);uv=at.uv(i['tex'],np.clip(r['U'],0,1)) if i['tex'] else np.full((n,3,2),[.5,4/c['atlas'][1]])
        if np.isnan(uv).any():print('uv lost',i['name'],int(np.isnan(uv[:,0,0]).sum()));uv=np.nan_to_num(uv,nan=.5)
        V.append(dict(g=i['g'],lod=r['lod'],P=r['P'].reshape(-1,3),N=r['N'].reshape(-1,3),UV=uv.reshape(-1,2),C=np.repeat(colr,3,0),m=np.full(n*3,int(round(rough*15))|int(round(metal*3))<<4|int(round(glow*3))<<6),W=r['W'].reshape(-1,3),WN=r['WN'].reshape(-1,3)))
    gl=[]
    for i in items:
        if i['kind']=='glass':gl.append(dict(g=i['g'],P=i['P'].reshape(-1,3),N=i['N'].reshape(-1,3),W=i['W'].reshape(-1,3),UV=np.zeros((len(i['P'])*3,2)),C=np.zeros((len(i['P'])*3,3)),m=np.full(len(i['P'])*3,c['glass'](i))))
    allP=np.concatenate([v['P'] for v in V+gl]);lo=allP.min(0);span=float((allP.max(0)-lo).max())
    print('light bake vertices',sum(len(v['W']) for v in V));A=ao(occ,np.concatenate([v['W'] for v in V]),np.concatenate([v['WN'] for v in V]));o=0
    for v in V:v['A']=A[o:o+len(v['W'])];o+=len(v['W'])
    for v in gl:v['A']=np.tile([1,1,0,0,0],(len(v['P']),1))
    for g in groups:
        if g['rect']:g['rect']=[round(x,6) for x in at.rect(g['rect'])]
        else:g.pop('rect')
    os.makedirs(out,exist_ok=True);import gzip
    at.image.save(f'{out}/fg-{c["id"]}.webp',quality=c.get('q',84),method=6,alpha_quality=80);at.image.resize((at.size[0]//2,at.size[1]//2),Image.LANCZOS).save(f'{out}/fg-{c["id"]}-low.webp',quality=c.get('q',84),method=6,alpha_quality=80)
    for lod,tag in((0,''),(1,'-low')):
        parts=[];vb=[];ib=[];vo=io=0
        for kind,L in(('s',[v for v in V if v['lod']==lod]),('g',gl)):
            for g in sorted({v['g'] for v in L}):
                q=[v for v in L if v['g']==g]
                P,N,UV,C,m,A=(np.concatenate([v[k] for v in q]) for k in('P','N','UV','C','m','A'))
                qp=np.round((P-lo)/span*65535).astype(int);qn=np.round(octa(N)*32767).astype(int);qu=np.round(UV*65535).astype(int);qc=np.round(np.clip(C,0,1)**.5*255).astype(int);qa=np.round(np.clip(A[:,0],0,1)*255).astype(int);qs=np.round(np.clip(A[:,1:],-2,2)*63).astype(int)
                fi,inv=weld(qp,np.round(octa(N)*120),qu,qc,m[:,None]);T=inv.reshape(-1,3);T=T[(T[:,0]!=T[:,1])&(T[:,1]!=T[:,2])&(T[:,2]!=T[:,0])]
                # average the baked light of welded corners
                cn=np.bincount(inv);qa=np.round(np.bincount(inv,qa)/cn).astype(int);qs=np.stack([np.round(np.bincount(inv,qs[:,k])/cn) for k in range(4)],1).astype(int)
                # vertex order: first use
                _,fu=np.unique(T.reshape(-1),return_index=True);order=T.reshape(-1)[np.sort(fu)];re_=np.zeros(len(fi),int);re_[order]=np.arange(len(order));T=re_[T];fi=fi[order];qa=qa[order];qs=qs[order];k=len(fi)
                a=np.zeros(k,np.dtype([('p','<u2',3),('o','<i2',2),('u','<u2',2),('c','u1',3),('a','u1'),('s','i1',4),('m','u1'),('z','u1')]));a['p']=qp[fi];a['o']=qn[fi];a['u']=qu[fi];a['c']=qc[fi];a['a']=qa;a['s']=qs;a['m']=m[fi]
                vb.append(a.tobytes());ib.append(T.astype('<u4').tobytes());parts.append([kind,g,vo,k,io,int(T.size)]);vo+=k;io+=T.size
        meta=dict(v=2,id=c['id'],lo=[round(float(x),6) for x in lo],span=round(span,6),stride=24,verts=vo,index=int(io),parts=parts,groups=groups,credit=c['credit'],**c['extra'](items))
        j=json.dumps(meta,ensure_ascii=False,separators=(',',':')).encode();j+=b' '*(-len(j)%4);assert sum(map(len,vb))==vo*24
        f=f'{out}/fg-{c["id"]}{tag}';open(f+'.bin','wb').write(gzip.compress(struct.pack('<2I',0x32474653,len(j))+j+b''.join(vb)+b''.join(ib),9,mtime=0))
        raw=open(f+'.bin','rb').read();print(tag or 'near','tris',io//3,'verts',vo,'parts',len(parts),'bin',len(raw),'webp',os.path.getsize(f+'.webp'))
if __name__=='__main__':
    import cockpits;convert(cockpits.SETS[sys.argv[1]],sys.argv[2])
