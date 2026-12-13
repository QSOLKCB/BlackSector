// SPDX-License-Identifier: Apache-2.0
import {expect,test} from "bun:test";
import {generateShift} from "../src/generation/shift.js";
import {compileLevel} from "../src/generation/world.js";
import {COMBAT3D_LIMITS} from "../src/game/engine/combat3d.js";
import {sightClear} from "../src/game/hostiles.js";
import {Session,idle,verifyReplay} from "../src/game/session.js";
import {mapData} from "../src/render/automap.js";
import {ShiftRoute} from "../src/render/shift-route.js";
import {shiftSpans} from "../src/render/shift-view.js";
import {guideShift} from "./support/shift-driver.js";

const expanded=(seed,deck)=>{
  const result=generateShift(seed,deck,"expanded");
  if(!result.ok)throw Error(JSON.stringify(result));
  return result.level;
};

test("Standard seed 2096 retains its pre-expansion descriptors and replay versions",()=>{
  const original=Array.from({length:5},(_,deck)=>generateShift(2096,deck).level);
  // SHA-256 of the five JSON descriptors at 0c2f8c5, prior to the route selector.
  expect(new Bun.CryptoHasher("sha256").update(JSON.stringify(original)).digest("hex"))
    .toBe("552cdfcba02844546fd56294019cdda191805745c8ed8209a8a6dd33fb6197e9");
  for(const level of original){
    expect(generateShift(2096,level.deck,"standard").level).toEqual(level);
    const record=new Session(level).replay();
    expect(record.format).toBe("blacksector.commands.v"+(level.deck===0?6:5));
    expect(()=>verifyReplay({...record,format:"blacksector.commands.v7"})).toThrow();
  }
});

test("Expanded admission rejects route substitution, forged links and replay downgrades",()=>{
  for(const size of ["",null,true,"EXPANDED","complex"])expect(()=>generateShift(0,0,size)).toThrow();
  const level=expanded(0xffffffff,0);
  for(const change of [
    l=>delete l.routeSize, l=>l.routeSize="standard", l=>l.edges.pop(),
    l=>l.supplies.pop(), l=>l.enemies[0].room=l.rooms[0].id,
    l=>l.nodes[0].position[0]++, l=>l.requestedSeed--
  ]){
    const copy=structuredClone(level);
    change(copy);
    expect(()=>compileLevel(copy)).toThrow();
  }
  const record=new Session(level).replay();
  for(const v of [5,6])expect(()=>verifyReplay({...record,format:"blacksector.commands.v"+v})).toThrow();
});

function checkGraph(level){
  // Reconstruct adjacency from actual openings, independent of edge count.
  const {rooms,edges,deck}=level;
  const doors=rooms.map(()=>new Set());
  for(const span of shiftSpans(level)){
    if(span.wall)continue;
    if(span.length<2 || span.index===span.to || doors[span.index].has(span.to))throw Error("invalid portal");
    doors[span.index].add(span.to);
  }
  for(const [a,b] of edges){
    if(!doors[a].has(b)||!doors[b].has(a))throw Error("missing signed return passage");
  }
  const count=doors.reduce((n,d)=>n+d.size,0);
  expect(count).toBe(2*edges.length);
  const entry=rooms.findIndex(r=>r.role==="entry");
  const finalLift=deck===4?rooms.findIndex(r=>r.role==="exit"):-1;
  expect(doors[entry].size).toBe(1);
  const reached=new Set([entry]);
  for(const room of reached)for(const next of doors[room])reached.add(next);
  expect(reached.size).toBe(rooms.length);
  // Cycle rank for a connected undirected graph is E − V + 1.
  expect(count/2-rooms.length+1).toBeGreaterThanOrEqual(3);
  if(deck===4)expect([...doors[finalLift]].map(i=>rooms[i].id)).toEqual([level.enemies[0].room]);

  // Losing any junction must still leave a path between the remaining bays.
  // Only the protected airlock and final guarded lift may be dead ends.
  const interior=[...reached].filter(i=>i!==entry&&i!==finalLift);
  for(const blocked of interior){
    const visited=new Set([interior.find(i=>i!==blocked)]);
    for(const i of visited)for(const next of doors[i]){
      if(next!==blocked&&next!==entry&&next!==finalLift)visited.add(next);
    }
    if(visited.size!==interior.length-1)throw Error("no bypass around room "+blocked+" seed "+level.requestedSeed);
  }
}

