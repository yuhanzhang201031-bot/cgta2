"""Minimal FlightGear model importer (AC3D geometry + model XML with offsets,
sub-models and rotate/translate/spin animations). Used to look at GPL
FlightGear cockpits for comparison. Reads files only; runs nothing from them.
Coordinates: FlightGear body frame, x aft, y right, z up (metres)."""
import math, os, re, xml.etree.ElementTree as ET
import numpy as np

class Mesh:
    def __init__(s, name, pos, uv, nrm, tex, color, emis, spec, shi, trans, twosided):
        s.name, s.pos, s.uv, s.nrm, s.tex = name, pos, uv, nrm, tex
        s.color, s.emis, s.spec, s.shi, s.trans, s.twosided = color, emis, spec, shi, trans, twosided

def rot_axis(axis, ang):
    x, y, z = axis / (np.linalg.norm(axis) + 1e-12); c, s = math.cos(ang), math.sin(ang); C = 1 - c
    return np.array([[c + x*x*C, x*y*C - z*s, x*z*C + y*s, 0], [y*x*C + z*s, c + y*y*C, y*z*C - x*s, 0],
                     [z*x*C - y*s, z*y*C + x*s, c + z*z*C, 0], [0, 0, 0, 1]])

def T(t):
    m = np.eye(4); m[:3, 3] = t; return m

def parse_ac(path):
    """Returns a list of objects: dict(name, local 4x4, verts, surfs, tex, texrep, texoff, kids, crease)."""
    toks = open(path, encoding='latin-1').read().split('\n')
    mats, i = [], 0
    def nxt():
        nonlocal i
        l = toks[i]; i += 1; return l
    hdr = nxt()
    assert hdr.startswith('AC3D'), path
    def read_obj():
        line = nxt().split()
        assert line[0] == 'OBJECT', (path, line)
        o = dict(name='', loc=np.zeros(3), rot=np.eye(3), verts=np.zeros((0, 3)), surfs=[], tex=None,
                 texrep=(1, 1), texoff=(0, 0), kids=[], crease=61.0)
        while True:
            l = nxt().strip()
            if not l: continue
            w = l.split()
            k = w[0]
            if k == 'name': o['name'] = l[5:].strip().strip('"')
            elif k == 'texture': o['tex'] = l[8:].strip().strip('"')
            elif k == 'texrep': o['texrep'] = (float(w[1]), float(w[2]))
            elif k == 'texoff': o['texoff'] = (float(w[1]), float(w[2]))
            elif k == 'loc': o['loc'] = np.array(list(map(float, w[1:4])))
            elif k == 'rot': o['rot'] = np.array(list(map(float, w[1:10]))).reshape(3, 3)
            elif k == 'crease': o['crease'] = float(w[1])
            elif k == 'numvert':
                n = int(w[1]); o['verts'] = np.array([list(map(float, nxt().split()[:3])) for _ in range(n)]).reshape(-1, 3)
            elif k == 'numsurf':
                for _ in range(int(w[1])):
                    flags = int(nxt().split()[1], 0)
                    mi, refs = 0, []
                    while True:
                        ww = nxt().split()
                        if ww[0] == 'mat': mi = int(ww[1])
                        elif ww[0] == 'refs':
                            for _ in range(int(ww[1])):
                                r = nxt().split(); refs.append((int(r[0]), float(r[1]) if len(r) > 1 else 0, float(r[2]) if len(r) > 2 else 0))
                            break
                    o['surfs'].append((flags, mi, refs))
            elif k == 'kids':
                for _ in range(int(w[1])): o['kids'].append(read_obj())
                return o
            elif k in ('data',):
                n = int(w[1]); nxt()
            elif k == 'url': pass
    while True:
        l = toks[i]
        if l.startswith('MATERIAL'):
            m = re.findall(r'[-+]?\d*\.?\d+(?:[eE][-+]?\d+)?', l.split('"', 2)[2])
            v = list(map(float, m)) + [0.0] * 14
            mats.append(dict(rgb=v[0:3], amb=v[3:6], emis=v[6:9], spec=v[9:12], shi=v[12], trans=v[13]))
            i += 1
        else: break
    root = read_obj()
    return mats, root

# OSG's AC3D loader turns AC3D's y-up axes into FlightGear's z-up body frame: (x, y, z) -> (x, -z, y)
AC2FG = np.array([[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0], [0, 0, 0, 1.]])

