// SPDX-License-Identifier: Apache-2.0
import {test,expect} from "bun:test";
import * as T from "../vendor/three/build/three.module.min.js";
import {Session,idle,verifyReplay} from "../src/game/session.js";
import {fixedFixture} from "../src/generation/level.js";
import {generateShift} from "../src/generation/shift.js";
import {visualProfile} from "../src/render/visual-profile.js";
import {SectorFX} from "../src/render/sector-fx.js";

const face=new T.Quaternion();
function makeFX(run,quality="high"){
 const view={profile:visualProfile(quality),scene:new T.Scene(),geos:new Set(),mats:new Set(),textures:new Set()};
 const fx=new SectorFX(view,run);
 return {view,fx,dispose(){
  fx.dispose();
  for(const set of [view.geos,view.mats,view.textures])for(const x of set)x.dispose();
 }};
}
function geometry(fx){
 return [fx.shards,fx.sparks].flatMap(m=>[
  m.instanceMatrix.array.slice(0,m.count*16),m.instanceColor.array.slice(0,m.count*3)
 ]).concat([fx.plumes.xyz.array.slice(0,fx.plumes.count*12),fx.plumes.rgba.array.slice(0,fx.plumes.count*16)]);
}

test("Machine breakup survives skipped renders, freezes at the same tick and leaves replay unchanged",()=>{
 const run=new Session(fixedFixture()),a=makeFX(run),b=makeFX(run);
 try{
  let s,death;
  for(let i=0;i<40;i++){
   s=run.step({...idle(),held:true});
   a.fx.observe(s);
   if(s.events.some(e=>e.type==="death")){death=s.tick;break;}
  }
  expect(death).toBeGreaterThan(0);
  for(let i=0;i<6;i++){
   s=run.step(idle());a.fx.observe(s);
  }
  const before=JSON.stringify(s);
  a.fx.update(s,face);b.fx.update(s,face);
  expect(a.fx.shards.count).toBe(a.fx.fragments);
  expect(a.fx.sparks.count).toBeGreaterThan(0);
  const now=geometry(a.fx);
  expect(now).toEqual(geometry(b.fx));
  a.fx.update(s,face);
  expect(geometry(a.fx)).toEqual(now);
  expect(JSON.stringify(s)).toBe(before);
  expect(verifyReplay(run.replay())).toEqual(s);
  // After the bounce each piece rests on the floor inside the same chamber.
  a.fx.update({...s,tick:death+145},face);
  for(let i=0;i<a.fx.shards.count;i++){
   const m=new T.Matrix4();a.fx.shards.getMatrixAt(i,m);
   const [x,y,z]=m.elements.slice(12,15);
   expect(y).toBeCloseTo(.028);
   expect(run.world.floor.clear([x,z],[x,z])).toBe(true);
  }
  a.fx.update({...s,tick:death+361},face);
  expect(a.fx.shards.count).toBe(0);
  expect(a.fx.sparks.count).toBe(0);
 }finally{a.dispose();b.dispose();}
});

test("Only confirmed solid impacts scar equipment, and the damage batch stays bounded",()=>{
 const run=new Session(fixedFixture()),s=run.snapshot();
 const {fx,dispose}=makeFX(run,"low");
 const mark={type:"impact",part:"wall",point:[17.5,.55,12],shot:5};
 try{
  fx.update({...s,tick:1,events:[{...mark,part:"head"},{...mark,point:[24,.55,16]}]},face);
  expect(fx.scars).toHaveLength(0);
  const impacts={...s,tick:2,events:[mark]};
  fx.observe(impacts);fx.update(impacts,face);
  expect(fx.scars).toHaveLength(1);
  expect(fx.scars[0].metal).toBe(true);
  expect(fx.scars[0].pos.z).toBeGreaterThan(12);
  for(let tick=3;tick<100;tick++)fx.update({...s,tick,events:[mark]},face);
  expect(fx.scars).toHaveLength(8);
  expect(fx.sparks.count).toBeLessThanOrEqual(fx.sparks.instanceMatrix.count);
  fx.update({...s,tick:1100},face);
  expect(fx.plumes.count).toBeLessThanOrEqual(3);
  fx.update(s,face);
  expect(fx.scars).toHaveLength(0);
 }finally{dispose();}
});

test("Expanded vents animate consistently and the largest simultaneous shutdown fits three batches",()=>{
 const run=new Session(generateShift(2096,4,"expanded").level),s=run.snapshot();
 const {view,fx,dispose}=makeFX(run,"ultra");
 const owned=[...view.geos,...view.mats,...view.textures,fx.shards,fx.sparks];
 let released=0;
 for(const resource of owned)resource.addEventListener("dispose",()=>released++);
 try{
  expect(fx.vents.length).toBe(run.level.rooms.length);
  fx.update(s,face);
  expect(fx.plumes.count).toBeGreaterThan(0);
  const first=geometry(fx);
  fx.update({...s,tick:42},face);
  expect(geometry(fx)).not.toEqual(first);
  const enemies=s.enemies.map(e=>({...e,health:0,deadAt:42,deaths:1}));
  fx.update({...s,enemies,tick:44},face);
  expect(fx.shards.count).toBe(fx.shards.instanceMatrix.count);
  expect(fx.sparks.count).toBeLessThanOrEqual(fx.sparks.instanceMatrix.count);
  expect(fx.plumes.count).toBeLessThanOrEqual(fx.plumes.capacity);
  expect(geometry(fx).every(a=>a.every(Number.isFinite))).toBe(true);
  expect(view.scene.children).toHaveLength(3);
 }finally{dispose();}
 expect(view.scene.children).toHaveLength(0);
 expect(released).toBe(owned.length);
});
