// SPDX-License-Identifier: Apache-2.0
import {test,expect} from "bun:test";
import {generateComplex,validateComplex,COMPLEX_FORMAT} from "../src/generation/complex.js";
import {generateLevel,fixedFixture,canonical} from "../src/generation/level.js";
import {compileLevel} from "../src/generation/world.js";
import {Session,idle,verifyReplay} from "../src/game/session.js";
import {collisionForGates,nearbyGates,gateBox} from "../src/game/gates.js";
import {Combat3D,COMBAT3D_LIMITS} from "../src/game/engine/combat3d.js";
import {DEFAULT_ARMOURY} from "../src/game/armoury.js";
import {raycast} from "../vendor/fpsjs/vendor/vanillajs/modules/collision/index.js";
import {mapData} from "../src/render/automap.js";
import {playComplex} from "./support/complex-playthrough.js";
const level=seed=>{const result=generateComplex(seed);if(!result.ok)throw Error("generation exhausted "+seed);return result.level;};
function sides(g){const a=[g.center[0],g.center[2]],b=[...a],axis=g.size[0]===.2?0:1;a[axis]-=1;b[axis]+=1;return [a,b];}
const xyz=(p,y=0)=>[p[0],y,p[1]];
test("1,000 Generation II seeds: deterministic identity, complete compiled routes and budgets",()=>{
 let maximum=0;
 for(let seed=0;seed<1000;seed++){
  const l=level(seed);expect(canonical(l)).toBe(canonical(level(seed)));
  expect(l.format).toBe(COMPLEX_FORMAT);expect(l.rooms.length).toBe(12);expect(l.enemies.length).toBe(12);expect(l.supplies.length).toBe(2);expect(l.doors.length).toBe(4);expect(l.equipment.length).toBe(20);
  expect(l.edges.length>=13&&l.edges.length<=15).toBe(true);
  const w=compileLevel(l);expect(w.boxes.length).toBe(l.solids.length);
  const closed=collisionForGates(w,l.doors,new Set()),open=collisionForGates(w,l.doors,new Set(l.doors.map(g=>g.id)));
  for(const gate of l.doors){
   const [a,b]=sides(gate),delta=[b[0]-a[0],0,b[1]-a[1]];
   expect(closed.floor.clear(a,b)).toBe(false);expect(open.floor.clear(a,b)).toBe(true);
   expect(!!raycast(xyz(a,1.59),delta,2,closed.solids)).toBe(true);expect(!!raycast(xyz(a,1.59),delta,2,open.solids)).toBe(false);
  }
  expect(closed.solids.length<=COMBAT3D_LIMITS.solids&&l.enemies.length+1<=COMBAT3D_LIMITS.actors).toBe(true);
  maximum=Math.max(maximum,closed.solids.length);
 }
 console.log(JSON.stringify({attempted:1000,maxClosedSolids:maximum}));
},180000);
test("v2 admission rejects tampered equipment, doors, geometry and over-budget data",()=>{
 const l=level(2096);
 for(const mutate of [x=>x.doors[0].size[0]+=1,x=>x.equipment[0].solidIndex=0,x=>x.solids[2].center[0]+=1,x=>x.enemies.push(x.enemies[0])]){
  const copy=structuredClone(l);mutate(copy);expect(()=>validateComplex(copy)).toThrow();
 }
 expect(generateComplex(4294967295).ok).toBe(true);
 for(const bad of [-1,1.5,4294967296,"1"])expect(()=>generateComplex(bad)).toThrow();
});
test("latched gates affect movement and actual combat, preserving weapon state",()=>{
 const l=level(2096),g=l.doors[0],[a,b]=sides(g),w=compileLevel(l);
 const closed=collisionForGates(w,l.doors,new Set()),open=collisionForGates(w,l.doors,new Set([g.id]));
 const delta=[b[0]-a[0],0,b[1]-a[1]],move=[delta[0]/2,delta[2]/2];
 expect(closed.floor.move(a,move)).not.toEqual([a[0]+move[0],a[1]+move[1]]);
 expect(open.floor.move(a,move)).toEqual([a[0]+move[0],a[1]+move[1]]);
 const weapon=DEFAULT_ARMOURY.profiles[0].weapon;
 const combat=new Combat3D({actors:[{id:"player",team:0,position:xyz(a),health:100,armour:0},{id:"target",team:1,position:xyz(b),health:100,armour:0}],weapons:[weapon],solids:closed.solids});
 const shot={actor:"player",weapon:weapon.id,origin:xyz(a,1.59),direction:delta.map(v=>v/2),fire:true,reload:false};
 expect(combat.step([shot]).some(e=>e.type==="damage")).toBe(false);
 const before=combat.snapshot();combat.setSolids(open.solids);expect(combat.snapshot()).toEqual(before);
 expect(()=>combat.setSolids(Array(257).fill(open.solids[0]))).toThrow();
 for(let i=0;i<12;i++)combat.step([]);
 expect(combat.step([shot]).some(e=>e.type==="damage"&&e.target==="target")).toBe(true);
});
test("nearby gate opens once in a real session; cancellation suppresses opening",()=>{
 const l=level(2096),g=l.doors[0],[a]=sides(g),run=new Session(l);
 run.combat.setPoses([{id:"player",position:xyz(a),height:1.8}]);
 expect(run.step({...idle(),cancel:true}).doors.find(d=>d.id===g.id).open).toBe(false);
 const s=run.step(idle());expect(s.doors.find(d=>d.id===g.id).open).toBe(true);
 expect(s.events.filter(e=>e.type==="gate-open"&&e.id===g.id).length).toBe(1);
 expect(run.step(idle()).events.some(e=>e.type==="gate-open"&&e.id===g.id)).toBe(false);
 expect(nearbyGates(l.doors,new Set([g.id]),a).some(d=>d.id===g.id)).toBe(false);
});
test("map derives canonical solid footprint, room themes and door identity without exposing enemies",()=>{
 const l=level(2096),before=canonical(l),map=mapData(l);
 expect(map.cells.length).toBe(64*48);expect(map.rooms.length).toBe(12);
 expect([...new Set(map.rooms.map(r=>r.family))].sort()).toEqual(["cargo","control","laboratory","machine","reactor"]);
 expect(map.doors.map(d=>d.id)).toEqual(l.doors.map(d=>d.id));
 expect(Object.hasOwn(map,"enemies")).toBe(false);
 for(const e of l.equipment){const b=l.solids[e.solidIndex];expect(map.cells[Math.floor(b.center[2])*64+Math.floor(b.center[0])]).toBe(2);}
 expect(canonical(l)).toBe(before);
});
test("legacy generator, training and v3 replay remain compatible; v2 requires v4",()=>{
 for(const l of [fixedFixture(),generateLevel(2096).level]){
  const run=new Session(l);run.step(idle());expect(run.replay().format).toBe("blacksector.commands.v3");expect(verifyReplay(run.replay())).toEqual(run.snapshot());
 }
 const run=new Session(level(2096));run.step(idle());expect(run.replay().format).toBe("blacksector.commands.v4");expect(verifyReplay(run.replay())).toEqual(run.snapshot());
 expect(()=>verifyReplay({...run.replay(),format:"blacksector.commands.v3"})).toThrow();
});
for(const seed of [2096,0])test("full command-only complex extraction and replay seed "+seed,()=>{
 const {snapshot,gateEvents,replayEqual}=playComplex(seed);
 expect(snapshot.phase).toBe("extracted");expect(snapshot.enemies.every(e=>e.health===0)).toBe(true);
 expect(snapshot.player.health>0&&gateEvents>0&&gateEvents<=4).toBe(true);expect(replayEqual).toBe(true);
},120000);
