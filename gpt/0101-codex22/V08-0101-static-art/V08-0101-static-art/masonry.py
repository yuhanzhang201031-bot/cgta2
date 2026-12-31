"""Bake a single periodic, original clay and lime field. Units are mm."""
from pathlib import Path
import argparse

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates

ROOT = Path(__file__).resolve().parent
W, H = 960, 600
COLS, ROWS = 5, 10
PITCH = 1.25


def clamp(x):
    return np.clip(x, 0, 1)


def ease(x):
    t = clamp(x)
    return t * t * (3 - 2 * t)


def bake(seed):
    rng = np.random.default_rng(seed)
    y, x = np.indices((H, W), dtype=float) + 0.5

    def noise(sx, sy=None):
        # Sampling a torus keeps the statistics identical across the UV cut.
        nx, ny = max(3, round(W / sx)), max(3, round(H / (sy or sx)))
        lattice = rng.normal(size=(ny, nx))
        out = map_coordinates(lattice, [y * ny / H, x * nx / W],
                              mode="grid-wrap", order=3)
        return (out - out.mean()) / out.std()

    def blur(field, sigma):
        return gaussian_filter(field, sigma, mode="wrap")

    # Shared, warped course lines. All dimensions are periodic.
    drift = noise(105, 70)
    crust = noise(4, 2.8)
    sand = rng.normal(size=(H, W))
    beds = noise(60, 35) * 1.05 + noise(12, 11) * 0.43
    wy = y + beds + crust * 0.45 + sand * 0.19
    wx = x + noise(43, 27) * 1.2 + noise(8) * 0.52 + sand * 0.24
    course = H / ROWS
    lintel = W / COLS
    row = np.floor(wy / course).astype(int) % ROWS
    stagger = (np.arange(ROWS) % 2) * 0.5 + rng.uniform(-0.058, 0.058, ROWS)
    along = (wx / lintel - stagger[row]) % COLS
    joints = np.arange(COLS) + rng.uniform(-0.085, 0.085, (ROWS, COLS))
    # Identify the two actual joints, including bricks crossing U=0.
    col = np.sum(along[..., None] >= joints[row], axis=-1) - 1
    col = np.where(along >= COLS + joints[row, 0], COLS, col)
    left = joints[row, col % COLS] + (col // COLS) * COLS
    right = joints[row, (col + 1) % COLS] + ((col + 1) // COLS) * COLS
    u = (along - (left + right) * 0.5) * lintel
    v = wy % course - course / 2
    col %= COLS

    def brick_random():
        return rng.uniform(-1, 1, (ROWS, COLS))[row, col]

    radius = 3.6 + 1.8 * brick_random()
    dx = abs(u) - (right - left) * lintel / 2 + radius + 3.8 + brick_random()
    dy = abs(v) - course / 2 + radius + 3.35 + 0.8 * brick_random()
    # Distance to a rounded arris, eroded locally by chips and sand.
    distance = radius - np.minimum(np.maximum(dx, dy), 0)
    distance -= np.hypot(np.maximum(dx, 0), np.maximum(dy, 0))
    chips = np.maximum(0, noise(7, 5) + crust * 0.2 - 1.1) ** 1.45
    distance -= chips * 1.8 + 0.35 * noise(3) + 0.2 * sand
    mask = ease((distance + 0.68) / 1.4)
    rim = np.exp(-abs(distance) / 3.3)
    fleck = noise(2.3, 1.7)
    kiln = noise(35, 21)
    strata = noise(24, 3.4)
    fine = noise(7, 1.5)
    cavities = clamp((noise(3.9, 2.3) + 0.42 * sand - 1.52) * 1.1)
    pores = clamp((sand - 1.22) * 0.85)
    inclusions = clamp((fleck - 1.40 - sand * 0.58) * 0.92)
    # Slow undulation and small tool marks are distinct from the joint profile.
    face = 7.6 + brick_random() * 1.13 + u * brick_random() * 0.011
    face += v * brick_random() * 0.025 + kiln * 0.36 + strata * 0.15
    face += fine * 0.065 + crust * 0.17 + sand * 0.10 + 0.09 * fleck
    face -= cavities * 1.28 + pores * 0.53 + 0.4 * inclusions
    face -= rim * (1.45 + chips * 0.54)
    lime = 1.9 + 0.27 * drift + 0.34 * crust + 0.28 * sand - 0.49 * pores
    relief = lime + (face - lime) * ease((distance + 1.5) / 4.6)
    relief = blur(relief, 0.46)
    # A low-pass displacement for the silhouette. Full slopes go into RGB.
    displacement = blur(relief, 0.86).reshape(H // 2, 2, W // 2, 2).mean((1, 3))
    height = np.round(clamp(displacement / 12) * 127).astype('uint8') * 2
    nx = (np.roll(relief, 1, 1) - np.roll(relief, -1, 1)) / (2 * PITCH)
    ny = (np.roll(relief, -1, 0) - np.roll(relief, 1, 0)) / (2 * PITCH)
    normal = np.stack((nx, ny, np.ones_like(nx)), axis=-1)
    normal /= np.linalg.norm(normal, axis=-1, keepdims=True)
    # Spherical lookup, with more samples per degree near the flat normal.
    rings = [0, 3.5, 7, 10.5, 14.5, 19, 24, 30, 37, 45, 55, 66, 78]
    counts = [1, 8, 14, 18, 20, 22, 24, 24, 24, 24, 24, 18, 14]
    lut = []
    for i, (angle, count) in enumerate(zip(rings, counts)):
        a = np.deg2rad(angle)
        for j in range(count):
            phi = (j + (i % 2) * 0.5) * np.pi * 2 / count
            lut.append([np.sin(a) * np.cos(phi), np.sin(a) * np.sin(phi), np.cos(a)])
    from scipy.spatial import cKDTree
    ids = cKDTree(lut).query(normal)[1]
    lookup = np.rint((np.array(lut) + 1) * 127.5).astype('uint8')
    normal_map = Image.fromarray(ids.astype('uint8'))
    normal_map.putpalette(lookup.tobytes())

    # Separate mineral and fired-earth ramps. No illumination or AO baked in.
    fired = brick_random()
    oxidation = brick_random() + 0.17 * drift + 0.17 * kiln
    chalk = clamp((noise(42, 27) * 0.63 + noise(8, 4) * 0.38 +
                   fleck * 0.19 + rim * 0.8 - 0.95) * 0.81)
    tone = 141 + fired * 22 + 3.6 * drift + 6.4 * kiln + 4.3 * strata
    tone += 3.7 * crust + 3.3 * fine + sand * 4.6 + 3.5 * fleck
    tone += 29 * inclusions + 24 * chalk - 20 * cavities - 14 * pores
    tone -= 4 * rim + 6 * chips
    mortar = 164 + 6 * drift + 6 * crust + 8 * sand - 14 * pores + 8 * fleck
    shade = clamp(0.49 + oxidation * 0.38 + 0.09 * strata + sand * 0.03)
    warm = clamp(0.38 * kiln + brick_random() * 0.65 + 0.31)
    blue = tone * (0.536 - shade * 0.168 - 0.04 * warm)
    green = tone * (0.665 - shade * 0.126 + 0.047 * warm)
    clay_rgb = np.stack([tone, green, blue], axis=-1)
    lime_rgb = mortar[..., None] * [1, 0.932, 0.83]
    residue = clamp(chalk * 0.88 + 0.11 * rim + 0.25 * inclusions)
    clay_rgb += (lime_rgb - clay_rgb) * residue[..., None]
    rgb = lime_rgb + (clay_rgb - lime_rgb) * mask[..., None]
    color = Image.fromarray(np.clip(np.rint(rgb), 0, 255).astype('uint8'))
    color = color.quantize(256, dither=Image.Dither.NONE)
    grain = 0.721 + brick_random() * 0.047 + kiln * 0.027 + 0.023 * strata
    grain += sand * 0.018 + 0.036 * crust + 0.064 * cavities + 0.032 * chalk
    roughness = (0.867 + sand * 0.033 + 0.029 * crust) * (1 - mask) + grain * mask
    rough = np.rint(np.clip(roughness, 0.5, 0.972) * 51).astype('uint8') * 5
    return {"basecolor": color, "roughness": Image.fromarray(rough),
            "normal_gl": normal_map, "relief": Image.fromarray(height)}


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--seed", type=int, default=8101)
    opts = parser.parse_args()
    for name, image in bake(opts.seed).items():
        path = ROOT / (name + ".png")
        image.save(path, optimize=True)
        print(name, image.size, image.mode, path.stat().st_size)
