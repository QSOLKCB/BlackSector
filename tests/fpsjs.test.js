// SPDX-License-Identifier: Apache-2.0
import {test,expect} from "bun:test";
import {generateLevel,fixedFixture} from "../src/generation/level.js";
import {compileLevel} from "../src/generation/world.js";
test("actual FPSJS admission and swept-floor route: all 1000 predeclared seeds",()=>{
 const failures=[];
 for(let seed=0;seed<1000;seed++){
  try{const result=generateLevel(seed);if(!result.ok)throw Error("generation exhausted");compileLevel(result.level);}
  catch(error){failures.push({seed,error:String(error)});}
 }
 console.log(JSON.stringify({attempted:1000,success:1000-failures.length,failures}));
 expect(failures).toEqual([]);
},120000);
test("fixed room, clearance and actual wall collision",()=>{
 const world=compileLevel(fixedFixture());
 expect(world.floor.clear([18.5,19.5],[19.5,19.5])).toBe(true);
 expect(world.floor.clear([16.5,15.5],[15.5,15.5])).toBe(false);
 const next=world.floor.move([16.5,15.5],[-1,0]);
 expect(next[0]).toBeGreaterThanOrEqual(16.2999);
 expect(next[0]).toBeLessThan(16.5);
});
