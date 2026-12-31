# Afterburner pass 3: turbulent, temperature-coloured plumes with ring-shaped shock
# (Mach) rings and heat haze, composited onto the source frames before edit/grade.
# Positions: dense tracking (frames 74-113, track.json) + hand-measured keyframes.
import sys, json, math, numpy as np
from PIL import Image, ImageFilter
src, out, trk = sys.argv[1], sys.argv[2], sys.argv[3]
T = json.load(open(trk))
key = {'R': {40:(38,404),44:(75,410),52:(160,430),60:(237,467),68:(328,530),114:(546,371),116:(505,327),
             118:(455,285),120:(410,252),122:(371,222),125:(321,189)},
       'L': {76:(280,490),114:(430,439),116:(406,390),118:(375,344),120:(342,305),122:(312,267),125:(270,224)}}
for f, v in T.items():
    for nm, (x, y, _) in v.items():
        f = int(f)
        if (nm == 'R' and 74 <= f <= 113) or (nm == 'L' and 85 <= f <= 113): key[nm][f] = (x, y)

def interp(tab, f):
    ks = sorted(tab)
    if f < ks[0] or f > ks[-1]: return None
    for a, b in zip(ks, ks[1:]):
        if a <= f <= b:
            t = (f - a) / (b - a) if b > a else 0
            return tuple(tab[a][i] * (1 - t) + tab[b][i] * t for i in range(2))
    return tab[ks[-1]]

def lerpk(tab, f):
    ks = sorted(tab)
    if f <= ks[0]: v = np.array(tab[ks[0]], float)
    elif f >= ks[-1]: v = np.array(tab[ks[-1]], float)
    else:
        for a, b in zip(ks, ks[1:]):
            if a <= f <= b:
                t = (f - a) / (b - a); v = np.array(tab[a], float) * (1 - t) + np.array(tab[b], float) * t; break
    return tuple(v) if v.ndim else float(v)

RAD  = {40:16,52:17,60:15,68:13,76:11,86:17,96:25,104:31,110:31,114:27,118:22,122:17,125:14}
DIR  = {40:(-1,0.02),58:(-1,0.05),68:(-0.85,0.5),80:(-0.55,0.8),96:(-0.25,1),110:(-0.3,0.95),125:(-0.4,0.9)}
LEN  = {40:17,58:16,68:10,80:7.5,96:5.2,110:5.0,125:4.4}      # screen length of the plume, in nozzle radii
SIDE = {40:1,58:1,68:0.75,80:0.5,96:0.22,110:0.25,125:0.3}  # sin(angle between plume axis and view ray)
GROUND = {40:1,88:1,96:0.6,108:0.4,114:0}

rng = np.random.default_rng(11)
H, W = 720, 1280

def fbm_tex(seed, h, w, octaves=5):
    g = np.random.default_rng(seed); acc = np.zeros((h, w), np.float32); amp = 1; tot = 0
    for o in range(octaves):
        gh, gw = max(2, h >> (octaves - o)), max(2, w >> (octaves - o))
        layer = g.random((gh, gw)).astype(np.float32)
        layer = np.asarray(Image.fromarray(layer, 'F').resize((w, h), Image.BICUBIC), np.float32)
        acc += amp * layer; tot += amp; amp *= 0.55
    acc /= tot; acc = (acc - acc.min()) / (acc.max() - acc.min())
    return acc
NA = fbm_tex(1, 256, 1024); NB = fbm_tex(2, 256, 1024); NC = fbm_tex(3, 256, 1024)

def sample(tex, uu, vv):
    """Bilinear, tiling lookup of a noise texture at float coordinates."""
    h, w = tex.shape
    x = np.mod(uu, w); y = np.mod(vv, h)
    x0 = np.floor(x).astype(np.int32); y0 = np.floor(y).astype(np.int32)
    fx = x - x0; fy = y - y0; x0 %= w; y0 %= h
    x1 = (x0 + 1) % w; y1 = (y0 + 1) % h
    return (tex[y0, x0] * (1 - fx) * (1 - fy) + tex[y0, x1] * fx * (1 - fy) +
            tex[y1, x0] * (1 - fx) * fy + tex[y1, x1] * fx * fy)

# temperature -> colour ramp (soot red .. orange .. yellow .. near white), linear light
RAMP_T = np.array([0.0, 0.12, 0.3, 0.5, 0.7, 0.88, 1.0])
RAMP_C = np.array([[0, 0, 0], [0.35, 0.04, 0.01], [0.95, 0.24, 0.03], [1.0, 0.52, 0.10],
                   [1.0, 0.76, 0.32], [1.0, 0.92, 0.70], [1.0, 0.98, 0.94]], np.float32)
