# Usage: from Game directory with NODE_PATH pointing to @napi-rs/canvas parent
import ctypes as C, numpy as np, os, subprocess, json, base64, pathlib, re, sys

here=pathlib.Path(__file__).resolve().parent
os.environ['EGL_PLATFORM']='surfaceless'
e=C.CDLL('libEGL.so.1'); g=C.CDLL('libGLESv2.so.2')
P,I,F=C.c_void_p,C.c_int,C.c_float
def ints(*args):return (I*len(args))(*args)
for n in ['eglGetDisplay','eglCreatePbufferSurface','eglCreateContext']:getattr(e,n).restype=P
d=P(e.eglGetDisplay(0))
assert e.eglInitialize(d,None,None)
cfg=P(); n=I()
assert e.eglChooseConfig(d,ints(12339,1,12352,64,12324,8,12323,8,12322,8,12321,8,12344),C.byref(cfg),1,C.byref(n)) and n.value
preview='--preview' in sys.argv
W,H=(768,432) if preview else (256,128)
s=P(e.eglCreatePbufferSurface(d,cfg,ints(12375,W,12374,H,12344)))
c=P(e.eglCreateContext(d,cfg,None,ints(12440,3,12344)))
assert e.eglMakeCurrent(d,s,s,c)
g.glGetString.restype=C.c_char_p
print(g.glGetString(7937),g.glGetString(7938))
data=json.loads(subprocess.check_output(['node','--import','tsx',here/'fixture15b.mjs']))
frag=re.sub(r'#include <[^>]+>','',data['shader'])
# Replace final output with rendered coverage data (R=foam G=depth/8 B=height/8 A=opacity).
output='gl_FragColor = vec4(col, alpha);'
assert frag.count(output)==1
frag=frag.replace(output,'''
vec3 rgb = h > 0.0 ? vec3(.59,.50,.31) : mix(vec3(.47,.41,.25),col,alpha);
rgb = max(vec3(0.0), rgb);
gl_FragColor = vec4(mix(12.92*rgb,1.055*pow(rgb,vec3(1./2.4))-.055,
                         step(vec3(.0031308),rgb)),1.0);
''' if preview else 'gl_FragColor = vec4(froth,depth/8.,h/8.,alpha);')
def shader(kind,code):
 sh=g.glCreateShader(kind)
 g.glShaderSource(sh,1,C.byref(C.c_char_p(code.encode())),None); g.glCompileShader(sh)
 ok=I();g.glGetShaderiv(sh,35713,C.byref(ok))
 log=C.create_string_buffer(8192);g.glGetShaderInfoLog(sh,8192,None,log)
 assert ok.value,log.value
 return sh
vs=shader(35633,'''#version 300 es
uniform vec4 rect;
out vec3 vWorld;
out vec4 vMirror;
void main(){
 vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2))*2.-1.;
 vWorld=vec3(rect.x+p.x*rect.z,0.,rect.y+p.y*rect.w);
 vMirror=vec4(0.);
 gl_Position=vec4(p,0.,1.);
}''')
for quality in ['low','high']:
 fs=shader(35632,'''#version 300 es
precision highp float;
precision highp sampler2D;
#define texture2D texture
#define varying in
#define gl_FragColor color
out vec4 color;
uniform vec3 cameraPosition;
''' + ('#define SEA_CLOUD_TRACE 1\n' if quality=='high' else '')+frag)
 p=g.glCreateProgram()
 for sh in [vs,fs]:g.glAttachShader(p,sh)
 g.glLinkProgram(p);ok=I();g.glGetProgramiv(p,35714,C.byref(ok)); assert ok.value
 g.glUseProgram(p)
 def loc(name):return g.glGetUniformLocation(p,name.encode())
 for name,col in dict(data['colors'],cameraPosition=[-790,96,-3000]).items():g.glUniform3f(loc(name),*map(F,col))
 for name,v in dict(worldHalf=5120,oceanChop=.9,bodyK=1).items():g.glUniform1f(loc(name),F(v))
 for i,(key,name,size,internal,fmt,ty) in enumerate([('normal','normalMap',256,32856,6408,5121),('height','heightTex',513,33325,6403,5131)]):
  tex=I();g.glGenTextures(1,C.byref(tex));g.glActiveTexture(33984+i);g.glBindTexture(3553,tex)
  g.glPixelStorei(3317,1)
  g.glTexImage2D(3553,0,internal,size,size,0,fmt,ty,base64.b64decode(data[key]))
  for k in [10240,10241]:g.glTexParameteri(3553,k,9729)
  g.glUniform1i(loc(name),i)
 def frame(t,rect,alt=90):
  g.glUniform4f(loc('rect'),*map(F,rect))
  g.glUniform3f(loc('cameraPosition'),F(rect[0]),F(alt),F(rect[1]))
  g.glUniform1f(loc('time'),F(t));g.glDrawArrays(4,0,3)
  out=np.zeros((H,W,4),dtype=np.uint8)
  g.glReadPixels(0,0,W,H,6408,5121,P(out.ctypes.data));assert not g.glGetError()
  return out
 # Real heightfield first, then three controlled ramps. Same shader, same world units.
 rect=(-800,-2956,64,36)
 a,b=frame(9.5,rect),frame(11,rect)
 if preview:
  if quality=='high':
   for label,rgba in [('095',a),('110',b)]:
    name=sys.argv[sys.argv.index('--preview')+1]+'-'+label+'.png'
    subprocess.run(['node','-e','''
const {createCanvas}=require('@napi-rs/canvas'),fs=require('node:fs')
const c=createCanvas(+process.argv[1],+process.argv[2]),g=c.getContext('2d')
const raw=g.createImageData(c.width,c.height)
raw.data.set(fs.readFileSync(0));g.putImageData(raw,0,0)
fs.writeFileSync(process.argv[3],c.toBuffer('image/png'),{flag:'wx'})
''',str(W),str(H),name],input=rgba.tobytes(),check=True)
  continue
 def countdiff(x,y):return int(np.count_nonzero(np.abs(x[...,0].astype(float)-y[...,0])>=5))
 print(quality,'Pacific motion >=5/255',countdiff(a,b),'of',W*H)
 assert countdiff(a,b)>800
 def bed(slope):
  data=np.tile(np.float16(-1.5-20.*slope*(np.arange(513)-256)),(513,1))
  g.glTexSubImage2D(3553,0,0,0,513,513,6403,5131,P(data.ctypes.data))
 def mean(x):return round(float(x.mean())/255,5)
 for slope in (0,.125,1.):
  bed(slope)
  rect=(0,0,3.5/(slope or .125),16)
  frames=np.stack([frame(t,rect) for t in (0.,1.5,3.,4.5,6.,7.5,9.)])
  r,d,h=frames[...,0],frames[...,1],frames[...,2]
  assert r.max()<=235
  assert not r[(d>142)|(h>14)].any()
  outer=mean(r[(d>=44)&(d<=70)])
  near=mean(r[(d>=2)&(d<=28)]) if slope else None
  print(quality,'slope',slope,'mean froth [1.38–2.2m]',outer,'[.06–.88m]',near)
  if '--baseline' not in sys.argv:
   if slope==.125: assert outer>.03 and near>.13
   else: assert outer<.024
   if slope==1.: assert near>.09
  x,y=frame(0,rect,3000),frame(3,rect,3000)
  assert countdiff(x,y)==0,'far foam must remain stable'
 print(quality,'PASS')
