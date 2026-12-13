#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Play Deep Shift through the normal app using trusted input and a controlled clock."""
import argparse
import hashlib
import json
import math
import threading
from datetime import datetime, timedelta, timezone
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def require(condition, message):
    if not condition:
        raise RuntimeError(message)


def check_model(page, candidate):
    # Use the real local file picker and check the adapted mesh on a separate
    # instance. No model data or textures go in the verification JSON.
    page.click("#revenant summary")
    picker = page.locator("#revenantFile")
    picker.set_input_files({"name": "bad.glb", "mimeType": "model/gltf-binary", "buffer": b"bad"})
    page.wait_for_function("document.getElementById('modelStatus').textContent.includes('reduced')", polling=20)
    picker.set_input_files(candidate.resolve())
    page.wait_for_function("!document.getElementById('pickModel').disabled", polling=20)
    require(page.is_visible("#removeModel"), page.inner_text("#modelStatus"))
    page.click("#removeModel")
    require(page.is_hidden("#removeModel"), "model was not cleared")
    page.evaluate("""() => {
      const input=document.getElementById("revenantFile");
      input.addEventListener("change",()=>{window.localCandidate=input.files[0];},{capture:true,once:true});
    }""")
    picker.set_input_files(candidate.resolve())
    page.wait_for_function("!document.getElementById('pickModel').disabled", polling=20)
    require(page.is_visible("#removeModel"), page.inner_text("#modelStatus"))
    return page.evaluate("""async()=>{
      const {loadRevenant,CANDIDATE}=await import('./src/render/revenant.js');
      const {Vector3}=await import('three');
      const asset=await loadRevenant(window.localCandidate), instance=asset.create();
      delete window.localCandidate;
      const m=instance.mesh, point=new Vector3(), vertices=m.geometry.attributes.position.count;
      let outside=0, poses=0;
      try{
        for(const alert of [false,true])for(let i=-8;i<=8;i++){
          instance.update(Math.asin(i/8),true,false,alert);
          m.updateMatrixWorld(true);
          poses++;
          for(let n=0;n<vertices;n++){
            m.getVertexPosition(n,point);
            const limit=point.y>=1.4?.24:.35;
            // The horizontal radius bounds the axis-aligned extents at any yaw.
            if(!(point.y>=-1e-5&&point.y<=1.80001&&Math.hypot(point.x,point.z)<=limit))outside++;
          }
        }
        if(outside)throw Error(outside+" vertices outside gameplay envelope");
        return {sha256:CANDIDATE.sha256,vertices,poses,outside};
      }finally{instance.dispose();asset.dispose();}
    }""")


