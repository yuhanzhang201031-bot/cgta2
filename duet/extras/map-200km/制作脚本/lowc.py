# colour levels 0-5: core from the block mips, surround from the satellite mosaic (toned to the aerials)
import sys; sys.path.insert(0,'/root/w/tools')
from common import *
import numpy as np, time, pickle
from PIL import Image
from concurrent.futures import ProcessPoolExecutor
OUT='/root/w/out/map200'; K=json.load(open(D+'/K.json'))
BED=np.array([40,62,66],np.float32)
def root(y0,x0,n):   # 25 m root mosaic window, n px
    s=np.load(D+'/big_sat10.npy',mmap_mode='r')[y0:y0+n,x0:x0+n].astype(np.float32); se=np.load(D+'/seamask50.npy',mmap_mode='r')[y0//2:(y0+n)//2,x0//2:(x0+n)//2]; sf=np.load(D+'/seafloor50.npy',mmap_mode='r')[y0//2:(y0+n)//2,x0//2:(x0+n)//2]
    r=lambda v:np.repeat(np.repeat(v,2,0),2,1)[...,None]
    dep=np.clip(-sf/45,0,1)[...,None]; bed=np.array([150,148,118],np.float32)*(1-dep)+BED*dep; bed=np.repeat(np.repeat(bed,2,0),2,1)
    v=np.where(s[...,3:]>200,np.clip((lambda l:(l+(s[...,:3]-l)*.6)*K)(s[...,:3].mean(-1,keepdims=True)),0,255),bed); return np.where(r(se)&(r(sf)<-2.5),bed,v)
def put(lv,x,z,a): os.makedirs(f'{OUT}/c/{lv}/{x}',exist_ok=True); Image.fromarray(np.clip(a,0,255).astype(np.uint8)).save(f'{OUT}/c/{lv}/{x}/{z}.webp',quality=82,method=4)
def block6(bx,bz,f):
    # level 6 comes from the same 6.25 m picture; the sea takes its tone from the finished depths
    a=np.load(f).astype(np.float32); h=np.asarray(np.load(D+'/core_h.npy',mmap_mode='r')[bz*1024:bz*1024+1024,bx*1024:bx*1024+1024]).astype(np.float32)/10
    k=np.clip((-h-1.2)/3,0,1)[...,None]; dep=np.clip(-h/45,0,1)[...,None]; a=a*(1-k)+(np.array([150,148,118],np.float32)*(1-dep)+BED*dep)*k; put(6,16+bx,16+bz,a); return a
def job(a):   # level-4 tile (25.6 km, 25 m/px) and its level-5 children in the core
    x,z=a; M=root(z*1024,x*1024,1024)
    if 4<=x<12 and 4<=z<12:
        big=np.repeat(np.repeat(M,2,0),2,1); any5=np.zeros((2,2),bool)
        for v in range(4):
            for u in range(4):
                f=f'{D}/ib/{(x-4)*4+u}_{(z-4)*4+v}.npy'
                if os.path.exists(f): big[v*512:v*512+512,u*512:u*512+512]=block6((x-4)*4+u,(z-4)*4+v,f).reshape(512,2,512,2,3).mean((1,3)); any5[v//2,u//2]=True
        for v in range(2):
            for u in range(2):
                if any5[v,u]: put(5,x*2+u,z*2+v,big[v*1024:v*1024+1024,u*1024:u*1024+1024])
        M=big.reshape(1024,2,1024,2,3).mean((1,3))
    if h5[z*2:z*2+2,x*2:x*2+2].any(): put(4,x,z,M)
    return x,z,M.reshape(256,4,256,4,3).mean((1,3)).astype(np.uint8)
import base64
q=pickle.load(open(D+'/has_h.pkl','rb'))['h5']; h5=np.unpackbits(np.frombuffer(base64.b64decode(q['bits']),np.uint8)).reshape(32,32).astype(bool)
if __name__=='__main__':
    t=time.time(); F=np.zeros((4096,4096,3),np.uint8)
    with ProcessPoolExecutor(int(os.environ.get("NP","4"))) as ex:
        for x,z,m in ex.map(job,[(x,z) for z in range(16) for x in range(16)],chunksize=2): F[z*256:z*256+256,x*256:x*256+256]=m
    np.save(D+'/root100.npy',F)
    for lv,n in((2,4),(1,2),(0,1)):
        im=Image.fromarray(F).resize((n*1024,n*1024),Image.BOX)
        for z in range(n):
            for x in range(n): put(lv,x,z,np.asarray(im.crop((x*1024,z*1024,x*1024+1024,z*1024+1024))))
    # level 3 (50 m/px) from the level-4 tiles is rebuilt from the 25 m mosaic's halves
    for z in range(8):
        for x in range(8):
            a=np.zeros((2048,2048,3),np.uint8); ok=False
            for v in range(2):
                for u in range(2):
                    f=f'{OUT}/c/4/{x*2+u}/{z*2+v}.webp'
                    if os.path.exists(f): a[v*1024:v*1024+1024,u*1024:u*1024+1024]=np.asarray(Image.open(f)); ok=True
                    else: a[v*1024:v*1024+1024,u*1024:u*1024+1024]=BED
            if ok: put(3,x,z,a.reshape(1024,2,1024,2,3).mean((1,3)))
    print('low colour',round(time.time()-t))
