// SPDX-License-Identifier: Apache-2.0
// Test-only navigation. The player has perfect map and actor knowledge. Only
// normal input commands can move, interact or deal damage in these tests.
import {Session, verifyReplay} from "../../src/game/session.js";
import {View} from "../../src/render/view.js";
import {raycast} from "../../vendor/fpsjs/vendor/vanillajs/modules/collision/index.js";

const dist = (a,b) => Math.hypot(a[0]-b[0],a[1]-b[1]);
const xz = a => [a.position[0],a.position[2]];
const wrap = a => Math.atan2(Math.sin(a),Math.cos(a));

export function guideShift(run, s) {
  const p = xz(s.player), {ready,nodes,targets} = s.mission;
  const aim = q => wrap(Math.atan2(p[0]-q[0],p[1]-q[1])-s.aim.yaw);
  const hint = {yaw:0, pitch:-s.aim.pitch, forward:false, interact:false, fire:false, ticks:6,
    reload:s.timer.ammo===0 && s.timer.reloadRemaining===0};
  const enemies = s.enemies.filter(e=>e.health>0).sort((a,b)=>dist(p,xz(a))-dist(p,xz(b)));
  const visible = enemies.find(e=>{
    const q = xz(e), d = dist(p,q);
    return d>.01 && !raycast([p[0],1.59,p[1]],[q[0]-p[0],0,q[1]-p[1]],d,run.solids);
  });
  if (visible) {
    hint.yaw = aim(xz(visible));
    hint.fire = !hint.reload && s.timer.cooldown<=1e-10 && s.timer.reloadRemaining===0;
    return hint;
  }
  const node = nodes.find(n=>!n.active);
  const marked = enemies.find(e=>targets.includes(e.id));
  const goal = ready ? run.level.exit : node ? node.position : marked ? xz(marked) : null;
  if (!goal) throw Error("no objective in "+JSON.stringify(s.mission));
  if ((ready || node) && dist(p,goal)<1) {
    hint.interact = !s.mission.linking;
    return hint;
  }
  const floor = run.world.floor;
  const next = floor.route(p,goal).findLast(q=>floor.clear(p,q) && dist(p,q)>.01);
  if (!next) throw Error("no route from "+p+" to "+goal);
  hint.yaw = aim(next);
  hint.forward = true;
  hint.ticks = Math.max(1,Math.min(6,Math.floor(dist(p,next)/(3.8/60))));
  return hint;
}

// Observe one deck in the real UI. The optional software-renderer shortcut
// samples View draws only. The app still handles every command, tick and HUD
// update. Remove both wrappers before replay so it cannot count as input.
export function observeShift(renderEvery=1) {
  const step = Session.prototype.step, render = View.prototype.render;
  let run, state, pixels, initialAim, keyFrame = false;
  const suits=new Set(), returns=[];
  const effects={shards:0,sparks:0,plumes:0};
  const frames = {renderEvery,requested:0,drawn:0};
  const counts = {moved:0,shots:0,hits:0,kills:0,interactions:0};
  const inputs = {KeyW:0, KeyE:0, Digit4:0, KeyM:0, look:0, fire:0};
  function record(e) {
    if (!e.isTrusted || document.pointerLockElement!==document.getElementById("view")) return;
    if (e.type==="keydown" && Object.hasOwn(inputs,e.code)) inputs[e.code]++;
    if (e.type==="mousemove" && (e.movementX || e.movementY)) inputs.look++;
    if (e.type==="mousedown" && e.button===0) inputs.fire++;
  }
  const types = ["keydown","mousemove","mousedown"];
  for (const type of types) document.addEventListener(type,record,true);

  Session.prototype.step = function(command) {
    if (run && this!==run) throw Error("unexpected session replacement");
    run = this;
    const next = step.call(this,command);
    if (state && dist(xz(state.player),xz(next.player))>1e-8) counts.moved++;
    if (command.interact) {
      keyFrame = true;
      counts.interactions++;
    }
    for (const e of next.events) {
      if (e.type==="node-active" || e.type==="lift-ready" || e.type==="guardian-down") keyFrame = true;
      if (e.type==="key-alarm") returns.push({tick:e.tick,count:e.count});
      if (e.source!=="player") continue;
      if (e.type==="shot") counts.shots++;
      if (e.type==="damage") counts.hits++;
      if (e.type==="elimination") {
        counts.kills++;
        if (counts.kills===1) keyFrame = true;
      }
    }
    state = next;
    return next;
  };
  View.prototype.render = function(s,settings) {
    if (s.tick===0) initialAim = s.aim;
    frames.requested++;
    if (pixels && s.tick>24 && s.phase==="running" && !keyFrame && frames.requested%renderEvery) return;
    keyFrame = false;
    frames.drawn++;
    const result = render.call(this,s,settings);
    for(const key of Object.keys(effects))effects[key]=Math.max(effects[key],this.sectorFX[key].count);
    for(const [id,rig] of this.enemies){
      if(rig.suit?.mesh.isSkinnedMesh && !rig.chassis.visible)suits.add(id);
    }
    if (!pixels && s.mission && s.tick>0) {
      const gl = this.renderer.getContext(), color = new Uint8Array(4), colors = new Set();
      for (let y=1;y<8;y++) for (let x=1;x<8;x++) {
        gl.readPixels(Math.floor(this.canvas.width*x/8),Math.floor(this.canvas.height*y/8),
          1,1,gl.RGBA,gl.UNSIGNED_BYTE,color);
        colors.add(color.slice(0,3).join(","));
      }
      pixels = {colors:colors.size,error:gl.getError(),draws:this.metrics.calls,
        width:this.canvas.width,height:this.canvas.height,profile:this.metrics.profile};
    }
    return result;
  };
  const read = ()=>({deck:run?.level.deck,seed:run?.level.requestedSeed,rooms:run?.level.rooms.length,
    phase:state?.phase,tick:state?.tick,health:state?.player.health,weapon:state?.weapon,
    position:state?.player.position,yaw:state?.aim.yaw,mission:state?.mission,inputs,counts,pixels,frames,
    atInitialAim:!!initialAim && initialAim.yaw===state?.aim.yaw && initialAim.pitch===state?.aim.pitch});
  return {
    read,
    hint(){
      if (state.phase!=="running") return {phase:state.phase};
      if (!document.pointerLockElement) throw Error("lost capture at tick "+state.tick);
      return guideShift(run,state);
    },
    finish(){
      Session.prototype.step = step;
      View.prototype.render = render;
      for (const type of types) document.removeEventListener(type,record,true);
      return {...read(),suits:[...suits],returns,effects,replayEqual:JSON.stringify(verifyReplay(run.replay()))===JSON.stringify(state)};
    }
  };
}
