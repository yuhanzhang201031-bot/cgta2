"""Measure the full-size RGB8 frames before compression and after delivery decode."""
import hashlib
import numpy as np
from scipy.ndimage import gaussian_filter


def correlations(contrast, axis, first, last):
    # Zero padding avoids wrapping opposite sides of the picture together.
    lines = np.moveaxis(contrast, axis, -1)
    n = lines.shape[-1]
    spectrum = np.fft.rfft(lines, n=2*n)
    products = np.fft.irfft(np.sum(np.abs(spectrum)**2, axis=0))
    energy = np.concatenate(([0.0], np.cumsum(np.sum(lines**2, axis=0))))
    offsets = np.arange(first, last + 1)
    norm = np.sqrt(energy[n-offsets] * (energy[n] - energy[offsets]))
    if np.any(norm == 0):
        raise ValueError("Water region has zero contrast")
    values = products[offsets] / norm
    peak = np.argmax(np.abs(values))
    return values[peak], offsets[peak], values


def measure(image, label):
    if image.size != (2560, 1080) or image.mode != "RGB":
        raise ValueError("This check expects a 2560 by 1080 RGB image")
    pixels = np.asarray(image, dtype=np.float64)
    y = pixels @ np.array([0.2126, 0.7152, 0.0722])
    # Zero-based rows 496 and 497 straddle the horizon in the target composition.
    jump = np.abs(np.diff(y[492:502], axis=0)).mean(axis=1)
    detail = np.diff(y[537:1064], axis=0)
    detail -= detail.mean(axis=1, keepdims=True)
    print(label, hashlib.sha256(image.tobytes()).hexdigest(), "(RGB8)")
    print(f"  horizon mean |dY| = {jump[4]:.4f}, local max = {jump.max():.4f}, "
          f"water RMS dY = {np.sqrt(np.mean(detail**2)):.4f}")
    # Suppress tiny glints and test the slope direction of broader bands, too.
    bands = np.sign(gaussian_filter(y[537:1064], sigma=3.0, order=(1, 0)))
    bands -= bands.mean(axis=1, keepdims=True)
    scores = [jump.max()]
    for name, data in (("fine", detail), ("broad", bands)):
        hx, lag_x, horizontal = correlations(data, 1, 128, 960)
        vy, lag_y, vertical = correlations(data, 0, 48, 216)
        print(f"  {name} X peak {hx:+.5f} at {lag_x}px, X384 {horizontal[384-128]:+.5f}")
        print(f"  {name} Y peak {vy:+.5f} at {lag_y}px, Y96 {vertical[96-48]:+.5f}")
        scores.extend((abs(hx), abs(vy)))
    return scores, horizontal[384-128], vertical[96-48]


def report(art, control, decoded):
    reference, known_x, known_y = measure(control, "Synthetic control")
    fresh = measure(art, "Final render")[0]
    output = measure(decoded, "Decoded WebP")[0]
    delta = np.asarray(art, dtype=np.float64) - np.asarray(decoded, dtype=np.float64)
    print(f"RGB8 encoding error: RMS {np.sqrt(np.mean(delta**2)):.4f}, "
          f"max {np.abs(delta).max():.0f}")
    if np.any(delta):
        raise RuntimeError("Lossless WebP did not match the software render")
    if min(known_x, known_y) < 0.45 or reference[0] < 10.0:
        raise RuntimeError("Expected defects not detected in the synthetic reference")
    for result in (fresh, output):
        if any(actual >= original * 0.5 for actual, original in zip(result, reference)):
            raise RuntimeError("Insufficient improvement against this reference")
    print("PASS: both images under half the control peak for all five checks.")
