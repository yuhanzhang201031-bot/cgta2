"""Convert a FlightGear cockpit (AC3D + model XML) into Steel Horizon's compact
cockpit bundle: one texture atlas (WebP) + one TypeScript data module holding
quantised, indexed geometry and the needle animations re-expressed in the game's
seat frame. Reads the downloaded files as data only; runs nothing from them.

Usage: python3 -I fg_export.py <config.json>
"""
import sys, os, math, json, base64, struct, re
import xml.etree.ElementTree as ET
import numpy as np
from PIL import Image
sys.path.insert(0, '/home/user/w2/tools')
from fgmodel import parse_ac, AC2FG, T, rot_axis, offsets_matrix
from sgi import open_any

cfg = json.load(open(sys.argv[1]))
ROOT = cfg['root']                     # repo checkout
EYE = np.array(cfg['eye'])             # FG body-frame eye point (x aft, y right, z up)
SKIP_MODELS = cfg.get('skipModels', ['Pilot'])
DROP_TEX = set(cfg.get('dropTextures', []))
DROP_OBJ = [re.compile(p) for p in cfg.get('dropObjects', [])]
DECIMATE = cfg.get('decimate', 0.5)
ROLL_TEX = cfg.get('rollTextures', {})  # tex -> u shift (0.5 = half width)

# ---------------------------------------------------------------- loader with animation records
def anim_desc(a):
    t = (a.findtext('type') or '').strip()
    prop = (a.findtext('property') or '').strip().lstrip('/')
    if t not in ('rotate', 'translate', 'textranslate') or not prop: return None
    if prop.startswith(('instrumentation/radar/ai', 'ai/', 'sim/', 'instrumentation/radar[0]/lock')): return 'drop'
    if a.find('condition') is not None: return None
    d = dict(t={'rotate': 'r', 'translate': 't', 'textranslate': 'x'}[t], p=prop)
    ip = a.find('interpolation')
    if ip is not None:
        d['tab'] = [[float(e.findtext('ind')), float(e.findtext('dep'))] for e in ip.findall('entry')]
    else:
        g = lambda k, dv: float((a.findtext(k) or str(dv)).strip() or dv)
        d['f'] = g('factor', 1.0)
        d['o'] = g('offset-deg', 0.0) if t == 'rotate' else g('offset-m', 0.0) if t == 'translate' else g('offset', 0.0)
        for k, kk in (('min-deg', 'min'), ('max-deg', 'max'), ('min-m', 'min'), ('max-m', 'max'), ('min', 'min'), ('max', 'max')):
            if a.findtext(k) is not None: d[kk] = float(a.findtext(k))
        if t == 'textranslate':
            if a.findtext('step') is not None: d['step'] = float(a.findtext('step'))
            if a.findtext('scroll') is not None: d['scroll'] = float(a.findtext('scroll'))
            if a.findtext('bias') is not None: d['bias'] = float(a.findtext('bias'))
    ax = a.find('axis'); cen = a.find('center')
    if ax is not None and ax.find('x1-m') is not None:
        p1 = np.array([float(ax.findtext(k) or 0) for k in ('x1-m', 'y1-m', 'z1-m')]); p2 = np.array([float(ax.findtext(k) or 0) for k in ('x2-m', 'y2-m', 'z2-m')])
        axis, c = p2 - p1, p1
    else:
        axis = np.array([float(ax.findtext(k) or 0) for k in ('x', 'y', 'z')]) if ax is not None else np.array([0, 0, 1.])
        c = np.array([float(cen.findtext(k) or 0) for k in ('x-m', 'y-m', 'z-m')]) if cen is not None else np.zeros(3)
    d['a'] = axis; d['c'] = c
    return d

class M:
    pass

