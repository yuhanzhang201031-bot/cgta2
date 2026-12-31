# 12.5 m surface classes for the core
import sys; sys.path.insert(0,'/root/w/tools')
from common import *
import numpy as np, time, pickle, shapely, pyarrow.parquet as pq
import rasterio.features as rf
from rasterio.transform import Affine
from scipy.ndimage import uniform_filter, gaussian_filter
from pyproj import Transformer
t=time.time(); G=16384; tr=Affine(12.5,0,-102400,0,12.5,-102400); CE,CN=E0+102400,N0+102400
Hm=np.load(D+'/core_h.npy',mmap_mode='r'); LM=np.load(D+'/core_land.npy',mmap_mode='r'); A0=np.load(D+'/aer25.npy',mmap_mode='r'); g0=np.load(D+'/gain100.npy')[1024:3072,1024:3072]; C=np.load(D+'/core_can.npy',mmap_mode='r')
ns0=gaussian_filter(np.load(D+'/seamask50.npy')[2048:6144,2048:6144].astype(np.float32),3)
S=np.zeros((G,G),np.uint8); land=np.zeros((G,G),bool); r2=lambda v,k:np.repeat(np.repeat(v,k,0),k,1)
for o in range(0,G,2048):
    H=Hm[o*2:o*2+4096:2,:-1:2].astype(np.float32)/10; land[o:o+2048]=np.unpackbits(LM[o*2+1:o*2+4097:2],axis=1,count=32769).astype(bool)[:,1::2]
    gz,gx=np.gradient(H,12.5); sl=np.hypot(gx,gz)
    A=r2(np.asarray(A0[o//2:o//2+1024]).astype(np.float32)*r2(g0[o//8:o//8+256],4),2); r,gr,b=A[...,0],A[...,1],A[...,2]; br=(r+gr+b)/3
    can=C[o*2:o*2+4096].reshape(2048,2,G,2).astype(np.float32).mean((1,3))/2; ns=r2(ns0[o//4:o//4+512],4); s=S[o:o+2048]
    s[(r>gr*1.06)&(br>70)]=8; s[can>2.2]=7
    s[(H<5)&(ns>.08)&(sl<.3)&(can<1)&(br>95)&(r>gr*.98)]=1
    s[(sl>.95)|((H>1250)&(sl>.6)&(br>90))]=2; s[(H>1450)&(br>205)&(sl<1.1)]=3
T=Transformer.from_crs(4326,2193,always_xy=True)
lu=pq.read_table(D+'/ov_land_use.parquet'); c=lu['class'].to_pylist(); gg=shapely.from_wkb(np.array(lu['geometry'].to_pylist(),dtype=object))
k=np.array([x in('industrial','commercial','retail') for x in c])&(shapely.get_type_id(gg)>=3)
gg=shapely.transform(gg[k],lambda p:(lambda e,n:np.column_stack([e-CE,CN-n]))(*T.transform(p[:,0],p[:,1])))
U=rf.rasterize(((x,1) for x in gg),out_shape=(G,G),transform=tr,dtype=np.uint8)
R=np.load(D+'/rects.npz')['R']; i=((R[:,0]+102400)/12.5).astype(int).clip(0,G-1); j=((R[:,1]+102400)/12.5).astype(int).clip(0,G-1); den=np.zeros((G,G),np.float32); np.add.at(den,(j,i),R[:,2]*R[:,3]); den=uniform_filter(den/156.25,7)
S[((U>0)|(den>.3))&(S!=7)]=5
roads,_=pickle.load(open(D+'/roads.pkl','rb'))
rd=rf.rasterize(((shapely.LineString(p),1) for k,w,p in roads if k<=3 and len(p)>1),out_shape=(G,G),transform=tr,dtype=np.uint8); S[rd>0]=4
for a in json.load(open(D+'/airfields.json')):
    s,co=np.sin(a['heading']),np.cos(a['heading']); u=np.array([s,co])*a['length']/2; n=np.array([co,-s])*(a['width']/2+8); p=np.array([a['x'],a['z']]); q=p+n/abs(np.hypot(*n))*140; v=np.array([s,co])*a['length']*.275; m=np.array([co,-s])*75
    S[rf.rasterize([(shapely.Polygon([q+v+m,q+v-m,q-v-m,q-v+m]),1)],out_shape=(G,G),transform=tr,dtype=np.uint8)>0]=5
    S[rf.rasterize([(shapely.Polygon([p+u+n,p+u-n,p-u-n,p-u+n]),1)],out_shape=(G,G),transform=tr,dtype=np.uint8)>0]=6
S[~land]=9
np.save(D+'/surf12.npy',S); print('surf',np.bincount(S.ravel(),minlength=10)/S.size,round(time.time()-t))
