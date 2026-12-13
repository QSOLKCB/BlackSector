#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Exercise the game UI with a simulated standard Gamepad API and no pointer lock."""
import argparse
import json
from datetime import datetime, timedelta, timezone
from pathlib import Path
from threading import Thread
from functools import partial
from http.server import ThreadingHTTPServer

from smoke_shift import ROOT, QuietHandler, require


INJECT = """() => {
  const pad=window.controller={connected:true,id:"Injected standard controller",
    index:1,mapping:"standard",axes:[0,0,0,0],
    buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
  Object.defineProperty(navigator,'getGamepads',{value:()=>[null,pad.connected?pad:null]});
  window.lockCount=0;
  document.addEventListener('pointerlockchange',()=>window.lockCount++);
}"""


def check(page, url):
    page.add_init_script(f"({INJECT})()")
    now = datetime.now(timezone.utc)
    page.clock.install(time=now)
    page.clock.pause_at(now+timedelta(seconds=1))
    page.goto(url)
    page.locator("#fixture:enabled").wait_for(state="attached")

    def frame(*buttons, axes=(0, 0, 0, 0)):
        page.evaluate("""([buttons,axes])=>{
            controller.axes=axes;
            controller.buttons.forEach((b,i)=>{b.pressed=buttons.includes(i);b.value=Number(b.pressed);});
        }""", [buttons, axes])
        page.clock.fast_forward(50)

    def tap(button):
        frame(button)
        frame()

    def focus(control):
        for _ in range(32):
            if page.locator(f"#{control}[data-pad-focus]").count():
                return
            tap(13)
        raise RuntimeError(f"controller cannot reach {control}")

    frame()
    focus("quality")
    for _ in range(5):
        if page.input_value("#quality") == "low":
            break
        tap(15)
    require(page.input_value("#quality") == "low", "D-pad could not change quality")
    focus("fixture")
    tap(0)
    require(page.is_visible("#padResume"), "missing controller play button")
    # Enter with two held controls. Neither the menu selection nor the trigger
    # may fire until the player releases RT and presses it again.
    frame(0, 7)
    frame(0, 7)
    require(page.is_hidden("#menu") and page.inner_text("#ammo").startswith("24 /"), "resume fired")
    frame()
    tap(7)
    require(page.inner_text("#ammo").startswith("23 /") and page.inner_text("#hitFeedback"),
            "fresh trigger did not hit")
    frame(6, axes=(.45, -.55, -.5, .3))
    tap(8)
    require(page.is_hidden("#automap"), "map toggle failed")
    tap(8)
    require(page.is_visible("#automap"), "map restore failed")
    tap(2)
    require("RELOADING" in page.inner_text("#status"), "reload failed")
    tap(5)
    require(page.inner_text("#weaponName") == "HX-12", "next weapon failed")
    tap(4)
    require(page.inner_text("#weaponName") == "AR-09", "previous weapon failed")
    tap(9)
    require(page.is_visible("#resume"), "Menu did not pause")
    tap(9)
    require(page.is_hidden("#menu"), "Menu did not resume")
    page.evaluate("controller.connected=false")
    frame()
    require(page.is_visible("#resume") and page.is_hidden("#padResume") and
            "disconnected" in page.inner_text("#message").lower(), "disconnect did not pause")
    page.evaluate("controller.connected=true")
    frame(0, 7)
    require(page.is_visible("#resume"), "reconnection selected a menu item")
    frame()
    focus("restart")
    tap(0)
    focus("shift")
    tap(0)
    tap(9)
    require(page.is_hidden("#menu") and "Intake" in page.text_content("#deck"),
            f"campaign launch failed {page.text_content('#deck')} {page.text_content('#message')}")
    frame(0, axes=(0, -.75, .4, 0))
    tap(9)
    focus("retry")
    tap(0)
    require(page.is_visible("#resume") and page.inner_text("#ammo").startswith("24 /"), "retry failed")
    require(not page.evaluate("lockCount || document.pointerLockElement"), "controller captured mouse")
    # Switch devices after the controller changed the active slot. The first
    # numeric key must consult the actual selection when mouse capture resumes.
    tap(9)
    tap(5)
    require(page.inner_text("#weaponName") == "HX-12", "pad selection before handover")
    tap(9)
    page.click("#resume")
    # Locator waits avoid Playwright's string polling under the offline CSP.
    page.locator("#menu").wait_for(state="hidden")
    require(page.evaluate("document.pointerLockElement===document.getElementById('view')"), "mouse capture failed")
    frame()
    page.keyboard.press("1")
    frame()
    require(page.inner_text("#weaponName") == "AR-09", "stale keyboard slot after controller")
    return {"source": "simulated standard Gamepad API", "trainingHit": True, "retry": True,
            "disconnectPaused": True, "padOnlyPointerLockChanges": 0, "keyboardHandover": True}


def main():
    from playwright.sync_api import sync_playwright
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--chromium", type=Path)
    parser.add_argument("--evidence", type=Path, required=True)
    parser.add_argument("--html", type=Path, help="optional standalone build to open directly")
    args = parser.parse_args()
    errors, external = [], []
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=str(ROOT))) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        url = args.html.resolve().as_uri() if args.html else f"http://127.0.0.1:{server.server_port}/"

        def local_only(route):
            request = route.request.url
            if request == url or (not args.html and request.startswith(url)):
                return route.continue_()
            external.append(request)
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
                    page.route("**/*", local_only)
                    result = check(page, url)
                    require(not errors and not external, f"errors {errors}, external requests {external}")
                    result.update(browser=browser.version, standalone=bool(args.html), errors=errors, external=external)
                    args.evidence.mkdir(parents=True, exist_ok=True)
                    (args.evidence/"gamepad-smoke.json").write_text(json.dumps(result, indent=2)+"\n")
                    print(json.dumps(result))
                finally:
                    browser.close()
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