function checkRoutes(level){
  // The FPSJS compiler verifies all landmarks. Check the HUD uses the same floor.
  const world=compileLevel(level);
  const solids=world.boxes.map((box,i)=>({box,id:"box-"+i}));
  expect(world.floor.clear(level.spawn,level.facing)).toBe(true);
  expect(level.enemies.some(e=>sightClear(solids,e.position,level.spawn))).toBe(false);
  const map=mapData(level), route=new ShiftRoute(map);
  expect(map.rooms.map(r=>r.number)).toEqual(level.rooms.map((_,i)=>String(i+1).padStart(2,"0")));
  for(const item of [...level.nodes,...level.supplies,{position:level.exit}]){
    const path=route.nearest(level.spawn,[item]);
    expect(path.at(-1)).toEqual(item.position);
    expect(path.every((p,i)=>world.floor.clear(i?path[i-1]:level.spawn,p))).toBe(true);
  }
}

for(let deck=0;deck<5;deck++)test("Expanded deck "+(deck+1)+" · 1,000 connected layouts",()=>{
  const layouts=new Set();
  let retries=0,maxSolids=0;
  for(let seed=0;seed<1000;seed++){
    const l=expanded(seed,deck);
    expect([l.kind,l.routeSize,l.requestedSeed,l.deck]).toEqual(["shift","expanded",seed,deck]);
    expect(l.rooms.length).toBe(12+deck);
    expect(l.nodes.length).toBe([1,2,1,0,2][deck]);
    expect(l.enemies.length).toBe([9,10,11,13,15][deck]);
    expect(l.supplies.map(s=>s.kind).sort()).toEqual(["ammo","ammo","health","health"]);
    const ids=[...l.rooms,...l.enemies,...l.nodes,...l.supplies].map(v=>v.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(Math.max(l.grid.width,l.grid.height)).toBeLessThanOrEqual(64);
    expect(l.enemies.length+1).toBeLessThanOrEqual(COMBAT3D_LIMITS.actors);
    expect(l.solids.length).toBeLessThanOrEqual(COMBAT3D_LIMITS.solids);
    retries+=l.attempts-1;
    maxSolids=Math.max(maxSolids,l.solids.length);
    layouts.add(JSON.stringify(l.edges));
    checkGraph(l);
    if(seed%50===0)checkRoutes(l);
  }
  expect(layouts.size).toBeGreaterThan(1);
  console.log(JSON.stringify({deck,expanded:1000,compiled:20,retries,maxSolids,graphs:layouts.size}));
},120000);

test("Expanded seed 2096 · all five decks extract and replay with standard controls",()=>{
  const results=[];
  for(let deck=0;deck<5;deck++){
    const run=new Session(expanded(2096,deck));
    let s=run.step({...idle(),select:3});
    while(s.phase==="running"&&s.tick<8000){
      const hint=guideShift(run,s);
      const yaw=Math.max(-Math.PI,Math.min(Math.PI,Math.round(hint.yaw/.002)*.002));
      for(let i=0;i<hint.ticks&&s.phase==="running";i++){
        s=run.step({...idle(),z:hint.forward?-1:0,yaw:i?0:yaw,
          interact:i===0&&hint.interact,trigger:i===0&&hint.fire,reload:i===0&&hint.reload});
      }
    }
    expect(s.phase,"deck "+deck+" tick "+s.tick).toBe("extracted");
    expect(s.mission.ready).toBe(true);
    if(deck===0)expect(s.mission.returning.length).toBe(2);
    if(deck===4)expect(s.tick).toBeLessThan(s.mission.deadline);
    const record=run.replay();
    expect(record.format).toBe("blacksector.commands.v7");
    expect(verifyReplay(record)).toEqual(s);
    results.push({deck,tick:s.tick,kills:s.player.kills,hp:s.player.health});
  }
  console.log(JSON.stringify({expanded:2096,results}));
},180000);
