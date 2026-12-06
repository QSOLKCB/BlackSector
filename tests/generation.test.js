// SPDX-License-Identifier: Apache-2.0
import {test,expect} from "bun:test";
import {generateLevel,fixedFixture,validateLevel,sceneDescriptor,canonical} from "../src/generation/level.js";
import {createHash} from "node:crypto";
const digest=x=>createHash("sha256").update(canonical(x)).digest("hex");
test("predeclared seeds 0–999, deterministic hashes, no fallback",()=>{
 const failures=[];let retries=0;
 for(let seed=0;seed<1000;seed++){
  try {
   const a=generateLevel(seed),b=generateLevel(seed);
   if(!a.ok||!b.ok)throw Error("exhausted");
   expect(digest(a.level)).toBe(digest(b.level));
   expect(a.level.requestedSeed).toBe(seed);
   expect(a.level.attempts).toBeLessThanOrEqual(4);
   expect(validateLevel(a.level).openCells).toBeGreaterThan(0);
   const s=sceneDescriptor(a.level);
   expect(s.assets[0].boxes.length).toBeLessThanOrEqual(1600);
   expect(s.assets[0].boxes).toEqual(a.level.solids);
   retries+=a.level.attempts-1;
  }catch(e){failures.push({seed,error:String(e)});}
 }
 console.log(JSON.stringify({attempted:1000,success:1000-failures.length,failures,retries,fallbacks:0}));
 expect(failures).toEqual([]);
});
test("fixed room shares projection and collision validation",()=>{
 const l=fixedFixture();expect(l.kind).toBe("fixture");expect(Object.isFrozen(l.solids[0].center)).toBe(true);
 expect(sceneDescriptor(l).assets[0].boxes).toEqual(l.solids);expect(validateLevel(l).openCells).toBeGreaterThan(0);
});
test("seed input boundaries and variation",()=>{
 for(const seed of [-1,4294967296,1.5,NaN,"1",null])expect(()=>generateLevel(seed)).toThrow();
 expect(generateLevel(4294967295).ok).toBe(true);
 expect(digest(generateLevel(1).level.solids)).not.toBe(digest(generateLevel(2).level.solids));
});
const copy=()=>JSON.parse(JSON.stringify(generateLevel(0).level));
test("blockedSpawn",()=>{const l=copy();const mutate=l=>l.solids.push({center:[Math.floor(l.spawn[0])+.5,1.6,Math.floor(l.spawn[1])+.5],size:[1,3.2,1],material:"wall"});mutate(l);expect(()=>validateLevel(l)).toThrow();});
test("overlapActor",()=>{const l=copy();const mutate=l=>l.enemies[0].position=l.spawn;mutate(l);expect(()=>validateLevel(l)).toThrow();});
test("invalidTransform",()=>{const l=copy();const mutate=l=>l.solids[2].center[0]=NaN;mutate(l);expect(()=>validateLevel(l)).toThrow();});
test("overbudget",()=>{const l=copy();const mutate=l=>{while(l.solids.length<=1600)l.solids.push(l.solids[2]);};mutate(l);expect(()=>validateLevel(l)).toThrow();});
test("disconnectedGraph",()=>{const l=copy();const mutate=l=>l.edges=[];mutate(l);expect(()=>validateLevel(l)).toThrow();});
test("duplicateId",()=>{const l=copy();const mutate=l=>l.enemies[0].id=l.rooms[0].id;mutate(l);expect(()=>validateLevel(l)).toThrow();});