def play_deck(page, deck, evidence, render_every, preview):
    page.evaluate("""async renderEvery => {
        const {observeShift}=await import('./tests/support/shift-driver.js');
        window.observer=observeShift(renderEvery);
    }""", render_every)
    page.locator("#shift" if deck == 0 else "#next").click()
    require(page.locator("#resume").is_visible(), page.locator("#message").inner_text())
    page.locator("#resume").click()
    # Chromium may expose pointerLockElement before the app receives
    # pointerlockchange. A hidden menu confirms that the frame loop resumed.
    page.wait_for_function("""document.pointerLockElement===document.getElementById('view')
                            && document.getElementById('menu').hidden""", polling=20)
    for _ in range(6):
        page.clock.fast_forward(100)
        start = page.evaluate("observer.read()")
        if start.get("tick"):
            break
    require(page.locator("#menu").is_hidden() and
            page.evaluate("document.pointerLockElement===document.getElementById('view')"),
            "failed to capture the mouse: " + page.locator("#message").inner_text())
    require(start.get("deck") == deck and start["seed"] == 2096, f"incorrect deck {start}")
    require(start["rooms"] == 7 + deck and not start["mission"]["ready"], "unexpected initial mission")
    require(start["counts"]["shots"] == 0, "capture fired")
    require(start["atInitialAim"], "pointer capture moved the camera")
    frame = start["pixels"]
    require(frame["error"] == 0 and frame["colors"] > 4 and frame["draws"] > 0, f"bad frame {frame}")
    require(frame["profile"] == "low", "quality changed between decks")
    page.keyboard.press("m")
    require(page.locator("#automap").is_hidden(), "map still visible")
    page.keyboard.press("m")
    require(page.locator("#automap").is_visible(), "map hidden")
    page.keyboard.press("4")

    # Some headless Chromium builds emit a matching inverse movement on
    # automatic pointer recentering. Detect that with a small horizontal turn.
    page.mouse.move(0, 0)
    page.clock.fast_forward(100)
    before = page.evaluate("observer.read().yaw")
    mx, my = 40, 0
    page.mouse.move(mx, my)
    page.clock.fast_forward(100)
    after = page.evaluate("observer.read()")
    require(after["weapon"] == "signal", "selection failed")
    recenter = abs(after["yaw"] - before) < 1e-6

    for i in range(1500):
        hint = page.evaluate("observer.hint()")
        if "phase" in hint:
            break
        dx, dy = round(-hint["yaw"] / .002), round(-hint["pitch"] / .002)
        if dx or dy:
            if recenter:
                # Press the unbound middle button at the offset and release
                # at zero. Chromium delivers the recenter as a single net
                # trusted mouse delta, handled by the usual input listeners.
                page.mouse.move(-dx, -dy)
                page.mouse.down(button="middle")
                page.mouse.move(0, 0)
                page.mouse.up(button="middle")
            else:
                mx += dx
                my += dy
                page.mouse.move(mx, my)
        if hint["forward"]:
            page.keyboard.down("w")
        try:
            if hint["reload"]:
                page.keyboard.press("r")
            if hint["fire"]:
                page.mouse.down()
                page.mouse.up()
            if hint["interact"]:
                page.keyboard.press("e")
            page.clock.fast_forward(math.ceil(hint["ticks"] * 1000 / 60))
        finally:
            if hint["forward"]:
                page.keyboard.up("w")
        if i == 0:
            page.screenshot(path=evidence / f"deck-{deck+1}.png")

    result = page.evaluate("observer.finish()")
    result["pointerRecentering"] = recenter
    require(result["phase"] == "extracted" and result["mission"]["ready"], f"failed to extract {result}")
    if deck == 0:
        returning = result["mission"]["returning"]
        require(len(set(returning)) == 2 and result["counts"]["kills"] == 7, "missing return encounter")
        require(result["returns"] == [{"tick": result["mission"]["alarmTick"], "count": 2}], "bad key alarm")
        if preview:
            require(set(result["suits"]) == set(returning), "patrol model mismatch")
    if deck == 4 and preview:
        require(result["suits"] == start["mission"]["targets"], "Warden model mismatch")
    if not preview or deck not in (0, 4):
        require(not result["suits"], "unexpected model replacement")
    frames = result["frames"]
    if render_every == 1:
        require(frames["drawn"] == frames["requested"], "skipped WebGL frames")
    require(result["replayEqual"] and all(result["inputs"].values()), f"replay or input failure {result}")
    require(all(result["counts"].values()), f"gameplay coverage incomplete {result}")
    require(page.locator("#menu").is_visible(), "missing results screen")
    require(page.locator("#next").is_visible() == (deck < 4), "wrong descent action")
    print(json.dumps(result), flush=True)
    return result


def main():
    from playwright.sync_api import sync_playwright
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--evidence", type=Path, required=True)
    parser.add_argument("--chromium", type=Path, help="optional local Chromium executable")
    parser.add_argument("--revenant", type=Path, help="optional local candidate GLB, keep evidence private")
    parser.add_argument("--render-every", type=int, default=1,
                        help="sample every Nth WebGL draw plus key frames for slower software renderers")
    args = parser.parse_args()
    if not 1 <= args.render_every <= 120:
        parser.error("--render-every must be in [1, 120]")
    args.evidence.mkdir(parents=True, exist_ok=True)
    errors, external = [], []
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=str(ROOT))) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        origin = f"http://127.0.0.1:{server.server_port}/"

        def local_only(route):
            if route.request.url.startswith(origin):
                return route.continue_()
            external.append(route.request.url)
            route.abort()

        try:
            with sync_playwright() as pw:
                browser = pw.chromium.launch(
                    executable_path=args.chromium.resolve() if args.chromium else None,
                    args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
                try:
                    page = browser.new_page(viewport={"width": 960, "height": 540},
                                            device_scale_factor=.5, service_workers="block")
                    page.on("pageerror", lambda e: errors.append(str(e)))
                    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
                    page.route("**/*", local_only)
                    clock = datetime.now(timezone.utc)
                    page.clock.install(time=clock)
                    page.clock.pause_at(clock + timedelta(seconds=1))
                    page.goto(origin)
                    page.select_option("#quality", "low")
                    page.locator("#seed").fill("2096")
                    model = check_model(page, args.revenant) if args.revenant else None
                    results = [play_deck(page, deck, args.evidence, args.render_every, bool(model))
                               for deck in range(5)]
                    require("SHIFT COMPLETE" in page.locator("#message").inner_text(), "missing final recap")
                    page.screenshot(path=args.evidence / "complete.png")
                    require(not errors and not external, f"errors {errors}, external requests {external}")
                    names = ["complete.png"] + [f"deck-{n}.png" for n in range(1, 6)]
                    receipt = {"browser": browser.version, "model": model, "results": results, "errors": errors,
                               "external": external, "renderer": "SwiftShader, controlled clock",
                               "screenshots": {name: hashlib.sha256((args.evidence / name).read_bytes()).hexdigest()
                                               for name in names}}
                    (args.evidence / "shift-smoke.json").write_text(json.dumps(receipt, indent=2)+"\n")
                finally:
                    browser.close()
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
