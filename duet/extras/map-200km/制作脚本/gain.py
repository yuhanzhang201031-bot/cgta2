import sys; sys.path.insert(0,'/root/w/tools')
from common import *
import numpy as np
from scipy.ndimage import gaussian_filter
A=np.load(D+'/aer25.npy').astype(np.float32); H=np.load(D+'/aer25src.npy'); S=np.load(D+'/big_sat10.npy',mmap_mode='r')[4096:12288,4096:12288]
sea=np.repeat(np.repeat(np.load(D+'/seamask50.npy')[2048:6144,2048:6144],2,0),2,1)
ok=(H>0)&(S[...,3]>200)&~sea
a=lambda v:v.reshape(2048,4,2048,4,*v.shape[2:]).mean((1,3))
w=a(ok.astype(np.float32)); s=8  # 100 m cells, sigma 0.8 km
def bl(x): return a((x.astype(np.float32))*ok[...,None])
Ba,Bs=bl(A),bl(np.asarray(S[...,:3]))
g=[]
W=gaussian_filter(w,s)+1e-4
for c in range(3): g.append(np.stack([gaussian_filter(Ba[...,c],s)/W,gaussian_filter(Bs[...,c],s)/W]))
g=np.array(g); aer,sat=g[:,0],g[:,1]
la,ls_=aer.mean(0),sat.mean(0)
print('mean aerial',aer[:,W>.5].mean(1),'sat',sat[:,W>.5].mean(1))
# common target: satellite chroma blended with aerial, aerial-like brightness (the satellite mosaic is dark)
K=la[W>.5].mean()/ls_[W>.5].mean(); print('K',K)
L=sat.mean(0,keepdims=True); tgt=(L+(sat-L)*.6)*K*np.array([1.03,1,1.0])[:,None,None]*.85+aer*.15
r=np.clip(tgt/np.maximum(aer,8),.55,1.8); r=np.where(W>.05,r,1.0)
G=np.ones((4096,4096,3),np.float32); G[1024:3072,1024:3072]=r.transpose(1,2,0); np.save(D+'/gain100.npy',G)
from PIL import Image
out=np.clip(A[::8,::8]*np.repeat(np.repeat(r.transpose(1,2,0),1,0),1,1)[::2,::2],0,255).astype(np.uint8); Image.fromarray(np.concatenate([A[::8,::8].astype(np.uint8),out],1)).save(D+'/gain.png'); json.dump(float(K),open(D+'/K.json','w'))
