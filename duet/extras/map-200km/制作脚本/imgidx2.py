import sys; sys.path.insert(0,'/root/w/tools')
from common import *
import rasterio, random, time
src=open('/root/w/tools/imgidx.py').read(); L=src.split("L='''")[1].split("'''")[0].split()
org={os.path.basename(x['u'])[:4]:x['b'] for k in('dem1','sat10','dem8') for x in json.load(open(f'{D}/idx_{k}.json'))}
DIV={'10000':5,'5000':10,'2000':25,'1000':50,'500':100}
def bnd(k):
    s,sc,rc=os.path.basename(k)[:-5].split('_'); b=org[s]; n=DIV[sc]; m=len(rc)//2; r,c=int(rc[:m])-1,int(rc[m:])-1; w,h=24000/n,36000/n
    return [b[0]+c*w,b[3]-(r+1)*h,b[0]+(c+1)*w,b[3]-r*h]
R=[]
def lst(p): return p,ls('nz-imagery',p+'/rgb/2193/')
with cf.ThreadPoolExecutor(25) as ex:
    for p,v in ex.map(lst,L):
        for k,sz in v:
            if os.path.basename(k)[:4] not in org: continue
            b=bnd(k)
            if b[0]<E1 and b[2]>E0 and b[1]<N1 and b[3]>N0: R.append(dict(p=p,u='/vsicurl/https://nz-imagery.s3.ap-southeast-2.amazonaws.com/'+k,b=b,size=int(sz)))
from collections import Counter
print(Counter(r['p'] for r in R)); json.dump(R,open(D+'/idx_img.json','w'))
def chk(r):
    with rasterio.open(r['u']) as f: return [round(a-b) for a,b in zip(f.bounds,r['b'])],f.res[0],f.overviews(1),f.profile.get('compress')
random.seed(1)
with cf.ThreadPoolExecutor(12) as ex:
    for q in ex.map(chk,random.sample(R,12)): print(q)
