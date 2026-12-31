"""V05 | Still Light. A deterministic, two-palette illustration, drawn from primitives."""
from io import BytesIO
from pathlib import Path
import argparse
import hashlib
import math

import numpy as np
from PIL import Image, ImageDraw

W, H, SEA = 1600, 900, 585
SUN = (506, 481)
ROOT = Path(__file__).resolve().parent
X, Y = np.meshgrid(np.arange(W, dtype='f'), np.arange(SEA, dtype='f'))


def rgb(color):
    return np.frombuffer(bytes.fromhex(color), dtype=np.uint8).astype('f')


def mix(a, b, m):
    return a + (b - a) * np.clip(m, 0, 1)[..., None]


def ramp(field, stops, colors):
    palette = np.array([rgb(c) for c in colors])
    return np.stack([np.interp(field, stops, channel).astype('f')
                     for channel in palette.T], axis=-1)


def noise(rng, width, height, rows=SEA, octaves=5, decay=.54):
    result = np.zeros((rows, W), dtype='f')
    for i in range(octaves):
        cells = (max(2, round(rows / height)), max(2, round(W / width)))
        grid = rng.uniform(-1, 1, cells).astype('f')
        result += decay**i * np.asarray(Image.fromarray(grid).resize(
            (W, rows), Image.Resampling.BICUBIC))
        width *= .5
        height *= .5
    return result


def billows(lobes, u, v):
    # Overlapping elliptical brush marks. Tilted planes break up the light side.
    margin = np.full_like(u, -350.)
    shade = np.zeros_like(u)
    for cx, cy, rx, ry in lobes:
        edge = min(rx, ry)
        pad = max(rx, ry) * .3 + 42
        rect = np.s_[max(0, int(cy-ry-pad)):int(cy+ry+pad),
                     max(0, int(cx-rx-pad)):int(cx+rx+pad)]
        dx = (u[rect] - cx) / rx
        dy = (v[rect] - cy) / ry
        depth = (1 - np.sqrt(dx**2 + dy**2)) * edge
        lit = np.clip(.59 - .43*dx - .24*dy - .27*(v[rect]/SEA), 0, 1)
        front = depth >= margin[rect]
        shade[rect] = np.where(front, lit, shade[rect])
        margin[rect] = np.maximum(margin[rect], depth)
    return margin, shade


# Composition in canvas coordinates. Each row is painted once for both versions.
CLOUDS = [
    (0, [(60,504,311,51), (279,530,195,18), (391,538,95,8),
         (560,520,25,3), (623,522,54,5), (686,511,76,11), (731,511,31,28),
         (659,539,108,12), (803,523,117,34), (845,511,58,46),
         (958,522,172,35), (1200,506,208,54), (1465,480,230,85)]),
    (0, [(374,266,57,4), (424,270,68,6), (505,276,19,3),
         (613,219,68,6), (726,222,46,14), (761,223,24,8), (697,226,87,5)]),
    (1, [(-70,309,245,96), (84,334,156,46), (206,352,161,22),
         (331,371,123,9), (13,276,106,88), (141,313,57,47),
         (252,339,58,34), (293,350,44,16)]),
    (1, [(631,410,51,4), (712,416,66,15), (760,390,52,32),
         (816,374,52,51), (859,326,53,33), (883,353,47,49), (919,310,58,84),
         (964,275,42,96), (996,266,58,70), (1022,283,84,100), (1105,227,79,83),
         (1164,184,65,83), (1223,187,103,102),
         (1316,211,83,133), (1409,238,127,83), (1431,235,108,96), (1581,209,108,135),
         (1500,323,286,113), (1281,360,389,104), (1000,411,305,43)]),
    (2, [(927,427,217,17), (1052,407,163,47), (1070,356,73,79),
         (1137,330,81,118), (1222,303,100,108), (1296,307,69,73),
         (1409,293,72,83), (1324,272,50,42), (1526,222,96,96), (1626,216,141,148),
         (1500,350,312,102), (1212,392,176,62)]),
    (3, [(1091,441,218,17), (1242,409,83,38), (1310,398,106,68),
         (1378,361,71,75), (1467,347,116,109), (1546,352,113,94),
         (1650,290,116,121), (1498,407,216,51)]),
]


