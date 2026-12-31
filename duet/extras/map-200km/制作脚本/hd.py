# colour level 9 (0.78 m a pixel) where a player gets close to the ground: the front, airfields, towns, then the coast
import sys; sys.path.insert(0,'/root/w/tools')
from img import *
NMAX=1700
def pick():
    leaf=np.load(D+'/leaf.npy'); a=np.load(D+'/aer25.npy',mmap_mode='r'); src=np.load(D+'/aer25src.npy',mmap_mode='r')
    R=np.load(D+'/rects.npz')['R']; nb=np.zeros((256,256),int); np.add.at(nb,(((R[:,1]+204800)//1600).astype(int),((R[:,0]+204800)//1600).astype(int)),1)
    af=json.load(open(D+'/airfields.json')); sc=np.zeros((256,256)); cov=np.zeros((256,256))
    n=src.shape[0]; k=n//128   # source index of the core at 25 m
    m=(np.asarray(src)!=(255 if src.dtype==np.uint8 else -1)) if src.min()<0 or src.dtype==np.uint8 else np.asarray(src)>0
    m=np.asarray(a).max(-1)>0
    cov[64:192,64:192]=m[:k*128,:k*128].reshape(128,k,128,k).mean((1,3))
    c=(np.arange(256)+.5)*1600-204800; X,Z=np.meshgrid(c,c)
    sc+=np.sqrt(nb)*3
    sc+=1000*((X>-47000)&(X<-27000)&(Z>34500)&(Z<51000))
    for f in af: sc+=900*(np.hypot(X-f['x'],Z-f['z'])<3000)+60*(np.hypot(X-f['x'],Z-f['z'])<7000)
    sea=np.load(D+'/seamask50.npy',mmap_mode='r')[:8192,:8192].reshape(256,32,256,32).mean((1,3)); sc+=8*((sea>.05)&(sea<.9))
    sc[(~leaf)|(cov<.98)]=0; o=np.argsort(-sc.ravel())[:NMAX]; o=o[sc.ravel()[o]>0]
    print('coverage of land leaves',(cov[leaf]>.98).mean(),'picked',len(o),'lowest score',sc.ravel()[o[-1]],'buildings covered',nb.ravel()[o].sum()/nb.sum())
    return [(int(i%256),int(i//256)) for i in o]
def one(t):
    lx,lz=t; f=f'{OUT}/c/9/{lx*2+1}/{lz*2+1}.webp'
    if os.path.exists(f): return 0
    try:
        g=glob(); e0=E0+(lx-64)*1600.; n1=N1-(lz-64)*1600.; P=2048; r=1600/P
        C=[x for x in g['L'] if x['b'][0]<e0+1600 and x['b'][2]>e0 and x['b'][1]<n1 and x['b'][3]>n1-1600]
        A,M=mosaic(C,e0,n1,P,r)
        def u2(a,res):
            h=(np.arange(P)+.5)*r; y=(lz*1600+h)/res-.5; x=(lx*1600+h)/res-.5; r0,c0=int(y[0]),int(x[0]); s=np.asarray(a[r0:int(y[-1])+3,c0:int(x[-1])+3]).astype(np.float32); y=np.clip(y-r0,0,s.shape[0]-1.001); x=np.clip(x-c0,0,s.shape[1]-1.001); i=y.astype(int); j=x.astype(int); fy=(y-i)[:,None]; fx=(x-j)[None]
            if s.ndim==3: fy=fy[...,None]; fx=fx[...,None]
            return (s[i][:,j]*(1-fx)+s[i][:,j+1]*fx)*(1-fy)+(s[i+1][:,j]*(1-fx)+s[i+1][:,j+1]*fx)*fy
        v=A.astype(np.float32)*u2(g['gain'],100.); base=np.asarray(Image.open(f'{OUT}/c/8/{lx}/{lz}.webp').convert('RGB').resize((P,P),Image.BICUBIC)).astype(np.float32)
        sf=floor((lx-64)*256,(lz-64)*256,256,P); k=np.clip((-sf-1.2)/3.0,0,1)
        v=np.where(M[...,None],v*(1-k[...,None])+base*k[...,None],base); im=Image.fromarray(np.clip(v,0,255).astype(np.uint8))
        for dz in range(2):
            for dx in range(2):
                p=f'{OUT}/c/9/{lx*2+dx}'; os.makedirs(p,exist_ok=True); im.crop((dx*1024,dz*1024,dx*1024+1024,dz*1024+1024)).save(f'{p}/{lz*2+dz}.webp',quality=QL,method=3)
        return 1
    except Exception as e: print('ERR',t,repr(e)[:200],flush=True); return -1
if __name__=='__main__':
    P=pick()
    if len(sys.argv)>1: sys.exit()
    t=time.time(); n=0
    with ProcessPoolExecutor(5) as ex:
        for i,r in enumerate(ex.map(one,P)):
            n+=r==1
            if i%50==0: print(i,n,round(time.time()-t),flush=True)
    print('done',n,round(time.time()-t))
