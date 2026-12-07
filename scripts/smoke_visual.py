#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Opt-in visual qualification; uses actual WebGL and unchanged command replay."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import subprocess
import threading

ROOT = Path(__file__).resolve().parents[1]
PROFILES = ("classic", "low", "medium", "high", "ultra")
SMOKE_MATRIX = tuple((profile, fixture) for fixture in (True, False) for profile in PROFILES)


def require(condition, message):
    if not condition:
        raise RuntimeError(message)


def main():
    from playwright.sync_api import sync_playwright
    parser = argparse.ArgumentParser()
    parser.add_argument("--evidence", required=True, type=Path)
    args = parser.parse_args()
    args.evidence.mkdir(parents=True, exist_ok=True)
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=str(ROOT)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    origin = f"http://127.0.0.1:{server.server_port}"
    errors, external, rows = [], [], []
    references = {}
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
                for profile, fixture in SMOKE_MATRIX:
                    result = page.evaluate("""async ({profile,fixture}) => {
                        const {View}=await import('./src/render/view.js');
                        const {Session,idle,verifyReplay}=await import('./src/game/session.js');
                        const {fixedFixture,generateLevel}=await import('./src/generation/level.js');
                        const canvas=document.createElement('canvas');
                        canvas.id='visual-test';canvas.style.cssText='position:fixed;inset:0;width:100%;height:100%;z-index:100';
                        document.body.append(canvas);
                        const run=new Session(fixture?fixedFixture():generateLevel(2096).level),view=new View(canvas,run,profile);
                        window.visualTest={canvas,view,run};
                        const before=JSON.stringify(run.snapshot());
                        view.render(run.snapshot(),{exposure:1.25,light:15,bloom:1});
                        const unchanged=before===JSON.stringify(run.snapshot());
                        for(let i=0;i<30;i++)run.step({...idle(),held:i<20});
                        const snapshot=run.snapshot();
                        view.render(snapshot,{exposure:1.25,light:15,bloom:1});
                        const gl=view.renderer.getContext(),pixel=new Uint8Array(4),colors=new Set();
                        for(let y=1;y<8;y++)for(let x=1;x<8;x++){
                            gl.readPixels(Math.floor(canvas.width*x/8),Math.floor(canvas.height*y/8),1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
                            colors.add(pixel.slice(0,3).join(','));
                        }
                        const replayEqual=JSON.stringify(verifyReplay(run.replay()))===JSON.stringify(snapshot);
                        let surfaces=null;
                        if(view.industrial){
                            const {assertRoomFamilies,assertSurfaceMaterials}=await import("./tests/support/industrial-contract.js");
                            assertRoomFamilies(run.level,view.industrial.plan);
                            surfaces=assertSurfaceMaterials(view.scene,view.industrial.plan,view.profile.texture);
                        }
                        return {profile,fixture,surfaces,metrics:{...view.metrics},distinctColors:colors.size,glError:gl.getError(),unchanged,replayEqual,snapshot:JSON.stringify(snapshot)};
                    }""", {"profile": profile, "fixture": fixture})
                    try:
                        require(result["unchanged"] and result["replayEqual"], "presentation changed simulation")
                        require(result["glError"] == 0 and result["distinctColors"] > 4, "invalid or blank WebGL frame")
                        require(result["metrics"]["calls"] > 0, "no draw calls")
                        metrics = result["metrics"]
                        require(metrics["industrial"] == (profile != "classic"), "industrial profile mismatch")
                        if profile != "classic":
                            require(metrics["surfacePatches"] > 0 and metrics["wallPanels"] > 0, "missing industrial surfaces or panels")
                            require(metrics["roomFamilies"] == (1 if fixture else 5), "incorrect room family coverage")
                            surfaces = result["surfaces"]
                            require(surfaces["counts"] == {"floor": metrics["surfacePatches"], "ceiling": metrics["surfacePatches"]}, "surface assignment count mismatch")
                            expected_floors = ["diamond", "tread"] if fixture else ["alloy", "concrete", "diamond", "grating", "resin", "tread"]
                            expected_ceilings = ["duct", "ribbed"] if fixture else ["clean", "corrugated", "duct", "recessed", "ribbed", "vent"]
                            require(surfaces["floorKinds"] == expected_floors and surfaces["ceilingKinds"] == expected_ceilings, "assembled material coverage mismatch")
                        else:
                            require(result["surfaces"] is None, "unexpected themed surfaces in Classic")
                        if profile in ("high", "ultra"):
                            metrics = result["metrics"]
                            if metrics["hdrStatus"] == "ready":
                                require(metrics["hdrAvailable"] and metrics["activeBloom"], "ready HDR did not render bloom")
                            elif metrics["hdrStatus"] == "unsupported":
                                require(not metrics["hdrAvailable"] and not metrics["activeBloom"] and metrics["hdrReason"], "invalid unsupported fallback")
                            else:
                                require(metrics["hdrStatus"] == "fallback" and not metrics["activeBloom"] and metrics["hdrReason"], "unreported HDR failure")
                            result["hdrQualified"] = metrics["activeBloom"]
                        else:
                            require(not result["metrics"]["activeBloom"], "unexpected bloom")
                        state = result.pop("snapshot")
                        if fixture not in references:
                            references[fixture] = state
                        require(state == references[fixture], "profile-dependent simulation")
                        scene = "training" if fixture else "seed-2096"
                        page.locator("#visual-test").screenshot(path=str(args.evidence / f"{scene}-{profile}.png"))
                        if profile == "ultra" and not fixture:
                            rooms = page.evaluate("window.visualTest.view.industrial.plan.rooms.map(r => ({id:r.id,family:r.family}))")
                            room_views = []
                            for room in rooms:
                                sample = page.evaluate("""id => {
                                    const {run,view}=window.visualTest;
                                    const before=JSON.stringify(run.snapshot()),s=structuredClone(run.snapshot());
                                    const room=view.industrial.plan.rooms.find(r=>r.id===id);
                                    const mount=view.industrial.plan.mounts.find(m=>m.room===id);
                                    s.player.position=[room.cx,0,room.cz];
                                    const yaw=Math.atan2(room.cx-mount.x,room.cz-mount.z);
                                    s.aim.orientation=[0,Math.sin(yaw/2),0,Math.cos(yaw/2)];
                                    view.render(s,{exposure:1.25,light:15,bloom:1});
                                    const gl=view.renderer.getContext();
                                    return {id,family:room.family,glError:gl.getError(),unchanged:JSON.stringify(run.snapshot())===before};
                                }""", room["id"])
                                require(sample["glError"] == 0 and sample["unchanged"], "room-view render failed or mutated simulation")
                                page.locator("#visual-test").screenshot(path=str(args.evidence / f'room-{room["id"]}-{room["family"]}.png'))
                                room_views.append(sample)
                            result["roomViews"] = room_views
                        rows.append(result)
                    finally:
                        page.evaluate("""() => {
                          const {canvas,view}=window.visualTest;
                          view.dispose();view.dispose();
                          canvas.remove();delete window.visualTest;
                        }""")
                # Fault-inject one fatal presentation failure into the real app loop.
                # A recovered menu and new rendered session prove the loop was rescheduled.
                page.select_option("#quality", "low")
                page.click("#fixture")
                page.wait_for_function("document.querySelector('#ammo').textContent.startsWith('24 /')")
                page.evaluate("""async () => {
                    const {View}=await import('./src/render/view.js');
                    const original=View.prototype.render;
                    View.prototype.render=function(...args){
                        View.prototype.render=original;
                        throw Error('injected visual frame failure');
                    };
                }""")
                page.wait_for_function("document.querySelector('#message').textContent.includes('injected visual frame failure')")
                require(page.locator("#menu").is_visible(), "fatal render failure did not recover menu")
                require(not page.locator("#resume").is_visible(), "failed session can still resume")
                page.click("#fixture")
                page.wait_for_function("document.querySelector('#message').textContent.includes('Sector ready')")
                page.click("#resume")
                page.wait_for_function("document.pointerLockElement === document.querySelector('#view')")
                page.mouse.down()
                page.mouse.up()
                page.wait_for_function("document.querySelector('#ammo').textContent.startsWith('23 /')")
                page.keyboard.press("Escape")
                require(not errors, f"Browser errors: {errors}")
                require(not external, f"External requests: {external}")
                receipt = {"head": subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip(),
                           "dirty": subprocess.check_output(["git", "status", "--porcelain"], cwd=ROOT, text=True).strip(),
                           "browser": browser.version, "profiles": rows, "errors": errors, "external": external,
                           "frameRecovery": True, "hdrQualified": all(row.get("hdrQualified", True) for row in rows),
                           "renderer": "Headless Chromium; no native GPU performance claim"}
                (args.evidence / "visual-smoke.json").write_text(json.dumps(receipt, indent=2) + "\n")
                print(json.dumps(receipt))
            finally:
                browser.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == "__main__":
    main()
