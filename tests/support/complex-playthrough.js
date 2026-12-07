// SPDX-License-Identifier: Apache-2.0
// Test-only deterministic driver. Issues ordinary commands, never changes poses,
// health, ammunition or engine state. Has test access to map/actor locations;
// not a claim of human playability.
import {Session,idle,verifyReplay} from "../../src/game/session.js";
import {generateComplex} from "../../src/generation/complex.js";
import {raycast} from "../../vendor/fpsjs/vendor/vanillajs/modules/collision/index.js";
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),xz=a=>[a.position[0],a.position[2]],wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
export function playComplex(seed,onGate=()=>{}){
 const run=new Session(generateComplex(seed).level);let route=[],goal=null,nextPlan=0;run.step({...idle(),select:3});
 let shots=0,gateEvents=0;
 for(let steps=0;steps<7000&&run.phase==="running";steps++){
  const s=run.snapshot(),p=xz(s.player),live=s.enemies.filter(e=>e.health>0).sort((a,b)=>dist(p,xz(a))-dist(p,xz(b)));
  const target=live.find(e=>{const q=xz(e),d=dist(p,q);return d>.01&&!raycast([p[0],1.59,p[1]],[q[0]-p[0],0,q[1]-p[1]],d,run.solids);});
  const c={...idle(),reload:s.timer.ammo===0&&s.timer.reloadRemaining===0};
  if(target){
   const q=xz(target);c.yaw=wrap(Math.atan2(p[0]-q[0],p[1]-q[1])-s.aim.yaw);c.pitch=-s.aim.pitch;
   c.trigger=!c.reload&&s.timer.cooldown<=1e-10&&s.timer.reloadRemaining===0;nextPlan=0;
  }else{
   const q=live.length?xz(live[0]):run.level.exit;
   if(!live.length&&dist(p,q)<1)c.interact=true;
   else{
    if(s.tick>=nextPlan||!goal||dist(goal,q)>1){route=run.staticWorld.floor.route(p,q);goal=[...q];nextPlan=s.tick+20;}
    while(route.length&&dist(p,route[0])<.12)route.shift();
    let n=null;for(let i=route.length-1;i>=0;i--)if(run.staticWorld.floor.clear(p,route[i])){n=route[i];break;}
    if(n){const d=dist(p,n);if(d>.001){const dx=(n[0]-p[0])/d,dz=(n[1]-p[1])/d,scale=Math.min(1,d/(3.8/60));c.x=(dx*Math.cos(s.aim.yaw)-dz*Math.sin(s.aim.yaw))*scale;c.z=(dx*Math.sin(s.aim.yaw)+dz*Math.cos(s.aim.yaw))*scale;}}
   }
  }
  const next=run.step(c);shots+=next.events.filter(e=>e.type==="shot"&&e.source==="player").length;
  const opened=next.events.filter(e=>e.type==="gate-open");gateEvents+=opened.length;
  if(opened.length)onGate(next);
 }
 const s=run.snapshot();
 return {run,snapshot:s,shots,gateEvents,replayEqual:run.phase==="extracted"&&JSON.stringify(verifyReplay(run.replay()))===JSON.stringify(s)};
}
