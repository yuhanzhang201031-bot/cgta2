"""Redraw converted FlightGear dial faces in the aircraft's own language and units.

The FlightGear MiG-21bis faces are English and imperial. For each dial we find
where its needle really points on the face texture (from the needle's rotation
axis and tip, projected onto the face plane and mapped into texture space), give
the needle a new value->angle mapping in the game's units, and paint a new face
whose ticks sit exactly under that mapping. Static faces with English words get
the words replaced. All art here is drawn by this script."""
import math, os
import numpy as np
from PIL import Image, ImageDraw, ImageFont

FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSansCondensed-Bold.ttf'
FONT_R = '/usr/share/fonts/truetype/dejavu/DejaVuSansCondensed.ttf'
if not os.path.exists(FONT): FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
if not os.path.exists(FONT_R): FONT_R = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
STATE = 'ГОСУДАРСТВЕННАЯ СОБСТВЕННОСТЬ'   # "state property", small print on Soviet instruments

def font(px, bold=True): return ImageFont.truetype(FONT if bold else FONT_R, max(6, int(px)))

def plane_fit(P, UV):
    c0 = P.mean(0); u, s, vt = np.linalg.svd(P - c0); e1, e2, n = vt[0], vt[1], vt[2]
    st = np.c_[(P - c0) @ e1, (P - c0) @ e2, np.ones(len(P))]
    A, *_ = np.linalg.lstsq(st, UV, rcond=None)
    def to_uv(p):
        q = p - c0; q = q - n * (q @ n)
        return np.array([q @ e1, q @ e2, 1.0]) @ A
    return to_uv, n

def rot(axis, ang):
    x, y, z = axis / np.linalg.norm(axis); c, s = math.cos(ang), math.sin(ang); C = 1 - c
    return np.array([[c + x*x*C, x*y*C - z*s, x*z*C + y*s], [y*x*C + z*s, c + y*y*C, y*z*C - x*s], [z*x*C - y*s, z*y*C + x*s, c + z*z*C]])

def calibrate(face_meshes, needle, op):
    """Returns (centre px (u,v in 0..1), psi0 deg, sign, tip radius in uv) for a needle op."""
    P = np.concatenate([m.pos for m in face_meshes]); UV = np.concatenate([m.uv for m in face_meshes])
    to_uv, n = plane_fit(P, UV)
    c, a = np.array(op['c']), np.array(op['a'], float)
    a = a / np.linalg.norm(a)
    V = needle.pos
    d = (V - c) - np.outer((V - c) @ a, a); r = np.linalg.norm(d, axis=1)
    tip = V[np.argmax(r)]
    cuv = to_uv(c)
    def psi(deg):
        t = c + rot(a, math.radians(deg)) @ (tip - c); q = to_uv(t) - cuv
        return math.degrees(math.atan2(-(q[1]), q[0]))   # image coords: x right, y down (v up)
    p0, p90 = psi(0), psi(90)
    s = 1 if ((p90 - p0 + 540) % 360 - 180) > 0 else -1
    ruv = float(np.linalg.norm((to_uv(tip) - cuv)[:2]))
    return cuv, p0, s, ruv

def calibrate_psi(face_meshes, needle, op, deg):
    P = np.concatenate([m.pos for m in face_meshes]); UV = np.concatenate([m.uv for m in face_meshes])
    to_uv, n = plane_fit(P, UV)
    c, a = np.array(op['c']), np.array(op['a'], float); a = a / np.linalg.norm(a)
    V = needle.pos; d = (V - c) - np.outer((V - c) @ a, a); tip = V[np.argmax(np.linalg.norm(d, axis=1))]
    q = to_uv(c + rot(a, math.radians(deg)) @ (tip - c)) - to_uv(c)
    return math.degrees(math.atan2(-q[1], q[0]))

def fg_angle(theta_disp, p0, s):
    """theta_disp: degrees clockwise from 12 o'clock as the pilot sees it."""
    psi = theta_disp - 90
    return s * (((psi - p0) + 180) % 360 - 180)