def skies():
    rng = np.random.default_rng(1501)
    sun_x, sun_y = SUN
    distance = np.hypot(X-sun_x, Y-sun_y)
    glow = np.exp(-(distance / 442)**2)
    haze = noise(rng, 330, 115)
    streak = noise(rng, 360, 24, octaves=6)
    # Distort the thin brush marks around one common arc.
    lines = np.arange(SEA)[:, None] + (.000085*(X-880)**2).astype(int)
    streak = streak[lines.clip(0, SEA-1), X.astype(int)]
    wash = Y + haze*4 + 9*streak
    baseline = ramp(wash, [0,250,440,585], ['4d81aa','86b6d0','f4ccb3','fcc497'])
    revised = ramp(wash, [0,175,322,440,545,585],
                   ['275f90','5398bf','9bc6d2','f8ceb0','ffab81','ffbc8b'])
    skies_rgb = [baseline, revised]
    for i, sky in enumerate(skies_rgb):
        sky[:] = mix(sky, rgb('ffe7ac'), (.49+.11*i)*glow)
        veil = (streak + .35*haze - .52) * np.clip((460-Y)/135, 0, 1)
        sky[:] = mix(sky, rgb(['f7e0cc','ffddc2'][i]), veil * (.44+.14*i))
        sky[:] = mix(sky, rgb('ffdc82'), .67*np.exp(-distance/105))
        sky[:] = mix(sky, rgb('fff8ca'), .73*np.exp(-distance/39))
        sky[:] = mix(sky, rgb('fffeee'), 28.2 - distance)

    coarse = noise(rng, 73, 69, octaves=6)
    fine = noise(rng, 28, 18, octaves=5)
    flow = noise(rng, 134, 71, octaves=6)
    for level, lobes in CLOUDS:
        scale = .40 if level == 0 else .90
        u = X + scale*(coarse*19 + fine*7)
        v = Y + scale*(flow*17 + fine*6 + streak*4)
        shapes = list(lobes)
        for cx, cy, rx, ry in lobes:
            if ry < 23:
                continue
            for _ in range(6):
                angle = rng.uniform(-3.6, .2)
                radius = min(rx, ry) * rng.uniform(.12, .37)
                shapes.append((cx+rx*.86*math.cos(angle), cy+ry*.85*math.sin(angle),
                               radius*1.22, radius))
        depth, lighting = billows(shapes, u, v)
        penumbra = lighting + .13*coarse + .075*fine - .1*flow
        shade = .54*penumbra + .46*(.5+(820-X)/970+(355-Y)/420)
        shade += .13*glow - level*.047 + .042*streak
        rim = np.clip((7+2*coarse-depth) / 5, 0, 1)
        shade += rim * np.clip(penumbra*1.2-.36, 0, .51)
        light = .76*shade + .24*np.round(shade*6)/6
        alpha = np.clip(.5+depth/1.6, 0, 1)
        for i, sky in enumerate(skies_rgb):
            if i == 0:
                colors = ['9c91ab','bba8b4','e4bcc0','f6d1b6','ffe3c6','fff0cc']
            else:
                colors = ['514e7e','786998','c68192','f79879','ffbe7c','ffefb9']
            pigment = ramp(light, [-.12,.14,.34,.52,.72,.92], colors)
            if level == 0:
                pigment = mix(pigment, rgb(['f2c5b5','ef968c'][i]), .41 + .11*glow)
            elif i == 1:
                # Bounce a little peach light into the violet cloud base above the cape.
                bounce = np.clip((Y-339+6*flow+3*fine)/112, 0, 1)
                bounce *= np.clip((X-890)/300, 0, 1)
                pigment = mix(pigment, rgb('ffb598'), .46*bounce**1.7)
            sky[:] = mix(sky, pigment, alpha * (.78 if level == 0 else .99))
    return skies_rgb


