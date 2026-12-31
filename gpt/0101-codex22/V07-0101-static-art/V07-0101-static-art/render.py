"""Regenerate the five V07 plates and their two fixed-view proofs."""
from io import BytesIO
import os
from pathlib import Path
import subprocess
import sys
import tempfile

from PIL import Image

ROOT = Path(__file__).resolve().parent
NAMES = ("sky-pale", "sky-grade", "mountains", "far-mist", "valley-cloud")


def compose(plates, sky=True, far=True, valley=True):
    base = Image.alpha_composite(plates[int(sky)], plates[2])
    if far:
        base = Image.alpha_composite(base, plates[3])
    if valley:
        base = Image.alpha_composite(base, plates[4])
    return base


def proof(frame, width):
    size = (width, width * 9 // 16)
    if frame.size != size:
        frame = frame.resize(size, Image.Resampling.LANCZOS)
    encoded = BytesIO()
    frame.convert("RGB").save(encoded, format="JPEG", quality=92, optimize=True)
    return encoded.getvalue()


def render(width):
    size = (width, width * 9 // 16)
    with tempfile.TemporaryDirectory(dir=ROOT) as working:
        environment = dict(os.environ, TMPDIR=working, OMP_NUM_THREADS="5")
        program = Path(working) / "renderer"
        subprocess.run(["g++", "-Wall", "-Wextra", "-std=c++17", "-O3", "-fopenmp",
                        str(ROOT / "snowpass.cpp"), "-o", str(program)],
                       check=True, cwd=ROOT, env=environment)
        raw = subprocess.check_output([str(program), str(width)], cwd=ROOT, env=environment)
    length = 4 * size[0] * size[1]
    if len(raw) != length * len(NAMES):
        raise ValueError("Incomplete framebuffer")
    outputs = {}
    plates = []
    for i, name in enumerate(NAMES):
        frame = Image.frombytes("RGBA", size, raw[i * length:(i + 1) * length])
        encoded = BytesIO()
        frame.save(encoded, format="WEBP", quality=94 if i == 2 else 90, method=5)
        outputs[name + ".webp"] = encoded.getvalue()
        plates.append(Image.open(encoded).convert("RGBA"))
    # Keep the plates at the requested resolution. Only proofs may be reduced.
    before = compose(plates, False, False, False)
    after = compose(plates)
    for w in sorted({width, 1600, 1280, 960, 800, 640}, reverse=True):
        if w > width:
            continue
        outputs["before.jpg"] = proof(before, w)
        outputs["after.jpg"] = proof(after, w)
        if sum(map(len, outputs.values())) <= 1_570_000:
            print(f"Plates {size}, proofs {w} x {w * 9 // 16}")
            break
    else:
        raise ValueError("Plates and proofs exceed the allotted file budget")
    for name, data in outputs.items():
        print(f"{name:20s} {len(data):9d} bytes")
        (ROOT / name).write_bytes(data)


if __name__ == "__main__":
    render(int(sys.argv[1]) if len(sys.argv) > 1 else 1920)
