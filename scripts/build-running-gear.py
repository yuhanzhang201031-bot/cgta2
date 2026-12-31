"""Bakes Codex M9/M10's turning wheels and tracks into one small GLB per tank for render/glbTanks.ts.
Usage: python3 scripts/build-running-gear.py <folder with M9 and M10> <output folder>. Needs numpy, Pillow.
Per side: wheels (hub y, z and 1/radius in _HUB) and track (_NEXT = the same point one link further on). Textures become
vertex colours. Game axes: front +Z, left +X, origin as the tank's hull. gear.json: hull triangles to leave out, link length."""
import json, sys, io, os, struct, re
import numpy as np
from PIL import Image
sys.argv, args = [sys.argv[0], '', ''], sys.argv[1:]
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'build-rigs.py')).read().split('# ---- what each part')[0]
exec(src.replace("SRC, OUT = sys.argv[1], sys.argv[2]", ""))
SRC, OUT = args
def paint(g, p, n):
    a = p['attributes']; m = g.j['materials'][p['material']]; q = m['pbrMetallicRoughness']
    c = np.tile(np.array(q.get('baseColorFactor', [1, 1, 1, 1])[:3], float), (n, 1))
    if 'COLOR_0' in a: c = c * g.acc(a['COLOR_0'])[:, :3]
    if 'baseColorTexture' in q:
        im = np.asarray(Image.open(io.BytesIO(g.img(q['baseColorTexture']['index'])[0])).convert('RGB').resize((256, 256), Image.BOX)) / 255.
        im = np.where(im <= .04045, im / 12.92, ((im + .055) / 1.055) ** 2.4); uv = g.acc(a['TEXCOORD_0']); w = (uv % 1 * 256).astype(int) % 256; c = c * im[w[:, 1], w[:, 0]]
    return np.clip(c, 0, 1)
def local(x):
    m = np.eye(4); m[:3, :3] = quat(x.get('rotation', [0, 0, 0, 1])); m[:3, 3] = x.get('translation', [0, 0, 0]); return m
