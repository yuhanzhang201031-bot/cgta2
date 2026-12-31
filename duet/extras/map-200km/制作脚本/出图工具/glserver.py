# Runs WebGL2 calls sent by the node process on a software OpenGL context (Mesa llvmpipe).
import sys, json, struct, ctypes, os, time
os.environ['PYOPENGL_PLATFORM']='glx'
import moderngl
import OpenGL; OpenGL.ERROR_CHECKING=False; OpenGL.ERROR_LOGGING=False
ctx=moderngl.create_standalone_context(require=430)
from OpenGL import GL
from OpenGL.raw.GL.VERSION import GL_1_0,GL_1_1,GL_1_3,GL_1_5,GL_2_0,GL_3_0
import numpy as np
from PIL import Image
if sys.argv[1]=='consts':
    print(json.dumps({k[3:]:int(v) for k,v in vars(GL).items() if k.startswith('GL_') and isinstance(v,int)})); sys.exit()
W,H=int(sys.argv[3]),int(sys.argv[4])
rd=open(sys.argv[1],'rb'); wr=open(sys.argv[2],'wb',buffering=0)
GL.glEnable(GL.GL_PROGRAM_POINT_SIZE); 
fbo=GL.glGenFramebuffers(1); GL.glBindFramebuffer(GL.GL_FRAMEBUFFER,fbo)
rc=GL.glGenRenderbuffers(1); GL.glBindRenderbuffer(GL.GL_RENDERBUFFER,rc); GL.glRenderbufferStorage(GL.GL_RENDERBUFFER,GL.GL_RGBA8,W,H); GL.glFramebufferRenderbuffer(GL.GL_FRAMEBUFFER,GL.GL_COLOR_ATTACHMENT0,GL.GL_RENDERBUFFER,rc)
rz=GL.glGenRenderbuffers(1); GL.glBindRenderbuffer(GL.GL_RENDERBUFFER,rz); GL.glRenderbufferStorage(GL.GL_RENDERBUFFER,GL.GL_DEPTH24_STENCIL8,W,H); GL.glFramebufferRenderbuffer(GL.GL_FRAMEBUFFER,GL.GL_DEPTH_STENCIL_ATTACHMENT,GL.GL_RENDERBUFFER,rz)
assert GL.glCheckFramebufferStatus(GL.GL_FRAMEBUFFER)==GL.GL_FRAMEBUFFER_COMPLETE
h={}; counts={}
def reply(o):
    b=json.dumps(o).encode(); wr.write(struct.pack('<I',len(b))+b)
def need(n):
    b=rd.read(n)
    if len(b)<n: sys.exit()
    return b
P=ctypes.c_void_p
raw=lambda n:getattr(GL,'gl'+n[0].upper()+n[1:])
def err(where):
    e=GL.glGetError()
    if e: print('GL error',hex(e),where,file=sys.stderr,flush=True)
