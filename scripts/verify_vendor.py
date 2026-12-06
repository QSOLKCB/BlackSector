#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
import hashlib
import json
from pathlib import Path

root = Path(__file__).resolve().parents[1]
lock = json.loads((root / "vendor/lock.json").read_text())
count = 0
for donor in lock["donors"]:
    algorithm, field = {"sha1": ("sha1", "gitBlobSha1"), "sha256": ("sha256", "gitBlobSha256")}[donor["objectFormat"]]
    for item in donor["files"]:
        path = (root / item["destination"]).resolve()
        if not path.is_relative_to(root / "vendor"):
            raise SystemExit(f"Invalid vendor path: {path}")
        data = path.read_bytes()
        header = f"blob {len(data)}\0".encode()
        if len(data) != item["bytes"] or hashlib.sha256(data).hexdigest() != item["sha256"] or hashlib.new(algorithm, header + data).hexdigest() != item[field]:
            raise SystemExit(f"Vendor verification failed: {path}")
        count += 1
    for item in donor.get("adaptations", []):
        path = (root / item["destination"]).resolve()
        if not (path.is_relative_to(root / "assets") or path.is_relative_to(root / "src/game/engine")) or hashlib.sha256(path.read_bytes()).hexdigest() != item["sha256"]:
            raise SystemExit(f"Adaptation verification failed: {path}")
        count += 1
print(f"Verified {count} vendor/adapted files")
