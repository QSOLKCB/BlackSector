#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Verify committed donor bytes using independent stdlib SHA-256."""
import hashlib
import json
from pathlib import Path

root = Path(__file__).resolve().parents[1]
lock = json.loads((root / "vendor/lock.json").read_text())
count = 0
for donor in lock["donors"]:
    for item in donor["files"]:
        path = (root / item["destination"]).resolve()
        if not path.is_relative_to(root / "vendor"):
            raise SystemExit(f"Invalid vendor path: {path}")
        data = path.read_bytes()
        if (len(data) != item["bytes"]
                or hashlib.sha256(data).hexdigest() != item["sha256"]
                or hashlib.sha256(f"blob {len(data)}\0".encode() + data).hexdigest() != item["gitBlobSha256"]):
            raise SystemExit(f"Vendor verification failed: {path}")
        count += 1
print(f"Verified {count} vendor files")
