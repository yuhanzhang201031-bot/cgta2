# usage: python3 render.py <outdir-with-bins> <id> <view> <png> [w h] [zoom cx cy cz]
import sys, json, numpy as np, moderngl
from PIL import Image
def look(eye, tgt, up=(0,1,0)):
    f=np.array(tgt,float)-eye; f/=np.linalg.norm(f); s=np.cross(f,up); s/=np.linalg.norm(s); u=np.cross(s,f)
    M=np.eye(4); M[0,:3]=s; M[1,:3]=u; M[2,:3]=-f; M[:3,3]=-M[:3,:3]@eye; return M
def persp(fov,a,n,f):
    t=1/np.tan(np.radians(fov)/2); M=np.zeros((4,4)); M[0,0]=t/a; M[1,1]=t; M[2,2]=(f+n)/(n-f); M[2,3]=2*f*n/(n-f); M[3,2]=-1; return M
_ctx=None
def ctx():
    global _ctx
    if _ctx is None:
        try: _ctx=moderngl.create_standalone_context(backend='egl')
        except Exception: _ctx=moderngl.create_standalone_context()
    return _ctx
VS='''#version 330
uniform mat4 mvp; in vec3 p; in vec3 n; in vec3 c; out vec3 vn; out vec3 vc; out vec3 wp;
void main(){ gl_Position=mvp*vec4(p,1); vn=n; vc=c; wp=p; }'''
FS='''#version 330
uniform vec3 eye; in vec3 vn; in vec3 vc; in vec3 wp; out vec4 o;
void main(){ vec3 N=normalize(vn); vec3 V=normalize(eye-wp); if(dot(N,V)<0.) N=-N;
 vec3 L=normalize(vec3(.45,.8,.35)); float d=max(dot(N,L),0.); float sky=.5+.5*N.y;
 vec3 H=normalize(L+V); float sp=pow(max(dot(N,H),0.),40.)*.25;
 vec3 col=pow(vc,vec3(1.0))*(0.32*sky+0.15+0.85*d)+sp; col=col/(1.+col*0.15); o=vec4(pow(col,vec3(1./2.2)),1); }'''
def load(dir,id):
    b=np.fromfile(f'{dir}/{id}.bin',dtype=np.float32); n=len(b)//9; return b[:3*n].reshape(-1,3),b[3*n:6*n].reshape(-1,3),b[6*n:].reshape(-1,3)
def render(dir,id,eye,tgt,w=900,h=560,fov=30,png=None,bg=(0.83,0.86,0.89)):
    P,N,C=load(dir,id); c=ctx()
    prog=c.program(vertex_shader=VS,fragment_shader=FS)
    vbo=c.buffer(np.hstack([P,N,C]).astype('f4').tobytes())
    vao=c.vertex_array(prog,[(vbo,'3f 3f 3f','p','n','c')])
    S=3; fbo=c.framebuffer(color_attachments=[c.texture((w*S,h*S),4)],depth_attachment=c.depth_renderbuffer((w*S,h*S)))
    fbo.use(); c.enable(moderngl.DEPTH_TEST); c.clear(*bg,1.0)
    eye=np.array(eye,float); dist=np.linalg.norm(eye-np.array(tgt)); fwd=(np.array(tgt)-eye)/dist; up=(0,0,1) if abs(fwd[1])>0.95 else (0,1,0); M=persp(fov,w/h,max(dist/200,0.02),dist*10)@look(eye,tgt,up)
    prog['mvp'].write(M.T.astype('f4').tobytes()); prog['eye'].value=tuple(eye)
    vao.render()
    img=Image.frombytes('RGBA',(w*S,h*S),fbo.read(components=4)).transpose(Image.FLIP_TOP_BOTTOM).convert('RGB').resize((w,h),Image.LANCZOS)
    vbo.release(); vao.release(); fbo.release(); prog.release()
    if png: img.save(png)
    return img
def autoview(dir,id,view,w=900,h=560,zoom=1.0,center=None):
    s=json.load(open(f'{dir}/summary.json'))[id]; mn=np.array(s['box'][0]); mx=np.array(s['box'][1])
    ctr=(mn+mx)/2 if center is None else np.array(center); r=np.linalg.norm(mx-mn)/2/zoom
    dirs={'front34':(1,.45,1.25),'rear34':(-1,.5,-1.2),'side':(1,0.02,0),'top':(0.001,1,0.0005),'front':(0,.12,1),'low34':(1,-.25,1),'rear':(0,.15,-1)}
    d=np.array(dirs[view],float); d/=np.linalg.norm(d); eye=ctr+d*r*2.25
    return render(dir,id,eye,ctr,w,h,30)
if __name__=='__main__':
    a=sys.argv; autoview(a[1],a[2],a[3]).save(a[4])
