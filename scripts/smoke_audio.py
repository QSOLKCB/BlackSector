#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Measure stereo effects with Chromium and verify training-room audio on trusted input."""
import argparse
import json
import threading
from datetime import datetime, timedelta, timezone
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


OFFLINE = """async () => {
  const {createShotSound}=await import('./src/audio/shot-sound.js');
  const {WEAPON_IDS,SENTINEL}=await import('./src/game/armoury.js');
  const result={};
  for(const name of [...WEAPON_IDS,SENTINEL.id,'burst']){
    const ctx=new OfflineAudioContext(2,48000,48000);
    // An offline graph must be populated before startRendering, while its state
    // is still suspended. Admit scheduling and give successive shots a start time.
    // Every sample, gain, waveshaper and output channel is rendered by Chromium.
    let when=0;
    const bank=createShotSound({
      state:'running', currentTime:0, destination:ctx.destination,
      createBuffer:ctx.createBuffer.bind(ctx), createGain:ctx.createGain.bind(ctx),
      createWaveShaper:ctx.createWaveShaper.bind(ctx),
      createBufferSource(){
        const node=ctx.createBufferSource(), start=node.start.bind(node);
        node.start=()=>start(when);
        return node;
      }
    });
    const shots=name==='burst'?[...Array(6).fill('pulse'),...Array(6).fill(SENTINEL.id)]:[name];
    shots.forEach((weapon,i)=>{
      when=(i%6)*.08;
      const source=weapon===SENTINEL.id?'bot':'player';
      if(!bank.play({type:'shot',weapon,source,shot:i+1}))throw Error('missed '+name);
    });
    const buffer=await ctx.startRendering();
    bank.dispose();
    const l=buffer.getChannelData(0),r=buffer.getChannelData(1);
    let peak=0,left=0,right=0,side=0,late=0;
    for(let i=0;i<l.length;i++){
      peak=Math.max(peak,Math.abs(l[i]),Math.abs(r[i]));
      left+=l[i]*l[i]; right+=r[i]*r[i]; side+=(l[i]-r[i])**2;
      if(i>=.4*ctx.sampleRate)late+=l[i]*l[i];
    }
    if(!(peak>.08&&peak<.71&&left>1&&right>1&&side>.01&&(name!=='burst'||late>1)))
      throw Error('invalid mix '+name+' '+[peak,left,right,side,late]);
    const rms=sum=>Number(Math.sqrt(sum/l.length).toFixed(6));
    result[name]={shots:shots.length,peak:Number(peak.toFixed(6)),
                  leftRms:rms(left),rightRms:rms(right),differenceRms:rms(side)};
  }
  return result;
}"""

# Observe the app's own Web Audio calls without replacing any playback.
OBSERVE = """() => {
  const resume=AudioContext.prototype.resume, start=AudioBufferSourceNode.prototype.start;
  const setTarget=AudioParam.prototype.setTargetAtTime;
  const log=window.soundCheck={starts:[],levels:[]};
  AudioContext.prototype.resume=function(...args){log.ctx=this;return resume.apply(this,args);};
  AudioBufferSourceNode.prototype.start=function(...args){
    const b=this.buffer;
    start.apply(this,args);
    log.starts.push({channels:b.numberOfChannels,samples:b.length,rate:b.sampleRate});
  };
  AudioParam.prototype.setTargetAtTime=function(...args){
    log.levels.push(args[0]);
    return setTarget.apply(this,args);
  };
}"""


def training(page):
    page.evaluate(OBSERVE)
    page.select_option("#quality", "low")
    page.click("#fixture")
    page.click("#resume")
    page.wait_for_function("""document.pointerLockElement===document.getElementById('view')
                            && document.getElementById('menu').hidden
                            && window.soundCheck.ctx?.state==='running'""", polling=20)
    page.clock.fast_forward(100)
    if page.evaluate("soundCheck.starts.length") or not page.inner_text("#ammo").startswith("24 /"):
        raise RuntimeError("pointer capture fired")
    page.mouse.down()
    page.mouse.up()
    page.clock.fast_forward(100)
    starts = page.evaluate("soundCheck.starts")
    if starts != [{"channels": 2, "samples": 11200, "rate": 32000}] or not page.inner_text("#ammo").startswith("23 /"):
        raise RuntimeError(f"unexpected audio after one click {starts}")
    page.keyboard.press("Escape")
    page.wait_for_function("!document.pointerLockElement && !document.getElementById('menu').hidden", polling=20)
    page.click("#options summary")
    page.locator("#soundLevel").press("Home")
    levels = page.evaluate("soundCheck.levels")
    if not levels or not levels[0] > 0 or levels[-1] != 0:
        raise RuntimeError(f"mute did not reach the mix {levels}")
    return {"captureStarts": 0, "clickStarts": starts, "gainTargets": levels}


def main():
    from playwright.sync_api import sync_playwright
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--chromium", type=Path)
    parser.add_argument("--evidence", type=Path, required=True)
    args = parser.parse_args()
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
                    now = datetime.now(timezone.utc)
                    page.clock.install(time=now)
                    page.clock.pause_at(now + timedelta(seconds=1))
                    page.goto(origin)
                    receipt = {"browser": browser.version, "renderRate": 48000,
                               "offline": page.evaluate(OFFLINE), "training": training(page),
                               "errors": errors, "external": external}
                    if errors or external:
                        raise RuntimeError(f"errors {errors}, external requests {external}")
                    args.evidence.mkdir(parents=True, exist_ok=True)
                    (args.evidence / "audio-smoke.json").write_text(json.dumps(receipt, indent=2)+"\n")
                    print(json.dumps(receipt))
                finally:
                    browser.close()
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
