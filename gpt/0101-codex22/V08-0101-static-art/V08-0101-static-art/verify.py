"""Read-only verification of maps and actual render outputs."""
from hashlib import sha256
from pathlib import Path
import platform

import numpy as np
import PIL
from PIL import Image
import scipy

ROOT = Path(__file__).resolve().parent


def read(name, size, mode):
    path = ROOT / name
    with Image.open(path) as image:
        image.load()
        assert image.size == size
        data = np.array(image.convert(mode), dtype=float)
    print(f"{name:16} {size[0]}x{size[1]}  {path.stat().st_size:6}  {sha256(path.read_bytes()).hexdigest()}")
    return data


def check_maps():
    size = (960, 600)
    color = read("basecolor.png", size, "RGB")
    roughness = read("roughness.png", size, "L") / 255
    normal = read("normal_gl.png", size, "RGB") / 127.5 - 1
    height = read("relief.png", (480, 300), "L") * (12 / 255)
    error = abs(np.linalg.norm(normal, axis=-1) - 1).max()
    print(f"Roughness {roughness.min():.4f} .. {roughness.max():.4f}")
    print(f"Relief {height.min():.4f} .. {height.max():.4f} mm")
    print(f"Min normal Z {normal[...,2].min():.4f}, max unit length error {error:.5f}")
    assert error < 0.01 and normal[..., 2].min() > 0
    assert 0.4 < roughness.min() < roughness.max() < 1
    # The horizontal/vertical signs differ because PNG rows count down.
    averaged = normal.reshape(300, 2, 480, 2, 3).mean((1, 3))
    for axis, sign in [(1, 1), (0, -1)]:
        slope = sign * (np.roll(height, 1, axis) - np.roll(height, -1, axis))
        corr = np.corrcoef(slope.flat, averaged[..., 1-axis].flat)[0, 1]
        print(f"Height / normal {'X' if axis else 'Y'} correlation {corr:.5f}")
        assert corr > 0.85
    # A diagnostic only. Compare the wrap step against equivalent joint lines.
    for data, key in [(color, "color"), (roughness, "rough"), (normal, "normal"), (height, "relief")]:
        for axis, step in [(0, data.shape[0] // 10), (1, data.shape[1] // 5)]:
            delta = abs(data - np.roll(data, 1, axis))
            indices = np.arange(0, data.shape[axis], step)
            diffs = [delta.take(i, axis=axis).mean() for i in indices]
            print(f"{key:6} {'V' if axis==0 else 'U'} mean abs step at cut {diffs[0]:.5f}, "
                  f"internal references {min(diffs[1:]):.5f} .. {max(diffs[1:]):.5f}")


def check_frames():
    for view in ("near", "far"):
        pair = []
        for sky in ("day", "dusk"):
            frame = read(f"{sky}_{view}.jpg", (1080, 700), "RGB")
            center = frame[175:525, 270:810]
            pair.append(center)
            mean = np.round(center.mean(axis=(0, 1)), 1)
            print(f"Center mean sRGB {mean}, std {center.std():.1f}")
            assert center.std() > 8
        delta = abs(pair[0] - pair[1]).mean()
        assert delta > 10
        print(f"{view} center mean absolute RGB change {delta:.2f}")


if __name__ == "__main__":
    print("Python", platform.python_version(), "numpy", np.__version__,
          "scipy", scipy.__version__, "Pillow", PIL.__version__)
    check_maps()
    check_frames()
    print("PASS")