def tank(id, f, lift, hide):
    g = G(f); N = g.j['nodes']; T = np.array([0, lift, 0.]); out = {}; link = {}
    for i, x in enumerate(N):
        nm = x.get('name', ''); k = re.match(r'(Track|Wheel)_([LR])', nm)
        if not k or 'mesh' not in x: continue
        side = k[2]
        for p in g.j['meshes'][x['mesh']]['primitives']:
            a = p['attributes']; v = g.acc(a['POSITION']); n = g.acc(a['NORMAL']); ix = g.acc(p['indices']).astype(int).ravel(); c = paint(g, p, len(v))
            if k[1] == 'Wheel':
                hub = np.array(x['translation'], float) + T; r = np.hypot(v[:, 1], v[:, 2]).max(); e = np.tile([hub[1], -hub[2], 1 / r], (len(v), 1)); v = v + hub
            elif 'skin' in x:
                sk = g.j['skins'][x['skin']]; J = g.acc(a['JOINTS_0']).astype(int); W = g.acc(a['WEIGHTS_0']); j = J[np.arange(len(v)), W.argmax(1)]
                ib = g.acc(sk['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1); an = g.j['animations'][0]
                key = {}
                for ch in an['channels']: key[(ch['target']['node'], ch['target']['path'])] = g.acc(an['samplers'][ch['sampler']]['output'])
                par = {ch: q for q, y in enumerate(N) for ch in y.get('children', [])}
                def pose(f):
                    M = []
                    for b, nd in enumerate(sk['joints']):
                        y = dict(N[nd]); y['translation'] = key[(nd, 'translation')][f]; y['rotation'] = key[(nd, 'rotation')][f]; m = local(y); q = par.get(nd)
                        while q is not None: m = local(N[q]) @ m; q = par.get(q)
                        M.append(m @ ib[b])
                    M = np.array(M)[j]; return np.einsum('nij,nj->ni', M, np.c_[v, np.ones(len(v))])[:, :3], np.einsum('nij,nj->ni', M[:, :3, :3], n)
                (v0, n0), (v1, _) = pose(0), pose(1); v, n, e = v0 + T, n0, v1 - v0
            else:
                t = p['targets'][-1]; hub = np.array(x['translation'], float) + T; e = g.acc(t['POSITION']); v = v + hub
            if k[1] == 'Track':
                low = v[:, 1] < v[:, 1].min() + .05; step = e[low]; link.setdefault(side, []).append(float(np.median(step[:, 2])))
                assert np.abs(e).max() < .5, (nm, np.abs(e).max())
            if k[1] == 'Track': e = e @ TURN
            used, inv = np.unique(ix, return_inverse=True)
            out.setdefault((k[1], side), []).append(((v @ TURN)[used], (n @ TURN)[used], c[used], e[used], inv.ravel()))
    blob = bytearray(); J = {'asset': {'version': '2.0'}, 'extensionsUsed': ['KHR_mesh_quantization'], 'extensionsRequired': ['KHR_mesh_quantization'], 'scene': 0, 'scenes': [{'nodes': []}], 'nodes': [], 'meshes': [], 'accessors': [], 'bufferViews': []}
    def acc(b, ct, n, ty, target=34962, **k):
        while len(blob) % 4: blob.append(0)
        J['bufferViews'].append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(b), 'target': target, **({'byteStride': 4} if ty == 'VEC4' else {})}); blob.extend(b)
        J['accessors'].append({'bufferView': len(J['bufferViews']) - 1, 'componentType': ct, 'count': n, 'type': ty, **k}); return len(J['accessors']) - 1
    for (kind, side), L in sorted(out.items()):
        v = np.concatenate([x[0] for x in L]).astype('<f4'); n = np.concatenate([x[1] for x in L]); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9); c = np.concatenate([x[2] for x in L]); e = np.concatenate([x[3] for x in L]).astype('<f4')
        off = np.cumsum([0] + [len(x[0]) for x in L]); ix = np.concatenate([x[4] + o for x, o in zip(L, off)]); n8 = np.zeros((len(v), 4), 'i1'); n8[:, :3] = np.round(n * 127); c8 = np.full((len(v), 4), 255, 'u1'); c8[:, :3] = np.round(c * 255)
        assert len(v) < 65536
        J['meshes'].append({'primitives': [{'attributes': {'POSITION': acc(v.tobytes(), 5126, len(v), 'VEC3', min=v.min(0).tolist(), max=v.max(0).tolist()), 'NORMAL': acc(n8.tobytes(), 5120, len(v), 'VEC4', normalized=True), 'COLOR_0': acc(c8.tobytes(), 5121, len(v), 'VEC4', normalized=True), '_EXTRA': acc(e.tobytes(), 5126, len(v), 'VEC3')}, 'indices': acc(ix.astype('<u2').tobytes(), 5123, len(ix), 'SCALAR', 34963)}]})
        J['accessors'][J['meshes'][-1]['primitives'][0]['attributes']['NORMAL']]['type'] = 'VEC3'
        J['nodes'].append({'name': kind + side, 'mesh': len(J['meshes']) - 1}); J['scenes'][0]['nodes'].append(len(J['nodes']) - 1)
    while len(blob) % 4: blob.append(0)
    J['buffers'] = [{'byteLength': len(blob)}]; js = json.dumps(J, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
    d = struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(blob)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(blob), b'BIN\0') + bytes(blob)
    open(f'{OUT}/{id}.glb', 'wb').write(d); step = {s: round(float(np.median(q)), 4) for s, q in link.items()}
    print(id, len(d) // 1024, 'KB', step); return {'hide': hide, 'link': [step['L'], step['R']]}
gear = {}
for m in json.load(open(f'{SRC}/M9/parts.json'))['models']:
    l = m['lods'][0]; gear[m['id']] = tank(m['id'], f'{SRC}/M9/{l["file"]}', m['originAboveHull_m'][1], [[a, b - a] for a, b in l['hideOldHullFaces0BasedHalfOpen']])
for m in json.load(open(f'{SRC}/M10/parts.json'))['vehicles']:
    l = m['near']; b = G(os.path.join(EXT, 'ww2tank', l['source'])); h = next(x for x in b.j['nodes'] if x['name'] == 'Hull'); total = b.j['accessors'][b.j['meshes'][h['mesh']]['primitives'][0]['indices']]['count'] // 3
    hide = []; at = 0
    for f, c in l['sourceHullKeepTriangles'] + [[total, 0]]:
        if f > at: hide.append([at, f - at])
        at = f + c
    gear[m['id']] = tank(m['id'], f'{SRC}/M10/{l["file"]}', 0, hide)
json.dump(gear, open(f'{OUT}/gear.json', 'w'), separators=(',', ':'))
