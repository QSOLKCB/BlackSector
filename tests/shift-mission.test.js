// SPDX-License-Identifier: Apache-2.0
import {test,expect} from "bun:test";
import {generateShift} from "../src/generation/shift.js";
import {Session,idle,verifyReplay,MAX_TICKS} from "../src/game/session.js";
import {Combat3D,COMBAT3D_LIMITS} from "../src/game/engine/combat3d.js";
import {SENTINEL} from "../src/game/armoury.js";
import {ShiftMission,LINK_TICKS,ESCAPE_TICKS} from "../src/game/shift.js";
import {shiftHud,clock} from "../src/render/shift-hud.js";
import {destinations,ShiftRoute} from "../src/render/shift-route.js";
import {mapData} from "../src/render/automap.js";
import {hiddenRig} from "../src/render/occlusion.js";

const levelFor=deck=>generateShift(2096,deck).level;
const place=(run,[x,z])=>run.combat.setPoses([{id:"player",position:[x,0,z],height:1.8}]);
const use=()=>({...idle(),interact:true});

test("The last possible Black Core evacuation fits the bounded simulation clock",()=>{
  const clock=new Combat3D({
    actors:[{id:"player",team:0,position:[0,0,0],health:100,armour:0}],
    weapons:[SENTINEL]
  });
  const mission=new ShiftMission(levelFor(4),[]);
  mission.nodes.forEach(n=>n.active=true);
  mission.step({pos:[0,0],interact:false,enemies:[],tick:MAX_TICKS,events:[]});
  expect(mission.deadline).toBe(MAX_TICKS+ESCAPE_TICKS);
  expect(COMBAT3D_LIMITS.ticks).toBe(mission.deadline);
  for(let i=0;i<mission.deadline;i++)clock.step();
  expect(clock.snapshot().tick).toBe(mission.deadline);
  expect(()=>clock.step()).toThrow("combat tick limit");
});

test("Key, locked lift, cancel barrier, immutable snapshots and optional combat",()=>{
  const level=levelFor(0),run=new Session(level);
  place(run,level.exit);
  const locked=run.step(use());
  expect(locked.phase).toBe("running");
  expect(shiftHud(locked,level.exit).prompt).toBe("Lift locked");
  place(run,level.nodes[0].position);
  const cancelled=run.step({...use(),cancel:true});
  expect(cancelled.mission.ready).toBe(false);
  cancelled.mission.nodes[0].active=true;
  expect(run.snapshot().mission.nodes[0].active).toBe(false);
  const ready=run.step(use());
  expect(ready.events.filter(e=>e.type==="lift-ready")).toHaveLength(1);
  expect(run.step(use()).events.some(e=>e.type==="node-active")).toBe(false);
  place(run,level.exit);
  const cleared=run.step(use());
  expect(cleared.phase).toBe("extracted");
  expect(cleared.player.kills).toBe(0);
});

test("Cold Storage accepts either order, never counts the same pump twice",()=>{
  for(const first of [0,1]){
    const level=levelFor(1),run=new Session(level);
    place(run,level.nodes[first].position);
    expect(run.step(use()).mission.ready).toBe(false);
    expect(run.step(use()).mission.ready).toBe(false);
    place(run,level.nodes[1-first].position);
    expect(run.step(use()).mission.ready).toBe(true);
  }
});

test("Smelter requires E and eight seconds inside the radius, progress survives retreat",()=>{
  const level=levelFor(2),m=new ShiftMission(level,[]),p=level.nodes[0].position;
  let tick=0;
  function step(pos,interact=false){
    const events=[];
    m.step({pos,interact,enemies:[],tick:++tick,events});
    return events;
  }
  step(p);expect(m.linking).toBe(false);
  step(p,true);
  expect(m.alarmAt(tick,p)).toEqual(p);
  expect(m.alarmAt(tick+1,p)).toBeNull();
  expect(m.alarmAt(tick,[p[0]+43,p[1]])).toBeNull();
  for(let i=1;i<LINK_TICKS/2;i++)step(p);
  expect(m.alarmAt(tick,p)).toEqual(p);
  for(let i=0;i<60;i++)step([p[0]+3.01,p[1]],true);
  expect(m.snapshot().progress).toBe(.5);
  for(let i=1;i<LINK_TICKS/2;i++)step([p[0]+3,p[1]]);
  expect(m.ready).toBe(false);
  expect(step(p).map(e=>e.type)).toEqual(["node-active","lift-ready"]);
  expect(m.snapshot().progress).toBe(1);
});

