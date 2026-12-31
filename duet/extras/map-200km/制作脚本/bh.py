import sys; sys.path.insert(0,'/root/w/tools')
from common import *
import numpy as np, time
from concurrent.futures import ProcessPoolExecutor
from PIL import Image
z=np.load(D+'/rects.npz',allow_pickle=True); R=z['R']; N=len(R); bx=((R[:,0]+102400)//6400).astype(int); bz=((R[:,1]+102400)//6400).astype(int)
def pts(r,n,f):
    u=(np.linspace(-.5,.5,n)*f); a,b=np.meshgrid(u,u); a=a.ravel()[None]*r[:,2:3]; b=b.ravel()[None]*r[:,3:4]; c,s=np.cos(r[:,4:5]),np.sin(r[:,4:5])
    return r[:,0:1]+a*c+b*s, r[:,1:2]-a*s+b*c      # same rotation as World.fromLocal
def job(k):
    x,zz=k; i=np.nonzero((bx==x)&(bz==zz))[0]; r=R[i]; h=np.zeros(len(i)); col=np.zeros((len(i),3)); 
    X,Z=pts(r,6,.75); f=f'{D}/hb/{x}_{zz}.npz'
    if os.path.exists(f):
        nd=np.load(f)['nd']; a=((X+102400-x*6400)/2).astype(int).clip(0,3199); b=((Z+102400-zz*6400)/2).astype(int).clip(0,3199); h=np.percentile(nd[b,a].astype(np.float32)/4,75,axis=1)
    X,Z=pts(r,4,.6); lx=((r[:,0]+204800)//1600).astype(int); lz=((r[:,1]+204800)//1600).astype(int)
    for t in set(zip(lx,lz)):
        m=(lx==t[0])&(lz==t[1]); f=f'/root/w/out/map200/c/8/{t[0]}/{t[1]}.webp'
        if os.path.exists(f):
            im=np.asarray(Image.open(f).convert('RGB')); a=((X[m]+204800-t[0]*1600)/1.5625).astype(int).clip(0,1023); b=((Z[m]+204800-t[1]*1600)/1.5625).astype(int).clip(0,1023); col[m]=np.median(im[b,a],axis=1)
        else: col[m]=(150,145,140)
    H=np.load(D+'/core_h.npy',mmap_mode='r'); X,Z=pts(r,3,1); a=np.round((X+102400)/6.25).astype(int).clip(0,32768); b=np.round((Z+102400)/6.25).astype(int).clip(0,32768); g=H[b.ravel(),a.ravel()].reshape(b.shape)/10.
    return i,h,col,g.min(1)
if __name__=='__main__':
    t=time.time(); h=np.zeros(N); col=np.zeros((N,3)); y=np.zeros(N)
    K=sorted(set(zip(bx,bz)))
    with ProcessPoolExecutor(int(os.environ.get("NP","4"))) as ex:
        for i,a,b,c in ex.map(job,K,chunksize=4): h[i]=a; col[i]=b; y[i]=c
    cls,sub,oh,ar=z['cls'],z['sub'],z['oh'],z['area']; w=R[:,2]*R[:,3]
    print('measured',(h>2).mean(),'median h',np.median(h[h>2]),'max',h.max())
    h=np.where(h>=2.2,h,np.where(oh>2,oh,np.where(w<45,2.8,np.where(w<400,4.2,7.0)))); h=np.minimum(h,np.where(w<60,9,np.where(w<250,30,140)))
    ty=np.zeros(N,int); ty[(w<45)]=1; big=(w>700)&(h<16); ty[big]=5; ty[big&np.isin(cls,['factory','industrial','manufacture'])]=6
    ap=(h>=9.5)&(w>140); ty[ap&~big]=2; ty[(h>=26)&(w>140)]=3; ty[(h>=48)&(w>200)]=4
    ty[(cls=='storage_tank')|(cls=='silo')]=7; ty[(sub=='religious')&(w>80)]=8; ty[(cls=='hangar')]=9
    # roof tone: keep the photo's colour, lift the deep shadows
    c=np.clip(col*1.12+10,40,245); rgb=((c[:,0]/255*31+.5).astype(int)<<11)|((c[:,1]/255*63+.5).astype(int)<<5)|(c[:,2]/255*31+.5).astype(int)
    keep=y>.6
    np.savez(D+'/bh.npz',h=h,y=y-.3,col=rgb,ty=ty,keep=keep); print('kept',keep.sum(),np.bincount(ty),round(time.time()-t))