def ramp(t):
    t = np.clip(t, 0, 1); out = np.empty(t.shape + (3,), np.float32)
    for c in range(3): out[..., c] = np.interp(t, RAMP_T, RAMP_C[:, c])
    return out

def plume(acc, haze, cx, cy, r, d, L, side, f, seed, ground, heat):
    d = np.array(d, np.float32); d /= np.linalg.norm(d); n = np.array([-d[1], d[0]], np.float32)
    Lp = L * r
    # work inside a box around the plume only
    ext = Lp + 8 * r
    x0, x1 = int(max(0, cx - ext)), int(min(W, cx + ext)); y0, y1 = int(max(0, cy - ext)), int(min(H, cy + ext))
    if x1 <= x0 or y1 <= y0: return
    yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32)
    u = (xx - cx) * d[0] + (yy - cy) * d[1]; v = (xx - cx) * n[0] + (yy - cy) * n[1]
    a = u / max(Lp, 1)                        # 0 at the nozzle, 1 at the visible tip
    # turbulence advected downstream, with domain warping for wispy, non-geometric edges
    su, sv = u / r * 26, v / r * 26
    flow = f * 38 + seed * 300
    w1 = sample(NB, su * 0.6 - flow * 0.7, sv * 0.6 + seed * 50) - 0.5
    w2 = sample(NC, su * 0.6 - flow * 0.7 + 400, sv * 0.6 + 90) - 0.5
    turb = sample(NA, su - flow + w1 * 90, sv + w2 * 70)
    fine = sample(NB, su * 2.3 - flow * 1.6, sv * 2.3 + 30)
    # plume radius: swells a little past the nozzle, then necks down, frayed by turbulence
    R = r * (0.82 + 0.28 * np.clip(a * 3, 0, 1) - 0.62 * np.clip(a, 0, 1) ** 1.6) * (0.8 + 0.45 * turb)
    R = R * (1 + (1 - side) * 0.9 * np.clip(a, 0, 1))      # a plume coming at the camera opens up in perspective
    R = np.maximum(R, 0.6)
    radial = np.exp(-(v / R) ** 2 * 1.7)
    along = np.clip((u + 0.35 * r) / (0.5 * r), 0, 1) * np.clip(1 - a, 0, 1) ** (0.8 + 0.6 * (1 - turb))
    temp = radial * along * (0.55 + 0.75 * turb) * (0.8 + 0.35 * fine) * heat
    temp = temp - 0.16 * (1 - turb) * (0.4 + np.clip(a, 0, 1))           # breaks the edge into licks instead of a clean cone
    # hotter, brighter core that wanders with the turbulence
    core = np.exp(-(v / (R * (0.45 + 0.2 * turb + 0.15 * (1 - side)))) ** 2 * 2) * np.clip(1 - a / 0.55, 0, 1) ** 0.8 * np.clip((u + 0.2 * r) / (0.4 * r), 0, 1)
    temp = np.clip(temp * 1.0 + core * (0.12 + 0.2 * side) * heat, 0, 1.1)
    col = ramp(temp) * (np.clip(temp, 0, 1) ** 1.1)[..., None] * 1.15
    # violet/blue cast in the hot transparent zone just behind the nozzle; strength varies frame to frame
    tint = rng.uniform(0.15, 0.45)
    bz = np.exp(-(v / (0.55 * r)) ** 2 * 2) * np.clip(1 - u / (1.6 * r), 0, 1) * (u > -0.2 * r)
    col += bz[..., None] * np.array([0.35, 0.32, 0.95], np.float32) * tint

    # shock (Mach) rings: each is a ring around the plume axis, seen in perspective.
    # Thin and lens-like from the side, open ellipses as the axis turns toward the camera.
    cosv = math.sqrt(max(0.0, 1 - side ** 2))
    spacing = 1.25 * r * side if side > 0.5 else Lp * 0.15  # foreshortened spacing on screen
    nring = 5 if side > 0.4 else 4
    start = 0.85 * r * max(side, 0.3)
    rings = np.zeros_like(u)
    for k in range(nring):
        uk = start + k * spacing * (1 + 0.06 * k) + rng.normal(0, 0.05 * r)
        ra = r * (0.7 - 0.07 * k) * rng.uniform(0.9, 1.08)     # ring radius across the plume
        rb = max(ra * cosv, 0.26 * r)                          # apparent depth of the ring
        du = u - uk
        e = np.sqrt((du / rb) ** 2 + (v / ra) ** 2)
        wob = 0.85 + 0.3 * sample(NC, np.arctan2(v, du) * 40 + f * 9 + k * 70, k * 30.0)  # uneven brightness around the ring
        rim = np.exp(-((e - 1) / 0.24) ** 2) * wob
        fill = np.exp(-(e / 0.7) ** 2) * 0.18                    # faint glow inside the ring
        bright = (0.95 - 0.17 * k) * rng.uniform(0.75, 1.1) * heat
        rings += (rim * 0.8 + fill * 0.55) * max(bright, 0)
    rings *= np.clip(1 - a * 0.9, 0, 1) * (0.7 + 0.5 * turb) * (0.35 + 0.65 * side)
    rc = np.array([1.0, 0.86, 0.62], np.float32) * rng.uniform(0.9, 1.05) + np.array([0, 0.04, 0.12]) * rng.uniform(0, 1)
    col += rings[..., None] * rc * (1.0 + 1.1 * side)

    # nozzle face, glow on the airframe, light on the deck / reflection on the sea
    dist2 = (xx - cx) ** 2 + (yy - cy) ** 2
    face = np.exp(-(dist2 / (0.66 * r) ** 2) ** 1.4) * (0.9 + 0.2 * fine)
    col += face[..., None] * np.array([1.0, 0.9, 0.72], np.float32) * 0.95 * heat
    glow = np.exp(-dist2 / (3.4 * r) ** 2); spill = np.exp(-dist2 / (7.5 * r) ** 2)
    warm = ramp(np.full(1, 0.42 + 0.1 * heat))[0]
    col += glow[..., None] * warm * 0.4 * heat + spill[..., None] * warm * 0.1 * heat
    if ground > 0:
        gy = cy + 3.2 * r
        refl = np.exp(-((xx - cx) / (2.2 * r)) ** 2 - ((yy - gy) / (3.8 * r)) ** 2) * (0.75 + 0.5 * turb)
        col += refl[..., None] * warm * 0.16 * ground * heat
    acc[y0:y1, x0:x1] += col
    # heat shimmer behind and around the plume
    hz = np.exp(-(v / (2.2 * R)) ** 2) * np.clip((u + r) / r, 0, 1) * np.clip(1.6 - a, 0, 1)
    haze[y0:y1, x0:x1] = np.maximum(haze[y0:y1, x0:x1], hz)

