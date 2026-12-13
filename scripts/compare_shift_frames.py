#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Compare Deep Shift actor culling on/off in the same WebGL context."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import threading

ROOT = Path(__file__).resolve().parents[1]


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


# Static presentation probes only. No gameplay actions or pose changes in Session.
PROBE = """async ({deck,quality,routeSize="expanded"})=>{
 const {Session}=await import('./src/game/session.js');
 const {generateShift}=await import('./src/generation/shift.js');
 const {View}=await import('./src/render/view.js');
 const {loadRevenant}=await import('./src/render/revenant.js');
 const run=new Session(generateShift(2096,deck,routeSize).level);
 const canvas=document.querySelector('canvas');
 const view=new View(canvas,run,quality);
 const walls=view.occluders, gl=view.renderer.getContext();
 const capture=(snap,cull)=>{
   view.occluders=cull?walls:[];
   view.render(snap,{exposure:1.25,light:15,bloom:1});
   const rgba=new Uint8Array(canvas.width*canvas.height*4);
   gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
   if(gl.getError()||!rgba.length||!rgba.some((v,i)=>i%4!==3&&v>0))throw Error("WebGL readback");
   return {rgba,calls:view.metrics.calls,triangles:view.metrics.triangles};
 };
 const results=[];
 let suit;
 try{
  suit=await loadRevenant();
  view.setRevenant(suit);
  for(const position of ["entry","encounter"]){
   const snap=run.snapshot();
   if(position==="encounter"){
    const [x,z]=run.level.enemies[0].position;
    const r=run.level.rooms.find(r=>r.id===run.level.enemies[0].room);
    const px=r.cx+.5,pz=r.cz+3.5;
    if(!run.world.floor.clear([px,pz],[px,pz]))throw Error("probe blocked");
    snap.player.position=[px,0,pz];
    const a=Math.atan2(px-x,pz-z)/2;
    snap.aim.orientation=[0,Math.sin(a),0,Math.cos(a)];
   }
   const a=capture(snap,false), b=capture(snap,true);
   let changed=0;
   for(let i=0;i<a.rgba.length;i++)if(a.rgba[i]!==b.rgba[i])changed++;
   results.push({deck,routeSize,position,changed,before:a.calls,after:b.calls,
     triangles:[a.triangles,b.triangles],width:canvas.width,height:canvas.height});
  }
 }finally{view.dispose();suit?.dispose();}
 return results;
}"""


def main():
    from playwright.sync_api import sync_playwright
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--chromium", type=Path)
    parser.add_argument("--route-size", choices=("standard", "expanded"), default="expanded")
    parser.add_argument("--quality", default="high", choices=("low", "high", "ultra", "classic", "medium"))
    args = parser.parse_args()
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=str(ROOT))) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        origin = f"http://127.0.0.1:{server.server_port}/"
        try:
            with sync_playwright() as pw:
                browser = pw.chromium.launch(
                    executable_path=args.chromium.resolve() if args.chromium else None,
                    args=["--enable-unsafe-swiftshader", "--use-gl=angle", "--use-angle=swiftshader"])
                try:
                    page = browser.new_page(viewport={"width": 800, "height": 450}, service_workers="block")
                    page.route("**/*", lambda route: route.continue_()
                               if route.request.url.startswith(origin) else route.abort())
                    page.goto(origin+"README.md")
                    page.evaluate("""() => {
                      document.body.innerHTML='<canvas style="width:800px;height:450px"></canvas>';
                    }""")
                    for deck in range(5):
                        rows = page.evaluate(PROBE, dict(deck=deck, quality=args.quality, routeSize=args.route_size))
                        print(json.dumps(rows), flush=True)
                        if any(row["changed"] or row["after"] > row["before"] for row in rows):
                            raise RuntimeError("visibility regression")
                finally:
                    browser.close()
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
