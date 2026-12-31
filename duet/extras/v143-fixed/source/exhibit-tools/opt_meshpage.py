# Lossless optimisation of the software-rendered exhibit pages (me262.html, f4c.html).
# - welds vertices with identical positions, drops unused vertices and zero-area faces
#   (faces that referenced two vertices at the same position; the rasteriser already skipped them)
# - stores the mesh as base64 binary (Int32 fixed-point coordinates, exact round trip) instead of a 2 MB JS literal
# - precomputes face normals once instead of on every redraw
import sys, json, re, base64, struct
src, dst = sys.argv[1], sys.argv[2]
s = open(src, encoding='utf-8').read()
i = s.index("'use strict';const data=") + len("'use strict';")
e = s.index(';', i)
lit = s[i + len('const data='):e]
d = json.loads(lit)
D = max(len(t.split('.')[1]) for t in re.findall(r'-?\d+\.\d+', lit.split('"f"')[0]))
scale = 10 ** D
V, F, P = d['v'], d['f'], d['p']
used = sorted({k for f in F for k in f[:3]})
key2new, remap, NV = {}, {}, []
for old in used:
    t = tuple(V[old])
    if t not in key2new:
        key2new[t] = len(NV); NV.append(V[old])
    remap[old] = key2new[t]
NF = []
for f in F:
    a, b, c = (remap[k] for k in f[:3])
    if a == b or b == c or a == c:
        continue  # zero-area triangle
    NF.append([a, b, c, f[3]])
ints = []
for v in NV:
    for x in v:
        n = round(x * scale)
        assert n / scale == x, (x, n)  # exact
        ints.append(n)
iw = 2 if len(NV) < 65536 else 4
buf = struct.pack('<%di' % len(ints), *ints)
buf += struct.pack('<%d%s' % (len(NF) * 3, 'H' if iw == 2 else 'I'), *[k for f in NF for k in f[:3]])
assert max(f[3] for f in NF) < 256
buf += bytes(f[3] for f in NF)
import zlib
co = zlib.compressobj(9, zlib.DEFLATED, -15); zbuf = co.compress(buf) + co.flush()
b64 = base64.b64encode(zbuf).decode()
hdr = json.dumps({'n': len(buf), 'nv': len(NV), 'nf': len(NF), 'scale': scale, 'iw': iw, 'p': P}, separators=(',', ':'))
decoder = ("const data=(()=>{const el=document.getElementById('mesh'),h=JSON.parse(el.dataset.h),t=atob(el.textContent.trim()),z=new Uint8Array(t.length);"
           "for(let i=0;i<t.length;i++)z[i]=t.charCodeAt(i);const bin=sh_inflate(z,h.n),dv=new DataView(bin.buffer);let o=0,v=new Array(h.nv),f=new Array(h.nf);for(let i=0;i<h.nv;i++,o+=12)v[i]=[dv.getInt32(o,true)/h.scale,dv.getInt32(o+4,true)/h.scale,dv.getInt32(o+8,true)/h.scale];"
           "const r=h.iw===2?(q)=>dv.getUint16(q,true):(q)=>dv.getUint32(q,true),mo=o+h.nf*3*h.iw;for(let i=0;i<h.nf;i++,o+=3*h.iw)f[i]=[r(o),r(o+h.iw),r(o+2*h.iw),bin[mo+i]];"
           "return{v,f,p:h.p}})()")
# Precompute flat typed arrays and face normals once; rewrite the rasteriser's setup to use them.
# Same arithmetic in the same order, so the output is bit-identical (checked by rastercmp.js).
pre = (";\nconst NV=data.v.length,NF=data.f.length,VX=new Float64Array(NV),VY=new Float64Array(NV),VZ=new Float64Array(NV),FI=new Uint32Array(NF*3),FM=new Uint8Array(NF),FX=new Float64Array(NF),FY=new Float64Array(NF),FZ=new Float64Array(NF);"
       "for(let i=0;i<NV;i++){const p=data.v[i];VX[i]=p[0];VY[i]=p[1];VZ[i]=p[2]}"
       "for(let i=0;i<NF;i++){const [j,k,l,m]=data.f[i];FI[i*3]=j;FI[i*3+1]=k;FI[i*3+2]=l;FM[i]=m;const ex=VX[k]-VX[j],ey=VY[k]-VY[j],ez=VZ[k]-VZ[j],hx=VX[l]-VX[j],hy=VY[l]-VY[j],hz=VZ[l]-VZ[j];"
       "let nx=ey*hz-ez*hy,ny=ez*hx-ex*hz,nz=ex*hy-ey*hx,len=Math.hypot(nx,ny,nz)||1;FX[i]=nx/len;FY[i]=ny/len;FZ[i]=nz/len}")
