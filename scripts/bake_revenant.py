#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Bake BlackSector's nine-bone suit from the exact AF-BENCH-001 candidate.

Build-time only. The game ships the fitted skin, neither the GLB nor its atlas.
Run with uv run --no-project --with pillow==13.0.0 python scripts/bake_revenant.py INPUT OUTPUT
"""
import argparse
import hashlib
import io
import json
from pathlib import Path
import struct

SOURCE = "cdb2310ab900c395093390e48da2b8a22f63b71364541a2c52edcf24ea9274a6"
VERTEX = struct.Struct("<hhhBBBB")


def smooth(value, lo, hi):
    t = max(0, min(1, (value - lo) / (hi - lo)))
    return t * t * (3 - 2 * t)


def fit(x, y, z):
    """Match the Deep Shift suit at bind pose, facing +Z and grounded at 0."""
    w = abs(x)
    taper = 1 - .18 * smooth(y, 1.23, 1.385)
    joint = 1 if x < 0 else 5
    if y > .735 and w > .19:
        joint += 2
        limb = smooth(w, .19, .244) * (1 - smooth(y, 1.34, 1.51))
        upper = smooth(y, 1.02, 1.19)
    else:
        limb = (1 - smooth(y, .73, .95)) * smooth(w, 0, .06)
        upper = smooth(y, .35, .52)
    strength = round(limb * 255)
    high = round(strength * upper)
    return (round(x * taper * 16384), round(y * 16384), round(z * taper * 16384),
            joint, high, strength - high)


def bake(path):
    from PIL import Image

    with path.open("rb") as stream:
        data = stream.read(3993073)
    # Fixed-layout reader for this exact file only. Reject before parsing.
    if hashlib.sha256(data).hexdigest() != SOURCE:
        raise ValueError("Expected the pinned FOUNDRY AF-BENCH-001 reduced candidate")
    length, = struct.unpack_from("<I", data, 12)
    gltf = json.loads(data[20:20+length])

    def view(i):
        entry = gltf["bufferViews"][i]
        offset = 28 + length + entry["byteOffset"]
        return memoryview(data)[offset:offset+entry["byteLength"]]

    positions = list(struct.iter_unpack("<fff", view(0)))
    lo, hi = gltf["accessors"][0]["min"], gltf["accessors"][0]["max"]
    cx, cz = (lo[0] + hi[0]) / 2, (lo[2] + hi[2]) / 2
    scale = 1.8 / (hi[1] - lo[1])
    # Weld the split corners. Bake one surface tone per vertex for the
    # in-game suit material, dropping the source UVs, names and image.
    vertices, remap = {}, []
    with Image.open(io.BytesIO(view(4))) as atlas:
        pixels = atlas.load()
        for point, (u, v) in zip(positions, struct.iter_unpack("<ff", view(2)), strict=True):
            rgb = pixels[int(u * atlas.width) % atlas.width, int(v * atlas.height) % atlas.height]
            row = vertices.setdefault(point, [len(vertices), 0, 0])
            row[1] += sum(rgb)
            row[2] += 3
            remap.append(row[0])
    indices = [remap[i] for (i,) in struct.iter_unpack("<I", view(3))]
    if len(vertices) != 19179 or len(indices) != 28199 * 3:
        raise ValueError("Unexpected mesh topology")
    out = bytearray(struct.pack("<4sII", b"BSR1", len(vertices), len(indices)))
    for (x, y, z), (_, total, count) in vertices.items():
        row = fit((cz - z) * scale, (y - lo[1]) * scale, (x - cx) * scale)
        out.extend(VERTEX.pack(*row, round(total / count)))
    out.extend(struct.pack(f"<{len(indices)}H", *indices))
    return out


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("candidate", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    packed = bake(args.candidate)
    with args.output.open("xb") as target:
        target.write(packed)
    print(hashlib.sha256(packed).hexdigest(), args.output)
