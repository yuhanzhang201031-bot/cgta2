"""Side silhouette check: model (in-game geometry export) over a public-domain/CC 3-view side drawing.
usage: python3 silo.py <export dir> <id> <ref side crop png> <out png> [title]"""
import sys, os, json
import numpy as np
from PIL import Image, ImageDraw, ImageOps, ImageFont
from collections import deque

def nose_y(m):
    # vertical centre of the silhouette a little behind the nose tip (skips a thin probe)
    cols = np.nonzero(m.any(0))[0]; x0, x1 = cols[0], cols[-1]
    for x in range(x0, x1):
        ys = np.nonzero(m[:, x])[0]
        if len(ys) and ys[-1] - ys[0] > m.shape[0] * .12: return (ys[0] + ys[-1]) / 2, x
    return m.shape[0] / 2, x0

def model_mask(exp, jid, W, top=False):
    meta = json.load(open(os.path.join(exp, 'index.json')))[jid]
    raw = np.fromfile(os.path.join(exp, jid + '.bin'), dtype=np.float32)
    tris = []
    for m in meta['meshes']:
        if m['mat'] in ('jet:light',) or m['basic'] or (m.get('gear') and '--gearup' in sys.argv): continue
        n, o = m['n'], m['offset'] // 4
        p = raw[o:o + n * 3].reshape(-1, 3)
        tris.append(p)
    P = np.vstack(tris); P = P[~np.isnan(P).any(1)]
    u, v = -P[:, 2], (P[:, 0] if top else P[:, 1])
    # length runs from the foremost part that is not a thin probe (pitot, refuelling probe) to the aftmost part
    u0, u1, v0, v1 = u.min(), u.max(), v.min(), v.max()
    # skip a thin probe at the nose: the length starts where the silhouette is first more than 0.14 m deep
    k0 = 2000 / (u1 - u0); colsv = {}
    ui = ((u - u0) * k0).astype(int)
    for i in range(0, len(ui) - 2, 3):
        a_, b_ = ui[i:i + 3].min(), ui[i:i + 3].max(); lo, hi = v[i:i + 3].min(), v[i:i + 3].max()
        for c in range(a_, b_ + 1):
            o = colsv.get(c)
            colsv[c] = (min(o[0], lo), max(o[1], hi)) if o else (lo, hi)
    for c in sorted(colsv):
        if colsv[c][1] - colsv[c][0] > .14: u0 = u0 + c / k0; break
    k = (W - 1) / (u1 - u0); H = int((v1 - v0) * k) + 2
    im = Image.new('L', (W, H), 0); d = ImageDraw.Draw(im)
    U = (u - u0) * k; V = (v1 - v) * k
    for i in range(0, len(U) - 2, 3):
        d.polygon([(U[i], V[i]), (U[i + 1], V[i + 1]), (U[i + 2], V[i + 2])], fill=255)
    return np.array(im) > 0, (u1 - u0)

def ref_mask(path, flip=False, rot=0, shaded=False):
    src = Image.open(path).convert('RGB')
    im = src.point(lambda v: v)
    if flip: im = ImageOps.mirror(im)
    if rot: im = im.rotate(rot, expand=True, fillcolor=(255, 255, 255))
    a = np.array(im).astype(int); g = a.min(2)              # darkest channel: cream paint counts, white paper does not
    line = g < (246 if shaded else 170)
    dil = next((int(x.split('=')[1]) for x in sys.argv if x.startswith('--dilate=')), 0)
    for _ in range(dil):                                      # close hairline gaps in thin line drawings
        l2 = line.copy(); l2[1:] |= line[:-1]; l2[:-1] |= line[1:]; l2[:, 1:] |= line[:, :-1]; l2[:, :-1] |= line[:, 1:]; line = l2
    h, w = g.shape; ext = np.zeros_like(line); q = deque()
    for x in range(w):
        for y in (0, h - 1): q.append((y, x))
    for y in range(h):
        for x in (0, w - 1): q.append((y, x))
    while q:
        y, x = q.popleft()
        if y < 0 or y >= h or x < 0 or x >= w or ext[y, x] or line[y, x]: continue
        ext[y, x] = True; q.extend(((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)))
    m = ~ext
    ys, xs = np.nonzero(m)
    return m[ys.min():ys.max() + 1, xs.min():xs.max() + 1], g

