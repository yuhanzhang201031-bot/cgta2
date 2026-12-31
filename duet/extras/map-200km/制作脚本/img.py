# colour tiles: per 6.4 km block -> 16 leaf tiles (512 px base + 1024 px HD) and a 25 m/px mip for the upper levels
import sys; sys.path.insert(0,'/root/w/tools')
from common import *
import rasterio, numpy as np, time
from rasterio.windows import Window
from PIL import Image
from concurrent.futures import ProcessPoolExecutor
from scipy.ndimage import gaussian_filter, zoom, map_coordinates
OUT='/root/w/out/map200'; QL=86; B=6400.0; PX=4096; RES=B/PX
_g={}
def glob():
    if not _g:
        _g['L']=json.load(open(D+'/idx_img.json')); _g['pr']=json.load(open(D+'/aer_pr.json')); _g['gain']=np.load(D+'/gain100.npy',mmap_mode='r'); _g['sat']=np.load(D+'/big_sat10.npy',mmap_mode='r'); _g['K']=json.load(open(D+'/K.json')); _g['s10']=json.load(open(D+'/idx_sat10.json')); _g['leaf']=np.load(D+'/leaf.npy'); _g['sf']=np.load(D+'/seafloor50.npy',mmap_mode='r'); _g['sea']=np.load(D+'/seamask50.npy',mmap_mode='r')
    return _g
def up(a,y0,x0,n,res,order=1):
    """bilinear sample of a coarse global grid (row0=north edge, metres from the 409.6 km corner) onto the block's pixels"""
    k=(np.arange(PX)+.5)*RES; y=(y0+k)/res-.5; x=(x0+k)/res-.5
    r0,r1=max(int(y[0])-1,0),min(int(y[-1])+3,a.shape[0]); c0,c1=max(int(x[0])-1,0),min(int(x[-1])+3,a.shape[1])
    s=np.asarray(a[r0:r1,c0:c1]).astype(np.float32); y=np.clip(y-r0,0,s.shape[0]-1.001); x=np.clip(x-c0,0,s.shape[1]-1.001)
    yi=y.astype(int); xi=x.astype(int); fy=(y-yi)[:,None]; fx=(x-xi)[None,:]
    if s.ndim==3: fy=fy[...,None]; fx=fx[...,None]
    def g(i,j): return s[i][:,j]
    return ((g(yi,xi)*(1-fx)+g(yi,xi+1)*fx)*(1-fy)+(g(yi+1,xi)*(1-fx)+g(yi+1,xi+1)*fx)*fy).astype(np.float32)
def floor(i,j,n,px):
    # heights of the finished 6.25 m grid (node based) at pixel centres: the photo gives way to a bed tone within ~50 m of the shore,
    # because the surveys stop at odd distances out to sea
    h=np.asarray(np.load(D+'/core_h.npy',mmap_mode='r')[j:j+n+1,i:i+n+1]).astype(np.float32)/10; q=(np.arange(px)+.5)*n/px; a=np.minimum(q.astype(int),n-1); f=(q-a).astype(np.float32); y=f[:,None]; x=f[None]
    return (h[a][:,a]*(1-x)+h[a][:,a+1]*x)*(1-y)+(h[a+1][:,a]*(1-x)+h[a+1][:,a+1]*x)*y
def rd(a):
    x,e0,n1,px,res=a; b=x['b']; e1=e0+px*res; n0=n1-px*res; a0,a1=max(e0,b[0]),min(e1,b[2]); c0,c1=max(n0,b[1]),min(n1,b[3])
    i0,i1=round((a0-e0)/res),round((a1-e0)/res); j0,j1=round((n1-c1)/res),round((n1-c0)/res)
    if i1<=i0 or j1<=j0: return None
    for k in range(3):
        try:
            with rasterio.open(x['u']) as r:
                q=r.res[0]; w=Window((a0-b[0])/q,(b[3]-c1)/q,(a1-a0)/q,(c1-c0)/q)
                z=r.read(window=w,out_shape=(r.count,j1-j0,i1-i0),resampling=rasterio.enums.Resampling.average).transpose(1,2,0); break
        except Exception:
            if k==2: raise
    m=(z[...,3]>250) if z.shape[2]>3 else z.max(-1)>0
    return i0,i1,j0,j1,z[...,:3],m&~(z[...,:3].min(-1)>=254)