yyF, xxF = np.mgrid[0:H, 0:W].astype(np.float32)
FR = [int(x) for x in sys.argv[4].split(',')] if len(sys.argv) > 4 else range(1, 126)
for f in FR:
    im = np.asarray(Image.open(f'{src}/{f:04d}.png').convert('RGB'), np.float32) / 255
    acc = np.zeros_like(im); haze = np.zeros((H, W), np.float32); lit = False
    for seed, nm in enumerate(('R', 'L')):
        p = interp(key[nm], f)
        if p is None: continue
        r = lerpk(RAD, f); dvec = lerpk(DIR, f); L = lerpk(LEN, f) * rng.uniform(0.88, 1.1); side = lerpk(SIDE, f)
        fin = min(1, (f - min(key[nm])) / 5 + 0.2)
        heat = fin * rng.uniform(0.85, 1.08)                  # each engine flickers on its own
        plume(acc, haze, p[0], p[1], r, dvec, L, side, f, seed, lerpk(GROUND, f), heat); lit = True
    if lit:
        # refract the background through the hot air before adding light
        dx = (sample(NA, xxF * 0.9 + f * 13, yyF * 0.9) - 0.5) * 7 * haze
        dy = (sample(NB, xxF * 0.9, yyF * 0.9 - f * 17) - 0.5) * 7 * haze
        sx = np.clip(xxF + dx, 0, W - 1).astype(np.int32); sy = np.clip(yyF + dy, 0, H - 1).astype(np.int32)
        im = im[sy, sx]
        # soft bloom so the hottest parts bleed light like a camera would
        bl = np.asarray(Image.fromarray((np.clip(acc, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(9)), np.float32) / 255
        acc = acc + bl * 0.55
    outim = 1 - (1 - im) * (1 - np.clip(acc, 0, 1))
    Image.fromarray((np.clip(outim, 0, 1) * 255 + 0.5).astype(np.uint8)).save(f'{out}/{f:04d}.png', compress_level=1)
print('ok')
