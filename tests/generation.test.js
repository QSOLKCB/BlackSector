// SPDX-License-Identifier: Apache-2.0
import {test,expect} from "bun:test";
import {generateLevel,fixedFixture,validateLevel,sceneDescriptor,canonical} from "../src/generation/level.js";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
import {mkdtemp,readFile,writeFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {pathToFileURL} from "node:url";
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
test("invalidTransform",()=>{const l=copy();const mutate=l=>l.solids[2].center[0]=NaN;mutate(l);expect(()=>validateLevel(l)).toThrow();});
test("duplicateId",()=>{const l=copy();const mutate=l=>l.enemies[0].id=l.rooms[0].id;mutate(l);expect(()=>validateLevel(l)).toThrow();});

// Each case targets one invariant, not merely any validation exception.
const targeted=[
 {
  name:"overlapping actors in a valid room",
  fixture(){
   const l=JSON.parse(JSON.stringify(fixedFixture()));
   l.enemies.push({...l.enemies[0],id:"enemy-extra",position:[25.5,14.5]});
   validateLevel(l); // Both actors are valid before only the position changes.
   l.enemies[1].position=[...l.enemies[0].position];
   return l;
  },
  message:"invalid level: overlapping or misplaced actor",
  remove:"||positions.has(k)",
  replacement:""
 },
 {
  name:"disconnected graph with five distinct adjacent edges",
  fixture(){
   const l=copy();
   // Four-room cycle and a separate two-room component; all other data intact.
   l.edges=[[0,1],[1,4],[4,3],[3,0],[2,5]];
   return l;
  },
  message:"invalid level: graph disconnected",
  remove:'if(connected.size!==6)fail("graph disconnected");',
  replacement:""
 },
 {
  name:"solid count above 1600",
  fixture(){
   const l=copy();
   const wall=l.solids.find(b=>b.material==="wall");
   assert.ok(wall);
   while(l.solids.length<=1600)l.solids.push(wall);
   return l;
  },
  message:"invalid level: budget",
  remove:"||level.solids.length>1600",
  replacement:""
 }
];
function assertRejected(check,entry){
 const l=entry.fixture();
 assert.throws(()=>check(l),{message:entry.message});
}
for(const entry of targeted){
 test("regression: "+entry.name,()=>assertRejected(validateLevel,entry));
 test("mutation: "+entry.name,async()=>{
  const source=await readFile(new URL("../src/generation/level.js",import.meta.url),"utf8");
  assert.equal(source.split(entry.remove).length,2,"mutation target must occur exactly once");
  const mutated=source.replace(entry.remove,entry.replacement);
  const dir=await mkdtemp(join(tmpdir(),"blacksector-mutation-"));
  try{
   const file=join(dir,"level.mjs");
   await writeFile(file,mutated,"utf8");
   const module=await import(pathToFileURL(file).href);
   assert.equal(typeof module.validateLevel,"function");
   // The same regression assertion must reject the mutant, not merely fail to load it.
   assert.throws(()=>assertRejected(module.validateLevel,entry),{code:"ERR_ASSERTION"});
  }finally{
   await rm(dir,{recursive:true,force:true});
  }
 });
}
