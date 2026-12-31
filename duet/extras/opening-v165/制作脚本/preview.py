# Mock of the in-game title screen over the graded film, for viewing only.
import sys, math, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
gd, out = sys.argv[1], sys.argv[2]
FPS=24; N=180; W,H=1280,720; REVEAL=5.2
CJK='/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc'
LAT=['/usr/share/fonts/opentype/inter/Inter-Bold.otf']
lat=LAT[0]
f_title=ImageFont.truetype(CJK,128); f_small=ImageFont.truetype(lat,17); f_head=ImageFont.truetype(lat,14)
def ease_out(t): t=min(max(t,0),1); return 1-(1-t)**3
def smooth(t): t=min(max(t,0),1); return t*t*(3-2*t)
BAR=round((H-W/2.39)/2)
def title_layer(t):
    k=ease_out(t/1.5); track=0.34-(0.34-0.10)*k; blur=10*(1-k)
    chars='钢铁前线'; size=128; sp=track*size
    widths=[f_title.getbbox(c)[2]-f_title.getbbox(c)[0] for c in chars]
    tw=sum(widths)+sp*(len(chars)-1)
    L=Image.new('L',(W,260),0); d=ImageDraw.Draw(L); x=(W-tw)/2
    for c,w in zip(chars,widths): d.text((x,40),c,font=f_title,fill=255); x+=w+sp
    L=L.transform(L.size,Image.AFFINE,(1,math.tan(math.radians(9)),-130*math.tan(math.radians(9)),0,1,0),Image.BICUBIC)
    if blur>0.1: L=L.filter(ImageFilter.GaussianBlur(blur))
    a=np.asarray(L,dtype=np.float32)/255*smooth(t/0.9)
    base=np.array([255,242,220],np.float32)
    # sheen band sweeps left->right from 0.55 s to 2.75 s
    s=(t-0.55)/2.2; xs=np.arange(W)[None,:]
    cx=-200+(W+400)*smooth(s) if 0<s<1 else -999
    band=np.exp(-((xs-cx)/90.0)**2)[...,None]
    col=base+band*np.array([0,13,-25])*1.0+band*20
    rgb=np.broadcast_to(col,(260,W,3)) if col.shape[0]==1 else col
    return a, np.clip(rgb,0,255)
def over(img,rgb,a,y):
    seg=img[y:y+a.shape[0]]
    seg[:]=seg*(1-a[...,None])+rgb*a[...,None]
for n in range(N):
    t=n/FPS
    img=np.asarray(Image.open(f'{gd}/{n+1:04d}.png').convert('RGB'),dtype=np.float32)
    # top/bottom readability wash like the page's ::after gradient
    yy=np.linspace(0,1,H)[:,None,None]
    wash=np.clip(1-yy/0.29,0,1)*0.6+np.clip((yy-0.59)/0.41,0,1)*0.79
    img=img*(1-wash)+np.array([5,13,25])*wash
    if t>=REVEAL:
        tt=t-REVEAL
        a,rgb=title_layer(tt)
        # drop shadow
        sh=np.asarray(Image.fromarray((a*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(8)),np.float32)/255*0.55
        over(img,np.array([8,16,28],np.float32),np.roll(sh,3,0),190)
        over(img,rgb,a,190)
        ks=ease_out((tt-0.45)/1.2)
        if ks>0:
            S=Image.new('L',(W,40),0); d=ImageDraw.Draw(S); txt='S T E E L   H O R I Z O N'
            bw=d.textlength(txt,font=f_small); cx=W/2; y=12+round(10*(1-ks))
            d.text((cx-bw/2,y),txt,font=f_small,fill=255)
            d.line((cx-bw/2-70,y+11,cx-bw/2-22,y+11),fill=150); d.line((cx+bw/2+22,y+11,cx+bw/2+70,y+11),fill=150)
            over(img,np.array([255,217,166],np.float32),np.asarray(S,np.float32)/255*0.86*ks,436)
        kh=smooth(tt/0.6)
        Hh=Image.new('L',(400,30),0); ImageDraw.Draw(Hh).text((0,6),'C G T A   W O R K S H O P',font=f_head,fill=255)
        over(img[:, 64:464],np.array([255,246,229],np.float32),np.asarray(Hh,np.float32)/255*kh,26)
    # scope bars: in over 0.5 s, out over 0.9 s at reveal
    kin=smooth(t/0.5); kout=1-smooth((t-REVEAL)/0.9) if t>=REVEAL else 1
    b=round(BAR*kin*kout)
    if b>0: img[:b]=[3,7,12]; img[H-b:]=[3,7,12]
    # progress hairline during the film
    if t<REVEAL+2.2:
        pa=0.7*(1-smooth((t-REVEAL-1)/1.2)) if t>REVEAL+1 else 0.7
        px=int(W*t/7.5); img[H-2:,:px]=img[H-2:,:px]*(1-pa)+np.array([255,209,138])*pa
    Image.fromarray(np.clip(img,0,255).astype(np.uint8)).save(f'{out}/{n+1:04d}.png',compress_level=1)
print('ok',lat)
