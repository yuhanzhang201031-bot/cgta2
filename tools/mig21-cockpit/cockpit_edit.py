#!/usr/bin/env python3
"""Edit the converted MiG-21bis cockpit (GPL-3.0-only, authors and changes in README.md next to this file).

  python cockpit_edit.py unpack   src/client/render/fgCockpitData -> work/mig21.glb, work/mig21.meta.json, work/atlas.png
  python cockpit_edit.py pack     work/ -> src/client/render/fgCockpitData (mig21.ts and the WebP atlas)
  python cockpit_edit.py check    unpack and pack in memory, compare every vertex, normal, colour, index and animation

mig21.glb opens in Blender: one mesh per part, named part-<number>, with UVs and vertex colours. Keep the names.
mig21.meta.json holds which instrument each part belongs to and how the needles move. atlas.png holds all dial faces.
Needs Python 3, numpy and Pillow."""
import base64, json, struct, sys
from pathlib import Path
import numpy as np

HERE = Path(__file__).resolve().parent
DATA = HERE.parents[1] / 'src/client/render/fgCockpitData'
TS, ATLAS, WORK = DATA / 'mig21.ts', DATA / 'fg-mig21-cockpit.webp', HERE / 'work'
A, B = 'export const META:any=', ";\nexport const DATA='"

def read_ts():
    s = TS.read_text(encoding='utf8')
    i, j = s.index(A), s.index(B)
    return s[:i], json.loads(s[i + len(A):j]), base64.b64decode(s[j + len(B):s.rindex("'")])

def oct_decode(q):
    p = q.astype(np.float64) / 127
    x, y = p[:, 0], p[:, 1]
    z = 1 - abs(x) - abs(y)
    fold = z < 0
    fx = (1 - abs(y)) * np.where(x < 0, -1, 1)
    fy = (1 - abs(x)) * np.where(y < 0, -1, 1)
    n = np.stack([np.where(fold, fx, x), np.where(fold, fy, y), z], 1)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)

def oct_encode(n):
    n = n / np.maximum(abs(n).sum(1, keepdims=True), 1e-12)
    x, y, fold = n[:, 0], n[:, 1], n[:, 2] < 0
    fx = (1 - abs(y)) * np.where(x < 0, -1, 1)
    fy = (1 - abs(x)) * np.where(y < 0, -1, 1)
    return np.rint(np.stack([np.where(fold, fx, x), np.where(fold, fy, y)], 1) * 127).astype(np.int8)

def parts_of(meta, raw):
    S, nv = meta['stride'], sum(p['v'] for p in meta['parts'])
    V = np.frombuffer(raw[:nv * S], np.uint8).reshape(nv, S)
    I = np.frombuffer(raw[nv * S:], '<u2' if meta['idx16'] else '<u4')
    lo, span = np.array(meta['lo']), np.array(meta['span'])
    for p in meta['parts']:
        v = V[p['vo']:p['vo'] + p['v']].copy()
        q = v[:, :6].copy().view('<u2')
        yield dict(pos=(lo + span * q / 65535).astype('<f4'), nor=oct_decode(v[:, 6:8].copy().view(np.int8)).astype('<f4'),
                   uv=(v[:, 8:12].copy().view('<u2') / 65535).astype('<f4'), col=v[:, 12:16].copy(), idx=I[p['io']:p['io'] + p['i']].astype('<u4'))

def write_glb(path, parts):
    acc, views, meshes, nodes, blob = [], [], [], [], bytearray()
    def add(a, kind, comp, target, **more):
        while len(blob) % 4: blob.append(0)
        views.append(dict(buffer=0, byteOffset=len(blob), byteLength=a.nbytes, target=target)); blob.extend(a.tobytes())
        acc.append(dict(bufferView=len(views) - 1, componentType=comp, count=len(a), type=kind, **more)); return len(acc) - 1
    for k, p in enumerate(parts):
        at = dict(POSITION=add(p['pos'], 'VEC3', 5126, 34962, min=p['pos'].min(0).tolist(), max=p['pos'].max(0).tolist()), NORMAL=add(p['nor'], 'VEC3', 5126, 34962),
                  TEXCOORD_0=add(p['uv'], 'VEC2', 5126, 34962), COLOR_0=add(p['col'], 'VEC4', 5121, 34962, normalized=True))
        meshes.append(dict(name=f'part-{k}', primitives=[dict(attributes=at, indices=add(p['idx'], 'SCALAR', 5125, 34963), material=0)])); nodes.append(dict(name=f'part-{k}', mesh=k))
    while len(blob) % 4: blob.append(0)
    g = dict(asset=dict(version='2.0', copyright='GPL-3.0-only, see README.md'), scene=0, scenes=[dict(nodes=list(range(len(nodes))))], nodes=nodes, meshes=meshes, accessors=acc, bufferViews=views,
             buffers=[dict(byteLength=len(blob))], images=[dict(uri='atlas.png')], textures=[dict(source=0)], materials=[dict(name='atlas', pbrMetallicRoughness=dict(baseColorTexture=dict(index=0)), alphaMode='MASK', doubleSided=False)])
    j = json.dumps(g).encode(); j += b' ' * (-len(j) % 4)
    path.write_bytes(struct.pack('<4sII', b'glTF', 2, 28 + len(j) + len(blob)) + struct.pack('<I4s', len(j), b'JSON') + j + struct.pack('<I4s', len(blob), b'BIN\0') + bytes(blob))

