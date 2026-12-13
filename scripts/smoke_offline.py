#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Check a local package_offline.py build and play the isolated HTML in offline Chromium."""
import argparse
from datetime import datetime, timedelta, timezone
import hashlib
import json
from pathlib import Path
import tempfile
import zipfile

if __package__:
    from .package_offline import NOTICES
else:
    from package_offline import NOTICES


def require(condition, reason):
    if not condition:
        raise RuntimeError(reason)


def check_package(package):
    digest = hashlib.sha256(package.read_bytes()).hexdigest()
    require(package.with_suffix(".zip.sha256").read_text(encoding="utf-8").strip() == f"{digest}  {package.name}",
            "Offline ZIP checksum failed")
    with zipfile.ZipFile(package) as archive:
        names = sorted([*NOTICES, "BlackSector.html", "README.txt"])
        require(sorted(archive.namelist()) == sorted(names + ["SHA256SUMS"]), "Unexpected ZIP members")
        manifest = "".join(f"{hashlib.sha256(archive.read(name)).hexdigest()}  {name}\n" for name in names)
        require(archive.read("SHA256SUMS") == manifest.encode(), "Offline file checksums failed")
        return digest, archive.read("BlackSector.html")


def play(page, origin, evidence):
    screenshots = {}

    def enter(button):
        page.click(button)
        page.click("#resume")
        # Locator waits avoid Playwright's string polling under the offline CSP.
        page.locator("#menu").wait_for(state="hidden")
        require(page.evaluate("document.pointerLockElement===document.getElementById('view')"), "mouse capture failed")
        page.clock.fast_forward(100)

    def capture(name):
        require(page.evaluate("""() => {
          const gl=document.getElementById('view').getContext('webgl2');
          return gl && !gl.isContextLost() && !gl.getError() && gl.drawingBufferWidth > 0;
        }"""), "Invalid WebGL context")
        screenshots[name] = hashlib.sha256(page.screenshot(path=evidence / name)).hexdigest()

    now = datetime.now(timezone.utc)
    page.clock.install(time=now)
    page.clock.pause_at(now + timedelta(seconds=1))
    page.goto(origin)
    page.locator("#fixture:enabled").wait_for(state="attached")
    require(page.get_attribute("#modelStatus", "data-state") == "ready", "Embedded Revenant unavailable")
    page.select_option("#quality", "low")
    enter("#fixture")
    require(page.inner_text("#ammo").startswith("24 /"), "Capture fired")
    page.mouse.down()
    page.mouse.up()
    page.clock.fast_forward(100)
    require(page.inner_text("#ammo").startswith("23 /") and page.inner_text("#hitFeedback"), "Training click missed")
    capture("offline-training.png")
    page.keyboard.press("Escape")
    page.locator("#menu").wait_for(state="visible")
    require(page.evaluate("!document.pointerLockElement"), "mouse capture persisted after pause")
    page.click("#restart")
    enter("#shift")
    require("INTAKE" in page.inner_text("#deck").upper(), "Failed to enter campaign")
    require(page.inner_text("#objective").strip(), "Missing objective")
    capture("offline-intake.png")
    return screenshots


def main():
    from playwright.sync_api import sync_playwright
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("package", type=Path)
    parser.add_argument("--chromium", type=Path)
    parser.add_argument("--evidence", type=Path, required=True)
    args = parser.parse_args()
    args.evidence.mkdir(parents=True, exist_ok=True)
    digest, game = check_package(args.package)
    errors, external = [], []
    with tempfile.TemporaryDirectory() as isolated, sync_playwright() as pw:
        # Launch a single file in an empty directory without the repository or a server.
        filename = Path(isolated) / "BlackSector.html"
        filename.write_bytes(game)
        origin = filename.resolve().as_uri()
        browser = pw.chromium.launch(
            executable_path=args.chromium.resolve() if args.chromium else None,
            args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        try:
            page = browser.new_page(viewport={"width": 960, "height": 540}, device_scale_factor=.5,
                                    service_workers="block", offline=True)

            def isolate(route):
                if route.request.url == origin:
                    return route.continue_()
                external.append(route.request.url)
                route.abort()

            page.route("**/*", isolate)
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
            screenshots = play(page, origin, args.evidence)
            require(not errors and not external, f"errors {errors}, external requests {external}")
            receipt = {"packageSha256": digest, "htmlSha256": hashlib.sha256(game).hexdigest(),
                       "browser": browser.version, "renderer": "SwiftShader", "offline": True,
                       "screenshots": screenshots, "errors": errors, "external": external}
            (args.evidence / "offline-smoke.json").write_text(json.dumps(receipt, indent=2)+"\n", encoding="utf-8")
            print(json.dumps(receipt))
        finally:
            browser.close()


if __name__ == "__main__":
    main()
