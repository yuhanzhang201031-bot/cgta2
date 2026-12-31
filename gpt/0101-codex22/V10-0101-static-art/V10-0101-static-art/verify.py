"""Read-only checks of the standalone files and Blender frame pair."""
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
import struct
import sys

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

ROOT = Path(__file__).resolve().parent


def check_glb(level):
    path = ROOT/f"V10-LOD{level}.glb"
    blob = path.read_bytes()
    magic, version, length, json_length, kind = struct.unpack_from("<4sIII4s", blob)
    assert (magic, version, length, kind) == (b"glTF", 2, len(blob), b"JSON")
    obj = json.loads(blob[20:20+json_length])
    data_size, tag = struct.unpack_from("<I4s", blob, 20+json_length)
    buf = memoryview(blob)[28+json_length:]
    assert tag == b"BIN\0" and len(buf) == data_size
    assert obj["buffers"] == [{"byteLength": data_size}]
    assert len(obj["materials"]) == len(obj["meshes"]) == len(obj["nodes"]) == 1
    assert len(obj["images"]) == 3 and all("uri" not in img for img in obj["images"])

    def view(index):
        v = obj["bufferViews"][index]
        a, size = v["byteOffset"], v["byteLength"]
        assert a % 4 == 0 and 0 <= a < a + size <= data_size
        return buf[a:a+size]

    vertices = np.frombuffer(view(0), dtype="<f4").reshape(-1, 8)
    indices = np.frombuffer(view(1), dtype="<u2").reshape(-1, 3)
    assert np.isfinite(vertices).all() and indices.max() < len(vertices)
    assert len(indices) == (3636, 316)[level]
    assert np.allclose(np.linalg.norm(vertices[:, 3:6], axis=1), 1, atol=.00001)
    assert np.all((vertices[:, 6:] >= 0) & (vertices[:, 6:] <= 1))
    a, b, c = (vertices[indices[:, k]] for k in range(3))
    cross = np.cross((b-a)[:, :3], (c-a)[:, :3])
    assert np.all((cross * a[:, 3:6]).sum(axis=1) > 0)
    uvb, uvc = (b-a)[:, 6:], (c-a)[:, 6:]
    assert np.all(abs(uvb[:, 0]*uvc[:, 1] - uvb[:, 1]*uvc[:, 0]) > 1e-10)
    dimensions = []
    for i, img in enumerate(obj["images"]):
        with Image.open(BytesIO(view(img["bufferView"]))) as im:
            im.load()
            assert im.format == "JPEG" and im.mode == "RGB"
            size = (480, 320) if level else ((960, 640) if i == 2 else (1920, 1280))
            assert im.size == size
            dimensions.append(f"{im.width}x{im.height}")
    print(f"PASS {path.name} / {len(indices)} triangles / {len(blob)} bytes / RGB, normal, ORM",
          *dimensions)
    print("SHA-256", sha256(blob).hexdigest())
    return vertices[:, :3]


def luminance_ssim(a, b):
    # Standard local SSIM on display-space luma with an 11 x 11 Gaussian window.
    def local(arr):
        return gaussian_filter(arr, 1.5, radius=5)
    weights = [.2126, .7152, .0722]
    x, y = a @ weights, b @ weights
    u, v = local(x), local(y)
    c1, c2 = (.01*255)**2, (.03*255)**2
    brightness = (2*u*v+c1)/(u*u+v*v+c1)
    structure = (2*(local(x*y)-u*v)+c2)/(local(x*x+y*y)-u*u-v*v+c2)
    return (brightness*structure)[5:-5, 5:-5].mean()


def check_proof():
    frames = []
    for name, size in (("detail", (960, 640)), ("full", (720, 480)),
                       ("compare-0", (384, 256)), ("compare-1", (384, 256))):
        p = ROOT/(name+".jpg")
        with Image.open(p) as im:
            frame = np.asarray(im, dtype=np.float64)
            assert im.size == size and im.mode == "RGB" and frame.std() > 15
            if name.startswith("compare"):
                frames.append(frame)
        print(f"PASS {p.name} / {size[0]}x{size[1]} / {p.stat().st_size} bytes")
    diff = frames[1] - frames[0]
    print("LOD1 minus LOD0 / decoded 8-bit RGB on the delivered comparison pair")
    print("Mean signed bias R G B:", np.round(diff.mean((0, 1)), 4))
    for name, part in [("all", diff), ("metal", diff[:136]),
                       ("trim", diff[136:147]), ("brick", diff[147:])]:
        print(f"{name:6}  MAE {abs(part).mean():.4f} / 255  "
              f"PSNR {20*np.log10(255/np.sqrt(np.mean(part**2))):.3f} dB")
    print(f"Luma SSIM {luminance_ssim(*frames):.5f}")
    assert np.abs(diff).mean() < 6 and luminance_ssim(*frames) > .90


if __name__ == "__main__":
    near, far = [check_glb(i) for i in (0, 1)]
    assert np.allclose(near.min(axis=0), far.min(axis=0))
    assert np.allclose(near.max(axis=0), far.max(axis=0))
    print("PASS common bounds, UV area, triangle orientation, embedded images")
    check_proof()
    if "--rebuild" in sys.argv:
        import build
        maps = build.atlas()
        for lod in (False, True):
            name, content = build.glb(maps, lod)
            assert content == (ROOT/name).read_bytes()
            print("PASS in-memory rebuild", name)
