"""Real OpenGL rasteriser (Mesa llvmpipe via moderngl) for cockpit previews.
Draws meshes in a given world frame with textures, depth, Blinn-Phong light,
alpha blending and additive layers. Preview tool only, not shipped."""
import math, numpy as np, moderngl
from PIL import Image

VS = """#version 330
in vec3 p; in vec3 n; in vec2 t; in vec3 k;
uniform mat4 mvp; out vec3 vn; out vec2 vt; out vec3 vp; out vec3 vk;
void main(){ vn=n; vt=t; vp=p; vk=k; gl_Position=mvp*vec4(p,1.0); }"""
FS = """#version 330
in vec3 vn; in vec2 vt; in vec3 vp; in vec3 vk;
uniform sampler2D tex; uniform bool useTex; uniform vec3 col; uniform vec3 emis; uniform float spec; uniform float shi;
uniform float alpha; uniform vec3 eye; uniform vec3 L; uniform vec3 up; uniform bool unlit; uniform bool flipV; uniform bool emisTex; uniform float envr;
out vec4 o;
void main(){
  vec2 uv = flipV ? vec2(vt.x, 1.0-vt.y) : vt;
  vec4 base = useTex ? texture(tex, uv) : vec4(1.0);
  base.rgb *= col*vk;
  if(unlit){ o=vec4(base.rgb, base.a*alpha); return; }
  vec3 N = normalize(vn); vec3 V = normalize(eye-vp);
  if(dot(N,V)<0.0) N=-N;
  float hemi = 0.5+0.5*dot(N,up);
  float d = max(dot(N,L),0.0);
  vec3 H = normalize(L+V); float s = pow(max(dot(N,H),0.0), max(shi,1.0))*spec;
  vec3 c = base.rgb*(0.40+0.32*hemi + 0.70*d) + vec3(s) + (emisTex? emis*base.rgb : emis);
  float a = base.a*alpha;
  if(envr>0.0){ vec3 R=reflect(-V,N); float fr=0.04+0.96*pow(1.0-max(dot(N,V),0.0),5.0); fr=mix(fr,1.0,0.0)*envr;
    vec3 sky=mix(vec3(.40,.38,.33),mix(vec3(.80,.87,.94),vec3(.42,.58,.80),clamp(dot(R,up),0.0,1.0)),smoothstep(-.1,.08,dot(R,up)));
    c = c*(1.0-fr)+sky*fr*1.2; a = clamp(a+fr*0.9,0.0,1.0); }
  o = vec4(c, a);
  if(o.a<0.03) discard;
}"""

