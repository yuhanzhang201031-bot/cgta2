"""Verify the delivered, decoded layers and the two proofs. Run with python3 -B check.py."""
from itertools import product
from statistics import median
import hashlib
import platform
import subprocess
from PIL import Image, features

from render import ROOT, NAMES, compose, proof


def require(ok, note):
    if not ok:
        raise ValueError(note)


def verify():
    plates = []
    for name in NAMES:
        path = ROOT / (name + ".webp")
        with Image.open(path) as frame:
            require(frame.format == "WEBP" and not frame.is_animated, path.name)
            require(frame.size == (1920, 1080), path.name)
            plates.append(frame.convert("RGBA"))
    w, h = plates[0].size
    masks = [frame.getchannel("A") for frame in plates]
    for mask in masks[:2]:
        require(mask.getextrema() == (255, 255), "Missing sky pixels")
    for mask in masks[2:]:
        require(mask.getextrema()[0] == 0 and mask.getextrema()[1] > 127, "Bad mask")

    print(platform.system(), platform.machine(), "Python", platform.python_version(),
          "Pillow", Image.__version__, "libwebp", features.version("webp"))
    print(subprocess.check_output(["g++", "-dumpfullversion"], text=True).strip(),
          "g++ / OpenMP")
    print("5 decoded static WebP layers", w, "x", h)
    results = set()
    for switches in product((False, True), repeat=3):
        frame = compose(plates, *switches)
        require(frame.getchannel("A").getextrema() == (255, 255), "Composite hole")
        results.add(hashlib.sha256(frame.tobytes()).digest())
    require(len(results) == 8, "One or more inactive layers")
    print("8 independent opaque composites, 8 distinct pixel digests")
    before = compose(plates, False, False, False)
    after = compose(plates)
    require(before.tobytes() == Image.alpha_composite(plates[0], plates[2]).tobytes(),
            "Disabled layers changed the base")
    for label, frame in (("before", before), ("after", after)):
        path = ROOT / (label + ".jpg")
        with Image.open(path) as jpeg:
            require(jpeg.format == "JPEG" and jpeg.width * 9 == jpeg.height * 16, path.name)
            require(proof(frame, jpeg.width) == path.read_bytes(), "JPEG encoder mismatch")
            print(path.name, jpeg.size, "matches recomposition and encoding")
    for name, mask in zip(NAMES[3:], masks[3:]):
        histogram = mask.histogram()
        print(name, "alpha > 0: %.2f%%, alpha >= 128: %.2f%%" %
              (100 * (1-histogram[0]/(w*h)), 100 * sum(histogram[128:])/(w*h)))

    pale, grade = before.convert("L").load(), after.convert("L").load()
    mountain, far, valley = [m.load() for m in masks[2:]]
    d = w // 320
    crest = [next(y for y in range(h) if mountain[x, y] >= 192) for x in range(w)]
    require(min(crest) > d and max(crest) < h-d, "Clipped peak")
    print("Full crest max alpha (far, valley)",
          max(far[x, y] for x, y in enumerate(crest)),
          max(valley[x, y] for x, y in enumerate(crest)))
    print("All crest samples, offset +/-", d, "pixels")
    edge = []
    for x, y in enumerate(crest):
        if mountain[x, y-d] == 0 and mountain[x, y+d] == 255:
            edge.append((abs(pale[x, y+d]-pale[x, y-d]),
                         abs(grade[x, y+d]-grade[x, y-d]), pale[x, y+d]))
    for label, group in (("all", edge), ("darker", [s for s in edge if s[2]<195]),
                         ("bright", [s for s in edge if s[2]>=195])):
        old, new, _ = zip(*group)
        print(label, len(group), "median", median(old), "->", median(new),
              "dY<10", sum(i<10 for i in old), "->", sum(i<10 for i in new),
              "improved", sum(a<b for a,b in zip(old,new)))
    print("Bright crest only. Region | columns | median dY before | after")
    for lo, hi in ((0, 1), (.18, .28), (.37, .46), (.57, .72), (.84, .96)):
        sample = []
        for x in range(int(w*lo), int(w*hi)):
            y = crest[x]
            if pale[x, y+d] >= 195 and mountain[x, y-d] == 0 and mountain[x, y+d] == 255:
                sample.append((abs(pale[x, y+d]-pale[x, y-d]),
                               abs(grade[x, y+d]-grade[x, y-d])))
        require(len(sample) > 0, "Empty sample")
        old, new = [median(values) for values in zip(*sample)]
        print(f"{lo:5.0%}..{hi:4.0%}  {len(sample):4d}  {old:6.1f}  {new:6.1f}")
        require(new > old, "Bright crest separation decreased")
    print("PASS")


if __name__ == "__main__":
    verify()
