"""Generate two original, self-contained glTF panels. Units are arbitrary art units."""
import io
import json
import math
from pathlib import Path
import struct

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates

ROOT = Path(__file__).resolve().parent
W, H = 1920, 1280
X = np.arange(W, dtype="f")[None, :] + .5
Y = np.arange(H, dtype="f")[:, None] + .5
RNG = np.random.default_rng(101001)
PITCH = 120
FLASH = 546
SIDING = 596
ROW = 55
BRICK = 160
HEADS = [(60 + i*PITCH, h) for i in range(W//PITCH)
         for h in (656, 1152, *([904] if i % 4 == 0 else []))]


def saturate(a):
    return np.clip(a, 0, 1)


def ramp(a, b, x):
    v = saturate((x - a) / (b - a))
    return v*v*(3 - 2*v)


def tint(base, target, mask):
    return base + (np.asarray(target, dtype="f") - base) * mask[..., None]


def noise(dx, dy=None):
    """Independent grayscale fields, horizontally periodic, in texture pixels."""
    nx, ny = max(2, round(W/dx)), max(2, round(H/(dy or dx)))
    lattice = RNG.standard_normal((ny, nx), dtype="f")
    coords = np.array(np.broadcast_arrays(Y*(ny/H), X*(nx/W)), dtype="f")
    return map_coordinates(lattice, coords, order=1, mode="grid-wrap", prefilter=False)


def bricks():
    dust = noise(128, 80)
    grit = RNG.standard_normal((H, W), dtype="f")
    pits = noise(2.2)
    clay = noise(17, 5)
    coarse = noise(55, 24)
    fissure = noise(3.8, 2)
    erosion = .75*noise(9) + .53*fissure + .32*pits + .23*grit
    # Independent bed and perp joints, shifted by half a brick on alternate courses.
    y = Y + 1.05*noise(165, 50) + .6*noise(28, 12) + .65*erosion
    row = np.floor(y/ROW).astype(int)
    x = X + BRICK/2*(row % 2) + 1.6*noise(65, 29) + .95*erosion
    col = np.floor(x/BRICK).astype(int) % (W//BRICK)
    variation = RNG.standard_normal((6, H//ROW+4, W//BRICK), dtype="f")
    warmth, fire, width, course, warp, depth = variation[:, row+1, col]
    px = np.abs(x % BRICK - BRICK/2) - BRICK/2 + 4 + .7*width
    py = np.abs(y % ROW - ROW/2) - ROW/2 + 3.5 + .5*course
    corner = 4 + .8*depth
    sdf = np.hypot(np.maximum(px+corner, 0), np.maximum(py+corner, 0))
    inside = corner - sdf - np.minimum(0, np.maximum(px+corner, py+corner))
    chips = ramp(.8, 2.45, .9*noise(6) + .6*clay + .5*erosion)
    inside -= chips*5*ramp(14, 1, inside)
    face = ramp(-.45, 1, inside)
    rim = ramp(5, .3, inside)*face
    pores = ramp(1.15, 2.25, -pits - .48*grit + .24*coarse)
    flecks = ramp(1.75, 3, grit + .35*pits)
    salt = ramp(.45, 2.3, .89*dust + .42*coarse + .3*clay + .25*grit - .1*fire)
    soot = ramp(.6, 2.1, -coarse*.64 - .45*clay - .76*fire)
    tone = 9*warmth + 7*fire + 6*clay + 6*coarse + 4*fissure + 5*pits + 7*grit
    tone += 9*rim - 37*pores + 36*flecks - 14*chips
    clay_rgb = np.stack((147 + 8*fire, 78 + 7*warmth - 3*fire,
                         54 + 5*warmth - 4*fire), axis=2) + tone[..., None]
    clay_rgb = tint(clay_rgb, (73, 55, 48), .49*soot)
    clay_rgb = tint(clay_rgb, (205, 183, 150), .48*salt)
    cement = 8*coarse + 5*dust + 14*grit + 13*pits - 22*pores
    joint_rgb = np.array([153, 146, 129], dtype="f") + cement[..., None]
    color = tint(joint_rgb, clay_rgb, face)
    color *= 1 - .17*np.exp(-((inside+.9)/1.85)**2)[..., None]
    damp = ramp(125, -15, Y + 20*dust + 10*coarse + 6*clay + 3*pits)
    color *= 1 - .24*damp[..., None]
    # Shallow individual bevels with chipped lips, pitting and rough mortar.
    crest = ramp(-3.3, 5.4, inside)
    relief = crest*(5.4 + .93*depth + .45*warp*(x % BRICK / BRICK - .5))
    relief += (.5*clay + .49*coarse + .25*fissure - .73*pores + .075*grit)*face
    relief += .19*pits + (.24*grit + .24*coarse)*(1 - face)
    ao = .66 + .34*ramp(-3, 4, inside) - .10*pores
    roughness = .91 - .14*face + .04*clay + .025*grit - .15*damp
    return color, relief, ao, roughness, np.zeros_like(face)


def cladding():
    grain = RNG.standard_normal((H, W), dtype="f")
    haze = noise(198, 142)
    mineral = noise(24, 67)
    scratch = noise(1.6, 15)
    drag = noise(6, 93)
    enamel = noise(2)
    stain = .35*drag + .27*scratch + .2*mineral
    rib = abs(X % PITCH - 60)
    joint = abs((X+180) % 480 - 240)
    panel = np.array([3, -7, 6, -2], dtype="f")[((X+420)//480).astype(int) % 4]
    base = 6*haze + 3.4*mineral + 3*grain + 1.6*enamel + 8*stain + panel
    base += 3*ramp(18, 10, rib) - 9*np.exp(-((rib-26)/4)**2)
    base -= 13*np.exp(-((joint-11)/1.8)**2)
    tail = ramp(750, 592, Y - 37*drag - 5*grain)
    paint = np.array([68, 112, 122], dtype="f") + (base - 14*tail)[..., None]
    # Formed ribs keep actual geometry. The two gentle stiffening creases use bump.
    crease = np.exp(-((rib - 42)/3.1)**2)
    relief = .018*grain + .035*enamel + .19*mineral + 1.28*crease
    ao = .995 - .12*np.exp(-((rib-27)/5)**2) - .14*np.exp(-((joint-11)/2)**2)
    ao = ao - .17*tail
    oxide = np.zeros_like(grain)
    halos = oxide.copy()
    heads = oxide.copy()
    for u, v in HEADS:
        region = np.s_[max(0, v-214):v+22, u-30:u+30]
        dx = X[:, u-30:u+30] - u
        dy = v - Y[max(0, v-214):v+22]
        r = np.hypot(dx, dy)
        heads[region] = ramp(8.4, 6, r)
        halos[region] = np.exp(-(r/9.8)**2)
        damage = RNG.uniform(.02, 1)
        length = 29 + 158*damage
        river = dx + .45*drag[region] + .01*dy*math.sin(u)
        streak = np.exp(-abs(river)/(2.1 + 2*damage)) * ramp(-4, 9, dy)
        blot = np.exp(-((r-8)/4.7)**2)
        oxide[region] = damage*(streak*ramp(length, 8, dy) + .75*blot)
    crust = .42*noise(4, 9) + .25*enamel + .21*grain + .42*drag
    margins = np.exp(-((rib-12)/2)**2) + .7*np.exp(-((rib-24)/2.8)**2)
    oxidation = ramp(.13, .94, oxide*(.92 + .51*crust) + .14*tail)
    paint = tint(paint, (114, 60, 29), oxidation*.91)
    spatter = ramp(.32, 1.04, oxide*(1 + .75*crust + .13*grain))
    paint = tint(paint, (156, 72, 29), spatter*.73)
    paint = tint(paint, (71, 49, 34), ramp(.38, .88, halos)*.86)
    wounds = margins*(.63 + .48*crust + .12*haze) + .5*tail + .23*crust
    flake = ramp(1.13, 1.62, wounds + .5*oxide + .24*halos)
    bare = ramp(1.57, 1.94, wounds + .26*oxide)
    paint = tint(paint, (144, 75, 35), flake)
    paint = tint(paint, (161, 150, 132), bare)
    paint = tint(paint, (125, 137, 135), heads)
    paint += (heads*grain*6)[..., None]
    relief -= .26*flake
    ao -= .51*halos - .43*heads
    roughness = .47 + .05*mineral + .035*grain + .2*flake + .12*tail + .17*oxidation
    metallic = .045 + .66*bare + .73*heads
    # Rolled zinc apron, oxide bleed and a folded dark return.
    zinc = 15*noise(3.2) + 7*noise(12) + 12*noise(72, 20) + 6*grain
    zinc_rgb = np.array([152, 163, 159], dtype="f") + zinc[..., None]
    lip = np.exp(-((Y-554)/2.6)**2) + .85*np.exp(-((Y-580)/3)**2)
    rust = ramp(.71, 1.35, lip + .39*crust + .31*mineral + .15*grain)
    zinc_rgb = tint(zinc_rgb, (130, 68, 30), rust)
    zinc_rgb += (28*np.exp(-((Y-577)/1.5)**2) - 26*np.exp(-((Y-554)/1.9)**2))[..., None]
    lower = (Y < SIDING)
    paint = np.where(lower[..., None], zinc_rgb, paint)
    relief = np.where(lower, zinc*.005 - .2*rust, relief)
    ao = np.where(lower, .99 - .21*ramp(553, 546, Y), ao)
    roughness = np.where(lower, .47 + zinc*.003 + .28*rust, roughness)
    metallic = np.where(lower, .79 - .68*rust, metallic)
    return paint, relief, ao, roughness, metallic


def atlas():
    color, bump, ao, rough, metal = bricks()
    for channel, upper in zip((color, bump, ao, rough, metal), cladding()):
        channel[FLASH:] = upper[FLASH:]
    # Soft occlusion from the overhanging flashing, common to both levels.
    ao[:FLASH] *= 1 - .47*np.exp((Y[:FLASH]-FLASH)/13)
    bump = gaussian_filter(bump, .48, mode=("nearest", "wrap"))
    gx = (np.roll(bump, -1, axis=1) - np.roll(bump, 1, axis=1))*.5
    gy = np.gradient(bump, axis=0)
    gy[[FLASH-1, FLASH, SIDING-1, SIDING]] = 0
    normal = np.stack((-gx, -gy, np.ones_like(gx)), axis=2)
    normal /= np.linalg.norm(normal, axis=2, keepdims=True)
    orm = np.stack((ao, rough, metal), axis=2)
    return (np.clip(color, 0, 255), (normal+1)*127.5, saturate(orm)*255)

class Panel:
    """Coordinates use texture pixels, y points up and +z faces the viewer."""
    def __init__(self, far):
        self.vertices = []
        self.indices = []
        self.quad([(0, 0, 0), (W, 0, 0), (W, FLASH, 0), (0, FLASH, 0)])
        if far:
            section = [(0, 42), (12, 42), (25, 17), (60, 17)]
        else:
            section = [(0, 42), (10, 42), (12, 41.5), (13.3, 40.1),
                       (23.5, 19), (25, 17.5), (27, 17), (60, 17)]
        # Preserve the full profile here. Dropping this lip visibly moves the shadow.
        flashing = [(546, 44), (547, 52), (549, 55), (552, 55), (554, 53),
                    (557, 53), (559, 54), (560, 56), (577, 56),
                    (579, 55), (581, 53), (593, 19), (596, 17)]
        folds = [(-x, z) for x, z in reversed(section[1:])] + section
        for offset in range(60, W, PITCH):
            for (x1, z1), (x2, z2) in zip(folds, folds[1:]):
                a, b = x1 + offset, x2 + offset
                self.quad([(a, SIDING, z1), (b, SIDING, z2), (b, H, z2), (a, H, z1)])
                # The exposed ends are closed below the vertical flutes.
                if max(z1, z2) > 17:
                    self.quad([(a, SIDING, 17), (b, SIDING, 17),
                               (b, SIDING, z2), (a, SIDING, z1)],
                              [(a, 601), (b, 601), (b, 611), (a, 611)])
        for (y1, z1), (y2, z2) in zip(flashing, flashing[1:]):
            self.quad([(0, y1, z1), (W, y1, z1), (W, y2, z2), (0, y2, z2)])
        self.quad([(0, FLASH, 0), (W, FLASH, 0), (W, FLASH, flashing[0][1]),
                   (0, FLASH, flashing[0][1])],
                  [(0, 547), (W, 547), (W, 551), (0, 551)])
        if not far:
            for u, v in HEADS:
                self.fastener(u, v)

    def face(self, points, uvs=None):
        a, b, c = np.asarray(points[:3], dtype="f")
        n = np.cross(b-a, c-a)
        n /= np.linalg.norm(n)
        start = len(self.vertices)
        if uvs is None:
            uvs = [(x, y) for x, y, _ in points]
        for (x, y, z), (u, v) in zip(points, uvs):
            self.vertices.append(((x-W/2)/480, (y-H/2)/480, z/480, *n, u/W, 1-v/H))
        self.indices.extend((start, start+1, start+2))
        if len(points) == 4:
            self.indices.extend((start, start+2, start+3))

    def quad(self, points, uvs=None):
        # Drop collapsed end corners at the base of a trapezoidal flute.
        if points[1] == points[2]:
            self.face([points[k] for k in (0, 1, 3)], [uvs[k] for k in (0, 1, 3)])
        elif points[0] == points[3]:
            self.face(points[:3], uvs[:3])
        else:
            self.face(points, uvs)

    def fastener(self, u, v):
        def ring(count, radius, height):
            return [(u + radius*math.cos(a), v + radius*math.sin(a), height)
                    for a in np.arange(count)*2*math.pi/count + .7*math.sin(u+v)]

        for sides, profile in [(12, [(8, 41.9), (7, 43.5), (4.4, 43.5)]),
                               (6, [(5.4, 43.4), (5.4, 47.5), (4.3, 48.5)])]:
            rings = [ring(sides, *p) for p in profile]
            for outer, inner in zip(rings, rings[1:]):
                for i in range(sides):
                    pts = [outer[i-1], outer[i], inner[i], inner[i-1]]
                    self.quad(pts, [(x + (u-x)*(z-42)/22, y + (v-y)*(z-42)/22)
                                    for x, y, z in pts])
        for i in range(6):
            self.face([rings[-1][i-1], rings[-1][i], (u, v, 48.5)])


def encode(array, i, far, normal_field):
    if far:
        # Linear-light averages for color, vector averages for normals.
        pixels = array / 255
        if i == 0:
            pixels = np.where(pixels <= .04045, pixels/12.92, ((pixels+.055)/1.055)**2.4)
        pixels = pixels.reshape(H//4, 4, W//4, 4, 3).mean(axis=(1, 3))
        if i == 0:
            # Flattened brick crests admit extra fill at a distance. Use the
            # unresolved surface slope to attenuate the diffuse response.
            slopes = 1 - (normal_field[..., 2] / 127.5 - 1)
            occlusion = slopes.reshape(H//4, 4, W//4, 4).mean(axis=(1, 3))
            pixels *= 1 - .37*occlusion[..., None]
            pixels = np.where(pixels <= .0031308, 12.92*pixels, 1.055*pixels**(1/2.4)-.055)
        elif i == 1:
            vectors = pixels*2-1
            pixels = .5 + .5*vectors/np.linalg.norm(vectors, axis=2, keepdims=True)
        array = pixels*255
    if not far and i == 2:
        array = array.reshape(H//2, 2, W//2, 2, 3).mean(axis=(1, 3))
    img = Image.fromarray(np.rint(array[::-1]).clip(0, 255).astype("uint8"))
    data = io.BytesIO()
    img.save(data, format="JPEG", quality=(82, 71, 72)[i] if not far else 86,
             subsampling=0 if i else 1, optimize=True)
    return data.getvalue()


def glb(maps, far):
    panel = Panel(far)
    vertices = np.array(panel.vertices, dtype="<f4")
    indices = np.array(panel.indices, dtype="<u2")
    assert len(vertices) < 65536 and np.isfinite(vertices).all()
    blob, views = bytearray(), []

    def append(raw, **kwargs):
        views.append(dict(buffer=0, byteOffset=len(blob), byteLength=len(raw), **kwargs))
        blob.extend(raw)
        blob.extend(b"\x00" * (-len(raw) % 4))
        return len(views)-1

    append(vertices.tobytes(), target=34962, byteStride=32)
    append(indices.tobytes(), target=34963)
    names = ("Paint and clay", "Relief", "Occlusion roughness metalness")
    images = [dict(bufferView=append(encode(a, i, far, maps[1])), mimeType="image/jpeg", name=names[i])
              for i, a in enumerate(maps)]
    label = "V10-" + ("LOD1" if far else "LOD0")
    material = dict(name="V10 / Rain on slate", normalTexture=dict(index=1),
                    occlusionTexture=dict(index=2),
                    pbrMetallicRoughness=dict(baseColorTexture=dict(index=0),
                                              metallicRoughnessTexture=dict(index=2)))
    attrs = dict(POSITION=0, NORMAL=1, TEXCOORD_0=2)
    acc = dict(bufferView=0, componentType=5126, count=len(vertices))
    doc = dict(asset=dict(version="2.0", generator="V10 original / build.py"),
               scene=0, scenes=[dict(nodes=[0])], nodes=[dict(mesh=0, name=label)],
               meshes=[dict(primitives=[dict(attributes=attrs, indices=3, material=0)])],
               materials=[material], images=images, textures=[dict(source=i, sampler=0) for i in range(3)],
               samplers=[dict(wrapS=10497, wrapT=33071, magFilter=9729, minFilter=9987)],
               buffers=[dict(byteLength=len(blob))], bufferViews=views,
               accessors=[dict(acc, type="VEC3", min=vertices[:, :3].min(0).tolist(),
                               max=vertices[:, :3].max(0).tolist()),
                          dict(acc, type="VEC3", byteOffset=12),
                          dict(acc, type="VEC2", byteOffset=24),
                          dict(bufferView=1, componentType=5123, count=len(indices), type="SCALAR")])
    data = json.dumps(doc, separators=(",", ":")).encode()
    data += b" "*(-len(data) % 4)
    raw = (struct.pack("<4sIII4s", b"glTF", 2, 28+len(data)+len(blob), len(data), b"JSON") +
           data + struct.pack("<I4s", len(blob), b"BIN\x00") + blob)
    print(label, len(indices)//3, "triangles,", len(raw), "bytes. Maps:",
          [v["byteLength"] for v in views[2:]])
    return label + ".glb", raw


if __name__ == "__main__":
    fields = atlas()
    results = [glb(fields, far) for far in (False, True)]
    if sum(len(raw) for _, raw in results) > 1_800_000:
        raise RuntimeError("Asset budget exceeded. Reduce JPEG quality before writing.")
    for filename, raw in results:
        (ROOT/filename).write_bytes(raw)