def water():
    rng = np.random.default_rng(529)
    rows = H-SEA
    x, t = np.meshgrid(np.arange(W, dtype='f'), np.linspace(0, 1, rows, dtype='f'))
    # Compress the painted wave marks near the horizon.
    def ripples(width, height):
        field = noise(rng, width, height, rows=rows*2, octaves=4)
        return field[np.floor(np.log1p(t*9) * ((rows*2-1)/np.log(10))).astype(int),
                     x.astype(int)]

    small, large = ripples(40, 6), ripples(180, 13)
    wave = large*.55 + small*.65
    sea = ramp(t+.029*wave, [0,.11,.35,.59,.84,1],
               ['d58a87','80769a','3e7595','298898','14617d','183d5e'])
    light = np.exp(-((x-SUN[0])/(125+93*t))**2)
    sea = mix(sea, rgb('ffba87'), light * (1-.73*t))
    sea = mix(sea, rgb('292d56'), (-wave-.22)*.66)
    sea = mix(sea, rgb('97d6ce'), (wave-.08)*.78)
    sea = mix(sea, rgb('ffa46e'), light * np.maximum(.1, 1.6-.99*t+wave))
    flash = np.abs(x-SUN[0]+small*33) / (77+120*t)
    glitter = (.32+.58*t + flash - small*.68-large*.54)
    sea = mix(sea, rgb('fff7c1'), (.86-glitter)*7)
    sea = mix(sea, rgb('fffbe3'), (wave-1.08)*10)
    return sea


# Hand-drawn ridge profiles, ordered by distance. All coordinates are fictional.
RIDGES = [
    (590, [(0,538), (116,512), (219,543), (280,529), (351,562), (450,582), (492,590)],
     7, 'cd8580', 'b87687', 'ffb17e'),
    (592, [(564,592), (613,575), (694,564), (791,520), (878,509), (944,516),
           (1016,495), (1112,522), (1236,498), (1412,525), (1600,474)],
     9, 'a96c80', 'c3818d', 'f1a078'),
    (606, [(0,454), (50,459), (112,493), (148,501), (156,515), (233,538),
           (251,562), (329,586), (346,601), (389,606)],
     11, '704d75', '805776', 'cb776d'),
    (604, [(806,604), (834,594), (855,570), (867,568), (871,553), (898,547),
           (907,538), (936,530), (964,501), (1030,490), (1124,525), (1237,559),
           (1318,526), (1410,540), (1600,524)],
     10, '795078', '965c78', 'd77168'),
    (633, [(885,633), (955,626), (965,601), (998,588), (1000,574), (1047,566),
           (1070,549), (1092,483), (1108,476), (1140,450), (1172,447), (1196,444),
           (1215,442), (1263,455), (1300,470), (1332,470), (1364,504), (1397,503),
           (1428,472), (1480,486), (1517,456), (1567,453), (1600,460)],
     16, '294468', '4a466b', '9e5c62'),
    (663, [(1140,663), (1227,638), (1264,596), (1322,584), (1361,552), (1410,552),
           (1460,506), (1510,512), (1578,482), (1600,486)],
     12, '173a54', '1d304f', '645671'),
    (652, [(0,506), (62,531), (83,565), (141,573), (153,604), (201,611), (221,646),
           (294,652)],
     12, '283456', '403555', 'ac5762'),
    (684, [(781,684), (810,678), (817,667), (834,662), (852,671),
           (892,672), (906,681), (944,684)],
     4, '283451', '263354', 'b3625c'),
]


