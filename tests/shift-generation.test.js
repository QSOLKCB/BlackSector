// SPDX-License-Identifier: Apache-2.0
import {expect,test} from "bun:test";
import {generateShift,SHIFT_FORMAT} from "../src/generation/shift.js";
import {compileLevel} from "../src/generation/world.js";
import {sightClear} from "../src/game/hostiles.js";
import {COMBAT3D_LIMITS} from "../src/game/engine/combat3d.js";

test("Deep Shift admits only exact generated descriptors", () => {
  for(const value of [-1,1.5,2**32,"2",null,NaN]){
    expect(() => generateShift(value,0)).toThrow();
    expect(() => generateShift(0,value)).toThrow();
  }
  expect(() => generateShift(0,5)).toThrow();
  const {level} = generateShift(0xffffffff,4);
  expect(Object.isFrozen(level.nodes[0].position)).toBe(true);
  expect(compileLevel(JSON.parse(JSON.stringify(level))).scene.relays).toEqual(level.nodes.map(n => n.position));
  for(const mutate of [
    l => l.deck--, l => l.requestedSeed--, l => l.acceptedSeed--,
    l => l.nodes[0].position[0]++, l => l.solids.splice(2,1),
    l => l.enemies[0].position = l.exit, l => l.edges.pop(), l => l.facing = l.exit,
    l => l.supplies[0].kind = "health", l => l.rooms[0].role = "entry",
    l => l.equipment[0].solidIndex = 1, l => l.extra = l,
    l => l.nodes = Object.create(Array.prototype,Object.getOwnPropertyDescriptors(l.nodes)),
    l => Object.defineProperty(l.nodes[0],"id",{get(){ throw Error("getter invoked"); }})
  ]){
    const copy = structuredClone(level);
    mutate(copy);
    expect(() => compileLevel(copy)).toThrow("invalid shift descriptor");
  }
});

for(let deck=0; deck<5; deck++) test("Deep Shift deck "+(deck+1)+" / 1,000 deterministic seeds, compiled routes and safe approaches", () => {
  const stats = {deck,success:0,retries:0,minSolids:256,maxSolids:0};
  const layouts = new Set();
  for(let seed=0; seed<1000; seed++){
    const result = generateShift(seed,deck);
    if(!result.ok) throw Error(JSON.stringify(result));
    const l = result.level;
    expect(JSON.stringify(l)).toBe(JSON.stringify(generateShift(seed,deck).level));
    expect(l.format).toBe(SHIFT_FORMAT);
    expect(l.requestedSeed).toBe(seed);
    expect(l.deck).toBe(deck);
    expect(l.rooms.length).toBe(7+deck);
    expect(l.nodes.length).toBe([1,2,1,0,2][deck]);
    expect(l.edges.length).toBeGreaterThanOrEqual(l.rooms.length);
    expect(l.enemies.length).toBe([5,7,9,10,12][deck]);
    expect(l.enemies.length+1).toBeLessThanOrEqual(COMBAT3D_LIMITS.actors);
    expect(l.solids.length).toBeLessThanOrEqual(COMBAT3D_LIMITS.solids);
    expect(l.supplies.map(s => s.kind)).toEqual(["ammo","health"]);
    expect(l.equipment.some(e => l.solids[e.solidIndex].size[1] === 3.2)).toBe(true);
    if(deck === 3) expect(new Set([0,3,6].map(i => l.enemies[i].room)).size).toBe(3);
    if(deck === 4){
      const lift = l.rooms.findIndex(r => r.role === "exit");
      const links = l.edges.filter(e => e.includes(lift));
      expect(links.length).toBe(1);
      expect(links[0].map(i => l.rooms[i].id)).toContain(l.enemies[0].room);
    }
    const world = compileLevel(l);
    expect(world.scene.relays).toEqual(l.nodes.map(n => n.position));
    expect(world.floor.clear(l.spawn,l.facing)).toBe(true);
    // A standing player fits even at the outside of the Smelter ring.
    if(deck === 2){
      const [x,z] = l.nodes[0].position;
      for(let i=0;i<32;i++){
        const a = i*Math.PI/16;
        expect(world.floor.clear([x,z],[x+3*Math.cos(a),z+3*Math.sin(a)])).toBe(true);
      }
    }
    const solids = world.boxes.map((box,i) => ({id:"box-"+i,box}));
    expect(l.enemies.some(e => sightClear(solids,e.position,l.spawn))).toBe(false);
    layouts.add(JSON.stringify(l.edges));
    stats.minSolids = Math.min(l.solids.length,stats.minSolids);
    stats.maxSolids = Math.max(l.solids.length,stats.maxSolids);
    stats.retries += l.attempts-1;
    stats.success++;
  }
  expect(layouts.size).toBeGreaterThan(1);
  console.log(JSON.stringify({...stats,graphs:layouts.size}));
},120000);
