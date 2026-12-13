#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Build a self-contained browser game and a reproducible ZIP with its notices.

Run: uv run --no-project python scripts/package_offline.py --output /path/to/dist
Building needs Bun on PATH. Playing needs only a desktop WebGL2 browser.
"""
import argparse
import base64
import hashlib
import html
import io
import json
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parents[1]
STYLESHEET = '<link rel="stylesheet" href="./site.css">'
ENTRY = '<script type="module" src="./src/app.js"></script>'
NOTICES = (
    "LICENSE", "vendor/three/LICENSE", "vendor/seclusion/LICENSE", "vendor/seclusion/NOTICE",
    "vendor/fpsjs/LICENSE", "vendor/fpsjs/NOTICE", "vendor/fpsjs/vendor/vanillajs/LICENSE",
    "vendor/fpsjs/vendor/vanillajs/NOTICE", "docs/REVENANT.md",
)


def readme(version):
    return f"""BLACKSECTOR v{version} — DEEP SHIFT
QSOL-IMC  /  Offline edition

Extract the ZIP, then open BlackSector.html in a desktop browser with WebGL2.
The game runs directly from the file. No local server or installation is needed.
Keep the included notices with your copy.

Choose Begin Deep Shift and enter Intake, or try the Training room.
Start with seed 2096. Use Low quality if performance is uneven.
Select Resume or Enter Intake and allow mouse capture. Esc pauses the game.
Movement uses WASD. Aim with the mouse. Use the left and right buttons to
fire and aim, R to reload, 1–4 or the wheel to switch, E to interact and
M to toggle the map. Closing the tab or reloading ends your run.

For a standard gamepad, press any button to connect. Use the D-pad to
navigate and adjust settings. Press A to select or interact and B to go
back. Move and look with the sticks, aim with LT, fire with RT, reload
with X, and cycle with LB/RB. View toggles the map and Menu pauses.
Some browsers need a click before they can play audio.

The original BlackSector code uses Apache-2.0. See LICENSE. The renderer is
Three.js (MIT). The game uses FPSJS, selected VANILLAJS modules with local
combat adaptations and adapted Seclusion geometry. See vendor/ for notices.

Revenant adapts model 2678 by UXC SANI (uxsani) via Pixabay. Keep the suit
integrated with the game. See docs/REVENANT.md for separate artwork terms.
https://github.com/QSOLKCB/BlackSector
""".encode()


def page(bundle, credits):
    # A single inline module avoids local-file module origin restrictions.
    template = (ROOT / "index.html").read_text(encoding="utf-8")
    style = (ROOT / "site.css").read_text(encoding="utf-8")
    skin = (ROOT / "assets/revenant.bin").read_bytes()
    loader = (ROOT / "src/render/revenant.js").read_text(encoding="utf-8")
    pin = re.search(r'sha256:\s*"([0-9a-f]{64})"', loader)
    if not pin or hashlib.sha256(skin).hexdigest() != pin[1]:
        raise ValueError("Unexpected Revenant skin digest")
    if any(template.count(tag) != 1 for tag in (STYLESHEET, ENTRY)):
        raise ValueError("Expected one BlackSector stylesheet and one module entry point")
    if "</script" in bundle.lower() or "</style" in style.lower():
        raise ValueError("Unexpected closing tag in inline content")

    # Only the hashed game may execute. The data URL is checked by the
    # same browser integrity mechanism as the hosted version.
    digest = base64.b64encode(hashlib.sha256(bundle.encode()).digest()).decode()
    policy = (f"default-src 'none'; script-src 'sha256-{digest}'; style-src 'unsafe-inline'; "
              "img-src data:; connect-src data:; base-uri 'none'; form-action 'none'")
    meta = f'<meta http-equiv="Content-Security-Policy" content="{policy}">'
    data = base64.b64encode(skin).decode()
    markup = (f'<template id="offline-notices"><pre>{html.escape(credits)}</pre></template>'
              f'<script type="application/octet-stream" id="revenant-data">{data}</script>'
              f'<script type="module">{bundle}</script>')
    return template.replace(STYLESHEET, f"{meta}<style>{style}</style>").replace(ENTRY, markup).encode()


def zip_bytes(files):
    manifest = ''.join(f"{hashlib.sha256(data).hexdigest()}  {name}\n" for name, data in sorted(files.items()))
    result = io.BytesIO()
    with zipfile.ZipFile(result, "w") as archive:
        for name, data in sorted({**files, "SHA256SUMS": manifest.encode()}.items()):
            info = zipfile.ZipInfo(name, (1980, 1, 1, 0, 0, 0))
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            archive.writestr(info, data, compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
    return result.getvalue()


def build(output):
    version = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))["version"]
    if not re.fullmatch(r"[0-9A-Za-z.+-]+", version):
        raise ValueError("Unexpected package version")
    subprocess.run([sys.executable, "scripts/verify_vendor.py"], cwd=ROOT, check=True)
    with tempfile.TemporaryDirectory() as work:
        target = Path(work) / "game.js"
        subprocess.run(["bun", "build", "./src/app.js", "--target=browser", "--format=esm",
                        "--outfile", str(target)], cwd=ROOT, check=True)
        bundle = target.read_text(encoding="utf-8")
    files = {"README.txt": readme(version)}
    files.update({name: (ROOT / name).read_bytes() for name in NOTICES})
    # Carry attribution even if the user moves the HTML to a separate folder.
    credits = "\n\n".join(name + "\n" + data.decode() for name, data in files.items())
    files["BlackSector.html"] = page(bundle, credits)
    payload = zip_bytes(files)
    output.mkdir(parents=True, exist_ok=True)
    target = output / f"BlackSector-v{version}-Offline.zip"
    target.write_bytes(payload)
    receipt = f"{hashlib.sha256(payload).hexdigest()}  {target.name}\n"
    target.with_suffix(".zip.sha256").write_bytes(receipt.encode())
    print(receipt, end="")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, required=True, help="directory for the ZIP and SHA-256 file")
    build(parser.parse_args().output)
