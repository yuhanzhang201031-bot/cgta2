"""Offline preview renderer for the airframe detail shader.

Runs the real GLSL (the DETAIL_GLSL text from src/detailChunk.js, unchanged)
through OpenGL (Mesa llvmpipe under Xvfb works). Lighting around it is a
simple sun + sky PBR, not the game's renderer.

usage: python3 render.py <export dir> <out dir> [id ...]
"""
import json, math, os, re, sys, time
import numpy as np
import moderngl
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = open(os.path.join(HERE, '..', 'src', 'detailChunk.js'), encoding='utf-8').read()
DETAIL = re.search(r'DETAIL_GLSL = /\* glsl \*/ `(.*?)`;', SRC, re.S).group(1)

VS = """#version 330
in vec3 in_pos; in vec3 in_nrm; in vec3 in_col; in vec4 in_skin;
uniform mat4 uVP;
uniform mat4 uLightVP;
out vec3 vPos; out vec3 vN; out vec3 vCol; out vec4 vAdSkin; out vec4 vLight;
void main(){ vPos = in_pos; vN = in_nrm; vCol = in_col; vAdSkin = in_skin;
  vLight = uLightVP * vec4(in_pos + normalize(in_nrm) * 0.05, 1.0);  // normal offset: no acne on thin fins
  gl_Position = uVP * vec4(in_pos, 1.0); }
"""
FS = """#version 330
in vec3 vPos; in vec3 vN; in vec3 vCol; in vec4 vAdSkin; in vec4 vLight;
uniform vec3 uEye; uniform vec3 uSun; uniform float uRough; uniform float uMetal;
uniform float uBasic; uniform float uDetail; uniform sampler2D uShadow;
out vec4 frag;
""" + DETAIL + """
float shadowAt(vec4 lp, float bias){
  vec3 p = lp.xyz / lp.w * 0.5 + 0.5;
  if (p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0) return 1.0;
  float s = 0.0; vec2 ts = 1.0 / vec2(textureSize(uShadow, 0));
  for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++)
    s += (p.z - bias > texture(uShadow, p.xy + vec2(i, j) * ts).r) ? 0.0 : 1.0;
  return s / 9.0;
}
vec3 sky(vec3 d){ float t = clamp(d.y * 0.5 + 0.5, 0.0, 1.0);
  return mix(vec3(0.20, 0.19, 0.17), vec3(0.55, 0.68, 0.86), smoothstep(0.35, 0.75, t)); }
void main(){
  vec3 base = vCol;
  if (uBasic > 0.5) { frag = vec4(pow(base, vec3(1.0/2.2)), 1.0); return; }
  vec3 N = normalize(vN);
  vec3 V = normalize(uEye - vPos);
  if (dot(N, V) < 0.0) N = -N;
  float rough = uRough, metal = uMetal;
  ADOut ad; ad.hg = 0.0; ad.gg = vec2(0.0); ad.hr = 0.0; ad.gr = vec2(0.0); ad.ao = 0.0; ad.tone = 1.0; ad.rivet = 0.0; ad.w = 0.0;
  if (uDetail > 0.5) {
    ad = adEval(vAdSkin, adUv(vAdSkin));
    base *= ad.tone * (1.0 - ad.ao);
    rough = clamp(rough * (1.0 + 0.25 * ad.ao) - 0.22 * ad.rivet, 0.04, 1.0);
    if (ad.w > 0.0) N = adPerturb(vPos, N, adUv(vAdSkin), ad.gg + ad.gr, 1.0);
  }
  vec3 L = normalize(uSun), H = normalize(L + V);
  float NdL = max(dot(N, L), 0.0), NdV = max(dot(N, V), 1e-3), NdH = max(dot(N, H), 0.0), VdH = max(dot(V, H), 0.0);
  float a = rough * rough, a2 = a * a;
  float D = a2 / (3.14159 * pow(NdH * NdH * (a2 - 1.0) + 1.0, 2.0));
  float k = (rough + 1.0) * (rough + 1.0) / 8.0;
  float G = NdL / (NdL * (1.0 - k) + k) * NdV / (NdV * (1.0 - k) + k);
  vec3 F0 = mix(vec3(0.04), base, metal);
  vec3 F = F0 + (1.0 - F0) * pow(1.0 - VdH, 5.0);
  vec3 spec = D * G * F / (4.0 * NdL * NdV + 1e-4);
  vec3 kd = (1.0 - F) * (1.0 - metal);
  // grazing faces (fins and wing edges almost edge-on to the sun) get shadow acne at this map resolution: fade the test out
  float sh = shadowAt(vLight, 10.0);  // shadow test off: its self-shadowing drew jagged bands on fins and wing tips (preview only, not in the game)
  vec3 sunC = vec3(3.1, 2.95, 2.75);
  vec3 col = (kd * base / 3.14159 + spec) * sunC * NdL * sh;
  vec3 Fv = F0 + (1.0 - F0) * pow(1.0 - NdV, 5.0) * (1.0 - rough);
  col += kd * base * mix(vec3(0.16, 0.15, 0.14), vec3(0.42, 0.50, 0.62), N.y * 0.5 + 0.5) * (1.0 - 0.6 * ad.ao);
  col += Fv * sky(reflect(-V, N)) * (1.0 - rough * 0.7) * 0.55;
  col = col * (2.51 * col + 0.03) / (col * (2.43 * col + 0.59) + 0.14);
  frag = vec4(pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2)), 1.0);
}
"""
SVS = """#version 330
in vec3 in_pos; uniform mat4 uLightVP; void main(){ gl_Position = uLightVP * vec4(in_pos, 1.0); }"""
SFS = """#version 330
void main(){}"""


