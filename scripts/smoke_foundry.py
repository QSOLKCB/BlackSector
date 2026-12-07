#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Native browser preview smoke. Optional private source is never copied into the repo."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import hashlib
import json
from pathlib import Path
import threading

ROOT = Path(__file__).resolve().parents[1]


def require(ok, message):
    if not ok:
        raise RuntimeError(message)


def main():
    from playwright.sync_api import sync_playwright
    parser = argparse.ArgumentParser()
    parser.add_argument("--asset", type=Path)
    parser.add_argument("--evidence", type=Path, required=True)
    args = parser.parse_args()
    args.evidence.mkdir(parents=True, exist_ok=True)
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=str(ROOT)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    origin = f"http://127.0.0.1:{server.server_port}"
    errors, external, rows = [], [], []
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(args=["--enable-unsafe-swiftshader"])
            try:
                page = browser.new_page(viewport={"width": 1280, "height": 800})
                page.on("pageerror", lambda e: errors.append(str(e)))
                page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
                def route(req):
                    if req.request.url.startswith(origin + "/") or req.request.url.startswith("blob:" + origin + "/"):
                        req.continue_()
                    else:
                        external.append(req.request.url)
                        req.abort()
                page.route("**/*", route)
                page.goto(origin + "/foundry/")
                for i in range(3):
                    page.click("#demo")
                    page.wait_for_function("!document.querySelector('#export').disabled")
                    row = json.loads(page.locator("#report").inner_text())
                    require(row["triangles"] == 4 and abs(row["normalisedSize"][1] - 1.8) < 1e-5, "fixture bounds or count")
                    rows.append(row)
                page.locator("#file").set_input_files({"name": "invalid.glb", "mimeType": "model/gltf-binary", "buffer": b"invalid"})
                page.wait_for_function("document.querySelector('#status').textContent.startsWith('GLB:')")
                page.click("#demo")
                page.wait_for_function("!document.querySelector('#export').disabled")
                with page.expect_download() as download:
                    page.click("#export")
                require(json.loads(Path(download.value.path()).read_text())["triangles"] == 4, "inspection export invalid")
                pixels = page.evaluate("""() => new Promise(resolve => requestAnimationFrame(() => {
                    const canvas=document.querySelector("#view"),gl=canvas.getContext("webgl2"),colors=new Set(),pixel=new Uint8Array(4);
                    for(let y=1;y<10;y++)for(let x=1;x<10;x++){
                        gl.readPixels(Math.floor(canvas.width*x/10),Math.floor(canvas.height*y/10),1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
                        colors.add(pixel.slice(0,3).join(","));
                    }
                    resolve({colors:colors.size,error:gl.getError()});
                }))""")
                require(pixels["colors"] > 2 and pixels["error"] == 0, "blank or invalid preview frame")
                page.locator("#view").screenshot(path=str(args.evidence / "original-fixture.png"))
                if args.asset:
                    expected_hash = hashlib.sha256(args.asset.read_bytes()).hexdigest()
                    page.locator("#file").set_input_files(str(args.asset.resolve()))
                    page.wait_for_function("""expected => {
                        try { return !document.querySelector("#export").disabled && JSON.parse(document.querySelector("#report").textContent).sha256 === expected; }
                        catch { return false; }
                    }""", arg=expected_hash, timeout=120000)
                    row = json.loads(page.locator("#report").inner_text())
                    require(row["sha256"] == expected_hash and row["name"] == args.asset.name, "stale private asset evidence")
                    require(row["disposition"] == "local-preview-only", "unexpected asset admission")
                    rows.append(row)
                    page.locator("#view").screenshot(path=str(args.evidence / "private-model.png"))
                require(not errors and not external, f"errors={errors}; external={external}")
                (args.evidence / "foundry-smoke.json").write_text(json.dumps({"browser": browser.version, "rows": rows, "errors": errors, "external": external}, indent=2) + "\n")
            finally:
                browser.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == "__main__":
    main()
