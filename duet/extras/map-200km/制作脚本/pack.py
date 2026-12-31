# write the tile files
import sys; sys.path.insert(0,'/root/w/tools')
from common import *
import numpy as np, struct, zlib, time, pickle
from concurrent.futures import ProcessPoolExecutor
OUT='/root/w/out/map200'; TY=['house','shed','apartment','tower','skyscraper','warehouse','factory','tank','church','hangar','control']
def enc(h):
    h=h.astype(np.int32); p=np.zeros_like(h); p[0,1:]=h[0,:-1]; p[1:,0]=h[:-1,0]; p[1:,1:]=h[1:,:-1]+h[:-1,1:]-h[:-1,:-1]
    r=h-p; r=((r+32768)&65535)-32768; u=((r<<1)^(r>>31))&65535; return (u&255).astype(np.uint8).tobytes()+(u>>8).astype(np.uint8).tobytes()
def save(path,raw):
    c=zlib.compressobj(9,zlib.DEFLATED,-15); d=c.compress(raw)+c.flush(); os.makedirs(os.path.dirname(path),exist_ok=True)
    open(path,'wb').write(struct.pack('<II',0x54324853,len(raw))+d); return 8+len(d)
_c={}
def L(k):
    if k not in _c: _c[k]={'H':lambda:np.load(D+'/core_h.npy',mmap_mode='r'),'S':lambda:np.load(D+'/surf12.npy',mmap_mode='r'),'C':lambda:np.load(D+'/core_can.npy',mmap_mode='r'),'B':lambda:pickle.load(open(D+'/binned.pkl','rb')),'R50':lambda:np.load(D+'/root50.npy',mmap_mode='r')}[k]()
    return _c[k]
def land(a):
    x,z=a
    if 'resume' in sys.argv and os.path.exists(f'{OUT}/land/{x}_{z}.bin'): return os.path.getsize(f'{OUT}/land/{x}_{z}.bin')
    cx,cz=x-32,z-32   # core tile
    H=L('H')[cz*512:cz*512+513,cx*512:cx*512+513]; S=L('S')[cz*256:cz*256+256,cx*256:cx*256+256]; C=L('C')[cz*512:cz*512+512,cx*512:cx*512+512]
    B,rd,br=L('B').get((cx,cz),(np.zeros((0,10)),[],[])); n=len(B)
    x0,z0=cx*3200-102400+1600,cz*3200-102400+1600
    i16=lambda v:np.clip(np.round(v*10),-32767,32767).astype('<i2').tobytes(); u16=lambda v:np.clip(np.round(v),0,65535).astype('<u2').tobytes()
    q=struct.pack('<HHIIII',1,0,n,len(rd),sum(len(p) for _,_,p in rd),len(br))+enc(H)+S.tobytes()+C.tobytes()
    # columns: x z w d rot h y type colour dup
    q+=i16(B[:,0]-x0)+i16(B[:,1]-z0)+i16(B[:,6])+u16(B[:,2]*10)+u16(B[:,3]*10)+u16(B[:,5]*10)+u16((B[:,4]%(2*np.pi))/(2*np.pi)*65535.9)+u16(B[:,8])+(B[:,7].astype(np.uint8)|(B[:,9].astype(np.uint8)<<7)).tobytes()
    for k,w,p in rd: q+=struct.pack('<BBH',k,int(w*4),len(p))
    for k,w,p in rd: q+=np.clip(np.round((p-[x0,z0])*10),-32767,32767).astype('<i2').tobytes()
    for b in br: q+=i16(np.array([b[0]-x0,b[1]-z0,b[2]-x0,b[3]-z0,b[4],b[5],b[6]]))
    return save(f'{OUT}/land/{x}_{z}.bin',q)
def mid(a):
    k,x,z=a
    if k=='h6': cx,cz=x-16,z-16; h=L('H')[cz*1024:cz*1024+1025:4,cx*1024:cx*1024+1025:4]
    else: h=L('R50')[z*256:z*256+257,x*256:x*256+257]
    return save(f'{OUT}/{k}/{x}_{z}.bin',enc(h))