class Face:
    def __init__(s, size=512):
        s.S = size * 2; s.img = Image.new('RGBA', (s.S, s.S), (0, 0, 0, 0)); s.d = ImageDraw.Draw(s.img)
    def setup(s, cuv, R):
        s.cx = cuv[0] * s.S; s.cy = (1 - cuv[1]) * s.S; s.R = R * s.S
    def pt(s, theta, r):
        a = math.radians(theta - 90); return (s.cx + math.cos(a) * r * s.R, s.cy + math.sin(a) * r * s.R)
    def disc(s, col=(14, 15, 16, 255), rim=(30, 32, 34, 255)):
        R = s.R * 1.04
        s.d.ellipse([s.cx - R * 1.2, s.cy - R * 1.2, s.cx + R * 1.2, s.cy + R * 1.2], fill=rim)
        # matte black face with a faint lift toward the top (lacquer catching the sky)
        for k in range(24, 0, -1):
            f = k / 24; g = int(10 + 10 * (1 - f))
            s.d.ellipse([s.cx - R * f, s.cy - R * f - (1 - f) * R * .05, s.cx + R * f, s.cy + R * f - (1 - f) * R * .05], fill=(g, g + 1, g + 2, 255))
    def tick(s, theta, r0, r1, w, col=(236, 232, 218, 255)):
        s.d.line([s.pt(theta, r0), s.pt(theta, r1)], fill=col, width=max(1, int(w * s.S / 512)))
    def text(s, xy, t, px, col=(236, 232, 218, 255), bold=True):
        f = font(px * s.S / 512, bold); b = s.d.textbbox((0, 0), t, font=f)
        s.d.text((xy[0] - (b[2] - b[0]) / 2 - b[0], xy[1] - (b[3] - b[1]) / 2 - b[1]), t, font=f, fill=col)
    def num(s, theta, r, t, px, col=(236, 232, 218, 255)): s.text(s.pt(theta, r), t, px, col)
    def arc(s, t0, t1, r, w, col):
        rr = r * s.R; box = [s.cx - rr, s.cy - rr, s.cx + rr, s.cy + rr]
        s.d.arc(box, t0 - 90, t1 - 90, fill=col, width=max(1, int(w * s.S / 512)))
    def small(s, top, bottom):
        if top: s.text((s.cx, s.cy - s.R * .26), top, 19, (190, 186, 172, 255), bold=False)
        # the state-property mark, small, in the lower part of the face
        s.text((s.cx, s.cy + s.R * .80), bottom, 15, (160, 156, 144, 255), bold=False)
    def out(s, size): return s.img.resize((size, size), Image.LANCZOS)

def scale(f, th, majors, minors, labels=None, num_r=.66, num_px=40, major_w=7, minor_w=3):
    for v in minors: f.tick(th(v), .86, .97, minor_w)
    for i, v in enumerate(majors):
        f.tick(th(v), .78, .97, major_w)
        if labels is not None and labels[i] is not None: f.num(th(v), num_r, labels[i], num_px)

# --------------------------------------------------------------------------- dial designs
# Each design: needles [(object name, FG property, prop->display units, display->theta)], face painter
def lin(v0, v1, t0, t1): return lambda v: t0 + (t1 - t0) * (v - v0) / (v1 - v0)

