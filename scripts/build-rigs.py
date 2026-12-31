"""Joins the aircraft files with Codex M1-M8's separate parts into one GLB each, plus rigs.json for render/rigJets.ts.
Usage: python3 scripts/build-rigs.py <folder with M1..M8, C1, C2 unpacked> <output folder>. Needs numpy, Pillow.
C1/C2 give four cockpits (<id>-seat.glb, seats.json); the skin round each becomes the part `Hood`, hidden from the pilot's seat.
Output axes are the game's: nose +Z, left +X. Fixed parts are one node; plain colours become vertex colours."""
import io, json, struct, sys, re, os
import numpy as np
SRC, OUT = sys.argv[1], sys.argv[2]
EXT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../src/client/ext')
CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
class G:
    def __init__(s, f):
        b = open(f, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; s.j = json.loads(b[20:20 + n]); s.b = b[28 + n:]
        s.par = {c: i for i, x in enumerate(s.j['nodes']) for c in x.get('children', [])}
    def acc(s, i):
        a = s.j['accessors'][i]; v = s.j['bufferViews'][a['bufferView']]; t = np.dtype(CT[a['componentType']]); c = NC[a['type']]
        o = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride', 0) or t.itemsize * c
        r = np.ndarray((a['count'], c), t, s.b, o, (st, t.itemsize)).astype(np.float64)
        if a.get('normalized'): r = r / {5120: 127, 5121: 255, 5122: 32767, 5123: 65535}[a['componentType']]
        return r
    def img(s, tex):
        im = s.j['images'][s.j['textures'][tex]['source']]; v = s.j['bufferViews'][im['bufferView']]
        return s.b[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']], im['mimeType']
def quat(q):
    x, y, z, w = q; return np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]])