def coastline():
    rng = np.random.default_rng(616)
    scene = np.zeros((H, W, 3), dtype='f')
    scene[SEA:] = water()
    lock = np.zeros((H, W), bool)
    lock[SEA:] = True
    row = np.arange(W)
    for waterline, knots, roughness, top, lower, light in RIDGES:
        a = knots[0][0]
        b = min(knots[-1][0], W)
        length = b-a
        offsets = np.zeros(length)
        for interval in [44, 18, 7, 3, 1]:
            n = max(2, round(length/interval))
            offsets += np.interp(row[:length], np.linspace(0, length, n),
                                 rng.uniform(-1,1,n))*(interval/44)**.54
        ends = np.ones(length)
        if a > 0:
            ends = np.minimum(ends, row[:length]/42)
        if b < W:
            ends = np.minimum(ends, row[:length][::-1]/42)
        edge = np.interp(row[a:b], *zip(*knots)) + roughness*offsets*ends
        edge = np.clip(edge.astype(int), 0, waterline)
        base = edge.min()
        layers = np.arange(base, waterline)[:,None]
        z = (layers-base)/(waterline-base)
        face = layers >= edge
        field = noise(rng, 95, 66, waterline-base, octaves=6)
        texture = field[:,:length]
        # Diagonal breaks and lit caps on the ridges facing the setting sun.
        facing = 1 if b < SUN[0] else -1
        stagger = (300+row[:length]+facing*(layers-base)*.67).astype(int)
        strata = field[np.arange(waterline-base)[:,None],stagger]
        neighbor = edge[np.clip(row[:length]+facing*30, 0, length-1)]
        lit = (neighbor-edge-(layers-edge)*.38 - 4)
        flank = np.clip((row[:length] - facing*(layers-base)*.22).astype(int), 0, length-1)
        lit = lit[np.arange(waterline-base)[:,None],flank]
        lightness = np.clip(lit/59 + .55*strata + .25*texture, 0, 1)
        pigment = mix(rgb(top), rgb(lower), z**.8)
        pigment = mix(pigment, rgb(light), np.floor(lightness*5)/5*.78)
        pigment *= (1 + (.019*texture + .040*strata))[...,None]
        pigment = mix(pigment, rgb('29274c'), ((z-.92)*6))
        scene[base:waterline,a:b][face] = pigment[face]
        lock[base:waterline,a:b] |= face
        # Reflections only touch the water.
        size = min(H-waterline, 4*(waterline-SEA))
        ripple = noise(rng, 74, 5, size, octaves=3)[:,:length]
        s = np.arange(size)[:,None] / size
        depth = np.clip((waterline-edge)/85, 0, 1)
        albedo = np.clip(depth + ripple*.5 + .25-s*1.38, 0, 1)
        reflection = scene[waterline:waterline+size,a:b]
        reflection[:] = mix(reflection, rgb(lower), albedo*.8*ends)
        for _ in range(int(length/9)):
            x = rng.integers(a,b)
            y = waterline+int(rng.random()**2*8)
            if edge[x-a] < waterline:
                scene[y,x:x+rng.integers(3,37)] = rgb('e6bb9f') if rng.random()<.5 else rgb(top)
    return scene, lock


