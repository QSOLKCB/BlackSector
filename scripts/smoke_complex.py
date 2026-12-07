#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Native Chromium qualification for Generation II; no external runtime traffic."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import subprocess
import threading

ROOT = Path(__file__).resolve().parents[1]
PROFILES = ("classic", "low", "medium", "high", "ultra")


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
    errors, external, rows = [], [], []
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(args=["--enable-unsafe-swiftshader"])
            try:
                page = browser.new_page(viewport={"width": 1280, "height": 720}, device_scale_factor=1)
                page.on("pageerror", lambda e: errors.append(str(e)))
                page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
                def route(req):
                    if req.request.url.startswith(origin + "/"):
                        req.continue_()
                    else:
                        external.append(req.request.url)
                        req.abort()
                page.route("**/*", route)
                page.goto(origin + "/")
                # Run ordinary simulation commands to extraction, retaining actual gate snapshot.
                page.set_default_timeout(120000)
                result = page.evaluate("""async () => {
                    const {playComplex}=await import('./tests/support/complex-playthrough.js');
                    const {Session}=await import('./src/game/session.js');
                    const {generateComplex}=await import('./src/generation/complex.js');
                    let gate=null;
                    const result=playComplex(2096,s=>{gate??=structuredClone(s);});
                    const initial=new Session(generateComplex(2096).level).snapshot();
                    window.complexEvidence={run:result.run,initial,gate,end:result.snapshot};
                    return {phase:result.snapshot.phase,health:result.snapshot.player.health,tick:result.snapshot.tick,
                            remaining:result.snapshot.enemies.filter(e=>e.health>0).length,
                            gates:result.gateEvents,shots:result.shots,replayEqual:result.replayEqual};
                }""")
                require(result["phase"] == "extracted" and result["remaining"] == 0 and result["gates"] > 0 and result["replayEqual"], "command-only extraction failed")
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
                # Actual UI: default is the complex; map toggles on real locked input.
                page.select_option("#quality", "low")
                require(page.locator("#layout").input_value() == "complex", "complex is not default")
                page.click("#start")
                page.wait_for_function("document.querySelector('#objective').textContent.includes('12 HOSTILES')")
                require(page.locator("#menu").is_visible(), "start menu did not remain available")
                page.click("#resume")
                page.wait_for_function("document.pointerLockElement === document.querySelector('#view')")
                require(page.locator("#automap").is_visible(), "automap missing")
                page.keyboard.press("m")
                require(not page.locator("#automap").is_visible(), "M did not hide map")
                page.keyboard.press("m")
                require(page.locator("#automap").is_visible(), "M did not show map")
                page.screenshot(path=str(args.evidence / "complex-automap.png"))
                page.keyboard.press("Escape")
                require(not errors and not external, f"Browser errors: {errors}; external: {external}")
                receipt = {"head": subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip(),
                           "dirty": subprocess.check_output(["git", "status", "--porcelain"], cwd=ROOT, text=True).strip(),
                           "browser": browser.version, "playthrough": result, "profiles": rows, "mapToggle": True,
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
