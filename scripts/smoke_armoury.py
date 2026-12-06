#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Opt-in real browser smoke; requires Playwright and its installed Chromium."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import subprocess
import threading

ROOT = Path(__file__).resolve().parents[1]

def require(condition, message):
    if not condition:
        raise RuntimeError(message)


def main():
    from playwright.sync_api import sync_playwright

    parser = argparse.ArgumentParser()
    parser.add_argument("--evidence", type=Path, required=True)
    args = parser.parse_args()
    args.evidence.mkdir(parents=True, exist_ok=True)
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=str(ROOT)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    origin = f"http://127.0.0.1:{server.server_port}"
    rows, errors, external = [], [], []
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(args=["--enable-unsafe-swiftshader"])
            try:
                for index, (name, capacity) in enumerate([("AR-09", 24), ("HX-12", 36), ("VX-7", 6), ("SR-4", 10)]):
                    page = browser.new_page(viewport={"width": 1280, "height": 720}, device_scale_factor=1)
                    try:
                        page.on("pageerror", lambda e: errors.append(str(e)))
                        def route(req):
                            if req.request.url.startswith(origin + "/"):
                                req.continue_()
                            else:
                                external.append(req.request.url)
                                req.abort()
                        page.route("**/*", route)
                        page.goto(origin + "/")
                        page.select_option("#quality", "low")
                        if index == 0:
                            page.locator("#tuning summary").click()
                            with page.expect_download() as download:
                                page.click("#tuneExport")
                            exported = json.loads(Path(download.value.path()).read_text(encoding="utf-8"))
                            require(len(exported["profiles"]) == 4, "Exported recipe is incomplete")
                            page.locator("#tuning summary").click()
                        page.click("#fixture")
                        page.wait_for_function("document.querySelector('#ammo').textContent.startsWith('24 /')")
                        page.click("#resume")
                        page.wait_for_function("document.pointerLockElement === document.querySelector('#view')")
                        page.keyboard.press(str(index + 1))
                        page.wait_for_function("(name) => document.querySelector('#weaponName').textContent === name", arg=name)
                        page.wait_for_timeout(400)
                        require(page.locator("#ammo").inner_text().startswith(f"{capacity} /"), "capture/switch fired unexpectedly")
                        page.mouse.down()
                        page.mouse.up()
                        page.wait_for_function("(n) => document.querySelector('#ammo').textContent.startsWith((n-1)+' /')", arg=capacity)
                        page.wait_for_function("document.querySelector('#hitFeedback').textContent.length > 0")
                        page.screenshot(path=str(args.evidence / f"{name}.png"))
                        rows.append({"weapon": name, "ammo": page.locator("#ammo").inner_text(), "hit": page.locator("#hitFeedback").inner_text()})
                    finally:
                        page.close()
                require(not errors, f"Browser errors: {errors}")
                require(not external, f"External requests: {external}")
                receipt = {"head": subprocess.check_output(["git","rev-parse","HEAD"], cwd=ROOT, text=True).strip(),
                           "browser": browser.version, "tests": rows, "errors": errors, "externalRequests": external,
                           "renderer": "headless; native GPU performance not assessed"}
                (args.evidence / "armoury-smoke.json").write_text(json.dumps(receipt, indent=2) + "\n")
                print(json.dumps(receipt))
            finally:
                browser.close()
    finally:
        server.shutdown()
        server.server_close()

if __name__ == "__main__":
    main()
