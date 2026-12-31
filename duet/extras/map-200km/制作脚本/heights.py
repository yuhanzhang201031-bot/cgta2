# DEM+DSM -> 6.25 m node heights (dm, int16), canopy height cells and a 3.125 m nDSM for building heights
import sys; sys.path.insert(0,'/root/w/tools')
from common import *
import numpy as np, rasterio, time, threading
from rasterio.windows import Window
from concurrent.futures import ProcessPoolExecutor
G=32768; C=6.25; BL=1024; NB=G//BL
idx={k:json.load(open(f'{D}/idx_{k}.json')) for k in ('dem1','dsm1','dem8')}
op={}
def rd(kind,e0,n1,px,res):
    """px x px pixels of size res, pixel (0,0) upper-left corner at (e0,n1); NaN where missing"""
    out=np.full((px,px),np.nan,np.float32); e1=e0+px*res; n0=n1-px*res
    for x in idx[kind]:
        b=x['b']
        if b[0]>=e1 or b[2]<=e0 or b[1]>=n1 or b[3]<=n0: continue
        r=op.get(x['u']) or op.setdefault(x['u'],rasterio.open(x['u']))
        a0,a1=max(e0,b[0]),min(e1,b[2]); c0,c1=max(n0,b[1]),min(n1,b[3])
        i0,i1=round((a0-e0)/res),round((a1-e0)/res); j0,j1=round((n1-c1)/res),round((n1-c0)/res)
        if i1<=i0 or j1<=j0: continue
        a0,a1,c1,c0=e0+i0*res,e0+i1*res,n1-j0*res,n1-j1*res
        w=Window((a0-b[0])/x['res'],(b[3]-c1)/x['res'],(a1-a0)/x['res'],(c1-c0)/x['res'])
        z=r.read(1,window=w,out_shape=(j1-j0,i1-i0),boundless=False)
        z=np.where((z<-500)|(z>4000),np.nan,z)
        t=out[j0:j1,i0:i1]; out[j0:j1,i0:i1]=np.where(np.isnan(t),z,t)
    return out
def block(bb):
    bx,bz=bb; fn=f'{D}/hb/{bx}_{bz}.npz'
    if os.path.exists(fn): return 0
    # game z runs south: row 0 is the north edge
    e0=E0+bx*BL*C; n1=N1-bz*BL*C
    p=16.0 # margin
    try:
        px=int((BL*C+2*p)/2)
        dem=rd('dem1',e0-p,n1+p,px,2.0)
        have=~np.isnan(dem)
        d8=rd('dem8',e0-p,n1+p,px//4,8.0)
        if not have.any() and np.isnan(d8).all(): return 0
        dsm=rd('dsm1',e0-p,n1+p,px,2.0) if have.any() else dem
        from scipy.ndimage import map_coordinates, zoom, maximum_filter
        if not have.all():
            yy,xx=np.mgrid[0:px,0:px]; 
            f=map_coordinates(np.nan_to_num(d8,nan=-9999.),[(yy+.5)/4-.5,(xx+.5)/4-.5],order=1,mode='nearest')
            nn=map_coordinates(np.isnan(d8).astype(np.float32),[(yy+.5)/4-.5,(xx+.5)/4-.5],order=1,mode='nearest')
            f=np.where(nn>0,np.nan,f); dem=np.where(have,dem,f)
        nd=np.where(np.isnan(dsm)|~have,0,dsm-dem).clip(0,120)
        # nodes: BL+1 per side at distance k*C from edge -> pixel coord (p+k*C)/2-.5 ; light blur to 6.25 m
        k=(p+np.arange(BL+1)*C)/2-.5; gy,gx=np.meshgrid(k,k,indexing='ij')
        land=~np.isnan(dem); d0=np.nan_to_num(dem,nan=0)
        from scipy.ndimage import uniform_filter
        wsum=uniform_filter(land.astype(np.float32),3); sm=uniform_filter(d0,3)/np.maximum(wsum,1e-3)
        z=map_coordinates(sm,[gy,gx],order=1); lw=map_coordinates(land.astype(np.float32),[gy,gx],order=1)
        h=np.where(lw>.5,np.round(z*10),-32768).astype(np.int16)
        q=int(p/2); n2=nd[q:q+3200,q:q+3200]  # 2 m nDSM of the block
        # canopy: per 12.5 m cell the 90th percentile-ish max of a 3x3 median-ish mean -> store 6.25 m max of 3-px mean
        m=uniform_filter(n2,3); ii=(np.arange(3200)*2/C).astype(int)
        can=np.zeros((BL,BL),np.float32); np.maximum.at(can,(ii[:,None].repeat(3200,1),ii[None,:].repeat(3200,0)),m)
        cov=np.zeros((BL,BL),np.float32); np.add.at(cov,(ii[:,None].repeat(3200,1),ii[None,:].repeat(3200,0)),(n2>2.5).astype(np.float32))
        cnt=np.zeros((BL,BL),np.float32); np.add.at(cnt,(ii[:,None].repeat(3200,1),ii[None,:].repeat(3200,0)),1)
        np.savez_compressed(fn,h=h,can=np.round(can*4).clip(0,255).astype(np.uint8),cov=np.round(cov/cnt*255).astype(np.uint8),nd=np.round(n2*4).clip(0,255).astype(np.uint8))
        return 1
    except Exception as e:
        print('ERR',bb,repr(e)[:200],flush=True); return -1
if __name__=='__main__':
    os.makedirs(D+'/hb',exist_ok=True); t=time.time(); n=0
    L=[(x,z) for z in range(NB) for x in range(NB)]
    if len(sys.argv)>1: L=[tuple(map(int,a.split(','))) for a in sys.argv[1:]]
    with ProcessPoolExecutor(6) as ex:
        for i,r in enumerate(ex.map(block,L,chunksize=2)):
            n+=r==1
            if i%64==0: print(i,n,round(time.time()-t),flush=True)
    print('done',n,round(time.time()-t))
