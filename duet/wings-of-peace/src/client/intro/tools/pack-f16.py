"""Convert the exact CC0 F16.glb from SOURCES.md. Python 3 + numpy.
Usage: python pack-f16.py F16.glb a5.bin
No downloads, no files overwritten. This is intentionally not a general GLB reader.
"""
import argparse
import hashlib
import json
import struct
from pathlib import Path

import numpy as np

SOURCE = "3f0d7f6bbb664ddf3361bf3e4d06e199789c0226540fd97b966a7448d8431f0d"
SURFACES = {"canopy": 4, "wing": 5, "stabilator": 6, "fin": 7, "chin": 8, "exhaust": 9}


def read_parts(blob):
    if hashlib.sha256(blob).hexdigest() != SOURCE:
        raise ValueError("Expected Zuujis F16.glb at the revision in SOURCES.md")
    size = int.from_bytes(blob[12:16], "little")
    doc = json.loads(blob[20:20+size])

    def data(idx):
        attr = doc["accessors"][idx]
        view = doc["bufferViews"][attr["bufferView"]]
        offset = 28 + size + view.get("byteOffset", 0) + attr.get("byteOffset", 0)
        count = attr["count"]
        dims = 3 if attr["type"] == "VEC3" else 1
        dtype = {5123: "<u2", 5126: "<f4"}[attr["componentType"]]
        return np.frombuffer(blob, dtype, count*dims, offset).reshape(count, dims)

    for mesh in doc["meshes"]:
        if mesh["name"] == "gear":
            continue
        for prim in mesh["primitives"]:
            faces = data(prim["indices"]).ravel()
            xyz = data(prim["attributes"]["POSITION"])[faces].astype(float)
            nor = data(prim["attributes"]["NORMAL"])[faces].astype(float)
            yield mesh["name"], prim["material"], xyz, nor


def convert(blob):
    verts, indices = {}, []
    for name, mat, points, normals in read_parts(blob):
        part = SURFACES.get(name.split("_")[0], mat)
        if name.endswith("hinge"):
            part = 10
        if part == 9 and mat == 3:
            part = 3
        shared = {}
        for i, pos in enumerate(points):
            shared.setdefault(tuple(pos.round(5)), []).append(i)
        for pos, norm in zip(points, normals):
            refs = normals[shared[tuple(pos.round(5))]]
            smooth = refs[(refs @ norm) > .71].mean(0)
            smooth /= max(np.linalg.norm(smooth), 1e-6)
            raw = struct.pack("<3h3bB", *(pos*3500).round().astype(int),
                              *(smooth*127).round().astype(int), part)
            indices.append(verts.setdefault(raw, len(verts)))
    header = struct.pack("<II", len(verts), len(indices))
    return header + b"".join(verts) + np.array(indices, dtype="<u2").tobytes()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("destination", type=Path)
    args = parser.parse_args()
    packed = convert(args.source.read_bytes())
    with args.destination.open("xb") as output:
        output.write(packed)
    print(len(packed), "bytes", hashlib.sha256(packed).hexdigest())