def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]; flip = '--flip' in sys.argv
    exp, jid, ref, out = args[:4]; title = args[4] if len(args) > 4 else jid
    W = 1200
    top = '--top' in sys.argv; shaded = '--shaded' in sys.argv; rot = 90 if '--rot90' in sys.argv else 0
    rm, g = ref_mask(ref, flip, rot, shaded)
    rk = W / rm.shape[1]
    rmi = Image.fromarray((rm * 255).astype('uint8')).resize((W, max(1, int(rm.shape[0] * rk))))
    mm, Lm = model_mask(exp, jid, W, top)
    ra = np.array(rmi) > 127
    ry, _ = nose_y(ra); my, _ = nose_y(mm)                  # aligned on the nose (lengths scaled equal)
    top = int(max(ry, my)) + 10; H = top + int(max(ra.shape[0] - ry, mm.shape[0] - my)) + 10
    H += 80; top += 40
    R = np.zeros((H, W), bool)
    o = int(top - ry); R[o:o + ra.shape[0], :] = ra
    best = None
    for dy in range(-40, 41, 2):                            # then the vertical offset that overlaps best
        M = np.zeros((H, W), bool); o = int(top - my) + dy
        if o < 0 or o + mm.shape[0] > H: continue
        M[o:o + mm.shape[0], :] = mm
        sc = (R & M).sum() / max(1, (R | M).sum())
        if best is None or sc > best[0]: best = (sc, M)
    M = best[1]
    if '--clipbottom' in sys.argv:                          # drawing without landing gear: ignore what hangs below it
        ys = np.nonzero(R.any(1))[0]; M[ys[-1] + 1:, :] = False
    can = np.full((H, W, 3), 245, np.uint8)
    can[R & ~M] = (226, 120, 110); can[M & ~R] = (110, 150, 226); can[R & M] = (175, 175, 190)
    img = Image.fromarray(can)
    pad = Image.new('RGB', (W, H + 60), (255, 255, 255)); pad.paste(img, (0, 50))
    d = ImageDraw.Draw(pad)
    try: f = ImageFont.truetype('/usr/share/fonts/truetype/noto/NotoSansCJK-Regular.ttc', 22)
    except Exception: f = ImageFont.load_default()
    iou = (R & M).sum() / max(1, (R | M).sum())
    d.text((10, 10), f'{title}   red: drawing only   blue: model only   grey: both   overlap {iou:.0%}', fill=(20, 20, 20), font=f)
    pad.save(out); print(jid, f'{iou:.3f}')
    if '--front' in sys.argv:                                # top line over the front half, every 1 % of length
        k = Lm / W; rows = []
        for i in range(0, 51):
            x = int(i * .01 * (W - 1))
            def t1(A):
                ys = np.nonzero(A[:, x])[0]; return '  -  ' if not len(ys) else f'{(top - ys[0]) * k:5.2f}'
            rows.append(f'{i/100:4.2f} {t1(R)} {t1(M)}')
        print('front', ' | '.join(rows))
    if '--fin' in sys.argv:                                  # fin outline: leading/trailing edge (m from nose) at heights over the aft 45 %
        k = Lm / W; x0 = int(W * .55); out = []
        def edges(A, yy):
            row = A[int(yy), x0:]; xs = np.nonzero(row)[0]
            if not len(xs): return None
            # the fin is the run of filled pixels that ends furthest aft
            runs = np.split(xs, np.nonzero(np.diff(xs) > 10)[0] + 1); r = runs[-1]
            return ((r[0] + x0) * k, (r[-1] + x0) * k)
        def topm(A):
            ys = np.nonzero(A[:, x0:].any(1))[0]; return (top - ys[0]) * k
        tr, tm = topm(R), topm(M); out.append(f'fin top  drw {tr:.2f}  mdl {tm:.2f}')
        for f in (.45, .6, .75, .9):
            hh = min(tr, tm) * f; yy = top - hh / k
            out.append(f'h {hh:4.2f}  drw {edges(R, yy)}  mdl {edges(M, yy)}'.replace('np.float64', ''))
        print('\n'.join(out))
    if '--prof' in sys.argv:                                 # top/bottom per 5 % of length, metres above the nose line
        k = Lm / W; rows = []
        for i in range(0, 21):
            x = min(W - 1, int(i * .05 * (W - 1)))
            def tb(A):
                ys = np.nonzero(A[:, x])[0]
                return (None, None) if not len(ys) else ((top - ys[0]) * k, (top - ys[-1]) * k)
            rt, rb = tb(R); mt, mb = tb(M)
            f = lambda v: '  -  ' if v is None else f'{v:5.2f}'
            rows.append(f'{i*.05:4.2f}  drw {f(rt)} {f(rb)}   mdl {f(mt)} {f(mb)}')
        print('\n'.join(rows))

if __name__ == '__main__':
    main()