last=''
CHECK=os.environ.get('GLCHECK')
while True:
    jl,bl=struct.unpack('<II',need(8)); m=json.loads(need(jl)); b=need(bl) if bl else None; f=m[0]; a=[(h[x['h']] if x['h'] else 0) if isinstance(x,dict) and 'h' in x else x for x in m[1:]]
    counts[f]=counts.get(f,0)+1
    if f=='create':
        k,i=m[1],m[2]
        h[i]={'Buffer':lambda:GL.glGenBuffers(1),'Texture':lambda:GL.glGenTextures(1),'Framebuffer':lambda:GL.glGenFramebuffers(1),'Renderbuffer':lambda:GL.glGenRenderbuffers(1),'VertexArray':lambda:GL.glGenVertexArrays(1),'Program':GL.glCreateProgram,'Query':lambda:int(np.ravel(GL.glGenQueries(1))[0]),'Sampler':lambda:GL.glGenSamplers(1),'TransformFeedback':lambda:GL.glGenTransformFeedbacks(1)}[k](); h[i]=int(np.ravel(h[i])[0])
    elif f=='createShader': h[m[2]]=int(GL.glCreateShader(m[1]))
    elif f=='shaderSource': GL.glShaderSource(a[0],m[2])
    elif f=='getShaderParameter': reply(int(GL.glGetShaderiv(a[0],a[1])))
    elif f=='getProgramParameter': v=ctypes.c_int(); GL_2_0.glGetProgramiv(a[0],a[1],ctypes.byref(v)); reply(v.value)
    elif f in('getShaderInfoLog','getProgramInfoLog'): q=raw(f)(a[0]); reply(q.decode() if isinstance(q,bytes) else str(q))
    elif f in('getActiveUniform','getActiveAttrib'):
        n=ctypes.create_string_buffer(256); l=ctypes.c_int(); s=ctypes.c_int(); t=ctypes.c_uint(); getattr(GL_2_0,'gl'+f[0].upper()+f[1:])(a[0],a[1],256,ctypes.byref(l),ctypes.byref(s),ctypes.byref(t),n); reply({'name':n.value.decode(),'size':s.value,'type':t.value})
    elif f in('getUniformLocation','getAttribLocation'): reply(int(raw(f)(a[0],a[1])))
    elif f=='getUniformBlockIndex': reply(int(GL.glGetUniformBlockIndex(a[0],a[1])))
    elif f=='bindFramebuffer': GL.glBindFramebuffer(a[0],a[1] or fbo); 
    elif f=='drawBuffers': GL.glDrawBuffers(len(a[0]),[GL.GL_COLOR_ATTACHMENT0 if v==GL.GL_BACK else v for v in a[0]])
    elif f=='readBuffer': GL.glReadBuffer(GL.GL_COLOR_ATTACHMENT0 if a[0]==GL.GL_BACK else a[0])
    elif f=='bufferData': GL_1_5.glBufferData(a[0],a[1] if b is None else len(b),b,a[2])
    elif f=='bufferSubData': GL_1_5.glBufferSubData(a[0],a[1],len(b),b)
    elif f=='texImage2D': GL_1_0.glTexImage2D(*a,b)
    elif f=='texSubImage2D': GL_1_1.glTexSubImage2D(*a,b)
    elif f=='texImage3D': GL.glTexImage3D(*a,b)
    elif f=='texSubImage3D': GL.glTexSubImage3D(*a,b)
    elif f=='vertexAttribPointer': GL_2_0.glVertexAttribPointer(a[0],a[1],a[2],a[3],a[4],P(a[5]))
    elif f=='vertexAttribIPointer': GL_3_0.glVertexAttribIPointer(a[0],a[1],a[2],a[3],P(a[4]))
    elif f=='drawElements': GL_1_1.glDrawElements(a[0],a[1],a[2],P(a[3]))
    elif f=='drawElementsInstanced': GL.glDrawElementsInstanced(a[0],a[1],a[2],P(a[3]),a[4])
    elif f.startswith('uniformMatrix'): v=np.frombuffer(b,np.float32); n=int(f[13]); raw(f)(a[0],len(v)//(n*n),False,v)
    elif f.startswith('uniform') and f.endswith('v'):
        v=np.frombuffer(b,np.float32 if f.endswith('fv') else np.uint32 if f.endswith('uiv') else np.int32); raw(f)(a[0],len(v)//int(f[7]),v)
    elif f in('deleteBuffer','deleteTexture','deleteFramebuffer','deleteRenderbuffer','deleteVertexArray'): raw(f+'s')(1,[a[0]]); h.pop(m[1]['h'],None)
    elif f in('deleteShader','deleteProgram'): raw(f)(a[0]); h.pop(m[1]['h'],None)
    elif f=='pixelStorei':
        if a[0]<0x9000: GL.glPixelStorei(a[0],int(a[1]))
    elif f=='renderbufferStorageMultisample': GL.glRenderbufferStorageMultisample(*a)
    elif f=='invalidateFramebuffer': pass
    elif f=='checkFramebufferStatus': reply(int(GL.glCheckFramebufferStatus(a[0])))
    elif f=='clearBufferfv': GL.glClearBufferfv(a[0],a[1],np.frombuffer(b,np.float32))
    elif f=='bindAttribLocation': GL.glBindAttribLocation(*a)
    elif f=='getError': reply(int(GL.glGetError()))
    elif f=='SAVE':
        GL.glBindFramebuffer(GL.GL_READ_FRAMEBUFFER,fbo); GL.glReadBuffer(GL.GL_COLOR_ATTACHMENT0); GL.glPixelStorei(GL.GL_PACK_ALIGNMENT,1); GL.glBindBuffer(GL.GL_PIXEL_PACK_BUFFER,0)
        d=GL.glReadPixels(0,0,W,H,GL.GL_RGB,GL.GL_UNSIGNED_BYTE); Image.frombytes('RGB',(W,H),bytes(d)).transpose(Image.FLIP_TOP_BOTTOM).save(m[1],quality=92); reply(counts); counts={}
    elif f=='finish': GL.glFinish(); reply(1)
    elif f=='readPixels': 
        GL.glPixelStorei(GL.GL_PACK_ALIGNMENT,1); d=bytes(GL.glReadPixels(*a[:6])); reply(list(d[:65536]))
    else:
        try: raw(f)(*a)
        except ctypes.ArgumentError: raw(f)(*[int(v) if isinstance(v,float) else v for v in a])
    if CHECK: err((f,m[1:8] if f!='shaderSource' else ''))
