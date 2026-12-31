# merge blocks -> core node heights (dm) 32769^2, final sea floor, canopy, leaf presence; then base/h5/h6 tiles
import sys; sys.path.insert(0,'/root/w/tools')
from common import *
import numpy as np, time, zlib, struct
from scipy.ndimage import map_coordinates, binary_dilation
t=time.time(); G=32768
H=np.lib.format.open_memmap(D+'/core_h.npy','w+',np.int16,(G+1,G+1)); H[:]=-32768
CA=np.lib.format.open_memmap(D+'/core_can.npy','w+',np.uint8,(G,G))
for f in os.listdir(D+'/hb'):
    bx,bz=map(int,f[:-4].split('_')); q=np.load(f'{D}/hb/{f}'); h=q['h']; s=H[bz*1024:bz*1024+1025,bx*1024:bx*1024+1025]
    m=h>-32768; s[m]=h[m]; c=q['can']; c=np.where(q['cov']>64,c//2,0); CA[bz*1024:bz*1024+1024,bx*1024:bx*1024+1024]=c   # half metres
print('blocks',round(time.time()-t),flush=True)
sf=np.load(D+'/seafloor50.npy'); se=np.load(D+'/seamask50.npy').astype(np.float32)
import rasterio.features as rf, pyarrow.parquet as pq, shapely
from pyproj import Transformer
from rasterio.transform import from_origin
T=Transformer.from_crs(4326,2193,always_xy=True)
w=pq.read_table(D+'/ov_water.parquet'); st=w['subtype'].to_pylist(); cl=w['class'].to_pylist()
g=shapely.from_wkb(np.array(w['geometry'].to_pylist(),dtype=object)); k=np.array([s in('lake','river','water','ocean','human_made','reservoir') and c not in('swimming_pool','reflecting_pool') for s,c in zip(st,cl)])&(shapely.get_type_id(g)>=3)
g=shapely.transform(g[k],lambda p:np.column_stack(T.transform(p[:,0],p[:,1])))
wat=rf.rasterize(((x,1) for x in g if x.area>8000),out_shape=(G//2,G//2),transform=from_origin(E0,N1,12.5,12.5),dtype=np.uint8); np.save(D+'/water12.npy',wat)
print('water polys',len(g),round(time.time()-t),flush=True)
S=np.zeros((G+1),bool)
nsea=0; land=np.zeros((G+1,G+1),bool)
for r in range(0,G+1,1024):
    e=min(r+1024,G+1); jj=np.arange(r,e); y=(102400+jj*6.25)/50-.5; x=(102400+np.arange(G+1)*6.25)/50-.5
    a=map_coordinates(se,np.meshgrid(y,x,indexing='ij'),order=1); f=map_coordinates(sf,np.meshgrid(y,x,indexing='ij'),order=1)
    h=H[r:e].astype(np.float32); ww=wat[np.minimum(jj//2,G//2-1)][:,np.minimum(np.arange(G+1)//2,G//2-1)]>0
    sea=(h<=-32768)|((a>.5)&(h<10))|(ww&(h<12))
    depth=np.where(a>.02,np.minimum(f/np.maximum(a,.3),-1.0),-2.5); depth=np.maximum(depth,-300)
    o=np.where(sea,depth*10,np.maximum(h,3)); H[r:e]=np.round(o).astype(np.int16); land[r:e]=~sea
print('sea',1-land.mean(),round(time.time()-t),flush=True)
np.save(D+'/core_land.npy',np.packbits(land,axis=1))
leaf=np.zeros((256,256),bool)
for z in range(128):
    row=land[max(0,z*256-12):z*256+269]; 
    for xx in range(128): leaf[64+z,64+xx]=row[:,max(0,xx*256-12):xx*256+269].any()
np.save(D+'/leaf.npy',leaf); print('leaf tiles',leaf.sum(),round(time.time()-t))