def bits(m): import base64; return dict(side=m.shape[0],bits=base64.b64encode(np.packbits(m.ravel().astype(np.uint8)).tobytes()).decode())
if __name__=='__main__':
    t=time.time(); H=L('H'); leaf=np.load(D+'/leaf.npy')
    # whole root at 50 m: core nodes decimated, surround from the 8 m contour model and the sea floor
    d=np.load(D+'/big_dem8.npy',mmap_mode='r')[...,0]; sf=np.load(D+'/seafloor50.npy'); se=np.load(D+'/seamask50.npy')
    def node(a,f): # 25 m pixel centres -> 50 m nodes: mean of the 4 pixels around the node
        p=np.pad(a,1,mode='edge'); return p[0:-1:2,0:-1:2],p[1::2,0:-1:2],p[0:-1:2,1::2],p[1::2,1::2]
    q=np.stack([v[:8193,:8193] for v in node(np.asarray(d),0)]).astype(np.float32); ok=q>-32768; n=ok.sum(0); m=np.where(ok,q,0).sum(0)/np.maximum(n,1)/8
    s=np.stack([v for v in (np.pad(sf,1,mode='edge')[a:a+8193,b:b+8193] for a in(0,1) for b in(0,1))]).mean(0); sm=np.stack([np.pad(se,1,mode='edge')[a:a+8193,b:b+8193] for a in(0,1) for b in(0,1)]).mean(0)>.5
    R=np.where(sm|(n==0),np.clip(np.minimum(s,-1),-300,-1),np.maximum(m,.3)); R=np.round(R*10).astype(np.int16)
    R[2048:6145,2048:6145]=H[::8,::8]; np.save(D+'/root50.npy',R); _c.pop('R50',None)
    print('root',round(time.time()-t),flush=True)
    if not os.path.exists(D+'/binned.pkl') or 'rebin' in sys.argv:
        # bin features by 3.2 km tile
        z=np.load(D+'/rects.npz',allow_pickle=True); r=z['R']; cls,sub,oh,ar=z['cls'],z['sub'],z['oh'],z['area']
        A=np.load(D+'/bh.npz'); h,y,col=A['h'],A['y'],A['col']; ty=A['ty']; keep=A['keep']
        B=np.column_stack([r[:,0],r[:,1],r[:,2],r[:,3],r[:,4],h,y,ty,col,np.zeros(len(r))])[keep]; bins={}
        ix=((B[:,0]+102400)//3200).astype(int); iz=((B[:,1]+102400)//3200).astype(int); rad=np.hypot(B[:,2],B[:,3])/2
        ls={}
        for i in range(len(B)):
            ls.setdefault((ix[i],iz[i]),[]).append(B[i])
            for u in {int((B[i,0]+102400-rad[i])//3200),int((B[i,0]+102400+rad[i])//3200)}:
                for v in {int((B[i,1]+102400-rad[i])//3200),int((B[i,1]+102400+rad[i])//3200)}:
                    if (u,v)!=(ix[i],iz[i]) and 0<=u<64 and 0<=v<64: c=B[i].copy(); c[9]=1; ls.setdefault((u,v),[]).append(c)
        roads,bridges=pickle.load(open(D+'/roads.pkl','rb')); import shapely
        rb={}
        for k,w,p in roads:
            if len(p)<2 or (abs(p).max(0)>102399).any(): 
                p=p[(abs(p)<102399).all(1)]
                if len(p)<2: continue
            g=shapely.segmentize(shapely.LineString(p),400); p=np.array(g.coords); t0=((p+102400)//3200).astype(int); a=0
            # split where the line changes tile (the crossing segment goes to the tile it starts in)
            for i in range(1,len(p)+1):
                if i==len(p) or (t0[i]!=t0[a]).any():
                    e=min(i+1,len(p))
                    if e-a>=2: rb.setdefault(tuple(t0[a]),[]).append((k,w,p[a:e]))
                    a=i
        from importlib import util
        def hat(x,zz):
            gx=np.clip((x+102400)/6.25,0,32767.9); gz=np.clip((zz+102400)/6.25,0,32767.9); return float(H[int(round(gz)),int(round(gx))])/10
        bb={}; nb=0
        for a,b,w,m in bridges:
            if max(abs(a).max(),abs(b).max())>102000: continue
            u=(b-a)/max(np.hypot(*(b-a)),1); y1,y2=[max(1.5,*(hat(*(e+s*u*k)) for k in(0,7,14))) for e,s in((a,-1),(b,1))]
            # curved decks: one straight piece per bend
            g=np.array(shapely.LineString(m).simplify(1.0).coords); s=np.r_[0,np.cumsum(np.hypot(*np.diff(g,axis=0).T))]; 
            for i in range(len(g)-1):
                A1=(*g[i],*g[i+1],y1+(y2-y1)*s[i]/s[-1],y1+(y2-y1)*s[i+1]/s[-1],w+2.5); nb+=1
                for u_,v_ in {tuple(((q+102400)//3200).astype(int)) for q in(g[i],g[i+1])}: bb.setdefault((u_,v_),[]).append(A1)
        allk=set(ls)|set(rb)|set(bb); pickle.dump({k:(np.array(ls.get(k,[])).reshape(-1,10),rb.get(k,[]),bb.get(k,[])) for k in allk},open(D+'/binned.pkl','wb'))
        print('binned buildings',len(B),'bridge pieces',nb,round(time.time()-t),flush=True)
    ls=rb=bb=d=q=ok=m=s=sm=sf=se=n=None; import gc; gc.collect()
    LT=np.zeros((128,128),bool)
    for zz in range(128):
        for x in range(128): LT[zz,x]=leaf[zz*2:zz*2+2,x*2:x*2+2].any()
    m6=np.zeros((64,64),bool); m5=np.zeros((32,32),bool)
    for zz in range(16,48):
        for x in range(16,48): m6[zz,x]=(H[(zz-16)*1024:(zz-16)*1024+1025:4,(x-16)*1024:(x-16)*1024+1025:4]>0).any()
    for zz in range(32):
        for x in range(32): m5[zz,x]=(R[zz*256:zz*256+257,x*256:x*256+257]>0).any()
    P=lambda m:[(int(x),int(zz)) for zz,x in zip(*np.nonzero(m))]
    s3=save(OUT+'/base.bin',enc(R[::4,::4])); print('base',s3/1e6); NP=int(os.environ.get("NP","4"))
    pickle.dump(dict(land=bits(LT),h6=bits(m6),h5=bits(m5)),open(D+'/has_h.pkl','wb')); R=None; gc.collect()
    with ProcessPoolExecutor(NP) as ex:
        s2=sum(ex.map(mid,[('h6',*p) for p in P(m6)]+[('h5',*p) for p in P(m5)],chunksize=8)); print('mid',m6.sum(),m5.sum(),s2/1e6,round(time.time()-t),flush=True)
    with ProcessPoolExecutor(NP) as ex:
        s1=sum(ex.map(land,sorted(P(LT),key=lambda p:abs(p[0]-51.5)+abs(p[1]-77.5)),chunksize=4)); print('land',LT.sum(),s1/1e6,'MB',round(time.time()-t),flush=True)