class GL:
    def __init__(s, w, h, samples=4):
        s.ctx = moderngl.create_standalone_context()
        s.w, s.h = w, h
        s.prog = s.ctx.program(vertex_shader=VS, fragment_shader=FS)
        s.fbo = s.ctx.framebuffer(color_attachments=[s.ctx.renderbuffer((w, h), samples=samples)], depth_attachment=s.ctx.depth_renderbuffer((w, h), samples=samples))
        s.out = s.ctx.framebuffer(color_attachments=[s.ctx.renderbuffer((w, h))])
        s.texcache = {}

    def tex(s, key, img=None):
        if key in s.texcache: return s.texcache[key]
        if img is None:
            img = Image.open(key)
        img = img.convert('RGBA')
        t = s.ctx.texture(img.size, 4, img.tobytes()); t.build_mipmaps(); t.filter = (moderngl.LINEAR_MIPMAP_LINEAR, moderngl.LINEAR); t.anisotropy = 8
        s.texcache[key] = t; return t

    def render(s, items, eye, fwd, up, fov_deg, sky=((.42, .58, .78), (.78, .86, .92)), ground=(.45, .48, .40), light=(-.3, .5, .8), horizon_pitch=0.0):
        """items: list of dict(pos (n,3), nrm, uv, tex(key or PIL or None), col, emis, spec, shi, alpha, unlit, additive, flipV)."""
        ctx = s.ctx; s.fbo.use(); ctx.viewport = (0, 0, s.w, s.h)
        eye = np.array(eye, 'f8'); f = np.array(fwd, 'f8'); f /= np.linalg.norm(f); u = np.array(up, 'f8')
        r = np.cross(f, u); r /= np.linalg.norm(r); u = np.cross(r, f)
        view = np.eye(4); view[0, :3], view[1, :3], view[2, :3] = r, u, -f; view[:3, 3] = -view[:3, :3] @ eye
        a = s.w / s.h; n, fa = .02, 200.; t = 1 / math.tan(math.radians(fov_deg) / 2)
        proj = np.array([[t / a, 0, 0, 0], [0, t, 0, 0], [0, 0, (fa + n) / (n - fa), 2 * fa * n / (n - fa)], [0, 0, -1, 0]])
        mvp = (proj @ view).astype('f4')
        # background: sky/ground split at the horizon
        ctx.clear(*sky[1], 1.0); ctx.disable(moderngl.DEPTH_TEST)
        hy = math.tan(math.radians(horizon_pitch)) * t   # NDC y of the horizon (positive pitch = nose up -> horizon lower)
        quad = lambda y0, y1, c0, c1: np.array([[-1, y0, *c0], [1, y0, *c0], [1, y1, *c1], [-1, y0, *c0], [1, y1, *c1], [-1, y1, *c1]], 'f4')
        bgp = s.ctx.program(vertex_shader="#version 330\nin vec2 p; in vec3 c; out vec3 vc; void main(){vc=c; gl_Position=vec4(p,0.999,1);}",
                            fragment_shader="#version 330\nin vec3 vc; out vec4 o; void main(){o=vec4(vc,1);}")
        data = np.concatenate([quad(-hy, 1, sky[1], sky[0]), quad(-1, -hy, ground, ground)])
        vb = ctx.buffer(data.tobytes()); ctx.vertex_array(bgp, [(vb, '2f 3f', 'p', 'c')]).render(); vb.release()
        ctx.enable(moderngl.DEPTH_TEST)
        pr = s.prog; pr['mvp'].write(mvp.T.copy().tobytes()); pr['eye'].value = tuple(eye); L = np.array(light); L /= np.linalg.norm(L)
        pr['L'].value = tuple(L); pr['up'].value = tuple(float(x) for x in u)
        def draw(it):
            P = np.asarray(it['pos'], 'f4'); N = np.asarray(it.get('nrm', np.zeros_like(P)), 'f4'); U = np.asarray(it.get('uv', np.zeros((len(P), 2))), 'f4')
            if len(P) == 0: return
            K = np.asarray(it['colv'], 'f4') if it.get('colv') is not None else np.ones_like(P)
            buf = ctx.buffer(np.hstack([P, N, U, K]).astype('f4').tobytes())
            vao = ctx.vertex_array(pr, [(buf, '3f 3f 2f 3f', 'p', 'n', 't', 'k')])
            tx = it.get('tex')
            if tx is not None:
                t_ = s.tex(tx if isinstance(tx, str) else id(tx), None if isinstance(tx, str) else tx); t_.use(0); pr['tex'].value = 0; pr['useTex'].value = True
            else: pr['useTex'].value = False
            pr['col'].value = tuple(it.get('col', (1, 1, 1))); pr['emis'].value = tuple(it.get('emis', (0, 0, 0)))
            pr['spec'].value = float(it.get('spec', .2)); pr['shi'].value = float(it.get('shi', 30)); pr['alpha'].value = float(it.get('alpha', 1))
            pr['unlit'].value = bool(it.get('unlit', False)); pr['emisTex'].value = bool(it.get('emisTex', False)); pr['envr'].value = float(it.get('envr', 0)); pr['flipV'].value = bool(it.get('flipV', False))
            c=it.get('cull')
            if c: ctx.enable(moderngl.CULL_FACE); ctx.cull_face='front' if c=='front' else 'back'
            else: ctx.disable(moderngl.CULL_FACE)
            vao.render(); vao.release(); buf.release()
        isop = lambda i: i.get('alpha', 1) >= 1 and not i.get('additive') and not i.get('blend')
        opaque = [i for i in items if isop(i)]
        trans = [i for i in items if not isop(i)]
        ctx.disable(moderngl.BLEND); ctx.disable(moderngl.CULL_FACE)
        for it in opaque: draw(it)
        ctx.enable(moderngl.BLEND)
        trans.sort(key=lambda i: -float(np.linalg.norm(np.asarray(i['pos']).mean(0) - eye)) if len(i['pos']) else 0)
        s.fbo.depth_mask = False
        for it in trans:
            ctx.blend_func = (moderngl.SRC_ALPHA, moderngl.ONE) if it.get('additive') else (moderngl.SRC_ALPHA, moderngl.ONE_MINUS_SRC_ALPHA)
            draw(it)
        s.fbo.depth_mask = True
        ctx.copy_framebuffer(s.out, s.fbo)
        img = Image.frombytes('RGB', (s.w, s.h), s.out.read(components=3)).transpose(Image.FLIP_TOP_BOTTOM)
        return img