def read_glb(path):
    b = path.read_bytes(); n = struct.unpack_from('<I', b, 12)[0]; g = json.loads(b[20:20 + n]); blob = b[28 + n:]
    dt = {5120: 'i1', 5121: 'u1', 5122: '<i2', 5123: '<u2', 5125: '<u4', 5126: '<f4'}; w = dict(SCALAR=1, VEC2=2, VEC3=3, VEC4=4)
    def get(i):
        a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; d = np.dtype(dt[a['componentType']]); c = w[a['type']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride', d.itemsize * c)
        r = np.stack([np.frombuffer(blob, d, c, o + k * st) for k in range(a['count'])]) if st != d.itemsize * c else np.frombuffer(blob, d, a['count'] * c, o).reshape(-1, c)
        return r
    out = {}
    for nd in g['nodes']:
        if 'mesh' not in nd or not nd['name'].startswith('part-'): continue
        pr = g['meshes'][nd['mesh']]['primitives'][0]; at = pr['attributes']; c = get(at['COLOR_0'])
        if c.dtype != np.uint8: c = np.rint(np.clip(c / (65535 if c.dtype.kind == 'u' else 1), 0, 1) * 255).astype(np.uint8)
        if c.shape[1] == 3: c = np.c_[c, np.zeros(len(c), np.uint8)]
        pos, nor = get(at['POSITION']).astype(float), get(at['NORMAL']).astype(float)
        if any(k in nd for k in ('translation', 'rotation', 'scale', 'matrix')): raise SystemExit(nd['name'] + ': apply the object transform before exporting')
        out[int(nd['name'].split('-')[1].split('.')[0])] = dict(pos=pos, nor=nor, uv=get(at['TEXCOORD_0']).astype(float), col=c, idx=get(pr['indices']).ravel())
    return [out[k] for k in sorted(out)]

def encode(head, meta, parts):
    lo, span = np.array(meta['lo']), np.array(meta['span']); allp = np.concatenate([p['pos'] for p in parts])
    if (allp < lo - 1e-5).any() or (allp > lo + span + 1e-5).any():  # the model grew: new box
        lo = np.floor(allp.min(0) * 1e6) / 1e6; span = np.ceil((allp.max(0) - lo) * 1e6) / 1e6; meta = dict(meta, lo=lo.tolist(), span=span.tolist())
    big = max(len(p['pos']) for p in parts) > 65535; V, I, vo, io, P = [], [], 0, 0, []
    for old, p in zip(meta['parts'], parts):
        n = len(p['pos']); v = np.zeros((n, meta['stride']), np.uint8)
        v[:, :6] = np.clip(np.rint((p['pos'] - lo) / span * 65535), 0, 65535).astype('<u2').view(np.uint8).reshape(n, 6)
        v[:, 6:8] = oct_encode(p['nor']).view(np.uint8); v[:, 8:12] = np.clip(np.rint(p['uv'] * 65535), 0, 65535).astype('<u2').view(np.uint8).reshape(n, 4); v[:, 12:16] = p['col']
        P.append(dict(old, v=n, i=len(p['idx']), vo=vo, io=io)); V.append(v.tobytes()); I.append(p['idx'].astype('<u4' if big else '<u2').tobytes()); vo += n; io += len(p['idx'])
    meta = dict(meta, idx16=not big, parts=P)
    return head + A + json.dumps(meta, separators=(',', ':'), ensure_ascii=False) + B + base64.b64encode(b''.join(V + I)).decode() + "';\n"

def main(cmd):
    head, meta, raw = read_ts()
    if cmd == 'unpack':
        from PIL import Image
        WORK.mkdir(exist_ok=True); write_glb(WORK / 'mig21.glb', list(parts_of(meta, raw))); (WORK / 'mig21.meta.json').write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding='utf8'); Image.open(ATLAS).save(WORK / 'atlas.png'); print('written', WORK)
    elif cmd == 'pack':
        from PIL import Image
        meta = json.loads((WORK / 'mig21.meta.json').read_text(encoding='utf8')); parts = read_glb(WORK / 'mig21.glb')
        if len(parts) != len(meta['parts']): raise SystemExit(f"{len(parts)} parts in the GLB, {len(meta['parts'])} in the JSON")
        TS.write_text(encode(head, meta, parts), encoding='utf8', newline='\n')
        new, old = Image.open(WORK / 'atlas.png').convert('RGBA'), Image.open(ATLAS).convert('RGBA')
        if new.tobytes() != old.tobytes(): new.save(ATLAS, quality=90, method=6)
        print('packed', TS)
    elif cmd == 'check':
        import tempfile
        f = Path(tempfile.mkdtemp()) / 'a.glb'; write_glb(f, list(parts_of(meta, raw))); new = encode(head, meta, read_glb(f)); i, j = new.index(A), new.index(B)
        m2, r2 = json.loads(new[i + len(A):j]), base64.b64decode(new[j + len(B):new.rindex("'")]); nv = sum(p['v'] for p in meta['parts']) * meta['stride']
        a, b = (np.frombuffer(x[:nv], np.uint8).reshape(-1, meta['stride']) for x in (raw, r2)); keep = [k for k in range(meta['stride']) if k not in (6, 7)]
        # two byte pairs can stand for one normal on the fold of the octahedron: compare the directions they decode to
        same = m2 == meta and raw[nv:] == r2[nv:] and (a[:, keep] == b[:, keep]).all() and np.array_equal(oct_decode(a[:, 6:8].copy().view(np.int8)), oct_decode(b[:, 6:8].copy().view(np.int8)))
        print('identical' if same else 'DIFFERENT'); sys.exit(not same)
    else: raise SystemExit(__doc__)

if __name__ == '__main__': main(sys.argv[1] if len(sys.argv) > 1 else '')