def ac_meshes(path, X, anim_for, hidden):
    mats, root = parse_ac(path)
    base = os.path.dirname(path); out = []
    def walk(o, parent, pops, hid):
        local = parent @ T(o['loc']) @ np.block([[o['rot'], np.zeros((3, 1))], [np.zeros((1, 3)), np.ones((1, 1))]])
        ops = pops + anim_for(o['name'])
        h = hid or o['name'] in hidden or any(r.search(o['name']) for r in DROP_OBJ)
        if len(o['surfs']) and not h:
            V = o['verts']; groups = {}
            for flags, mi, refs in o['surfs']:
                if flags & 0xF: continue
                if len(refs) < 3: continue
                groups.setdefault(mi, []).append((flags, refs))
            Mx = X @ AC2FG @ local
            for mi, polys in groups.items():
                P, U, F = [], [], []
                for flags, refs in polys:
                    for j in range(1, len(refs) - 1):
                        for r in (refs[0], refs[j], refs[j + 1]):
                            P.append(V[r[0]]); U.append((r[1] * o['texrep'][0] + o['texoff'][0], r[2] * o['texrep'][1] + o['texoff'][1]))
                        F.append(bool(flags & 0x20))
                P = np.array(P); P = (np.c_[P, np.ones(len(P))] @ Mx.T)[:, :3]
                m = mats[mi] if mi < len(mats) else dict(rgb=[.7]*3, emis=[0]*3, trans=0)
                tex = None
                if o['tex']:
                    t = os.path.normpath(os.path.join(base, o['tex']))
                    tex = t if os.path.exists(t) else None
                if tex and os.path.basename(tex) in DROP_TEX: continue
                mm = M(); mm.name = o['name']; mm.pos = P; mm.uv = np.array(U); mm.tex = tex; mm.rgb = m['rgb']; mm.emis = m.get('emis', [0, 0, 0])
                mm.trans = m.get('trans', 0); mm.two = F; mm.crease = o['crease']
                # animation ops: model-space centre/axis mapped through X (rigid) into FG body frame
                mm.ops = []
                for d in ops:
                    if d == 'drop': mm.ops = None; break
                    e = dict(d); e['c'] = (X @ np.r_[d['c'], 1])[:3]; e['a'] = X[:3, :3] @ d['a']; mm.ops.append(e)
                if mm.ops is None: continue
                out.append(mm)
        for k in o['kids']: walk(k, local, ops, h)
    walk(root, np.eye(4), [], False)
    return out

def load_model(xml_path, X=np.eye(4), depth=0):
    if xml_path.endswith('.ac'): return ac_meshes(xml_path, X, lambda n: [], set())
    tree = ET.parse(xml_path).getroot(); base = os.path.dirname(xml_path); out = []
    anims = {}; hidden = set()
    for a in tree.findall('animation'):
        t = (a.findtext('type') or '').strip()
        names = [(on.text or '').strip() for on in a.findall('object-name')]
        if t == 'select':
            # conditional overlays (warning texts, lit lamps, hot-spot frames): leave them out
            hidden.update(names); continue
        d = anim_desc(a)
        if d is None: continue
        for n in names: anims.setdefault(n, []).append(d)
    acp = tree.findtext('path')
    if acp:
        p = os.path.join(base, acp.strip())
        if os.path.exists(p): out += ac_meshes(p, X, lambda n: anims.get(n, []), hidden)
    for m in tree.findall('model'):
        nm = (m.findtext('name') or '')
        if any(s in nm for s in SKIP_MODELS): continue
        p = (m.findtext('path') or '').strip()
        p = os.path.join(ROOT, p.split('/', 2)[2]) if p.startswith('Aircraft/') else os.path.join(base, p)
        if not os.path.exists(p) or depth > 6: continue
        out += load_model(p, X @ offsets_matrix(m.find('offsets')), depth + 1)
    return out

