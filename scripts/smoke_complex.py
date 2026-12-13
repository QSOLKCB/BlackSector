#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Native Chromium qualification for Generation II; no external runtime traffic."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import hashlib
import json
import math
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path
import subprocess
import threading

ROOT = Path(__file__).resolve().parents[1]
PROFILES = ("classic", "low", "medium", "high", "ultra")


def require(condition, message):
    if not condition:
        raise RuntimeError(message)


def wait_until(page, expression, timeout=10):
    """Real-time polling also works with the controlled browser clock paused."""
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        if page.evaluate(expression):
            return
        time.sleep(0.025)
    raise RuntimeError(f"UI condition timed out: {expression}")


def play_ui(page, evidence):
    # Instrument observations only. The production app owns all Session.step calls.
    page.evaluate("""async () => {
        const {observeComplexUI}=await import('./tests/support/complex-ui-observer.js');
        window.complexObserver=observeComplexUI();
    }""")
    page.select_option("#quality", "low")
    page.locator("#options summary").click()
    page.select_option("#layout", "complex")
    page.locator("#seed").fill("2096")
    page.click("#start")
    page.clock.fast_forward(100)
    require("12 HOSTILES" in page.locator("#objective").inner_text(), "complex did not launch")
    require(page.locator("#menu").is_visible(), "start menu did not remain available")
    rect = page.locator("#resume").bounding_box()
    require(rect is not None, "resume unavailable")
    mx, my = rect["x"] + rect["width"]/2, rect["y"] + rect["height"]/2
    page.mouse.click(mx, my)
    wait_until(page, "document.pointerLockElement === document.querySelector('#view')")
    page.clock.fast_forward(100)
    require(page.evaluate("complexObserver.read().counts.shots") == 0, "capture click fired")
    require(page.locator("#automap").is_visible(), "automap missing")
    page.keyboard.press("m")
    require(not page.locator("#automap").is_visible(), "M did not hide map")
    page.keyboard.press("m")
    require(page.locator("#automap").is_visible(), "M did not show map")
    page.screenshot(path=str(evidence / "complex-automap.png"))
    page.keyboard.press("4")
    page.clock.fast_forward(100)
    require(page.evaluate("complexObserver.read().snapshot.weapon") == "signal", "weapon selection did not reach simulation")
    # Actual trusted Chromium mouse/keyboard input; virtual time controls only
    # the rAF clock. Six ticks max per frame, as in the production app.
    for _ in range(1800):
        state = page.evaluate("complexObserver.read().snapshot")
        if state["phase"] != "running":
            break
        require(state["tick"] < 7000, "UI playthrough exceeded tick budget")
        require(page.evaluate("document.pointerLockElement === document.querySelector('#view')"), "pointer lock lost during play")
        hint = page.evaluate("complexObserver.hint()")
        dx, dy = round(-hint["yaw"] / .002), round(-hint["pitch"] / .002)
        if dx or dy:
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
    end = page.evaluate("complexObserver.read()")
    require(end["snapshot"]["phase"] == "extracted", f"UI playthrough did not extract: {end['snapshot']['phase']} tick {end['snapshot']['tick']}")
    require("SECTOR CLEARED" in page.locator("#message").inner_text(), "extraction menu not displayed")
    require(page.locator("#menu").is_visible(), "terminal menu hidden")
    counts, inputs = end["counts"], end["input"]
    require(counts["movementCommands"] > 0 and counts["movedTicks"] > 0, "WASD did not move player")
    require(counts["shots"] > 0 and counts["damage"] > 0 and counts["eliminations"] == 12, "mouse fire did not clear hostiles")
    require(counts["gates"] > 0 and counts["interactCommands"] > 0, "door or E extraction not observed")
    require(all(inputs[name] > 0 for name in ("KeyW","KeyE","Digit4","KeyM","mouseLook","mouseFire")), "trusted input coverage incomplete")
    page.screenshot(path=str(evidence / "complex-extracted.png"))
    result = page.evaluate("""() => {
        window.complexEvidence=complexObserver.finish();
        const {end,counts,input,replayEqual}=window.complexEvidence;
        return {phase:end.phase,health:end.player.health,tick:end.tick,remaining:end.enemies.filter(e=>e.health>0).length,
                gates:counts.gates,shots:counts.shots,replayEqual,counts,input};
    }""")
    require(result["replayEqual"] and result["remaining"] == 0, "UI command replay failed")
    return result


