# near-shore sea floor on the 6.25 m grid: deepen with the true distance from the shoreline, then run into the ETOPO1 floor
import sys; sys.path.insert(0,'/root/w/tools')
from common import *
import numpy as np, time, shutil
from scipy.ndimage import distance_transform_edt
from concurrent.futures import ProcessPoolExecutor
B,M,N=2048,72,32769
def job(a):
    z,x=a; H=np.load(D+'/core_h_preshore.npy',mmap_mode='r'); r0,c0=max(0,z*B-M),max(0,x*B-M); h=np.asarray(H[r0:(z+1)*B+1+M,c0:(x+1)*B+1+M]).astype(np.float32); s=h<=0
    if not s.any(): return 0
    from scipy.ndimage import map_coordinates
    j=(102400+(r0+np.arange(h.shape[0]))*6.25)/50-.5; i=(102400+(c0+np.arange(h.shape[1]))*6.25)/50-.5; a0,b0=int(j[0]),int(i[0]); w50=lambda n:np.asarray(np.load(D+n,mmap_mode='r')[a0:int(j[-1])+3,b0:int(i[-1])+3]).astype(np.float32); g=np.meshgrid(j-a0,i-b0,indexing='ij')
    a=map_coordinates(w50('/seamask50.npy'),g,order=1); f=map_coordinates(w50('/seafloor50.npy'),g,order=1); e=np.where(a>.02,np.minimum(f/np.maximum(a,.3),-1.0),-2.5); h=np.where(s,np.maximum(e,-300)*10,h)
    d=distance_transform_edt(s)*6.25 if not s.all() else np.full(s.shape,1e4,np.float32); p=-(7+d*0.65); w=np.clip((d-160)/220,0,1); w=w*w*(3-2*w); o=np.where(s,p*(1-w)+np.minimum(h,-8)*w,h)
    q=np.round(o).astype(np.int16)[z*B-r0:,x*B-c0:]; e=B+1 if z==15 else B; f=B+1 if x==15 else B
    np.load(D+'/core_h.npy',mmap_mode='r+')[z*B:z*B+e,x*B:x*B+f]=q[:e,:f]; return 1
if __name__=='__main__':
    t=time.time()
    if not os.path.exists(D+'/core_h_preshore.npy'): shutil.copy(D+'/core_h.npy',D+'/core_h_preshore.npy')
    with ProcessPoolExecutor(int(os.environ.get('NP','3'))) as ex: print('blocks',sum(ex.map(job,[(z,x) for z in range(16) for x in range(16)])),round(time.time()-t))
