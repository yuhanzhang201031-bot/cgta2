# sea floor for the 409.6 km surround on a 50 m grid: ETOPO1 (terrarium tiles, tilezen/joerd) + shore profile
import sys; sys.path.insert(0,'/root/w/tools')
from common import *
import numpy as np, io, time, rasterio, math
from PIL import Image
from rasterio.warp import reproject, Resampling
from rasterio.transform import from_origin
from pyproj import Transformer
from scipy.ndimage import distance_transform_edt, gaussian_filter, label
X0,Y1=E0-102400,N1+102400; S=409600
t=time.time()
T=Transformer.from_crs(2193,3857,always_xy=True); R=20037508.342789244; z=9; n=2**z; tw=2*R/n
P=[T.transform(X0+a*S,Y1-b*S) for a in np.linspace(0,1,9) for b in np.linspace(0,1,9)]
# window may cross nothing at 180 deg: keep x continuous
px=[p[0] for p in P]; py=[p[1] for p in P]
i0,i1=int((min(px)+R)//tw),int((max(px)+R)//tw); j0,j1=int((R-max(py))//tw),int((R-min(py))//tw); print(i0,i1,j0,j1)
def get(a):
    i,j=a; b=urllib.request.urlopen(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{i%n}/{j}.png',timeout=60).read()
    q=np.asarray(Image.open(io.BytesIO(b)).convert('RGB')).astype(np.float32); return i,j,q[...,0]*256+q[...,1]+q[...,2]/256-32768
A=np.zeros(((j1-j0+1)*256,(i1-i0+1)*256),np.float32)
with cf.ThreadPoolExecutor(16) as ex:
    for i,j,q in ex.map(get,[(i,j) for i in range(i0,i1+1) for j in range(j0,j1+1)]): A[(j-j0)*256:(j-j0+1)*256,(i-i0)*256:(i-i0+1)*256]=q
G=8192; res=50.0; et=np.zeros((G,G),np.float32)
reproject(A,et,src_transform=from_origin(-R+i0*tw,R-j0*tw,tw/256,tw/256),src_crs='EPSG:3857',dst_transform=from_origin(X0,Y1,res,res),dst_crs='EPSG:2193',resampling=Resampling.cubic)
print('etopo',et.min(),et.max(),round(time.time()-t))
d=np.load(D+'/big_dem8.npy',mmap_mode='r')[...,0]; print('dem8 zero frac',float((d[::16,::16]==0).mean()),'nodata',float((d[::16,::16]==-32768).mean()))
land=np.maximum.reduce([d[0::2,0::2],d[1::2,0::2],d[0::2,1::2],d[1::2,1::2]])>2   # >0.25 m
# lakes and lagoons are not sea: sea = non-land connected to the open ocean
lb,k=label(~land); sz=np.bincount(lb.ravel()); sz[0]=0; sea=lb==np.argmax(sz)
print('sea comp',sz.max()/sz.sum(), k)
dist=distance_transform_edt(sea).astype(np.float32)*res
slope=1.5+dist*0.045
# ETOPO1 cells are 1.8 km wide: near land they are half beach. Never shallower than 22 m once clear of the shore, never deeper
# than the shelf it shows, and a plain 35 m where it takes the water for land (narrow sounds)
near=np.minimum(slope,np.where(et<-6,np.maximum(-et,22),35)); w=np.clip((dist-400)/2500,0,1)*np.clip((-et-4)/12,0,1)
f=-(near*(1-w)+np.maximum(-et,22)*w)
f=np.where(sea,gaussian_filter(f,1.2),0); f=np.where(sea,np.minimum(f,-0.8),0)
# gentle relief so the bottom is not flat
np.save(D+'/seafloor50.npy',f.astype(np.float32)); np.save(D+'/seamask50.npy',sea)
print('floor',f[sea].min(),np.percentile(f[sea],[1,25,50,75,99]),round(time.time()-t))
v=np.where(sea,np.clip(255+f*0.6,0,255),0)[::8,::8].astype(np.uint8); Image.fromarray(v).save(D+'/sea.png')