test("Marked targets gate extraction. Overload and Warden can be resolved in either order",()=>{
  for(const first of [true,false]){
    const run=new Session(levelFor(4)),m=run.mission;
    const enemies=run.snapshot().enemies;
    expect(m.targets).toHaveLength(1);
    const boss=enemies.find(e=>e.id===m.targets[0]);
    expect(boss.health).toBe(320);
    const step=(tick,pos)=>m.step({pos,interact:true,enemies,tick,events:[]});
    if(first)boss.health=0;
    step(1,m.nodes[0].position);
    expect(m.ready).toBe(false);
    step(2,m.nodes[1].position);
    expect(m.ready).toBe(first);
    boss.health=0;
    step(3,run.level.spawn);
    expect(m.deadline).toBe(ESCAPE_TICKS+(first?2:3));
    expect(clock(m.deadline-(first?2:3))).toBe("1:30");
    m.deadline=1;
    place(run,run.level.exit);
    expect(run.step(use()).phase).toBe("timeout");
  }
  const hunt=new Session(levelFor(3));
  expect(hunt.mission.targets).toHaveLength(3);
  place(hunt,hunt.level.exit);
  expect(hunt.step(use()).phase).toBe("running");
});

test("New deck replays bind seed, commands, format and objectives",()=>{
  const run=new Session(levelFor(1));run.step(idle());
  const r=run.replay();
  expect(r.format).toBe("blacksector.commands.v5");
  expect(verifyReplay(r)).toEqual(run.snapshot());
  expect(()=>verifyReplay({...r,format:"blacksector.commands.v3"})).toThrow();
  expect(()=>verifyReplay({...r,commands:[{...idle(),ready:true}]})).toThrow();
  r.level.nodes[0].position[1]++;
  expect(()=>verifyReplay(r)).toThrow();
});

test("VANILLAJS route to nearest task agrees with the FPSJS footprint and filters patrols",()=>{
  for(let deck=0;deck<5;deck++){
    const level=levelFor(deck),run=new Session(level),s=run.snapshot();
    const guide=new ShiftRoute(mapData(level)),goals=destinations(s,level.exit);
    expect(goals.length).toBe([1,2,1,3,3][deck]);
    for(const options of [goals,...goals.map(g=>[g]),[{position:level.exit}]]){
      const path=guide.nearest(level.spawn,options);
      expect(path[0]).toEqual(level.spawn);
      expect(options.map(g=>g.position)).toContainEqual(path.at(-1));
      expect(path.every((p,i)=>!i||run.world.floor.clear(path[i-1],p))).toBe(true);
    }
    expect(run.snapshot()).toEqual(s);
  }
});

test("Culling needs a full wall spanning the padded rig, even at a shallow angle",()=>{
  const walls=[{center:[5,1.6,3],min:[4,0,0],max:[6,3.2,6]}];
  const hidden=(a,b)=>hiddenRig(walls,[0,0,a],[10,0,b]);
  expect(hidden(1,1)).toBe(true);
  expect(hidden(0,0)).toBe(false);
  expect(hidden(8,8)).toBe(false);
  expect(hidden(5,6)).toBe(false);
  expect(hidden(-9,11)).toBe(false);
  expect(hidden(-9,15)).toBe(true);
  expect(hiddenRig(walls,[1,0,4],[2,0,4])).toBe(false);
});
