# 25 m mosaic of the aerial surveys over the core window (priority order) and the colour gain to the satellite mosaic
import sys; sys.path.insert(0,'/root/w/tools')
from common import *
import rasterio, numpy as np, time
from concurrent.futures import ProcessPoolExecutor
R25=25.0; G=int(SIZE/R25)
def one(x):
    b=x['b']; i0,i1=round((b[0]-E0)/R25),round((b[2]-E0)/R25); j0,j1=round((N1-b[3])/R25),round((N1-b[1])/R25)
    try:
        with rasterio.open(x['u']) as r:
            z=r.read(out_shape=(r.count,j1-j0,i1-i0),resampling=rasterio.enums.Resampling.average).transpose(1,2,0)
        rgb=z[...,:3]; m=(z[...,3]>250) if z.shape[2]>3 else (rgb.max(-1)>0)
        m&=~(rgb.min(-1)>=254)
        return i0,j0,rgb,m
    except Exception as e: return x['u'],repr(e)[:80]
def many(L):
    from concurrent.futures import ThreadPoolExecutor
    with ThreadPoolExecutor(14) as ex: return list(ex.map(one,L))
if __name__=='__main__':
    L=json.load(open(D+'/idx_img.json')); pr=[]; [pr.append(x['p']) for x in L if x['p'] not in pr]
    t=time.time(); A=np.zeros((G,G,3),np.uint8); H=np.zeros((G,G),np.uint8); err=0
    with ProcessPoolExecutor(6) as ex:
        Q=[L[i:i+70] for i in range(0,len(L),70)]
        for x,r in ((x,r) for q,rr in zip(Q,ex.map(many,Q)) for x,r in zip(q,rr)):
            if len(r)==2: err+=1; print(r) if err<4 else None; continue
            i0,j0,z,m=r; a,b=max(i0,0),max(j0,0); c,d=min(i0+z.shape[1],G),min(j0+z.shape[0],G)
            if c<=a or d<=b: continue
            z=z[b-j0:d-j0,a-i0:c-i0]; m=m[b-j0:d-j0,a-i0:c-i0]; k=pr.index(x['p'])+1
            h=H[b:d,a:c]; w=m&((h==0)|(h>k)); A[b:d,a:c][w]=z[w]; h[w]=k
    print('mosaic',round(time.time()-t),'err',err,'filled',(H>0).mean()); np.save(D+'/aer25.npy',A); np.save(D+'/aer25src.npy',H); json.dump(pr,open(D+'/aer_pr.json','w'))
    from PIL import Image
    Image.fromarray(A[::8,::8]).save(D+'/aer.png')