def main():
    from playwright.sync_api import sync_playwright
    parser = argparse.ArgumentParser()
    parser.add_argument("--evidence", type=Path, required=True)
    parser.add_argument("--candidate-preview", action="store_true", help="isolated local gate override for unqualified candidate testing; never release evidence")
    args = parser.parse_args()
    args.evidence.mkdir(parents=True, exist_ok=True)
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=str(ROOT)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    origin = f"http://127.0.0.1:{server.server_port}"
    errors, external, rows = [], [], []
    gate_path = ROOT / "src/game/milestone.js"
    original_gate = gate_path.read_bytes()
    preview_gate = original_gate.replace(b"export const COMPLEX_ENABLED=false;", b"export const COMPLEX_ENABLED=true;", 1)
    preview = False
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(args=["--enable-unsafe-swiftshader"])
            try:
                page = browser.new_page(viewport={"width": 1280, "height": 720}, device_scale_factor=1)
                page.on("pageerror", lambda e: errors.append(str(e)))
                page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
                def route(req):
                    if preview and req.request.url == origin + "/src/game/milestone.js":
                        req.fulfill(status=200, content_type="text/javascript", body=preview_gate)
                    elif req.request.url.startswith(origin + "/"):
                        req.continue_()
                    else:
                        external.append(req.request.url)
                        req.abort()
                page.route("**/*", route)
                page.goto(origin + "/")
                # First exercise the actual, unmodified package admission.
                approved = page.evaluate("import('./src/game/milestone.js').then(m=>m.COMPLEX_ENABLED)")
                if not approved:
                    require(page.locator("#layout").input_value() == "legacy", "unqualified default enabled")
                    # Playwright may retarget is_disabled() to the selectable
                    # parent. Assert the option itself before the forged launch.
                    option = page.locator('#layout option[value="complex"]')
                    require(option.evaluate("option => option.disabled"), "unqualified option enabled")
                    # A forged selection cannot bypass the normal start handler.
                    page.evaluate("document.querySelector('#layout').value='complex'")
                    page.click("#start")
                    require("owner acceptance pending" in page.locator("#message").inner_text(), "runtime admission did not reject selection")
                    require(page.locator("#hud").is_hidden(), "unqualified gameplay started")
                    require(args.candidate_preview, "BS-005 PASS missing; normal launch is blocked. Use --candidate-preview only for isolated review testing.")
                    require(preview_gate != original_gate, "cannot stage isolated test gate")
                    preview = True
                else:
                    require(not args.candidate_preview, "approved build must use exact gate without preview substitution")
                # Reload the real UI. In preview only, serve the single test-local
                # gate variant; no repository file, deployed build or URL flag changes.
                clock_start = datetime.now(timezone.utc)
                page.clock.install(time=clock_start)
                page.clock.pause_at(clock_start + timedelta(seconds=1))
                page.reload()
                page.set_default_timeout(120000)
                result = play_ui(page, args.evidence)
                for profile in PROFILES:
                    try:
                        row = page.evaluate("""async profile => {
                            const {View}=await import('./src/render/view.js');
                            const {assertRoomFamilies,assertSurfaceMaterials}=await import('./tests/support/industrial-contract.js');
                            const {run,initial,gate}=window.complexEvidence;
                            const canvas=document.createElement('canvas');
                            canvas.id='complex-test';canvas.style.cssText='position:fixed;inset:0;width:100%;height:100%;z-index:100';
                            document.body.append(canvas);
                            const view=new View(canvas,run,profile);window.complexView={canvas,view};
                            const settings={exposure:1.25,light:15,bloom:1};
                            const before=JSON.stringify(run.snapshot());
                            view.render(initial,settings);
                            const closed=[...view.gateMeshes.values()].every(g=>g.group.visible&&!g.marker.visible);
                            let surfaces=null;
                            if(view.industrial){
                              assertRoomFamilies(run.level,view.industrial.plan);
                              surfaces=assertSurfaceMaterials(view.scene,view.industrial.plan,view.profile.texture);
                            }
                            view.render(gate,settings);
                            const gates=gate.doors.every(d=>{const mesh=view.gateMeshes.get(d.id);return mesh.group.visible===!d.open&&mesh.marker.visible===d.open;});
                            const gl=view.renderer.getContext(),pixel=new Uint8Array(4),colors=new Set();
                            for(let y=1;y<8;y++)for(let x=1;x<8;x++){
                              gl.readPixels(Math.floor(canvas.width*x/8),Math.floor(canvas.height*y/8),1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
                              colors.add(pixel.slice(0,3).join(','));
                            }
                            return {profile,closed,gates,unchanged:before===JSON.stringify(run.snapshot()),surfaces,
                              metrics:{...view.metrics},glError:gl.getError(),distinctColors:colors.size};
                        }""", profile)
                        require(row["closed"] and row["gates"] and row["unchanged"], "door presentation or state mismatch")
                        require(row["glError"] == 0 and row["distinctColors"] > 4 and row["metrics"]["calls"] > 0, "invalid WebGL frame")
                        if profile != "classic":
                            require(len(row["surfaces"]["floorKinds"]) == 6 and len(row["surfaces"]["ceilingKinds"]) == 6, "missing surface recipes")
                        else:
                            require(row["surfaces"] is None, "Classic has themed surfaces")
                        page.locator("#complex-test").screenshot(path=str(args.evidence / f"complex-gate-{profile}.png"))
                        rows.append(row)
                    finally:
                        page.evaluate("""() => {
                            if(window.complexView){const {canvas,view}=window.complexView;view.dispose();canvas.remove();delete window.complexView;}
                        }""")
                require(not errors and not external, f"Browser errors: {errors}; external: {external}")
                receipt = {"head": subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip(),
                           "dirty": subprocess.check_output(["git", "status", "--porcelain"], cwd=ROOT, text=True).strip(),
                           "browser": browser.version, "playthrough": result, "profiles": rows, "mapToggle": True,
                           "candidatePreview": preview, "baselineApprovalRecorded": approved,
                           "gateSha256": hashlib.sha256(original_gate).hexdigest(),
                           "servedGateSha256": hashlib.sha256(preview_gate if preview else original_gate).hexdigest(),
                           "qualification": "preview only; NOT release evidence" if preview else "browser UI smoke; owner acceptance separate",
                           "errors": errors, "external": external, "renderer": "Headless Chromium, not native GPU performance"}
                (args.evidence / "complex-smoke.json").write_text(json.dumps(receipt, indent=2) + "\n")
                print(json.dumps(receipt))
            finally:
                browser.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == "__main__":
    main()
