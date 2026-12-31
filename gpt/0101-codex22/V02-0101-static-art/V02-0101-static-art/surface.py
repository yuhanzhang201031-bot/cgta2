"""V02 procedural PBR tile. All distances here are in texels. No source imagery."""
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates

ROOT = Path(__file__).resolve().parent
SIZE = 512
SEED = 2010101


def smooth(x):
    x = np.clip(x, 0.0, 1.0)
    return x*x*(3 - 2*x)


def field(rng, sigma):
    n = rng.normal(size=(SIZE, SIZE))
    if sigma:
        n = gaussian_filter(n, sigma, mode="wrap")
    return n / n.std()


def gradient(h, axis):
    return (np.roll(h, -1, axis) - np.roll(h, 1, axis)) * .5


def sediment(rng):
    # Distort band-limited soil layers on a torus. Warp the bands, never the UV seam.
    y, x = np.indices((SIZE, SIZE))
    shift = [c + 6*field(rng, 10) + 1.6*field(rng, 2.4) for c in (y, x)]
    strata = map_coordinates(field(rng, 23), shift, mode="grid-wrap")
    silt = field(rng, 4.6)
    clods = field(rng, 1.45)
    grit = field(rng, .58)
    dust = field(rng, 0)
    compact = smooth(.48 + .28*strata + .18*silt)
    # Discontinuous erosional creases and granular relief.
    crease = (1 - smooth(np.abs(strata + .10*silt)/.15))*smooth(.46 + .44*field(rng, 11))
    pits = smooth((-clods - .85)*.84)
    h = .75*strata + .35*silt + (.38 - .14*compact)*clods + .20*grit + .084*dust
    h -= .44*crease + .26*pits
    value = 5.7*strata + 5.1*silt + 5*clods + 6*grit + 6.8*dust - 14*crease - 10*pits
    iron = .66*field(rng, 14) + .39*silt + .28*grit
    base = [139, 111, 85] + value[..., None] + iron[..., None]*[4.5, -.5, -4.1]
    rough = .86 + .024*clods + .029*dust - .052*compact
    density = field(rng, 19)*.8 + field(rng, 5)*.36
    return h, base, rough, density


def add_stones(rng, height, albedo, rough, density):
    # Intersect tilted half planes, soften the facets and sink the base in dust.
    palette = np.array([[85, 78, 67], [116, 106, 92], [146, 131, 109],
                        [184, 165, 135], [138, 98, 70], [169, 145, 117]])
    tops = np.full_like(height, -100)
    bed = gaussian_filter(height, 2.0, mode="wrap")
    for count, r0, r1 in [(44, 7, 13.5), (242, 3.1, 7), (1200, 1.2, 3.3), (4100, .43, 1.35)]:
        width = int(np.ceil(r1 * 1.65 + 1))
        yy, xx = np.mgrid[-width:width+1, -width:width+1]
        for _ in range(count):
            cy, cx = rng.integers(0, SIZE, 2)
            if rng.random() > .79 + .25*density[cy, cx]:
                continue
            radius = np.exp(rng.uniform(np.log(r0), np.log(r1)))
            ratio = rng.uniform(.48, .96)
            theta = rng.uniform(0, 2*np.pi)
            dx, dy = (xx + rng.uniform(-.5,.5))/radius, (yy + rng.uniform(-.5,.5))/radius
            u = dx*np.cos(theta) + dy*np.sin(theta)
            v = (dy*np.cos(theta) - dx*np.sin(theta))/ratio
            idx = (yy+cy) % SIZE, (xx+cx) % SIZE
            edges = int(rng.integers(5, 10))
            angles = (np.arange(edges) + rng.uniform(-.28, .28, edges))*(2*np.pi/edges)
            planes = [u*np.cos(a) + v*np.sin(a) for a in angles]
            rim = np.maximum.reduce([p * rng.uniform(.86, 1.28) for p in planes])
            grain = height[idx] - bed[idx]
            rim += .066*grain
            # Random sloping caps instead of spherical beads.
            tilt = u*rng.uniform(-.21, .21) + v*rng.uniform(-.21, .21)
            slope = np.minimum.reduce([rng.uniform(.72, 1.12) - rng.uniform(.13, .63)*p for p in planes])
            cap = np.minimum(1.65*(1 - rim), slope + tilt)
            alpha = smooth((1.03 - rim) * radius * ratio * 1.18 + .24)
            scale = rng.uniform(.33, .81)*radius + .20
            top = bed[idx] + cap*scale + grain*.25
            keep = (alpha > 0) & (top > tops[idx])
            if not keep.any():
                continue
            dst = tuple(k[keep] for k in idx)
            tops[dst] = top[keep]
            a = alpha[keep]
            height[dst] += a*(top[keep] - height[dst])
            hue = palette[rng.integers(len(palette))] + rng.normal(0, 9)
            chip = 7*grain[keep] + rng.normal(0, 5, len(a)) + 12*cap[keep]
            color = hue + chip[:, None]
            albedo[dst] += a[:, None]*(color - albedo[dst])
            rough[dst] += a*(rng.uniform(.54, .78) - rough[dst] + .015*grain[keep])


def save_png(name, values):
    pixels = np.clip(np.rint(values), 0, 255).astype(np.uint8)
    image = Image.fromarray(pixels)
    if name == "soil-color":
        # Use a local palette only for the small, muted pigment gamut.
        image = image.quantize(colors=256, method=Image.Quantize.MEDIANCUT)
        error = np.asarray(image.convert("RGB"), float) - pixels
        print("sRGB palette RMS (8-bit codes):", round(np.sqrt(np.mean(error**2)), 3))
    image.save(ROOT / (name + ".png"), compress_level=9)


def generate():
    rng = np.random.default_rng(SEED)
    h, color, roughness, density = sediment(rng)
    add_stones(rng, h, color, roughness, density)
    # Small cavities retain darker earth. Keep the color free of directional light.
    recess = np.maximum(0, gaussian_filter(h, 1.6, mode="wrap") - h)
    color -= (21*np.minimum(recess, 1.08))[..., None]
    # Raster rows increase down the image. Tangent +V points up (OpenGL).
    h = gaussian_filter(h, .46, mode="wrap")
    normal = np.stack((-gradient(h, 1), gradient(h, 0), np.ones_like(h)), axis=-1)
    normal /= np.linalg.norm(normal, axis=-1, keepdims=True)
    save_png("soil-color", color)
    save_png("soil-roughness", roughness*255)
    save_png("soil-normal-gl", (normal + 1)*127.5)


if __name__ == "__main__":
    generate()
