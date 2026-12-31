# A/B readback of cloud opacity at an opaque atlas texel, passing the V130 sky.ts path
# as the first argument. Replays the same camera through one cloud; no game entity is involved.
import os,ctypes as c,ctypes.util,math,sys,json
os.environ['EGL_PLATFORM']='surfaceless'
os.environ['LIBGL_ALWAYS_SOFTWARE']='1'
os.environ['MESA_SHADER_CACHE_DISABLE']='true'
from pathlib import Path
import re, struct
E=c.CDLL('libEGL.so.1');G=c.CDLL('libGLESv2.so.2')
I=c.c_int;U=c.c_uint;F=c.c_float;P=c.c_void_p;S=c.c_char_p; IP=c.POINTER(I)
def fn(lib,name,out,*args):
 f=getattr(lib,name);f.argtypes=list(args);f.restype=out;return f
ed=fn(E,'eglGetDisplay',P,P)(None);a=I();b=I();assert fn(E,'eglInitialize',U,P,IP,IP)(ed,c.byref(a),c.byref(b))
assert fn(E,'eglBindAPI',U,U)(0x30A0)
arr=lambda *x:(I*len(x))(*x)
cfg=P();count=I()
assert fn(E,'eglChooseConfig',I,P,IP,c.POINTER(P),I,IP)(ed,arr(0x3033,1,0x3040,0x40,0x3024,8,0x3023,8,0x3022,8,0x3021,8,0x3038),c.byref(cfg),1,c.byref(count)) and count.value
W,H=32,24
surf=fn(E,'eglCreatePbufferSurface',P,P,P,IP)(ed,cfg,arr(0x3057,W,0x3056,H,0x3038));ctx=fn(E,'eglCreateContext',P,P,P,P,IP)(ed,cfg,None,arr(0x3098,3,0x3038))
assert surf and ctx and fn(E,'eglMakeCurrent',U,P,P,P,P)(ed,surf,surf,ctx)
def gl(n,o,*a):return fn(G,'gl'+n,o,*a)
def shader(t,src):
 s=gl('CreateShader',U,U)(t);ss=S(src.encode());gl('ShaderSource',None,U,I,c.POINTER(S),IP)(s,1,c.byref(ss),None);gl('CompileShader',None,U)(s)
 ok=I();gl('GetShaderiv',None,U,U,IP)(s,0x8B81,c.byref(ok))
 if not ok.value:
  msg=c.create_string_buffer(8000);gl('GetShaderInfoLog',None,U,I,IP,P)(s,len(msg),None,msg);raise ValueError(msg.value.decode())
 return s
here=Path(__file__).resolve().parents[1]
candidate=(here/'src/client/render/sky.ts').read_text()
if len(sys.argv)>1:baseline=Path(sys.argv[1]).read_text()
else:baseline=candidate.replace('cloudVeil *= smoothstep( 0.0, min( reach, fadeSpan ), clipGap );','')
def compileSky(source):
 part=re.search(r"\.replace\('#include <project_vertex>', `#include <project_vertex>(.*?)`\);",source,re.S).group(1)
 vs=shader(0x8B31,'''#version 300 es
precision highp float;
uniform float depth,nearPlane,bankComfort;out float cloudVeil;out vec2 cloudRay;
const float width=560.0, bankCoverage=1.0, cloudSaturation=.5;const vec3 bankSun=vec3(.3,.94,0.);
void main(){
 mat4 instanceMatrix=mat4(1.);instanceMatrix[0].x=width;instanceMatrix[3].xyz=vec3(0.,0.,0.);
 vec3 offset=vec3(0.,0.,-depth);float radial=length(offset);
 vec2 v=vec2((gl_VertexID==1)?3.:-1.,(gl_VertexID==2)?3.:-1.);
 vec4 mvPosition=vec4(v*width,-depth,1.);
 float far=90000.;mat4 projectionMatrix=mat4(0.);projectionMatrix[0][0]=1.;projectionMatrix[1][1]=1.;
 projectionMatrix[2][2]=-(far+nearPlane)/(far-nearPlane);projectionMatrix[3][2]=-2.*far*nearPlane/(far-nearPlane);projectionMatrix[2][3]=-1.;
 gl_Position=projectionMatrix*mvPosition;
 '''+part+'\n}')
 fs=shader(0x8B30,'''#version 300 es
precision highp float;in float cloudVeil;in vec2 cloudRay;out vec4 outPixel;
uniform float fogDensity;void main(){float fd=cloudRay.x*.58;
 // Production fog transmission for a daylight cloud; isolate alpha from colour/grading.
 float fogFactor=1.-exp(-fogDensity*fogDensity*fd*fd);
 outPixel=vec4(vec3(cloudVeil*(1.-fogFactor*.80)),1.);}
 ''')
 pg=gl('CreateProgram',U)();attach=gl('AttachShader',None,U,U);attach(pg,vs);attach(pg,fs);gl('LinkProgram',None,U)(pg)
 ok=I();gl('GetProgramiv',None,U,U,IP)(pg,0x8B82,c.byref(ok));assert ok.value
 return pg
old=compileSky(baseline);new=compileSky(candidate)
loc=gl('GetUniformLocation',I,U,S);uf=gl('Uniform1f',None,I,F);use=gl('UseProgram',None,U);draw=gl('DrawArrays',None,U,I,I);read=gl('ReadPixels',None,I,I,I,I,U,U,P)
gl('Viewport',None,I,I,I,I)(0,0,W,H);gl('ClearColor',None,F,F,F,F)(0,0,0,1)
clear=gl('Clear',None,U);buf=(c.c_ubyte*4)()
def run(p,near,fog,comfort,depths):
 use(p)
 for k,v in dict(nearPlane=near,fogDensity=fog,bankComfort=comfort).items():uf(loc(p,k.encode()),v)
 out=[]
 for z in depths:
  clear(0x4000);uf(loc(p,b'depth'),z);draw(4,0,3);read(W//2,H//2,1,1,0x1908,0x1401,c.cast(buf,P));out.append(buf[0])
 assert gl('GetError',U)()==0
 return out
allframes=0;rows=[]
for near in [.8,1.5]:
 for fog in [.00016,.00032]:
  k=2*math.sqrt(near*.18*560)-.18*560
  depths=sorted({300,230,170,140,110,*range(-115,108),k+.05,k-.05},reverse=True);path=depths+depths[::-1]
  result=[run(p,near,fog,comfort,path) for p,comfort in [(old,0),(new,0),(new,1)]];allframes+=len(path)*3
  for a in result:assert a[:len(depths)]==a[len(depths):][::-1]
  olda,newa,low=result;
  def jump(v):return abs(v[depths.index(k+.05)]-v[depths.index(k-.05)])
  assert jump(olda)>=5 and jump(newa)==jump(low)==0
  assert all(olda[i]==newa[i]==low[i] for i,z in enumerate(depths) if z>=110)
  t=depths.index(-20);assert low[t]<newa[t]*.8
  rows.append(dict(near=near,fog=fog,oldClip=jump(olda),newClip=jump(newa),comfortClip=jump(low),approachNormal=newa[t],approachComfort=low[t]))
print(json.dumps(dict(renderer=gl('GetString',S,U)(0x1F01).decode(),samples=allframes,metric='center opaque texel transmission in 8-bit units',rows=rows),indent=2))