meshes = load_model(os.path.join(ROOT, cfg['model']))
print('meshes', len(meshes), 'tris', sum(len(m.pos) for m in meshes) // 3)

# ---------------------------------------------------------------- redraw faces in the aircraft's language/units
REPL = {}
if cfg.get('faces'):
    import fg_faces as FF
    for tex, spec in FF.designs().items():
        fm = [m for m in meshes if m.tex and os.path.basename(m.tex) == tex and not m.ops]
        if not fm: print('face missing', tex); continue
        cen = np.concatenate([m.pos for m in fm]).mean(0)
        face = None; img0 = open_any([m.tex for m in fm][0])
        for nname, prop, conv, thfn in spec['needles']:
            def opof(m): return next((o for o in m.ops if o['p'] == prop and o['t'] == 'r'), None) if m.ops else None
            cands = [m for m in meshes if m.name == nname and opof(m) is not None]
            if not cands: print('needle missing', tex, nname); continue
            nd = min(cands, key=lambda m: np.linalg.norm(opof(m)['c'] - cen))
            if np.linalg.norm(opof(nd)['c'] - cen) > .06: print('needle far', tex, nname); continue
            op = opof(nd)
            # the needle can be split over several meshes (one per material): calibrate on all of them together
            grp = [m for m in cands if np.linalg.norm(opof(m)['c'] - op['c']) < .005]
            class _N: pass
            nall = _N(); nall.pos = np.concatenate([m.pos for m in grp])
            cuv, p0, sg, ruv = FF.calibrate(fm, nall, op); nd = nall
            ps = np.linspace(spec['prange'][0], spec['prange'][1], 64)
            th = np.array([thfn(conv(p)) for p in ps]); fa = sg * (th - 90 - p0)
            fa = fa - 360 * round(fa[0] / 360)
            if cfg.get('debugFaces'):
                for k in (0, 32, 63):
                    print('  chk', tex, nname, round(float(ps[k]), 2), 'want', round(float(th[k]) % 360, 1), 'got', round((FF.calibrate_psi(fm, nd, op, float(fa[k])) + 90) % 360, 1), 'p0', round(p0, 1), 's', sg)
            tab = [[round(float(p), 4), round(float(a), 3)] for p, a in zip(ps, fa)]
            for m in meshes:   # every mesh driven by this op (child objects inherit it under other names)
                o = opof(m)
                if o is not None and np.linalg.norm(o['c'] - op['c']) < .005 and np.allclose(np.abs(o['a'] / np.linalg.norm(o['a'])), np.abs(op['a'] / np.linalg.norm(op['a'])), atol=1e-3):
                    for k in ('f', 'o', 'min', 'max'): o.pop(k, None)
                    o['tab'] = tab
            if face is None:
                # dial radius from the face disc itself (its texture-space extent around the needle axis)
                fuv = np.concatenate([m.uv for m in fm]); lo2, hi2 = fuv.min(0), fuv.max(0)
                rface = min(cuv[0] - lo2[0], hi2[0] - cuv[0], cuv[1] - lo2[1], hi2[1] - cuv[1])
                if not (.15 < rface < .6): rface = max(.2, min(.48, ruv / .9))
                face = FF.Face(512); face.setup(cuv, rface * .9); face.disc(); spec['paint'](face)
        if face is not None:
            REPL[tex] = face.out(img0.size[0])
            print('face', tex, 'ok')
    for tex, boxes in FF.STATIC.items():
        t = next((m.tex for m in meshes if m.tex and os.path.basename(m.tex) == tex), None)
        if t: REPL[tex] = FF.relabel(open_any(t), boxes)
    for tex, letters in FF.CARDS.items():
        t = next((m.tex for m in meshes if m.tex and os.path.basename(m.tex) == tex), None)
        if t: REPL[tex] = FF.card(open_any(t), letters)

# ---------------------------------------------------------------- seat frame
# seat: +x pilot's left, +y up, +z forward; eye = seat + (0, .038, 0)
R = np.array([[0, -1, 0], [0, 0, 1], [-1, 0, 0.]])
def to_seat(p): return (p - EYE) @ R.T + np.array([0, .038, 0])
def dir_seat(a): return a @ R.T

# ---------------------------------------------------------------- texture atlas
texs = sorted({m.tex for m in meshes if m.tex})
main = cfg.get('mainTexture')
ATW, ATH = 2048, 2048
tiles = {}
atlas = Image.new('RGBA', (ATW, ATH), (255, 255, 255, 255))
slot = 0; TS = 256; PAD = 3
def put(img, x, y, w, h):
    im = img.resize((w - 2 * PAD, h - 2 * PAD), Image.LANCZOS)
    im = im.crop((-PAD, -PAD, w - PAD, h - PAD))   # transparent border
    # extend edges into the pad so filtering does not bleed
    a = np.array(img.resize((w - 2 * PAD, h - 2 * PAD), Image.LANCZOS)); a = np.pad(a, ((PAD, PAD), (PAD, PAD), (0, 0)), mode='edge')
    atlas.paste(Image.fromarray(a), (x, y))
    return (x + PAD, y + PAD, w - 2 * PAD, h - 2 * PAD)
white = (2040, 2040, 4, 4)
atlas.paste((255, 255, 255, 255), (2036, 2036, 2048, 2048))
for t in texs:
    b = os.path.basename(t)
    img = REPL.get(b) or open_any(t)
    if b in ROLL_TEX:
        a = np.array(img); a = np.roll(a, -int(round(ROLL_TEX[b] * a.shape[1])), axis=1); img = Image.fromarray(a)
    if main and b == main:
        tiles[t] = put(img, 0, 0, 1024, 1024)
    else:
        # 256 px tiles: right half (16) then bottom half (31, the last corner keeps the white texel)
        if slot < 16: x, y = 1024 + (slot % 4) * TS, (slot // 4) * TS
        else: s = slot - 16; x, y = (s % 8) * TS, 1024 + (s // 8) * TS
        slot += 1
        if slot > 47: raise SystemExit('atlas full')
        tiles[t] = put(img, x, y, TS, TS)

# ---------------------------------------------------------------- build vertex streams
def smooth_normals(P, crease):
    n = len(P) // 3
    tri = P.reshape(n, 3, 3)
    fn = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]); l = np.linalg.norm(fn, axis=1, keepdims=True); fn = fn / (l + 1e-12)
    N = np.repeat(fn, 3, axis=0)
    key = np.round(P / 2e-4).astype(np.int64)
    k = key[:, 0] * 73856093 ^ key[:, 1] * 19349663 ^ key[:, 2] * 83492791
    order = np.argsort(k, kind='stable'); ks = k[order]
    cosc = math.cos(math.radians(min(crease, 89)))
    out = N.copy()
    i = 0
    while i < len(order):
        j = i
        while j < len(order) and ks[j] == ks[i]: j += 1
        if j - i > 1:
            idx = order[i:j]; nn = N[idx]
            d = nn @ nn.T
            acc = (d > cosc).astype(float) @ nn
            out[idx] = acc / (np.linalg.norm(acc, axis=1, keepdims=True) + 1e-12)
        i = j
    return out

def decimate(P, ratio):
    import pyfqmr
    n = len(P) // 3
    key = np.round(P / 1e-5).astype(np.int64)
    uniq, inv = np.unique(key, axis=0, return_inverse=True)
    V = np.zeros((len(uniq), 3)); V[inv.ravel()] = P
    F = inv.reshape(n, 3)
    s = pyfqmr.Simplify(); s.setMesh(V, F)
    s.simplify_mesh(target_count=max(8, int(n * ratio)), aggressiveness=5, preserve_border=True, verbose=False)
    v, f, _ = s.getMesh()
    return v[f].reshape(-1, 3)

groups = []          # animated groups
streams = {}         # (anim group or -1, transparent) -> lists
def push(key, P, N, UV, C):
    s = streams.setdefault(key, [[], [], [], []])
    s[0].append(P); s[1].append(N); s[2].append(UV); s[3].append(C)

tri_in = tri_out = 0
for m in meshes:
    P = m.pos; tri_in += len(P) // 3
    animated = bool(m.ops)
    trans = m.trans > .05
    # untextured static parts (switches, knobs, frames) are where the triangles go: simplify them
    if not m.tex and not animated and len(P) >= 300 and DECIMATE < 1:
        frac = float(np.mean(m.two)) if len(m.two) else 0
        P = decimate(P, DECIMATE); UV = np.zeros((len(P), 2)); twof = [frac > .5] * (len(P) // 3)
    else:
        UV = m.uv; twof = m.two
    tri_out += len(P) // 3
    N = smooth_normals(P, m.crease)
    Ps = to_seat(P); Ns = dir_seat(N)
    # FG faces are double-sided only when flagged; the game draws front faces, AC3D winding is CCW: the seat mapping is a rotation, so winding is kept
    if m.tex:
        x, y, w, h = tiles[m.tex]
        u = UV[:, 0] - (ROLL_TEX.get(os.path.basename(m.tex), 0))
        uv = np.c_[(x + np.clip(u, 0, 1) * w) / ATW, 1 - (y + (1 - np.clip(UV[:, 1], 0, 1)) * h) / ATH]
        rect = [x / ATW, 1 - (y + h) / ATH, w / ATW, h / ATH]
    else:
        x, y, w, h = white; uv = np.tile([[(x + 2) / ATW, 1 - (y + 2) / ATH]], (len(P), 1)); rect = None
    col = np.tile(np.clip(np.array(m.rgb) + np.array(m.emis) * .6, 0, 1), (len(P), 1))
    if animated:
        ops = []
        for d in m.ops:
            e = {k: v for k, v in d.items() if k not in ('a', 'c')}
            e['c'] = [round(float(v), 5) for v in to_seat(d['c'][None])[0]]
            a = dir_seat(d['a']); e['a'] = [round(float(v), 6) for v in a / (np.linalg.norm(a) + 1e-12)]
            if d['t'] == 'x':  # texture translate: axis is in texture space (x = u, y = v)
                e['a'] = [float(d['a'][0]), float(d['a'][1])]
            ops.append(e)
        gi = len(groups); groups.append(dict(name=m.name, ops=ops, rect=rect))
        push((gi, trans), Ps, Ns, uv, col)
    else:
        push((-1, trans), Ps, Ns, uv, col)
    if any(twof):   # two-sided surfaces: add the reverse faces
        two = np.repeat(np.array(twof), 3)
        Pr = Ps[two].reshape(-1, 3, 3)[:, ::-1].reshape(-1, 3); Nr = -Ns[two].reshape(-1, 3, 3)[:, ::-1].reshape(-1, 3)
        uvr = uv[two].reshape(-1, 3, 2)[:, ::-1].reshape(-1, 2); cr = col[two]
        push((groups.__len__() - 1 if animated else -1, trans), Pr, Nr, uvr, cr)
print('tris in', tri_in, 'out', tri_out)

# ---------------------------------------------------------------- index + quantise
allP = np.concatenate([np.concatenate(s[0]) for s in streams.values()])
lo = allP.min(0) - 1e-3; hi = allP.max(0) + 1e-3; span = hi - lo
parts = []; blobs = []
def q16(a, lo, span): return np.clip(np.round((a - lo) / span * 65535), 0, 65535).astype('<u2')
def oct8(n):
    n = n / (np.abs(n).sum(1, keepdims=True) + 1e-12)
    x, y = n[:, 0], n[:, 1]
    neg = n[:, 2] < 0
    x2 = np.where(neg, (1 - np.abs(y)) * np.sign(x + 1e-12), x); y2 = np.where(neg, (1 - np.abs(x)) * np.sign(y + 1e-12), y)
    return np.clip(np.round(np.c_[x2, y2] * 127), -127, 127).astype('i1')
total_v = total_i = 0
for (gi, trans), s in sorted(streams.items(), key=lambda kv: (kv[0][0], kv[0][1])):
    P = np.concatenate(s[0]); N = np.concatenate(s[1]); UV = np.concatenate(s[2]); C = np.concatenate(s[3])
    qp = q16(P, lo, span); qn = oct8(N); quv = np.clip(np.round(UV * 65535), 0, 65535).astype('<u2'); qc = np.clip(np.round(C * 255), 0, 255).astype('u1')
    rec = np.concatenate([qp.view('u1').reshape(-1, 6), qn.view('u1').reshape(-1, 2), quv.view('u1').reshape(-1, 4), qc.reshape(-1, 3), np.zeros((len(P), 1), 'u1')], 1)
    uniq, idx, inv = np.unique(rec, axis=0, return_index=True, return_inverse=True)
    inv = inv.ravel()
    parts.append(dict(g=gi, tr=bool(trans), v=int(len(uniq)), i=int(len(inv)), vo=total_v, io=total_i))
    blobs.append((uniq, inv.astype('<u4')))
    total_v += len(uniq); total_i += len(inv)
vbuf = np.concatenate([b[0] for b in blobs]).astype('u1').tobytes()
idx16 = total_v < 65536
ibuf = np.concatenate([(b[1]).astype('<u2' if idx16 else '<u4') for b in blobs]).tobytes()
print('vertices', total_v, 'indices', total_i, 'tris', total_i // 3, 'vbuf', len(vbuf), 'ibuf', len(ibuf))

out = cfg['out']; os.makedirs(os.path.dirname(out), exist_ok=True)
atlas_path = cfg['atlas']
atlas.save(atlas_path, 'WEBP', quality=cfg.get('quality', 86), method=6)
print('atlas', os.path.getsize(atlas_path))
meta = dict(v=1, id=cfg['id'], lo=[round(float(x), 6) for x in lo], span=[round(float(x), 6) for x in span], idx16=idx16, parts=parts, groups=groups,
            stride=16, credit=cfg['credit'])
data = vbuf + ibuf
b64 = base64.b64encode(data).decode()
hdr = cfg['header']
with open(out, 'w') as f:
    f.write(hdr)
    f.write('export const META:any=' + json.dumps(meta, separators=(',', ':')) + ';\n')
    f.write("export const DATA='" + b64 + "';\n")
print('module', os.path.getsize(out))
