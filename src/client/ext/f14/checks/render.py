from ctypes import *
import json, sys,base64,subprocess
from PIL import Image
from pathlib import Path
Path(".work").mkdir(exist_ok=True)
E=CDLL('libEGL.so.1'); G=CDLL('libGLESv2.so.2')
p=c_void_p;i=c_int;f=c_float;u=c_uint
E.eglGetPlatformDisplay.restype=p;E.eglCreateContext.restype=p;E.eglCreatePbufferSurface.restype=p
d=p(E.eglGetPlatformDisplay(0x31dd,None,None));assert E.eglInitialize(d,None,None)
def attrs(*a):return (i*(len(a)+1))(*a,0x3038)
assert E.eglBindAPI(0x30A0)
cfg=p(); n=i()
assert E.eglChooseConfig(d,attrs(0x3033,1,0x3040,0x40,0x3024,8,0x3023,8,0x3022,8,0x3021,8,0x3025,24,0x3031,0),byref(cfg),1,byref(n)) and n.value
ctx=p(E.eglCreateContext(d,cfg,None,attrs(0x3098,3)))
surface=p(E.eglCreatePbufferSurface(d,cfg,attrs(0x3057,1440,0x3056,940)))
assert E.eglMakeCurrent(d,surface,surface,ctx)
G.glGetString.restype=c_char_p
print(G.glGetString(0x1F02),G.glGetString(0x1F01))
objects={};seen=set()
def oid(x):
 if isinstance(x,dict):return objects[x['id']]
 if x==None:return 0
 return x
def checked(kind,obj):
 val=i()
 getattr(G,'glGet'+kind+'iv')(obj,0x8b81 if kind=='Shader' else 0x8b82,byref(val))
 if val.value==0:
  b=create_string_buffer(8192)
  getattr(G,'glGet'+kind+'InfoLog')(obj,8192,None,b)
  raise RuntimeError(b.value)
def process(op,a):
 if op=="frame":
  tag,stats,(w,h)=a
  seen.add(tag)
  buf=create_string_buffer(w*h*4)
  G.glReadPixels(0,0,w,h,6408,5121,buf)
  image=Image.frombytes('RGBA',(w,h),buf.raw).transpose(Image.Transpose.FLIP_TOP_BOTTOM)
  mask=image.getchannel('A').point(lambda x:255 if x>200 else 0)
  bounds=mask.getbbox();assert G.glGetError()==0 and bounds
  print(tag,stats.split('<br>')[-1],bounds,flush=True)
  if tag.split('/')[2] in ('side','studio','top','rear','detail'):
   image.save('.work/'+tag.replace('/','-')+'.png',compress_level=2)
  return
 if op.startswith('create'):
  k=op[6:]
  if k in ('Shader','Program'):name=getattr(G,'glCreate'+k)(*a[1:])
  else:
   b=u();getattr(G,'glGen'+k+'s')(1,byref(b));name=b.value
  objects[a[0]['id']]=name;return
 a=[oid(x) for x in a];call=getattr(G,'gl'+op[0].upper()+op[1:]+('s' if op.startswith('delete') else ''))
 if op.startswith('delete'):call(1,byref(u(a[0])))
 elif op=='shaderSource':call(a[0],1,byref(c_char_p(a[1].encode())),None)
 elif op=='compileShader':call(*a);checked('Shader',a[0])
 elif op=='linkProgram':call(*a);checked('Program',a[0])
 elif op=='bufferData':
  b=base64.b64decode(a[1]);call(a[0],c_ssize_t(len(b)),c_char_p(b),a[2])
 elif op=='vertexAttribPointer' or op=='drawElements':call(*a[:-1],p(a[-1]))
 elif op=='drawBuffers':call(len(a[0]),(u*len(a[0]))(*a[0]))
 elif op.startswith('uniform'):
  prog,key=a[0];loc=G.glGetUniformLocation(oid(prog),key.encode())
  if op=='uniform1f':call(loc,f(a[1]))
  else:call(loc,1,*a[1:-1],(f*len(a[-1]))(*a[-1]))
 elif op=='clearColor':call(*map(f,a))
 else:call(*a)
 err=G.glGetError()
 if err:raise RuntimeError((op,str(a)[:100],hex(err)))
child=subprocess.Popen(['node','checks/entry.cjs'],stdout=subprocess.PIPE)
for l in child.stdout:
 op,*a=json.loads(l);process(op,a)
assert child.wait()==0 and len(seen)==31,len(seen)
print('PASS 30 presets + rotate/zoom + reset')
E.eglTerminate(d)