def designs():
    D = {}
    th = lin(0, 1600, -150, 150)
    def asi(f):
        scale(f, th, list(range(0, 1601, 200)), list(range(0, 1601, 50)), [str(v // 100) for v in range(0, 1601, 200)])
        f.arc(th(1300), th(1600), .935, 10, (196, 48, 36, 255))
        f.text((f.cx, f.cy + f.R * .30), 'КМ/Ч ×100', 26); f.small('СКОРОСТЬ', STATE)
    D['ASI.png'] = dict(needles=[('needle', 'instrumentation/airspeed-indicator/indicated-speed-kt', lambda kt: kt * 1.852, th)], paint=asi,
                        prange=[0, 865])
    tha = lambda m: m / 1000 * 360; thk = lambda m: m / 20000 * 360
    def alt(f):
        scale(f, lambda v: v * 36, list(range(10)), [k / 5 for k in range(50)], [str(v) for v in range(10)], num_r=.66, num_px=44)
        for k in range(0, 20, 2): f.num(k * 18, .40, str(k), 20, (200, 196, 182, 255))
        f.text((f.cx, f.cy + f.R * .22), 'М ×100   КМ', 20); f.small('ВЫСОТА', STATE)
    D['ALT.png'] = dict(needles=[('100-needle', 'instrumentation/altimeter/indicated-altitude-ft', lambda ft: ft * .3048, tha),
                                 ('1000-needle', 'instrumentation/altimeter/indicated-altitude-ft', lambda ft: ft * .3048, thk),
                                 ('10000-needle', 'instrumentation/altimeter/indicated-altitude-ft', lambda ft: ft * .3048, thk)], paint=alt,
                        prange=[0, 66000])
    vs_tab = [(-150, -165), (-50, -120), (-20, -75), (-10, -45), (0, 0), (10, 45), (20, 75), (50, 120), (150, 165)]
    def thv(ms):
        ms = max(-150, min(150, ms))
        for (a, b), (c, d) in zip(vs_tab, vs_tab[1:]):
            if ms <= c: return -90 + b + (d - b) * (ms - a) / (c - a)
        return -90 + 165
    def vsi(f):
        vals = [-150, -50, -20, -10, 0, 10, 20, 50, 150]
        scale(f, thv, vals, [-100, -40, -30, -15, -5, 5, 15, 30, 40, 100], [str(abs(v)) for v in vals], num_px=34)
        f.text((f.cx + f.R * .30, f.cy - f.R * .30), 'ПОДЪЁМ', 18); f.text((f.cx + f.R * .30, f.cy + f.R * .32), 'СПУСК', 18)
        f.text((f.cx - f.R * .05, f.cy), 'М/С', 24); f.small('', STATE)
    D['VSI.png'] = dict(needles=[('needle', 'autopilot/internal/vert-speed-fpm', lambda fpm: fpm / 196.85, thv)], paint=vsi, prange=[-30000, 30000])
    tha2 = lin(-10, 30, -135, 135)
    def aoa(f):
        scale(f, tha2, list(range(-10, 31, 5)), list(range(-10, 31, 1)), [str(v) for v in range(-10, 31, 5)], num_px=34)
        f.arc(tha2(22), tha2(30), .935, 10, (196, 48, 36, 255)); f.text((f.cx, f.cy + f.R * .30), 'α°', 32); f.small('УГОЛ АТАКИ', STATE)
    D['AOA.png'] = dict(needles=[('needle', 'orientation/alpha-deg', lambda d: d, tha2)], paint=aoa, prange=[-10, 30])
    thg = lin(-4, 10, -135, 135)
    def gm(f):
        scale(f, thg, list(range(-4, 11, 2)), list(range(-4, 11)), [str(v) for v in range(-4, 11, 2)], num_px=36)
        f.arc(thg(8.5), thg(10), .935, 10, (196, 48, 36, 255)); f.text((f.cx, f.cy + f.R * .30), 'n', 34); f.small('ПЕРЕГРУЗКА', STATE)
    D['GMeter.png'] = dict(needles=[('needle', 'fdm/jsbsim/accelerations/Nz', lambda g: g, thg)], paint=gm, prange=[-4, 10])
    D['Load.png'] = dict(needles=[('needle', 'fdm/jsbsim/accelerations/Nz', lambda g: g, thg)], paint=gm, prange=[-4, 10])
    the = lin(0, 900, -135, 135)
    def egt(f):
        scale(f, the, list(range(0, 901, 100)), list(range(0, 901, 20)), [str(v // 100) for v in range(0, 901, 100)], num_px=36)
        f.arc(the(780), the(900), .935, 10, (196, 48, 36, 255)); f.text((f.cx, f.cy + f.R * .30), 't°C ×100', 24); f.small('ТЕМП. ГАЗОВ', STATE)
    D['JPT.png'] = dict(needles=[('needle', 'engines/engine/egt-degf', lambda F: (F - 32) * 5 / 9, the)], paint=egt, prange=[32, 1652])
    thr = lin(0, 110, -135, 135)
    def rpm(f):
        scale(f, thr, list(range(0, 111, 10)), list(range(0, 111, 2)), [str(v) for v in range(0, 111, 10)], num_px=30)
        f.arc(thr(101), thr(110), .935, 10, (196, 48, 36, 255)); f.text((f.cx, f.cy + f.R * .30), '%', 30); f.small('ОБОРОТЫ', STATE)
    D['Tachometer.png'] = dict(needles=[('needle', 'engines/engine/n1', lambda p: p, thr)], paint=rpm, prange=[0, 110])
    thn = lin(0, 110, -135, 135); thv2 = lambda p: p * 36
    def n2(f):
        scale(f, thn, list(range(0, 111, 10)), list(range(0, 111, 5)), [str(v) for v in range(0, 111, 10)], num_px=28)
        for k in range(10): f.tick(k * 36, .30, .38, 3, (200, 196, 182, 255)); f.num(k * 36, .46, str(k), 16, (200, 196, 182, 255))
        f.text((f.cx, f.cy + f.R * .62), 'ОБ. %', 22); f.small('', STATE)
    D['N2.png'] = dict(needles=[('bigneedle', 'engines/engine[0]/n2', lambda p: p, thn), ('littleneedle', 'engines/engine[0]/n2', lambda p: p, thv2)], paint=n2, prange=[0, 110])
    thf = lin(0, 3000, -135, 135)
    def fuel(f):
        scale(f, thf, list(range(0, 3001, 500)), list(range(0, 3001, 100)), [str(v // 100) for v in range(0, 3001, 500)], num_px=34)
        f.arc(thf(0), thf(400), .935, 10, (214, 160, 40, 255)); f.text((f.cx, f.cy + f.R * .30), 'КГ ×100', 24); f.small('ТОПЛИВО', STATE)
    D['Fuel.png'] = dict(needles=[('needle', 'consumables/fuel/tank[0]/level-lbs', lambda lb: lb / 2.20462, thf)], paint=fuel, prange=[0, 6614])
    tho = lin(0, 8, -135, 135)
    def oil(f):
        scale(f, tho, list(range(0, 9)), [k / 5 for k in range(41)], [str(v) for v in range(0, 9)], num_px=36)
        f.arc(tho(3), tho(6), .935, 10, (60, 168, 72, 255)); f.text((f.cx, f.cy + f.R * .30), 'КГС/СМ²', 22); f.small('ДАВЛ. МАСЛА', STATE)
    D['Oil.png'] = dict(needles=[('needle', 'engines/engine[0]/oilp-norm', lambda n: n * 8, tho)], paint=oil, prange=[0, 1])
    thm = lin(0, 2.2, -150, 150)
    def mach(f):
        vals = [round(k * .2, 1) for k in range(12)]
        scale(f, thm, vals, [k * .05 for k in range(45)], [('%.1f' % v).replace('.', ',') for v in vals], num_px=28)
        f.text((f.cx, f.cy + f.R * .30), 'М', 40); f.small('ЧИСЛО М', STATE)
    D['Mach.png'] = dict(needles=[('needle', 'instrumentation/airspeed-indicator/indicated-mach', lambda m: m, thm)], paint=mach, prange=[0, 2.2])
    thc = lin(0, 12, -135, 135)
    def cab(f):
        scale(f, thc, list(range(0, 13, 2)), list(range(0, 13)), [str(v) for v in range(0, 13, 2)], num_px=34)
        f.text((f.cx, f.cy + f.R * .30), 'КМ', 28); f.small('ВЫСОТА КАБИНЫ', STATE)
    # cabin altitude: the cockpit is held near 2 km up to 6 km flight altitude, then follows a pressure schedule
    def cabin_km(ft):
        m = ft * .3048
        return min(m, 2000) / 1000 if m < 6000 else (2 + (m - 6000) / 3000) if m < 20000 else 6.7
    D['MV-12.png'] = dict(needles=[('needle', 'instrumentation/altimeter/indicated-altitude-ft', cabin_km, thc)], paint=cab, prange=[0, 70000])
    thff = lin(0, 12, -135, 135)
    def ff(f):
        scale(f, thff, list(range(0, 13, 2)), list(range(0, 13)), [str(v) for v in range(0, 13, 2)], num_px=34)
        f.text((f.cx, f.cy + f.R * .30), 'Т/Ч', 28); f.small('РАСХОД ТОПЛИВА', STATE)
    D['U2-250.png'] = dict(needles=[('needle', 'engines/engine/fuel-flow_pph', lambda pph: pph / 2.20462 / 1000, thff)], paint=ff, prange=[0, 26455])
    thp = lin(0, 1, -135, 135)
    def press(f):
        vals = [0, .2, .4, .6, .8, 1.0]
        scale(f, thp, vals, [k * .05 for k in range(21)], [('%.1f' % v).replace('.', ',') for v in vals], num_px=30)
        f.text((f.cx, f.cy + f.R * .30), 'КГС/СМ²', 22); f.small('ПЕРЕПАД ДАВЛ.', STATE)
    D['UVPD.png'] = dict(needles=[('needle', 'engines/engine[0]/mp-osi', lambda x: x * .6, thp)], paint=press, prange=[0, 1.6667])
    return D

# --------------------------------------------------------------------------- static faces: English words -> Russian
def card(img, letters):
    """Compass card: rebuild with С/В/Ю/З and tens, same orientation as the original (N at the top)."""
    S = img.size[0] * 2; im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    a = np.array(img.convert('RGBA')); bg = tuple(int(x) for x in np.median(a[a[:, :, 3] > 200][:, :3], 0)) + (255,) if (a[:, :, 3] > 200).any() else (16, 16, 16, 255)
    d.ellipse([0, 0, S - 1, S - 1], fill=bg)
    cx = cy = S / 2; R = S / 2 * .96
    for k in range(72):
        th = math.radians(k * 5 - 90); big = k % 6 == 0
        r0 = R * (.84 if big else .90)
        d.line([(cx + math.cos(th) * r0, cy + math.sin(th) * r0), (cx + math.cos(th) * R, cy + math.sin(th) * R)], fill=(236, 232, 218, 255), width=max(1, S // (110 if big else 220)))
    f = ImageFont.truetype(FONT, S // 11)
    for k in range(12):
        deg = k * 30; lab = letters.get(deg, str(deg // 10))
        th = math.radians(deg - 90); x, y = cx + math.cos(th) * R * .68, cy + math.sin(th) * R * .68
        t = Image.new('RGBA', (S // 4, S // 4), (0, 0, 0, 0)); td = ImageDraw.Draw(t); b = td.textbbox((0, 0), lab, font=f)
        td.text((S // 8 - (b[2] - b[0]) / 2 - b[0], S // 8 - (b[3] - b[1]) / 2 - b[1]), lab, font=f, fill=(236, 232, 218, 255) if lab not in ('С',) else (230, 120, 60, 255))
        t = t.rotate(-deg, resample=Image.BICUBIC)
        im.alpha_composite(t, (int(x - S // 8), int(y - S // 8)))
    return im.resize(img.size, Image.LANCZOS)

def relabel(img, boxes):
    """Paint over English words (box in 0..1 image coords) with the local face colour and write the Russian."""
    im = img.convert('RGBA').copy(); W, H = im.size; d = ImageDraw.Draw(im); a = np.array(im)
    for (x0, y0, x1, y1), text, px in boxes:
        X0, Y0, X1, Y1 = int(x0 * W), int(y0 * H), int(x1 * W), int(y1 * H)
        ring = np.concatenate([a[max(0, Y0 - 3):Y0, X0:X1].reshape(-1, 4), a[Y1:Y1 + 3, X0:X1].reshape(-1, 4)])
        col = tuple(int(v) for v in np.median(ring, 0)) if len(ring) else (30, 30, 30, 255)
        d.rectangle([X0, Y0, X1, Y1], fill=col)
        lum = sum(col[:3]) / 3
        f = ImageFont.truetype(FONT, max(7, int(px * H))); b = d.textbbox((0, 0), text, font=f)
        d.text(((X0 + X1) / 2 - (b[2] - b[0]) / 2 - b[0], (Y0 + Y1) / 2 - (b[3] - b[1]) / 2 - b[1]), text, font=f, fill=(20, 20, 20, 255) if lum > 140 else (236, 232, 218, 255))
    return im

STATIC = {
    'Flaps.png': [((.36, .19, .64, .30), 'ЗАКРЫЛКИ', .075), ((.62, .39, .76, .49), 'УБР', .07), ((.35, .68, .50, .79), 'ВЫП', .07)],
    'Gear.png': [((.56, .32, .80, .40), 'УБРАНО', .045), ((.08, .57, .38, .69), 'СИРЕНА', .05), ((.60, .54, .92, .66), 'АВАР. ВЫП.', .045), ((.54, .85, .82, .93), 'ВЫПУЩЕНО', .045)],
    'Volt.png': [((.64, .28, .82, .45), 'В', .15), ((.64, .55, .82, .74), 'А', .15)],
    'PSVUM.png': [((.49, .33, .67, .42), 'ВЫС', .07)],
    'hi02.png': [((.38, .60, .62, .67), 'ГПК', .06)],
}
CARDS = {'HI.png': {0: 'С', 90: 'В', 180: 'Ю', 270: 'З'}, 'hi01.png': {0: 'С', 90: 'В', 180: 'Ю', 270: 'З'}}