def silhouette():
    """Fine silhouettes drawn on one shared transparent sheet."""
    ss = 3
    sheet = Image.new('RGBA', (W*ss, H*ss))
    pen = ImageDraw.Draw(sheet)
    rng = np.random.default_rng(7524)
    ink = '#10243c'
    aqua = '#164251'
    wine = '#39263e'

    def scaled(points):
        return [(round(x*ss), round(y*ss)) for x,y in points]

    def stroke(points, color, weight=1):
        pen.line(scaled(points), fill=color, width=round(weight*ss))

    def polygon(points, fill):
        pen.polygon(scaled(points), fill=fill)

    def blade(start, control, end, width, color):
        # A tapered leaf made of two quadratic curves.
        x, y = start
        a, b = control
        u, v = end
        length = max(1., math.hypot(u-x, v-y))
        dx, dy = (v-y)*width/length, (x-u)*width/length

        def edge(sign):
            points = []
            for i in range(13):
                p = i/12
                q = 1-p
                points.append((x*q*q + 2*p*q*(a+sign*dx) + u*p*p,
                               y*q*q + 2*p*q*(b+sign*dy) + v*p*p))
            return points
        polygon(edge(1) + edge(-1)[::-1], fill=color)

    def palm(bx, by, x, y, size):
        for i in range(81):
            t = i/80
            px = bx+(x-bx)*t - 21*size*math.sin(t*math.pi)
            py = by+(y-by)*t
            radius = size*(12-7*t+math.sin(i*3))
            if i:
                stroke([last, (px,py)], wine, int(2*radius+1))
                stroke([last, (px,py)], ink, int(1.65*radius+1))
                stroke([(last[0]+radius,last[1]), (px+radius,py)],
                       '#995451' if i%3 else '#61384a', 1)
            last = (px,py)
        for index, (reach, high, down) in enumerate([
            (-164,104,11), (127,96,-12), (38,96,-46), (-64,115,-56),
            (-147,53,60), (169,46,52), (-81,49,99), (111,29,89),
            (-13,58,76), (86,71,30), (-92,79,12)]):
            direction = 1 if reach > 0 else -1
            color = [ink, '#1c3347', wine, '#1a2a3e'][index%4]
            points = []
            for i in range(42):
                t = i/41
                fx = x+reach*t*size
                fy = y+size*(-2*t*(1-t)*high+down*t*t)
                points.append((fx,fy))
                if i < 3:
                    continue
                arc = size*math.sin(math.pi*t)**.64
                length = arc*rng.uniform(23,46)
                slant = direction*rng.uniform(9,29)*arc
                tip = (fx+slant*.65, fy+length)
                width = arc*rng.uniform(3,8)
                blade((fx,fy),(fx+slant,fy+length*.33),tip,width,color)
                blade((fx,fy),(fx+slant,fy-length*.51),
                      (fx+slant*1.56,fy+length*.13),width*.9,color)
            stroke(points, color, max(1, round(4*size)))
            stroke(points[11:36], '#96584e' if reach>0 else '#425261')
        for _ in range(12):
            cx = x+rng.normal(0,6)*size
            cy = y+rng.uniform(1,15)*size
            pen.ellipse(scaled([(cx-4,cy-2),(cx+4,cy+8)]), fill=ink)

    # A single small sail and its reflection.
    polygon([(669,705),(707,705),(699,711),(678,711)], fill=wine)
    stroke([(689,706),(689,653)],wine,2)
    polygon([(686,657),(686,700),(661,700)], fill='#ffe0b6')
    polygon([(692,668),(704,697),(692,699)], fill='#e48d6a')
    stroke([(662,712),(712,712)],'#eca588')
    for _ in range(29):
        x, y = rng.normal(687,6), 714+int(rng.random()**2*32)
        stroke([(x-5,y),(x+6,y)],rng.choice(['#76576a','#f0ae78','#f4cb95']))

    for x,y,size in [(517,343,9),(580,330,6),(588,348,6),(618,304,11),(659,325,6)]:
        blade((x,y),(x-4,y-size*.94),(x-size,y-size*.16),1.6,'#543650')
        blade((x,y),(x+3,y-size*.57),(x+size*1.27,y-size*.8),1.5,'#543650')

    palm(69,858,176,431,.97)
    palm(62,868,52,556,.67)
    for side in [1,-1]:
        anchor = 0 if side==1 else W
        spread = 335 if side==1 else 407
        elevation = 140 if side==1 else 99
        polygon([(anchor,H-elevation),(anchor+side*spread,H),
                     (anchor,H)],fill=ink)
        for layer in range(3):
            for _ in range(23):
                t = rng.uniform(0,1)
                x = anchor+side*t*spread
                y = H-(1-t)*elevation+layer*28
                for _ in range(11):
                    angle = rng.uniform(-1.34,1.31)
                    length = rng.uniform(18,115)*(1.14-.65*t)
                    dx = math.sin(angle)*length
                    dy = -math.cos(angle)*length
                    colors = [[aqua,'#23505b','#124150','#914958'],
                              ['#123241',ink,'#17414e',wine],
                              ['#0c2033','#112738',ink,ink]][layer]
                    blade((x,y),(x+.4*dx,y+.75*dy-19),
                          (x+dx,y+dy),rng.uniform(4,19),rng.choice(colors))
        for _ in range(18):
            t = rng.uniform(0,.83)
            x = anchor+side*t*spread
            y = H-(1-t)*elevation + rng.uniform(-51,33)
            stroke([(x,y),(x-4,y+29)],'#183243',1.6)
            blade((x-4,y+29),(x+12,y+10),(x+16,y+9),5,'#173a47')
            blade((x-4,y+28),(x-17,y+18),(x-15,y+12),6,'#16323e')
            for _ in range(5):
                blade((x,y),(x,y-8),(x+rng.normal(0,10),y-rng.uniform(2,17)),
                      4,rng.choice(['#ed7b55','#ca4053','#a13552']))
    return np.asarray(sheet.resize((W,H), Image.Resampling.BOX))


def render():
    canvas, fixed = coastline()
    detail = silhouette()
    coverage = detail[..., 3].astype('f')/255
    fixed |= coverage == 1
    exposed = ~fixed[:SEA]
    pictures = []
    for sky in skies():
        canvas[:SEA][exposed] = sky[exposed]
        composite = mix(canvas, detail[...,:3], coverage)
        pixels = np.rint(np.clip(composite, 0, 255)).astype('uint8')
        pictures.append(Image.fromarray(pixels))
    return pictures, fixed