TURN = np.diag([-1., 1., -1.])
def lin(c): return np.where(c <= 1, c, 1)
SMALL = 0.2 # rest scales under this only hide a leg
class Plane:
    def __init__(s, id): s.id = id; s.nodes = [{'n': 'fixed', 'p': -1, 't': np.zeros(3)}]; s.at = {}; s.prims = {}; s.images = []; s.glass = None
    def add(s, g, moving, shift=np.zeros(3), hide=None):
        """moving(name) -> dict(kind, ...) for a part with its own motion, 'drop', or None to join its parent."""
        N = g.j['nodes']
        def walk(i, node, R, T): # R,T: this glTF node's frame -> the owning output node's frame (source axes)
            x = N[i]; name = x.get('name', ''); sc = x.get('scale', [1, 1, 1])[0]; sc = 1 if sc < SMALL else sc
            r = quat(x['rotation']) if 'rotation' in x else np.eye(3); t = np.array(x.get('translation', [0, 0, 0]), float)
            if 'matrix' in x: m = np.array(x['matrix']).reshape(4, 4).T; r = m[:3, :3]; t = m[:3, 3]
            T2 = R @ t + T; R2 = R @ r * sc; k = moving(name)
            if k == 'drop': return
            if k:
                k = dict(k); ax = np.array(k.pop('ax'), float); nl = np.linalg.norm(ax); ax = ax / nl if nl else np.array([1., 0, 0])
                rot = R @ r  # the rest turn is baked, so the axis turns with it
                if not k.pop('parentAxis', False): ax = rot @ ax
                s.nodes.append({'n': name, 'p': node, 't': T2 + (shift if node == 0 else 0), 'ax': ax, **k}); node = len(s.nodes) - 1; T2 = np.zeros(3)
            if 'mesh' in x:
                for pi, p in enumerate(g.j['meshes'][x['mesh']]['primitives']): s.prim(g, p, node, R2, T2 + (shift if node == 0 else 0), (hide or {}).get((name, pi)))
            for c in x.get('children', []): walk(c, node, R2, T2)
        for i in range(len(N)):
            if i not in g.par: walk(i, 0, np.eye(3), np.zeros(3))
    def prim(s, g, p, node, R, T, hide):
        a = p['attributes']; v = g.acc(a['POSITION']) @ R.T + T; n = g.acc(a['NORMAL']) @ R.T; n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
        ix = g.acc(p['indices']).astype(int).ravel() if 'indices' in p else np.arange(len(v))
        if hide:
            keep = np.ones(len(ix) // 3, bool)
            for f, c in hide: keep[f:f + c] = False
            ix = ix.reshape(-1, 3)[keep].ravel()
        if not len(ix): return
        m = g.j['materials'][p['material']] if 'material' in p else {}; q = m.get('pbrMetallicRoughness', {}); f = q.get('baseColorFactor', [1, 1, 1, 1])
        col = np.tile(np.array(f[:3], float), (len(v), 1))
        if 'COLOR_0' in a: col = col * g.acc(a['COLOR_0'])[:, :3]
        uv = np.zeros((len(v), 2)); rough = q.get('roughnessFactor', 1); metal = q.get('metallicFactor', 1)
        if m.get('alphaMode') == 'BLEND': key = 'glass'; s.glass = max(s.glass or 0, f[3])
        elif 'bake' in p: key = 'plain'; col = np.clip(col * p['bake'], 0, 1)
        elif 'baseColorTexture' in q and 'TEXCOORD_0' in a:
            assert 'KHR_texture_transform' not in q['baseColorTexture'].get('extensions', {})
            im = g.img(q['baseColorTexture']['index'])
            if im not in s.images: s.images.append(im)
            key = 'tex%d' % s.images.index(im); uv = g.acc(a['TEXCOORD_0'])
        else: key = 'plain'
        used, inv = np.unique(ix, return_inverse=True)
        s.prims.setdefault((node, key), []).append((v[used] @ TURN, n[used] @ TURN, np.clip(col[used], 0, 1), uv[used], inv.ravel(), rough, metal, len(ix)))
    def hood(s, lo, hi):
        lo, hi = np.array(lo), np.array(hi); lo, hi = np.minimum(lo @ TURN, hi @ TURN), np.maximum(lo @ TURN, hi @ TURN); k = len(s.nodes); s.nodes.append({'n': 'Hood', 'p': -1, 't': np.zeros(3), 'ax': np.array([1., 0, 0]), 'kind': 'hood'})
        for (node, key), L in list(s.prims.items()):
            if node: continue
            keep = []
            for v, n, c, uv, ix, r, m, w in L:
                t = ix.reshape(-1, 3); mid = v[t].mean(1); q = ((mid > lo) & (mid < hi)).all(1)
                for part, to in ((t[~q], None), (t[q], k)):
                    if not len(part): continue
                    u, inv = np.unique(part.ravel(), return_inverse=True); x = (v[u], n[u], c[u], uv[u], inv.ravel(), r, m, part.size)
                    keep.append(x) if to is None else s.prims.setdefault((k, key), []).append(x)
            if keep: s.prims[(node, key)] = keep
            else: del s.prims[(node, key)]
    def write(s):
        blob = bytearray(); J = {'asset': {'version': '2.0', 'generator': 'wings-of-peace build-rigs'}, 'extensionsUsed': ['KHR_mesh_quantization'], 'extensionsRequired': ['KHR_mesh_quantization'], 'scene': 0, 'scenes': [{'nodes': []}], 'nodes': [], 'meshes': [], 'materials': [], 'accessors': [], 'bufferViews': [], 'buffers': []}
        def view(b, target=None, stride=None):
            while len(blob) % 4: blob.append(0)
            v = {'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(b)}
            if target: v['target'] = target
            if stride: v['byteStride'] = stride
            blob.extend(b); J['bufferViews'].append(v); return len(J['bufferViews']) - 1
        def acc(b, ct, n, ty, norm=False, target=34962, stride=None, mm=None):
            A = {'bufferView': view(b, target, stride), 'componentType': ct, 'count': n, 'type': ty}
            if norm: A['normalized'] = True
            if mm is not None: A['min'], A['max'] = [x.min(0).tolist() for x in (mm,)][0], mm.max(0).tolist()
            J['accessors'].append(A); return len(J['accessors']) - 1
        mats = {}; info = {}
        for (node, key), L in s.prims.items():
            w = sum(x[7] for x in L); d = info.setdefault(key, [0, 0, 0]); d[0] += sum(x[5] * x[7] for x in L); d[1] += sum(x[6] * x[7] for x in L); d[2] += w
        for key in sorted(info):
            r, m, w = info[key]; M = {'name': key, 'doubleSided': True, 'pbrMetallicRoughness': {'roughnessFactor': r / w, 'metallicFactor': min(m / w, .6)}}
            if key.startswith('tex'):
                im = s.images[int(key[3:])]; J.setdefault('images', []).append({'bufferView': view(im[0]), 'mimeType': im[1]}); J.setdefault('samplers', [{}])
                J.setdefault('textures', []).append({'source': len(J['images']) - 1, 'sampler': 0}); M['pbrMetallicRoughness']['baseColorTexture'] = {'index': len(J['textures']) - 1}
            if key == 'glass': M['alphaMode'] = 'BLEND'; M['pbrMetallicRoughness']['baseColorFactor'] = [1, 1, 1, s.glass]
            mats[key] = len(J['materials']); J['materials'].append(M)
        rig = []; tris = 0
        for i, nd in enumerate(s.nodes):
            pr = []
            for key in sorted(info):
                L = s.prims.get((i, key))
                if not L: continue
                v = np.concatenate([x[0] for x in L]).astype('<f4'); n = np.concatenate([x[1] for x in L]); c = np.concatenate([x[2] for x in L]); uv = np.concatenate([x[3] for x in L])
                off = np.cumsum([0] + [len(x[0]) for x in L]); ix = np.concatenate([x[4] + o for x, o in zip(L, off)]); tris += len(ix) // 3
                n8 = np.zeros((len(v), 4), 'i1'); n8[:, :3] = np.round(n * 127); c8 = np.full((len(v), 4), 255, 'u1'); c8[:, :3] = np.round(c * 255)
                at = {'POSITION': acc(v.tobytes(), 5126, len(v), 'VEC3', mm=v), 'NORMAL': acc(n8.tobytes(), 5120, len(v), 'VEC3', True, stride=4)}
                if key == 'plain' or key == 'glass' or c.min() < .995: at['COLOR_0'] = acc(c8.tobytes(), 5121, len(v), 'VEC4', True)
                if key.startswith('tex'):
                    if uv.min() >= 0 and uv.max() <= 1: at['TEXCOORD_0'] = acc(np.round(uv * 65535).astype('<u2').tobytes(), 5123, len(v), 'VEC2', True)
                    else: at['TEXCOORD_0'] = acc(uv.astype('<f4').tobytes(), 5126, len(v), 'VEC2')
                big = len(v) > 65535; I = acc(ix.astype('<u4' if big else '<u2').tobytes(), 5125 if big else 5123, len(ix), 'SCALAR', target=34963)
                pr.append({'attributes': at, 'indices': I, 'material': mats[key], 'k': key})
            x = {'name': nd['n'] if getattr(s, 'named', 0) else 'r%d' % i}; keys = [p.pop('k') for p in pr]
            if pr: J['meshes'].append({'primitives': pr}); x['mesh'] = len(J['meshes']) - 1
            J['nodes'].append(x); J['scenes'][0]['nodes'].append(i)
            R = lambda a: [round(float(q), 4) for q in a]
            e = {'n': nd['n'], 'p': nd['p'], 't': R(TURN @ nd['t']), 'm': keys}
            if i:
                e['ax'] = R(TURN @ nd['ax'])
                for q in ('kind', 'side', 'a', 'b', 'hide'):
                    if q in nd: e[q] = nd[q]
                if 'slide' in nd: e['slide'] = R(TURN @ np.array(nd['slide'], float))
            rig.append(e)
        J['buffers'] = [{'byteLength': len(blob) + (-len(blob) % 4)}]
        js = json.dumps(J, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4); blob += b'\0' * (-len(blob) % 4)
        d = struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(blob)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(blob), b'BIN\0') + bytes(blob)
        open(f'{OUT}/{s.id}.glb', 'wb').write(d); print(s.id, len(d) // 1024, 'KB', tris, 'tris', sum(len(e['m']) for e in rig), 'meshes', [e['n'] for e in rig[1:]])
        return {'mats': [k for k in sorted(info)], 'nodes': rig}
# ---- what each part does -------------------------------------------------------------------------------------------
FOLD = {'bf109': 'out', 'bf110': 'aft', 'he111': 'aft', 'p51d': 'in', 'f4u1d': 'aft', 'f6f5': 'aft', 'tbm3': 'out', 'a6m5': 'in', 'd4y2': 'in', 'b6n2': 'in', 'g4m2': 'fwd'}
def kinds(id, nodes):
    """nodes: name -> (axis, shown degrees, slide or None, min, max). Shown = opened, lowered."""
    def f(name):
        if name in ('Eye',) or name.startswith('Exhaust_'): return 'drop'
        L = -1 if re.search(r'_R(_|\d|$)', name) else 1 # side in game axes: left is +1
        if re.match(r'Prop', name): return {'kind': 'prop', 'ax': (0, 0, 1)}
        d = nodes.get(name)
        if d is None: return None
        ax, show, slide, lo, hi = d
        for pat, k in (('Aileron', 'ail'), ('Elevator', 'stab'), ('Rudder', 'rud'), ('FlapOuter|Flap', 'flap'), ('Slat', 'slat'), ('Canard', 'canard'), ('Airbrake', 'brake')):
            if re.match(pat, name):
                if k in ('ail', 'stab', 'flap', 'canard') and ax[0] < 0: ax = [-v for v in ax]; lo, hi, show = -hi, -lo, -show
                if k == 'rud' and ax[1] < 0: ax = [-v for v in ax]; lo, hi = -hi, -lo
                r = {'kind': k, 'side': L, 'ax': ax, 'a': lo, 'b': show if k in ('slat', 'brake') else hi}
                if slide: r['slide'] = slide
                return r
        if re.match('GearDoor', name): return None if id in ('bf109', 'bf110', 'he111') else {'kind': 'gdoor', 'ax': ax, 'a': 0, 'b': show}
        if re.match('Gear_', name):
            if id == 'ju87' or (name == 'Gear_Tail' and id in ('bf109', 'bf110', 'he111', 'spitfire', 'hurricane', 'defiant', 'blenheim')): return None
            if id in FOLD:
                if name == 'Gear_Tail': return {'kind': 'gleg', 'ax': (1, 0, 0), 'a': 80, 'b': 0, 'hide': .12, 'parentAxis': True}
                w = FOLD[id]
                if w in ('in', 'out'): return {'kind': 'gleg', 'ax': (0, 0, 1), 'a': 88 * L * (1 if w == 'in' else -1), 'b': 0, 'hide': .1, 'parentAxis': True}
                return {'kind': 'gleg', 'ax': (1, 0, 0), 'a': -88 if w == 'aft' else 88, 'b': 0, 'hide': .1, 'parentAxis': True}
            return {'kind': 'gleg', 'ax': ax, 'a': 0, 'b': show}
        if re.match('Bogie', name): return {'kind': 'gleg', 'ax': ax, 'a': 0, 'b': show}
        if re.match('BayDoor|BellyPanel', name): return {'kind': 'bay', 'ax': ax, 'a': 0, 'b': show}
        if name == 'Canopy' and (show or slide): return {'kind': 'canopy', 'ax': ax, 'a': 0, 'b': show, **({'slide': slide} if slide else {})}
        if re.match('Wingtip', name): return {'kind': 'tip', 'ax': ax, 'a': 0, 'b': show}
        return None
    return f
def runs(h): return [(a, b - a) for a, b in h]
rigs = {}
SEATS = {'spitfire': 'C1/models/spitfire-C1.glb', 'bf109': 'C1/models/bf109-C1.glb', 'p51d': 'C2/models/p51d/p51d-c2-near.glb', 'a6m5': 'C2/models/a6m5/a6m5-c2-near.glb'}
seats = {}
def bake(g):
    """Small paint textures of the interior -> vertex colours; dial faces and placards keep theirs."""
    from PIL import Image
    for m in g.j['meshes']:
        for p in m['primitives']:
            mt = g.j['materials'][p['material']]; q = mt['pbrMetallicRoughness']
            if 'baseColorTexture' not in q or mt['name'] in ('Gauges', 'Insets') or 'TEXCOORD_0' not in p['attributes']: continue
            im = np.asarray(Image.open(io.BytesIO(g.img(q['baseColorTexture']['index'])[0])).convert('RGB').resize((64, 64), Image.BOX)) / 255.; im = np.where(im <= .04045, im / 12.92, ((im + .055) / 1.055) ** 2.4)
            uv = g.acc(p['attributes']['TEXCOORD_0']); w = (uv % 1 * 64).astype(int) % 64; p['bake'] = im[w[:, 1], w[:, 0]]
def seat(id):
    g = G(f'{SRC}/{SEATS[id]}'); bake(g); eye = next(np.array(x['translation'], float) for x in g.j['nodes'] if x['name'] == 'Eye'); lo, hi = [], []
    for i, x in enumerate(g.j['nodes']):
        if 'mesh' in x and not x['name'].startswith('Needle'):
            t = np.array(x.get('translation', [0, 0, 0]), float); a = [g.j['accessors'][p['attributes']['POSITION']] for p in g.j['meshes'][x['mesh']]['primitives']]; lo += [np.array(q['min']) + t for q in a]; hi += [np.array(q['max']) + t for q in a]
    p = Plane(id + '-seat'); p.add(g, lambda n: {'kind': 'needle', 'ax': (0, 0, 1)} if n.startswith('Needle') else 'drop' if n == 'Eye' else None, -eye)
    seats[id] = {'eye': [round(float(v), 4) for v in TURN @ eye], **p.write()}; return np.min(lo, 0) - .06, np.max(hi, 0) + .06
# these three sit behind the game's own live panels (rigJets.ts AS): only the skin round the seat is split off
OPEN = {'j10a': ((-.5, -.95, -5.6), (.5, .2, -2.3)), 'tejas': ((-.45, -1., -4.1), (.45, .1, -1.5)), 'f35c': ((-.55, -.5, -5.9), (.55, .6, -3.1))}
def done(p):
    if p.id in OPEN: p.hood(*OPEN[p.id])
    if p.id in SEATS: p.hood(*seat(p.id))
    rigs[p.id] = p.write()
AX = {'X': (1, 0, 0), 'Y': (0, 1, 0), 'Z': (0, 0, 1), None: (0, 0, 0)}
# M1 overlays on the A3 files
d = json.load(open(f'{SRC}/M1/parts.json'))['aircraft']
for id, base in (('j10a', 'j-10a'), ('tejas', 'tejas')):
    n = d[id]['near']; q = {k: (v['axis'], v['previewDeg'], None, v['minDeg'], v['maxDeg']) for k, v in n['nodes'].items() if v['minDeg'] or v['maxDeg']}
    p = Plane(id); g = G(f'{EXT}/modernjets/{base}.glb'); mn = next(x['name'] for x in g.j['nodes'] if 'mesh' in x)
    p.add(g, lambda _: None, hide={(mn, int(i)): h for i, h in n['removeTriangles'].items()}); p.add(G(f'{SRC}/M1/{n["file"]}'), kinds(id, q)); done(p)
# M2, M3 whole aircraft
q = {x['node']: (x['axis'], x['maxDeg'] or x['minDeg'], None, x['minDeg'], x['maxDeg']) for x in json.load(open(f'{SRC}/M2/parts.json'))['parts'] if x['axis']}
p = Plane('f35c'); p.add(G(f'{SRC}/M2/F35C-M2-near.glb'), kinds('f35c', {k: v for k, v in q.items() if 'Bay' in k})); done(p)
q = {x['name']: (AX[x['axis']], x['previewDeg'], None, x['minDeg'], x['maxDeg']) for x in json.load(open(f'{SRC}/M3/parts.json'))['parts'] if x.get('axis')}
p = Plane('xb70'); p.add(G(f'{SRC}/M3/xb70-M3-near.glb'), kinds('xb70', q)); done(p)
# M4 overlay on the B-52H
q = {k: (v['axis'], v['previewDeg'], v['previewOffset'] if any(v['previewOffset']) else None, v['minDeg'], v['maxDeg']) for k, v in json.load(open(f'{SRC}/M4/parts.json'))['nodes'].items() if v['axis']}
p = Plane('b52h'); p.add(G(f'{EXT}/modernjets/b-52h.glb'), lambda _: None); p.add(G(f'{SRC}/M4/b52h-M4-near.glb'), kinds('b52h', q)); done(p)
# M5 whole aircraft
for id in ('spitfire', 'hurricane', 'defiant', 'blenheim'):
    j = json.load(open(f'{SRC}/M5/candidates/{id}/parts.json')); q = {}
    for k, v in j['near']['nodes'].items():
        if v['motion'] == 'slide': q[k] = (v['axis'], 0, [a * v['preview'] for a in v['axis']], 0, 0)
        elif v['motion'] == 'rotate': q[k] = (v['axis'], v['preview'], None, v['minDeg'], v['maxDeg'])
    p = Plane(id); p.add(G(f'{SRC}/M5/candidates/{id}/near.glb'), kinds(id, q), np.array(j['offsetToA1'])); done(p)
# M6 overlays
for m in json.load(open(f'{SRC}/M6/parts.json'))['models']:
    if m['lod'] != 'near': continue
    id = m['id']; q = {k: (v['axis'], v['previewDeg'], None, v['minDeg'], v['maxDeg']) for k, v in m['nodes'].items() if any(v['axis'])}
    h = m['hideAirframeTriangles']; h = {int(k): v for k, v in h.items()} if isinstance(h, dict) else dict(enumerate(h))
    p = Plane(id); p.add(G(f'{EXT}/ww2air/models/{id}.glb'), kinds(id, {}), hide={('Airframe', i): v for i, v in h.items()}); p.add(G(f'{SRC}/M6/{m["file"]}'), kinds(id, q)); done(p)
# M7 whole aircraft
j = json.load(open(f'{SRC}/M7/parts.json'))['aircraft']
for id in j:
    q = {k: (v['axis'], v['sampleDeg'], v.get('sampleOffset'), v['minDeg'], v['maxDeg']) for k, v in j[id]['near']['parts'].items()}
    p = Plane(id); p.add(G(f'{SRC}/M7/candidates/near/{id}.glb'), kinds(id, q)); done(p)
# M8 overlays
for id in ('a6m5', 'd4y2', 'b6n2', 'g4m2'):
    m = json.load(open(f'{SRC}/M8/M8/{id}/parts.json'))['models']
    q = {k: (v['axis'], v.get('reviewDeg', 0), v.get('reviewOffset'), v['minDeg'], v['maxDeg']) for k, v in m['nodes'].items() if any(v['axis'])}
    p = Plane(id); p.add(G(f'{EXT}/pacificair/models/{id}.glb'), kinds(id, {}), hide={(k, 0): runs(v) for k, v in m['hideFaces'].items()}); p.add(G(f'{SRC}/M8/M8/{id}/{m["file"]}'), kinds(id, q)); done(p)
json.dump(rigs, open(f'{OUT}/rigs.json', 'w'), separators=(',', ':'))
json.dump(seats, open(f'{OUT}/seats.json', 'w'), separators=(',', ':'))
