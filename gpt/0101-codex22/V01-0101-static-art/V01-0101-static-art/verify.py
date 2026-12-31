"""Read-only checks after bash render.sh. Requires Python 3 and NumPy."""
import os
from pathlib import Path
import subprocess
import numpy as np

os.chdir(Path(__file__).resolve().parent)
os.environ["MAGICK_TEMPORARY_PATH"] = str(Path.cwd())
os.environ["TMPDIR"] = str(Path.cwd())


def run(*args, data=None):
    return subprocess.run(args, check=True, input=data, stdout=subprocess.PIPE).stdout


def check(condition, detail):
    if not condition:
        raise RuntimeError(detail)


size = run("magick", "identify", "-format", "%wx%h", "day.jpg").decode()
w, h = map(int, size.split("x"))
check(w * 9 == h * 16, "expected 16:9")
print("Canvas", size)
print("file                alphaMax   coverage%   centerY%    seamMAE    P99MAE    shiftMAE")
for light in ("day", "dusk"):
    layers = [f"{light}-{key}.webp" for key in ("high", "middle", "low")]
    centers = []
    for path in layers:
        dimensions = run("magick", "identify", "-format", "%wx%h", path).decode()
        check(dimensions == size, path + " size")
        raw = run("magick", path, "-depth", "8", "rgba:-")
        rgba = np.frombuffer(raw, dtype=np.uint8).reshape(h, w, 4)
        alpha = rgba[:, :, 3].astype(np.float32)
        check(alpha.min() == 0 and alpha.max() > 64, path + " transparency")
        center = np.average((np.arange(h) + .5) / h, weights=alpha.sum(axis=1))
        centers.append(center)
        # Ignore arbitrary RGB data under transparent pixels.
        signal = rgba.astype(np.float32)
        signal[:, :, :3] *= alpha[:, :, None] / 255
        seams = np.abs(signal[:, -1] - signal[:, 0]).mean()
        internal = np.abs(np.diff(signal, axis=1)).mean(axis=(0, 2))
        p99 = np.percentile(internal, 99)
        check(seams <= 1.5 * p99 + .5, path + " horizontal seam")
        shift = min(np.abs(alpha - np.roll(alpha, w // n, axis=1)).mean() for n in (2, 4))
        check(shift > 1, path + " repeated opacity pattern")
        coverage = (alpha > 8).mean() * 100
        print(f"{path:19} {alpha.max():7.0f} {coverage:11.2f} {center*100:10.2f}"
              f" {seams:10.3f} {p99:9.3f} {shift:11.3f}")
    check(centers[0] < centers[1] < centers[2], "layer order")
    sky = run("./.windward", light, "sky", str(w))
    rebuilt = run("magick", "-size", size, "-depth", "8", "rgba:-",
                  layers[0], "-compose", "Over", "-composite", layers[1],
                  "-composite", layers[2], "-composite", "-alpha", "off",
                  "-sampling-factor", "4:4:4", "-quality", "91", "jpeg:-", data=sky)
    check(rebuilt == Path(light + ".jpg").read_bytes(), light + " composite differs")
    print(light, "JPEG rebuild from exported layers: byte-identical")
check(Path("day.jpg").read_bytes() != Path("dusk.jpg").read_bytes(), "identical images")
print("PASS")
