import numpy as np,moderngl,math
from PIL import Image
def visible(tris,opaque_tex,res=1100,eyes=None,far=6.):
    """tris: list of (P Nx3x3, U, tex, trans) arrays. Returns per-part boolean of triangles seen from the head positions."""
    ctx=moderngl.create_standalone_context();pr=ctx.program(vertex_shader="""#version 330
in vec3 p;in vec2 t;uniform mat4 m;uniform int base;flat out int id;out vec2 vt;void main(){gl_Position=m*vec4(p,1);id=base+gl_VertexID/3;vt=t;}""",
    fragment_shader="""#version 330
flat in int id;in vec2 vt;uniform sampler2D tex;uniform bool has;out int o;void main(){if(has&&texture(tex,vt).a<.35)discard;o=id+1;}""")
    col=ctx.texture((res,res),1,dtype='i4');fb=ctx.framebuffer([col],ctx.depth_renderbuffer((res,res)));parts=[];base=0;tx={}
    for P,U,t,tr in tris:
        a=np.concatenate([P.reshape(-1,3),U.reshape(-1,2)],1).astype('f4');v=ctx.vertex_array(pr,[(ctx.buffer(a.tobytes()),'3f 2f','p','t')])
        if t and t not in tx:
            im=Image.open(t).convert('RGBA');im.thumbnail((512,512));im=im.transpose(Image.FLIP_TOP_BOTTOM)
            tx[t]=ctx.texture(im.size,4,im.tobytes()) if np.asarray(im)[...,3].min()<90 else None
        parts.append((v,base,tx.get(t) if t else None,tr));base+=len(P)
    seen=np.zeros(base+1,bool);ctx.enable(moderngl.DEPTH_TEST);fb.use();ctx.viewport=(0,0,res,res)
    eyes=eyes if eyes is not None else [(0,.038,0),(.05,.03,.05),(-.05,.03,.05),(0,.09,.08),(0,-.03,.03),(.09,.05,-.02),(-.09,.05,-.02)]
    dirs=[((0,0,1),(0,1,0)),((1,0,0),(0,1,0)),((-1,0,0),(0,1,0)),((0,1,0),(0,0,-1)),((0,-1,0),(0,0,1)),((.7,0,-.7),(0,1,0)),((-.7,0,-.7),(0,1,0))]
    n,f=.03,far;pj=np.array([[1,0,0,0],[0,1,0,0],[0,0,(f+n)/(n-f),2*f*n/(n-f)],[0,0,-1,0]])
    for glass in (False,True):
     for e in eyes:
        for d,u in dirs:
            d=np.array(d,float);d/=np.linalg.norm(d);r=np.cross(d,u);r/=np.linalg.norm(r);w=np.cross(r,d);V=np.eye(4);V[0,:3],V[1,:3],V[2,:3]=r,w,-d;V[:3,3]=-V[:3,:3]@np.array(e)
            pr['m'].write((pj@V).T.astype('f4').tobytes());fb.clear();col.write(np.zeros((res,res),'i4').tobytes());fb.clear(depth=1.)
            for v,b,t,tr in parts:
                if tr and not glass:continue
                pr['base'].value=b;pr['has'].value=t is not None
                if t is not None:t.use(0)
                v.render()
            ids=np.frombuffer(col.read(),'i4');seen[ids]=True
    out=[];k=1
    for P,_,_,_ in tris:out.append(seen[k:k+len(P)].copy());k+=len(P)
    return out
