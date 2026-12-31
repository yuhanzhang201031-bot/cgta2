# Track nozzle glows frame to frame from seeds; prints json {frame:[[x,y,r],...]}
import sys, json, numpy as np
from PIL import Image
src=sys.argv[1]
def score(a):
    r,g,b=a[...,0],a[...,1],a[...,2]
    return np.clip((r-b-40),0,None)*(r>110)*(g<r-15)
def refine(a,x,y,win):
    H,W=a.shape[:2]
    x0,x1=max(0,int(x-win)),min(W,int(x+win)); y0,y1=max(0,int(y-win)),min(H,int(y+win))
    s=score(a[y0:y1,x0:x1]).astype(np.float64)
    if s.sum()<500: return None
    ys,xs=np.mgrid[y0:y1,x0:x1]
    # weight toward strongest cluster: square the score
    w=s**2
    cx,cy=(w*xs).sum()/w.sum(),(w*ys).sum()/w.sum()
    area=(s>s.max()*0.25).sum(); return cx,cy,max(4,(area/np.pi)**0.5)
tracks=json.loads(sys.argv[2])   # {"name":[frame,x,y],...}
res={}
for name,(f0,x,y) in tracks.items():
    for direction in (1,-1):
        px,py=x,y; f=f0
        while 1<=f<=125:
            a=np.asarray(Image.open(f'{src}/{f:04d}.png').convert('RGB'),np.int32)
            r=refine(a,px,py,int(sys.argv[3]) if len(sys.argv)>3 else 28)
            if r is None: break
            px,py,rad=r
            res.setdefault(str(f),{})[name]=[round(px,1),round(py,1),round(rad,1)]
            f+=direction
print(json.dumps(res))