def webp(picture):
    buffer = BytesIO()
    picture.save(buffer, format='WEBP', lossless=True, method=4)
    return buffer.getvalue()

NAMES = ('A-baseline.webp', 'B-coral.webp')
BOARD = 'V05-0101-AB.jpg'


def comparison(pictures):
    """Top = A, bottom = B. The two labels are drawn paths, with no font dependency."""
    width, height = 960, 540
    board = Image.new('RGB', (width, height*2+8), '#112232')
    for index, image in enumerate(pictures):
        y = index*(height+8)
        board.paste(image.resize((width,height), Image.Resampling.LANCZOS), (0,y))
        label = Image.new('RGB', (168,168), '#112232')
        pen = ImageDraw.Draw(label)
        if index == 0:
            pen.line([(47,124),(79,44),(89,44),(121,124)],fill='white',width=12)
            pen.line([(59,100),(110,100)],fill='white',width=11)
        else:
            pen.line([(58,39),(58,129)],fill='white',width=12)
            for top,bottom,extent in [(39,89,113),(78,129,119)]:
                pen.rounded_rectangle((52,top,extent,bottom), radius=22, fill='white')
                pen.rounded_rectangle((62,top+11,extent-12,bottom-11),radius=12,fill='#112232')
                pen.rectangle((59,top+11,78,bottom-11),fill='#112232')
            pen.rectangle((52,39,63,129),fill='white')
        board.paste(label.resize((42,42), Image.Resampling.LANCZOS), (20,y+20))
    buffer = BytesIO()
    board.save(buffer, format='JPEG', quality=85, subsampling=2, optimize=True)
    return buffer.getvalue()


def luma(pixels, x, y):
    patch = pixels[y-5:y+6,x-5:x+6]
    return patch.mean(axis=(0,1)) @ np.array([.2126, .7152, .0722])


def validate(files, fixed):
    decoded = []
    for name in NAMES:
        with Image.open(BytesIO(files[name])) as img:
            assert img.size == (W,H) and img.mode == 'RGB'
            decoded.append(np.asarray(img))
    change = np.any(decoded[0] != decoded[1], axis=-1)
    print(f'Locked pixels {fixed.sum():,}, changes {change[fixed].sum():,}')
    print(f'Below horizon changes {change[SEA:].sum():,}, total changes {change.sum():,}')
    assert not change[fixed].any()
    assert change.any()
    gaps = []
    for name, pixels in zip(NAMES, decoded):
        # 11 x 11 samples just left of the distant peaks.
        cloud = luma(pixels, 692, 513)
        clear = luma(pixels, 692, 481)
        gap = clear-cloud
        gaps.append(gap)
        print(f'{name} sky {clear:.2f}, cloud {cloud:.2f}, difference {gap:.2f}')
    assert 0 < gaps[0] < gaps[1], 'The revised palette lost local separation'
    # The right cape is unobstructed by foreground foliage. Compare 3 px either side.
    column = np.arange(1140, W)
    ridge = fixed[:, column].argmax(axis=0)
    for name, pixels in zip(NAMES, decoded):
        delta = pixels[ridge-3, column].astype(float) - pixels[ridge+3, column]
        separation = delta @ np.array([.2126, .7152, .0722])
        print(f'{name} cape minimum {separation.min():.2f}, median {np.median(separation):.2f}')
        assert separation.min() > 0, 'A cloud is darker than the adjacent cape'


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='Reproduce and verify, without writing files')
    args = parser.parse_args()
    pictures, fixed = render()
    files = {name: webp(pic) for name, pic in zip(NAMES, pictures)}
    files[BOARD] = comparison(pictures)
    validate(files, fixed)
    for name, data in files.items():
        path = ROOT / name
        if args.check or path.exists():
            if path.read_bytes() != data:
                raise ValueError(f'{name} differs. Render in a new folder containing only render.py.')
        else:
            with path.open('xb') as out:
                out.write(data)
        print(name, len(data), hashlib.sha256(data).hexdigest())


if __name__ == '__main__':
    main()