def mosaic(C,e0,n1,px,res):
    """fill from the surveys in priority order; each survey's sheets are read side by side"""
    from concurrent.futures import ThreadPoolExecutor
    A=np.zeros((px,px,3),np.uint8); M=np.zeros((px,px),bool)
    with ThreadPoolExecutor(10) as ex:
        for p in dict.fromkeys(x['p'] for x in C):
            if M.all(): break
            todo=[]
            for x in C:
                if x['p']!=p: continue
                b=x['b']; i0,i1=max(0,round((b[0]-e0)/res)),min(px,round((b[2]-e0)/res)); j0,j1=max(0,round((n1-b[3])/res)),min(px,round((n1-b[1])/res))
                if i1>i0 and j1>j0 and not M[j0:j1,i0:i1].all(): todo.append((x,e0,n1,px,res))
            for r in ex.map(rd,todo):
                if r is None: continue
                i0,i1,j0,j1,z,m=r; t=m&~M[j0:j1,i0:i1]; A[j0:j1,i0:i1][t]=z[t]; M[j0:j1,i0:i1]|=m
    return A,M
def block(bb):
    bx,bz=bb; g=glob(); leaf=g['leaf']; done=f'{D}/ib/{bx}_{bz}.npy'
    if os.path.exists(done) or not os.path.exists(f'{D}/hb/{bx}_{bz}.npz'): return 0
    try:
        e0=E0+bx*B; n1=N1-bz*B; e1=e0+B; n0=n1-B
        A=np.zeros((PX,PX,3),np.uint8); M=np.zeros((PX,PX),bool)
        C=[x for x in g['L'] if x['b'][0]<e1 and x['b'][2]>e0 and x['b'][1]<n1 and x['b'][3]>n0]
        A,M=mosaic(C,e0,n1,PX,RES)
        X=102400+bx*B; Y=102400+bz*B
        ga=up(g['gain'],Y,X,PX,100.0)
        v=A.astype(np.float32)*ga
        if not M.all():
            s=np.zeros((640,640,4),np.float32)
            for x in g['s10']:
                b=x['b']; a0,a1=max(e0,b[0]),min(e1,b[2]); c0,c1=max(n0,b[1]),min(n1,b[3])
                if a1<=a0 or c1<=c0: continue
                with rasterio.open(x['u']) as r: z=r.read(window=Window((a0-b[0])/10,(b[3]-c1)/10,(a1-a0)/10,(c1-c0)/10)).transpose(1,2,0)
                s[round((n1-c1)/10):round((n1-c1)/10)+z.shape[0],round((a0-e0)/10):round((a0-e0)/10)+z.shape[1],:z.shape[2]]=z
            s=up(s,0,0,PX,10.0); l=s[...,:3].mean(-1,keepdims=True); f=(l+(s[...,:3]-l)*.6)*g['K']*np.array([1.03,1,1],np.float32)
            f=np.where(s[...,3:]>200,f,np.array([24,44,60],np.float32)); v=np.where(M[...,None],v,f)
        # sea bed colour under the water surface: keep surf and shallows from the photo near the shore, bed tone further out
        sf=floor(bx*1024,bz*1024,1024,PX); k=np.clip((-sf-1.2)/3.0,0,1)
        if k.max()>0:
            dep=np.clip(-sf/45,0,1)[...,None]; bed=np.array([150,148,118],np.float32)*(1-dep)+np.array([40,62,66],np.float32)*dep
            v=v*(1-k[...,None])+bed*k[...,None]
        v=np.clip(v,0,255).astype(np.uint8); im=Image.fromarray(v)
        for lv,q in ((8,4),(7,2),(6,1)):
            im2=im if q==4 else im.resize((q*1024,q*1024),Image.BOX)
            for tz in range(q):
                for tx in range(q):
                    gx,gz=(16+bx)*q+tx,(16+bz)*q+tz
                    if lv==8 and not leaf[gz,gx]: continue
                    if lv==7 and not leaf[gz*2:gz*2+2,gx*2:gx*2+2].any(): continue
                    os.makedirs(f'{OUT}/c/{lv}/{gx}',exist_ok=True)
                    im2.crop((tx*1024,tz*1024,tx*1024+1024,tz*1024+1024)).save(f'{OUT}/c/{lv}/{gx}/{gz}.webp',quality=QL,method=4)
        np.save(done,np.asarray(im.resize((1024,1024),Image.BOX)))
        return 1
    except Exception as e:
        print('ERR',bb,repr(e)[:200],flush=True); return -1
if __name__=='__main__':
    os.makedirs(D+'/ib',exist_ok=True); t=time.time(); n=0
    L=[(x,z) for z in range(32) for x in range(32)] if len(sys.argv)<2 else [tuple(map(int,a.split(','))) for a in sys.argv[1:]]
    with ProcessPoolExecutor(5) as ex:
        for i,r in enumerate(ex.map(block,L)):
            n+=r==1
            if i%32==0: print(i,n,round(time.time()-t),flush=True)
    print('done',n,round(time.time()-t))
