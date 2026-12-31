"""Minimal SGI (.rgb/.rgba/.bw) reader, verbatim or RLE, 8-bit. Reads image data only."""
import struct, numpy as np
from PIL import Image
def read_sgi(path):
    b=open(path,'rb').read()
    magic,storage,bpc,dim,xs,ys,zs=struct.unpack('>hbbHHHH',b[:12])
    if magic!=474 or bpc!=1: raise ValueError('sgi')
    zs=max(1,zs) if dim==3 else 1
    ch=np.zeros((zs,ys,xs),np.uint8)
    if storage==0:
        a=np.frombuffer(b,np.uint8,offset=512,count=xs*ys*zs).reshape(zs,ys,xs); ch[:]=a
    else:
        n=ys*zs; st=struct.unpack('>%dI'%n,b[512:512+4*n])
        for z in range(zs):
            for y in range(ys):
                p=st[y+z*ys]; row=bytearray()
                while len(row)<xs:
                    c=b[p];p+=1;cnt=c&0x7f
                    if cnt==0: break
                    if c&0x80: row+=b[p:p+cnt];p+=cnt
                    else: row+=bytes([b[p]])*cnt;p+=1
                ch[z,y,:len(row[:xs])]=np.frombuffer(bytes(row[:xs]),np.uint8)
    ch=ch[:,::-1,:]
    if zs==1: return Image.fromarray(ch[0],'L').convert('RGBA')
    if zs==2: a=np.stack([ch[0],ch[0],ch[0],ch[1]],-1); return Image.fromarray(a,'RGBA')
    if zs==3: return Image.fromarray(np.stack(list(ch),-1),'RGB').convert('RGBA')
    return Image.fromarray(np.stack(list(ch[:4]),-1),'RGBA')
def open_any(path):
    try: return Image.open(path).convert('RGBA')
    except Exception:
        if path.lower().endswith(('.rgb','.rgba','.bw','.sgi','.int','.inta')): return read_sgi(path)
        raise