blk_start = s.index('let loX=Infinity')
blk_end = s.index('}ctx.putImageData(im,0,0);')
fast = ("let loX=Infinity,hiX=-Infinity,loY=Infinity,hiY=-Infinity;for(let i=0;i<NV;i++){const x=VX[i],y=VY[i],v=VZ[i];let sx=ca*x-sa*y,sy=(sa*x+ca*y)*sb-v*cb;loX=Math.min(loX,sx);hiX=Math.max(hiX,sx);loY=Math.min(loY,sy);hiY=Math.max(hiY,sy)}f=Math.min(W*.90/(hiX-loX),H*.79/(hiY-loY))*z;const ox=W*.5-(loX+hiX)*.5*f,oy=H*.48-(loY+hiY)*.5*f;\n"
        "function pv(p){let [x,y,v]=p,q=sa*x+ca*y;return [(ca*x-sa*y)*f+ox,oy+(q*sb-v*cb)*f,-q*cb-v*sb]}\n\n"
        "// The two wings overlap the fuselage in oblique views. A per-pixel depth test prevents\n// lower-surface triangles from showing through the nearer upper skin. No network/GPU required.\n"
        "if(typeof ctx.createImageData==='function'){\n"
        " let pw=c.width,ph=c.height,im=ctx.createImageData(pw,ph),pix=im.data,depth=new Float32Array(pw*ph);depth.fill(Infinity);\n"
        " const PX=new Float64Array(NV),PY=new Float64Array(NV),PZ=new Float64Array(NV),tx=sa*cb,ty=ca*cb;for(let i=0;i<NV;i++){const x=VX[i],y=VY[i],v=VZ[i],q=sa*x+ca*y;PX[i]=((ca*x-sa*y)*f+ox)*d;PY[i]=(oy+(q*sb-v*cb)*f)*d;PZ[i]=-q*cb-v*sb}\n"
        " for(let fi=0;fi<NF;fi++){const j=FI[fi*3],k=FI[fi*3+1],l=FI[fi*3+2];let x0=PX[j],y0=PY[j],x1=PX[k],y1=PY[k],x2=PX[l],y2=PY[l];\n"
        "  const ax=x1-x0,ay=y1-y0,bx=x2-x0,by=y2-y0,det=ax*by-ay*bx;if(Math.abs(det)<.01)continue;\n"
        "  const X=Math.max(0,Math.floor(Math.min(x0,x1,x2))),XX=Math.min(pw-1,Math.ceil(Math.max(x0,x1,x2))),Y=Math.max(0,Math.floor(Math.min(y0,y1,y2))),YY=Math.min(ph-1,Math.ceil(Math.max(y0,y1,y2)));if(X>XX||Y>YY)continue;\n"
        "  let nx=FX[fi],ny=FY[fi],nz=FZ[fi];if(nx*sa*cb+ny*ca*cb+nz*sb<0){nx=-nx;ny=-ny;nz=-nz}\n"
        "  let bright=.79+.42*Math.max(0,nx*.38-ny*.45+nz*.80)+.09*Math.max(0,-nx*.4+ny*.7+nz*.5),rgb=colors[FM[fi]],R=Math.min(255,rgb[0]*bright),G=Math.min(255,rgb[1]*bright),Bl=Math.min(255,rgb[2]*bright);\n"
        "  const z0=PZ[j],z1=PZ[k]-z0,z2=PZ[l]-z0;let db=by/det,dc=-ay/det,dyb=-bx/det,dyc=ax/det,b0=(X+.5-x0)*db+(Y+.5-y0)*dyb,c0=(X+.5-x0)*dc+(Y+.5-y0)*dyc;\n"
        "  for(let y=Y;y<=YY;y++,b0+=dyb,c0+=dyc){let bl=b0,cl=c0;for(let x=X,idx=y*pw+X;x<=XX;x++,idx++,bl+=db,cl+=dc){if(bl<-.00001||cl<-.00001||bl+cl>1.00001)continue;let dist=z0+bl*z1+cl*z2;if(dist>=depth[idx])continue;depth[idx]=dist;let n=idx*4;pix[n]=R;pix[n+1]=G;pix[n+2]=Bl;pix[n+3]=255}}\n"
        " ")
s2 = s[:i] + decoder + pre + s[e:]
bs = s2.index('let loX=Infinity'); be = s2.index('}ctx.putImageData(im,0,0);')
s2 = s2[:bs] + fast + s2[be:]
# the painter fallback (only used where createImageData is missing) still needs pts
fb = "// Shadow follows the airframe's silhouette"
assert s2.count(fb) == 1
s2 = s2.replace(fb, "let pts=data.v.map(pv);\n" + fb)
# While dragging, draw at 1x pixel density (about half the pixels) and redraw sharp when released.
for a_, b_ in [("d=Math.min(window.devicePixelRatio||1,1.6);", "d=Math.min(window.devicePixelRatio||1,drag?1:1.6);"),
               ("c.onpointerup=c.onpointercancel=c.onlostpointercapture=()=>drag=null;", "c.onpointerup=c.onpointercancel=c.onlostpointercapture=()=>{if(drag){drag=null;queue()}};")]:
    assert s2.count(a_) == 1, a_
    s2 = s2.replace(a_, b_)
# insert the binary block just before the script
tag = "<script>\n'use strict';"
assert s2.count(tag) == 1
inflate_js = open(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'inflate.js'), encoding='utf-8').read().split('\nif(typeof module')[0]
s2 = s2.replace(tag, '<script id=mesh type=application/octet-stream data-h=\'%s\'>%s</script>\n<script>\n%s\n</script>%s' % (hdr, b64, inflate_js, tag))
open(dst, 'w', encoding='utf-8').write(s2)
print(json.dumps({'file': src.split('/')[-1], 'verts': [len(V), len(NV)], 'faces': [len(F), len(NF)], 'unused': len(V) - len(used),
                  'welded': len(used) - len(NV), 'bytes': [len(s.encode()), len(s2.encode())]}))