def look_at(eye, tgt, up=(0, 1, 0)):
    eye, tgt, up = map(np.asarray, (eye, tgt, up))
    f = tgt - eye; f = f / np.linalg.norm(f)
    s = np.cross(f, up); s = s / np.linalg.norm(s)
    u = np.cross(s, f)
    m = np.eye(4); m[0, :3] = s; m[1, :3] = u; m[2, :3] = -f
    m[:3, 3] = -m[:3, :3] @ eye
    return m


def persp(fov, aspect, n, f):
    t = 1 / math.tan(math.radians(fov) / 2)
    m = np.zeros((4, 4)); m[0, 0] = t / aspect; m[1, 1] = t
    m[2, 2] = (f + n) / (n - f); m[2, 3] = 2 * f * n / (n - f); m[3, 2] = -1
    return m


def ortho(l, r, b, t, n, f):
    m = np.eye(4); m[0, 0] = 2 / (r - l); m[1, 1] = 2 / (t - b); m[2, 2] = -2 / (f - n)
    m[0, 3] = -(r + l) / (r - l); m[1, 3] = -(t + b) / (t - b); m[2, 3] = -(f + n) / (f - n)
    return m


class Renderer:
    def __init__(self, W=1600, H=1000, samples=4):
        self.ctx = moderngl.create_standalone_context()
        self.W, self.H = W, H
        self.prog = self.ctx.program(vertex_shader=VS, fragment_shader=FS)
        self.sprog = self.ctx.program(vertex_shader=SVS, fragment_shader=SFS)
        self.msfbo = self.ctx.framebuffer(self.ctx.renderbuffer((W, H), 4, samples=samples),
                                          self.ctx.depth_renderbuffer((W, H), samples=samples))
        self.fbo = self.ctx.framebuffer(self.ctx.renderbuffer((W, H), 4))
        self.shadow = self.ctx.depth_texture((4096, 4096))
        self.shadow.compare_func = ''
        self.sfbo = self.ctx.framebuffer(depth_attachment=self.shadow)

    def load(self, exp_dir, jid, meta):
        raw = np.fromfile(os.path.join(exp_dir, jid + '.bin'), dtype=np.float32)
        self.meshes = []
        for m in meta['meshes']:
            n, o = m['n'], m['offset'] // 4
            pos = raw[o:o + n * 3]; o += n * 3
            nrm = raw[o:o + n * 3]; o += n * 3
            col = raw[o:o + n * 3]; o += n * 3
            skn = raw[o:o + n * 4]
            data = np.hstack([pos.reshape(-1, 3), nrm.reshape(-1, 3), col.reshape(-1, 3), skn.reshape(-1, 4)]).astype('f4')
            vbo = self.ctx.buffer(data.tobytes())
            vao = self.ctx.vertex_array(self.prog, [(vbo, '3f 3f 3f 4f', 'in_pos', 'in_nrm', 'in_col', 'in_skin')])
            svao = self.ctx.vertex_array(self.sprog, [(vbo, '3f 36x', 'in_pos')])
            self.meshes.append((m, vao, svao, vbo))
        if meta['box'][0][0] is None:  # NaN in some builder output: recompute, ignoring NaN
            allp = np.vstack([raw[m['offset'] // 4: m['offset'] // 4 + m['n'] * 3].reshape(-1, 3) for m in meta['meshes']])
            meta['box'] = [np.nanmin(allp, 0).tolist(), np.nanmax(allp, 0).tolist()]
        self.meta = meta

    def set_uniforms(self, P, U):
        p = self.prog
        vals = {'uAD0': (P['framePitch'], P['stringerPitch'], P['seed'], P['strength']),
                'uAD1': (P['ribPitch'], P['rivetPitch'], P['rivetRadius'], P['seamHalfWidth']),
                'uAD2': (*P['hatch'], P['grime']), **U}
        for k, v in vals.items():
            if k in p: p[k].value = v
        if 'uADSeam' in p: p['uADSeam'].write(np.array(P['seams'], dtype='f4').tobytes())

    def render(self, eye, tgt, fov=35, detail=True, sun=(0.45, 0.8, 0.35), near=0.05, far=200):
        ctx = self.ctx
        sun = np.asarray(sun, float); sun /= np.linalg.norm(sun)
        lo, hi = np.array(self.meta['box'][0]), np.array(self.meta['box'][1])
        c = (lo + hi) / 2; R = np.linalg.norm(hi - lo) / 2 + 1
        lv = look_at(c + sun * R * 2, c, (0, 0, 1) if abs(sun[1]) > .99 else (0, 1, 0))
        lp = ortho(-R, R, -R, R, 0.1, R * 4)
        LVP = (lp @ lv).astype('f4')
        # shadow pass
        self.sfbo.use(); ctx.enable(moderngl.DEPTH_TEST); ctx.disable(moderngl.CULL_FACE)
        self.sfbo.clear(depth=1.0)
        self.sprog['uLightVP'].write(LVP.T.tobytes())
        for m, vao, svao, _ in self.meshes:
            if m['basic']: continue
            svao.render()
        # main pass
        self.msfbo.use(); self.msfbo.clear(0.80, 0.84, 0.88, 1.0)
        VP = (persp(fov, self.W / self.H, near, far) @ look_at(eye, tgt)).astype('f4')
        self.prog['uVP'].write(VP.T.tobytes()); self.prog['uLightVP'].write(LVP.T.tobytes())
        self.prog['uEye'].value = tuple(map(float, eye)); self.prog['uSun'].value = tuple(map(float, sun))
        self.shadow.use(0); self.prog['uShadow'].value = 0
        ctx.finish(); t0 = time.time()
        for m, vao, _, _ in self.meshes:
            self.prog['uRough'].value = m['rough']; self.prog['uMetal'].value = m['metal']
            self.prog['uBasic'].value = 1.0 if m['basic'] else 0.0
            self.prog['uDetail'].value = 1.0 if (detail and m['detail']) else 0.0
            vao.render()
        ctx.finish(); dt = time.time() - t0
        ctx.copy_framebuffer(self.fbo, self.msfbo)
        img = Image.frombytes('RGBA', (self.W, self.H), self.fbo.read(components=4)).transpose(Image.FLIP_TOP_BOTTOM)
        return img.convert('RGB'), dt


FONT = None
def font(sz):
    for f in ['/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc', '/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc',
              '/usr/share/fonts/truetype/droid/DroidSansFallbackFull.ttf']:
        if os.path.exists(f): return ImageFont.truetype(f, sz)
    return ImageFont.load_default()


def label(img, text, sz=28):
    d = ImageDraw.Draw(img); f = font(sz)
    d.rectangle([0, 0, img.width, sz + 16], fill=(20, 24, 28))
    d.text((12, 6), text, fill=(235, 235, 235), font=f)
    return img


def views(meta):
    """camera list: (name, caption, eye, target, fov)"""
    s = meta['spec']; L = s['L']; zN = L / 2
    lo, hi = np.array(meta['box'][0]), np.array(meta['box'][1])
    span = hi[0] - lo[0]
    w = (s.get('wings') or [{}])[0]
    cz1 = zN - (s.get('canopy', {}).get('zf1', L * .35))
    fwd = zN - L * 0.26
    wing_le = zN - (w.get('le0', L * .45)) if not w.get('swing') else zN - L * .45
    wx = (w.get('x0', 1) + w.get('x1', 4)) * .5 if not w.get('swing') else w.get('x1', 5) * .4
    wy = (w.get('y0', 0) + w.get('y1', 0)) * .5
    wc = w.get('c0', 3) * .5
    body_top = max(r['t'] + r.get('y', 0) for r in s['body'])
    return [
        ('hero', '全机 · 远看（细节按像素大小自动淡出）', (span * .9 + 6, L * .32 + 3, zN + L * .35), (0, 0, 0), 32),
        ('side', '机身侧面 · 约 4 米', (5.0, 0.6, fwd - 1.0), (0, 0.1, fwd - 1.6), 40),
        ('spine', '座舱后机背和翼根 · 约 3 米', (wx * .4 + 1.2, body_top + 2.8, cz1 - 1.0), (wx * .35, 0, cz1 - 3.2), 45),
        ('wingtop', '机翼上表面 · 约 2.5 米', (wx + .6, wy + 2.4, wing_le - wc + 1.4), (wx, wy, wing_le - wc), 50),
        ('belly', '机翼下表面口盖 · 约 2.5 米', (wx + .4, wy - 2.3, wing_le - wc + 1.2), (wx, wy, wing_le - wc), 50),
        ('macro', '近距特写 · 约 0.8 米（铆钉和口盖螺钉）', (1.45, 0.45, fwd - 0.7), (0.4, 0.15, fwd - 1.1), 40),
    ]


def main():
    exp, out = sys.argv[1], sys.argv[2]
    ids = sys.argv[3:]
    os.makedirs(out, exist_ok=True)
    idx = json.load(open(os.path.join(exp, 'index.json')))
    R = Renderer()
    timing = {}
    for jid, meta in idx.items():
        if ids and jid not in ids: continue
        R.load(exp, jid, meta)
        meta = R.meta
        R.set_uniforms(meta['detail']['params'], {})
        tj = {}
        for name, cap, eye, tgt, fov in views(meta):
            on, t_on = R.render(eye, tgt, fov, True)
            off, t_off = R.render(eye, tgt, fov, False)
            # second run for steadier timing
            _, t_on2 = R.render(eye, tgt, fov, True); _, t_off2 = R.render(eye, tgt, fov, False)
            tj[name] = {'on_ms': round(min(t_on, t_on2) * 1000, 1), 'off_ms': round(min(t_off, t_off2) * 1000, 1)}
            on.save(os.path.join(out, f'{jid}-{name}.png'))
            if name in ('side', 'macro', 'belly'):
                w2 = R.W // 2
                pair = Image.new('RGB', (R.W, R.H // 2 + 50), (20, 24, 28))
                pair.paste(off.resize((w2, R.H // 2)), (0, 50)); pair.paste(on.resize((w2, R.H // 2)), (w2, 50))
                d = ImageDraw.Draw(pair); f = font(26)
                d.text((12, 10), '原来（无细节）', fill=(230, 230, 230), font=f)
                d.text((w2 + 12, 10), '加铆钉、接缝、口盖后', fill=(230, 230, 230), font=f)
                pair.save(os.path.join(out, f'{jid}-{name}-compare.png'))
        timing[jid] = tj
        print(jid, json.dumps(tj), flush=True)
    json.dump(timing, open(os.path.join(out, 'timing.json'), 'w'), indent=1)


if __name__ == '__main__':
    main()
