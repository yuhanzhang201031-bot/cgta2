"""Recheck the actual PNGs and Cycles outputs, without editing them."""
from pathlib import Path
import hashlib
import json
import platform
import sys

import numpy as np
from PIL import Image, __version__ as pillow
import scipy
from scipy.ndimage import gaussian_filter

ROOT = Path(__file__).resolve().parent
LUMA = np.array([.2126729, .7151522, .0721750])
XYZ = np.array([[.4124564, .3575761, .1804375], LUMA, [.0193339, .1191920, .9503041]])
HASHES = {}


def read(name, size, mode):
    path = ROOT / name
    with Image.open(path) as image:
        if image.size != size or image.mode != mode:
            raise ValueError(f"{name}: unexpected {image.size}, {image.mode}")
        HASHES[name] = hashlib.sha256(path.read_bytes()).hexdigest()
        return np.asarray(image.convert("RGB") if mode == "P" else image, dtype=np.float64)


def frame(name, size=(672, 672)):
    srgb = read(name + ".jpg", size, "RGB") / 255
    return np.where(srgb <= .04045, srgb/12.92, ((srgb+.055)/1.055)**2.4)


def lab(rgb):
    averages = rgb.mean(axis=(0, 1))
    xyz = (XYZ @ averages) / np.array([.95047, 1, 1.08883])
    d = 6/29
    x, y, z = np.where(xyz > d**3, np.cbrt(xyz), xyz/(3*d*d)+4/29)
    return np.array([116*y-16, 500*(x-y), 200*(y-z)])


def corr(a, b):
    return round(float(np.corrcoef(a.ravel(), b.ravel())[0, 1]), 5)


def tile_lags(rgb, period):
    # Non-wrapping Pearson correlation of overlapping pixels.
    luminance = rgb @ LUMA
    result = {}
    for band, signal in [("linear_Y", luminance),
                         ("detail_Y", luminance - gaussian_filter(luminance, 5))]:
        pairs = []
        for i in range(1, 5):
            p = i*period
            pairs.append([corr(signal[:, :-p], signal[:, p:]), corr(signal[:-p], signal[p:])])
        result[band + "_XY_1_to_4"] = pairs
    return result


def seam(data):
    ratios = []
    for axis in [1, 0]:
        adjacent = np.abs(np.diff(data, axis=axis))
        wrap = np.abs(data.take(0, axis=axis) - data.take(-1, axis=axis))
        ratios.append(round(float(wrap.mean()/adjacent.mean()), 5))
    return ratios


def test():
    color = read("soil-color.png", (512, 512), "P")
    roughness = read("soil-roughness.png", (512, 512), "L")
    normal = read("soil-normal-gl.png", (512, 512), "RGB")
    n = normal/127.5 - 1
    max_error = np.abs(np.linalg.norm(n, axis=2)-1).max()
    ratios = {"color": seam(color), "roughness": seam(roughness), "normal": seam(normal)}
    near, far, repeat = frame("near"), frame("far"), frame("repeat")
    frame("raking", (1200, 464))
    step = far.shape[0]//8
    start = (far.shape[0]-step)//2
    center = far[start:start+step, start:start+step]
    matched = near.reshape(step, 8, step, 8, 3).mean(axis=(1, 3))
    labs = {"near": lab(near), "far": lab(far), "far_center": lab(center), "repeat": lab(repeat)}
    delta_center = np.linalg.norm(labs["near"] - labs["far_center"])
    delta_full = np.linalg.norm(labs["near"] - labs["far"])
    results = {
        "versions": {"Python": platform.python_version(), "numpy": np.__version__,
                     "scipy": scipy.__version__, "Pillow": pillow},
        "wrap_step_divided_by_interior_step_XY": ratios,
        "roughness_range": (roughness.min()/255, roughness.max()/255),
        "normal_max_abs_length_error": round(float(max_error), 6),
        "normal_min_Z": round(float(n[..., 2].min()), 5),
        "mean_linear_RGB_to_Lab_D65": {name: v.round(4).tolist() for name, v in labs.items()},
        "deltaE76_same_footprint": round(float(delta_center), 5),
        "deltaE76_full_frames": round(float(delta_full), 5),
        "same_footprint_Y_correlation": corr(matched @ LUMA, center @ LUMA),
        "period_pixels": step,
        "repeat": tile_lags(repeat, step),
        "far": tile_lags(far, step),
        "sha256": HASHES,
    }
    # Review thresholds are local art checks, not general perception standards.
    checks = {
        "edge_steps": all(.75 <= ratio <= 1.25 for pair in ratios.values() for ratio in pair),
        "normal": bool(max_error <= .007 and n[..., 2].min() > 0),
        "near_far_color": bool(delta_center < 1 and delta_full < 2),
        "image_registration": results["same_footprint_Y_correlation"] > .65,
        "repeat_detected": min(results["repeat"]["detail_Y_XY_1_to_4"][0]) > .55,
        "scatter": max(abs(x) for pair in results["far"]["detail_Y_XY_1_to_4"] for x in pair) < .15,
    }
    results["checks"] = checks
    print(json.dumps(results, ensure_ascii=False, indent=2, allow_nan=False))
    return all(checks.values())


if __name__ == "__main__":
    sys.exit(0 if test() else 1)