def ac_meshes(path, xform, anim_for):
    """Flatten an AC3D file into Mesh objects in the FG body frame. anim_for(name) -> 4x4 extra matrix in file space."""
    mats, root = parse_ac(path)
    base = os.path.dirname(path); out = []
    def walk(o, parent, pA):
        local = parent @ T(o['loc']) @ np.block([[o['rot'], np.zeros((3, 1))], [np.zeros((1, 3)), np.ones((1, 1))]])
        A = anim_for(o['name'])
        At = A @ pA if A is not None else pA
        M = At @ AC2FG @ local
        if len(o['surfs']):
            groups = {}
            V = o['verts']
            for flags, mi, refs in o['surfs']:
                if flags & 0xF: continue   # lines
                if len(refs) < 3: continue
                groups.setdefault((mi, bool(flags & 0x20)), []).append((flags, refs))
            for (mi, two), polys in groups.items():
                P, U, N = [], [], []
                for flags, refs in polys:
                    pts = np.array([V[r[0]] for r in refs])
                    n = np.cross(pts[1] - pts[0], pts[2] - pts[0]); nn = np.linalg.norm(n)
                    if nn < 1e-12:
                        n = np.cross(pts[-1] - pts[0], pts[1] - pts[0]); nn = np.linalg.norm(n) + 1e-12
                    n = n / nn
                    for j in range(1, len(refs) - 1):
                        for r in (refs[0], refs[j], refs[j + 1]):
                            P.append(V[r[0]]); U.append((r[1] * o['texrep'][0] + o['texoff'][0], r[2] * o['texrep'][1] + o['texoff'][1])); N.append(n)
                P = np.array(P); N = np.array(N)
                P4 = np.c_[P, np.ones(len(P))] @ M.T; Nw = N @ M[:3, :3].T
                Nw /= (np.linalg.norm(Nw, axis=1, keepdims=True) + 1e-12)
                P4 = P4 @ xform.T; Nw = Nw @ xform[:3, :3].T
                m = mats[mi] if mi < len(mats) else dict(rgb=[.7]*3, emis=[0]*3, spec=[0]*3, shi=10, trans=0)
                tex = None
                if o['tex']:
                    t = os.path.normpath(os.path.join(base, o['tex']))
                    tex = t if os.path.exists(t) else None
                out.append(Mesh(o['name'], P4[:, :3].astype('f4'), np.array(U, 'f4'), Nw.astype('f4'), tex, m['rgb'], m['emis'], m['spec'], m['shi'], m['trans'], two))
        for k in o['kids']: walk(k, local, At)
    walk(root, np.eye(4), np.eye(4))
    return out

def offsets_matrix(el):
    if el is None: return np.eye(4)
    g = lambda k: float((el.findtext(k) or '0').strip() or 0)
    m = T([g('x-m'), g('y-m'), g('z-m')])
    # FG applies heading (z), pitch (y), roll (x)
    h, p, r = math.radians(g('heading-deg')), math.radians(g('pitch-deg')), math.radians(g('roll-deg'))
    return m @ rot_axis(np.array([0, 0, 1.]), h) @ rot_axis(np.array([0, 1., 0]), p) @ rot_axis(np.array([1., 0, 0]), r)

def interp(el, v):
    ent = [(float(e.findtext('ind')), float(e.findtext('dep'))) for e in el.findall('entry')]
    if not ent: return v
    if v <= ent[0][0]: return ent[0][1]
    for (a, b), (c, d) in zip(ent, ent[1:]):
        if v <= c: return b + (d - b) * (v - a) / (c - a or 1)
    return ent[-1][1]

def anim_value(a, props):
    prop = (a.findtext('property') or '').strip().lstrip('/')
    v = props.get(prop, 0.0)
    if a.find('interpolation') is not None: return interp(a.find('interpolation'), v)
    f = float(a.findtext('factor') or 1); off = float(a.findtext('offset-deg') or a.findtext('offset-m') or 0)
    v = v * f + off
    if a.findtext('min-deg') is not None: v = max(v, float(a.findtext('min-deg')))
    if a.findtext('max-deg') is not None: v = min(v, float(a.findtext('max-deg')))
    return v

def anim_matrix(a, props):
    t = (a.findtext('type') or '').strip()
    if t not in ('rotate', 'translate', 'spin'): return None
    ax = a.find('axis'); cen = a.find('center')
    if ax is not None and ax.find('x1-m') is not None:
        p1 = np.array([float(ax.findtext(k) or 0) for k in ('x1-m', 'y1-m', 'z1-m')]); p2 = np.array([float(ax.findtext(k) or 0) for k in ('x2-m', 'y2-m', 'z2-m')])
        axis, c = p2 - p1, p1
    else:
        axis = np.array([float(ax.findtext(k) or 0) for k in ('x', 'y', 'z')]) if ax is not None else np.array([0, 0, 1.])
        c = np.array([float(cen.findtext(k) or 0) for k in ('x-m', 'y-m', 'z-m')]) if cen is not None else np.zeros(3)
    v = anim_value(a, props)
    if t == 'translate': return T(axis / (np.linalg.norm(axis) + 1e-12) * v)
    if t == 'spin': return None
    return T(c) @ rot_axis(axis, math.radians(v)) @ T(-c)

def load_model(xml_path, root_dir, props, xform=np.eye(4), depth=0, skip=()):
    """Load a FlightGear model XML (or bare .ac) with sub-models. root_dir maps 'Aircraft/<name>/'."""
    if xml_path.endswith('.ac'):
        return ac_meshes(xml_path, xform, lambda n: None)
    tree = ET.parse(xml_path).getroot(); base = os.path.dirname(xml_path); out = []
    anims = {}
    for a in tree.findall('animation'):
        m = anim_matrix(a, props)
        if m is None: continue
        for on in a.findall('object-name'):
            n = (on.text or '').strip()
            anims[n] = m @ anims[n] if n in anims else m
    acp = tree.findtext('path')
    if acp:
        p = os.path.join(base, acp.strip())
        if os.path.exists(p): out += ac_meshes(p, xform, lambda n: anims.get(n))
    for m in tree.findall('model'):
        nm = (m.findtext('name') or '')
        if any(s in nm for s in skip): continue
        p = (m.findtext('path') or '').strip()
        if p.startswith('Aircraft/'):
            p = os.path.join(root_dir, p.split('/', 2)[2])
        else: p = os.path.join(base, p)
        if not os.path.exists(p) or depth > 6: continue
        out += load_model(p, root_dir, props, xform @ offsets_matrix(m.find('offsets')), depth + 1, skip)
    return out
