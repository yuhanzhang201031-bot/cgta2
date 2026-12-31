# whole 409.6 km surround: 50 m heights (land) + 25 m satellite colour
import sys; sys.path.insert(0,'/root/w/tools')
from common import *
import rasterio, numpy as np, time
from rasterio.windows import Window
from concurrent.futures import ProcessPoolExecutor
X0,Y1=E0-102400,N1+102400; S=409600
def one(a):
    kind,x,res=a; b=x['b']; n=round(S/res)
    i0,i1=round((b[0]-X0)/res),round((b[2]-X0)/res); j0,j1=round((Y1-b[3])/res),round((Y1-b[1])/res)
    with rasterio.open(x['u']) as r:
        if kind=='dem8': z=r.read(1,out_shape=(j1-j0,i1-i0),resampling=rasterio.enums.Resampling.average); z=np.where((z<-500)|(z>4500),-32768,np.round(z*8)).astype(np.int16)[...,None]
        else: z=r.read([1,2,3,4] if x['n']>3 else [1,2,3],out_shape=(x['n'] if x['n']<5 else 4,j1-j0,i1-i0),resampling=rasterio.enums.Resampling.average).transpose(1,2,0)
    return i0,j0,z
if __name__=='__main__':
    for kind,res,ch,dt,fill in (('dem8',25,1,np.int16,-32768),('sat10',25,4,np.uint8,0)):
        t=time.time(); n=round(S/res); A=np.full((n,n,ch),fill,dt); L=json.load(open(D+f'/big/idx_{kind}.json'))
        with ProcessPoolExecutor(6) as ex:
            for i0,j0,z in ex.map(one,[(kind,x,res) for x in L]):
                a,b=max(i0,0),max(j0,0); c,d=min(i0+z.shape[1],n),min(j0+z.shape[0],n)
                if c>a and d>b: A[b:d,a:c,:z.shape[2]]=z[b-j0:d-j0,a-i0:c-i0]
        np.save(f'{D}/big_{kind}.npy',A); print(kind,A.shape,round(time.time()-t))
    from PIL import Image
    Image.fromarray(np.load(D+'/big_sat10.npy')[::12,::12,:3]).save(D+'/sat.png')
