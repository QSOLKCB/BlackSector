// SPDX-License-Identifier: Apache-2.0
import {test,expect} from "bun:test";
import {Session,idle,verifyReplay} from "../src/game/session.js";
import {ROLES,hostileRoster,createBrain,planHostile,sightClear,canHostileFire,MEMORY_TICKS,dropId} from "../src/game/hostiles.js";
import {fixedFixture,generateLevel,validateLevel} from "../src/generation/level.js";
import {compileLevel} from "../src/generation/world.js";

function corridor(distance=35,blocked=false){
 const l=structuredClone(fixedFixture());
 l.rooms[0]={...l.rooms[0],x:2,z:10,w:44,h:12,cx:24,cz:16};
 l.spawn=[4.5,16.5];l.exit=[44.5,20.5];l.enemies[0].position=[4.5+distance,16.5];l.supplies[0].position=[5.5,13.5];
 l.solids=l.solids.slice(0,2);
 const wall=(x,z,w,d)=>({center:[x+w/2,1.6,z+d/2],size:[w,3.2,d],material:"wall"});
 for(let z=0;z<32;z++){if(z<10||z>=22)l.solids.push(wall(0,z,48,1));else l.solids.push(wall(0,z,2,1),wall(46,z,2,1));}
 if(blocked)l.solids.push(wall(15,16,1,1));
 validateLevel(l);return l;
}
const xz=a=>[a.position[0],a.position[2]];
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
test("three machine roles are deterministic and every generated sector has all three",()=>{
 for(const seed of [0,1,2,2096,4294967295]){
  const l=generateLevel(seed).level,roster=hostileRoster(l);
  expect(new Set(roster.map(e=>e.role)).size).toBe(3);
  expect(hostileRoster(l)).toEqual(roster);
  expect(new Session(l).snapshot().enemies.every(e=>e.maxHealth===ROLES[e.role].health)).toBe(true);
 }
 expect(hostileRoster(fixedFixture())[0].role).toBe("sentinel");
});
test("22m clear sight: actual enemy fires and damages beyond the old 12m gate",()=>{
 const run=new Session(corridor(22));let seenShot=false,damage=false;
 for(let i=0;i<90;i++){const s=run.step(idle());if(s.events.some(e=>e.type==="shot"&&e.source==="enemy-0"))seenShot=true;if(s.events.some(e=>e.type==="damage"&&e.target==="player"))damage=true;}
 expect(seenShot).toBe(true);expect(damage).toBe(true);expect(run.snapshot().player.health).toBeLessThan(100);
 expect(run.snapshot().enemies[0].mode).toBe("engage");
 expect(verifyReplay(run.replay())).toEqual(run.snapshot());
});
test("35m clear sight: sentinel closes the distance instead of idling",()=>{
 const run=new Session(corridor(35)),before=run.snapshot();let shot=false;
 for(let i=0;i<90;i++){const s=run.step(idle());if(s.events.some(e=>e.type==="shot"&&e.source==="enemy-0"))shot=true;}
 const s=run.snapshot();
 expect(distance(xz(s.enemies[0]),xz(s.player))).toBeLessThan(distance(xz(before.enemies[0]),xz(before.player)));
 expect(shot).toBe(false);expect(s.enemies[0].mode).toBe("engage");
 for(let i=0;i<300&&!shot;i++)shot=run.step(idle()).events.some(e=>e.type==="shot"&&e.source==="enemy-0");
 expect(shot).toBe(true);
});
test("full-height wall occludes vision and damage even at long sight distance",()=>{
 const run=new Session(corridor(22,true));let enemyShot=false;
 for(let i=0;i<90;i++)enemyShot=enemyShot||run.step(idle()).events.some(e=>e.type==="shot"&&e.source==="enemy-0");
 expect(enemyShot).toBe(false);expect(run.snapshot().player.health).toBe(100);expect(run.snapshot().enemies[0].mode).toBe("guard");
});
test("last seen position routes around a blocker without tracking unseen player; memory expires",()=>{
 const l=corridor(22,true),w=compileLevel(l),solids=w.boxes.map((b,i)=>({id:"b-"+i,box:{min:[...b.min],max:[...b.max]}}));
 const e=hostileRoster(l)[0],brain=createBrain(e);
 const at=[...e.position],player=[...l.spawn];
 expect(sightClear(solids,at,player)).toBe(false);
 const p=planHostile(brain,{floor:w.floor,solids,at,player,tick:0,heard:[...player]});
 expect(brain.mode).toBe("investigate");expect(p.fire).toBe(false);
 expect(Math.hypot(...p.delta)).toBeGreaterThan(0);
 const moved=w.floor.move(at,p.delta);
 expect(w.floor.clear(at,moved)).toBe(true);
 expect(brain.route.length).toBeGreaterThan(0);
 planHostile(brain,{floor:w.floor,solids,at:moved,player:[player[0]+.1,player[1]],tick:1});
 expect(brain.lastSeen).toEqual(player);
 expect(canHostileFire(brain,solids,moved,player,1)).toBe(false);
 planHostile(brain,{floor:w.floor,solids,at:moved,player,tick:MEMORY_TICKS+1});
 expect(brain.lastSeen).toBeNull();expect(brain.mode==="return"||brain.mode==="guard").toBe(true);
});
test("hunter closes aggressively, guardian can fire at long distance, same authoritative occlusion",()=>{
 const l=corridor(35),w=compileLevel(l),solids=w.boxes.map((b,i)=>({id:"b-"+i,box:{min:[...b.min],max:[...b.max]}}));
 const at=l.enemies[0].position,player=l.spawn;
 const hunter=createBrain({...l.enemies[0],role:"hunter"}),guardian=createBrain({...l.enemies[0],role:"guardian"});
 const a=planHostile(hunter,{floor:w.floor,solids,at,player,tick:0}),b=planHostile(guardian,{floor:w.floor,solids,at,player,tick:0});
 expect(Math.hypot(...a.delta)).toBeGreaterThan(Math.hypot(...b.delta));
 expect(canHostileFire(hunter,solids,at,player,30)).toBe(false);
 expect(canHostileFire(guardian,solids,at,player,30)).toBe(true);
});
test("generated enemy defeat creates exactly one bounded drop and pickup cannot be repeated",()=>{
 const run=new Session(generateLevel(0).level),s=run.snapshot(),p=xz(s.player);
 // Fault fixture: place a sentinel in a clear cell ahead of the player.
 const enemy=s.enemies.find(e=>e.role==="sentinel");
 const target=[p[0]+1,p[1]];
 expect(run.world.floor.clear(p,target)).toBe(true);
 run.combat.setPoses([{id:enemy.id,position:[target[0],0,target[1]],height:1.8}]);
 run.feel.setAim(-Math.PI/2,0);
 run.step({...idle(),select:2});
 for(let i=0;i<25;i++)run.step(idle());
 const aimAt=xz(run.snapshot().enemies.find(e=>e.id===enemy.id));
 run.feel.setAim(Math.atan2(p[0]-aimAt[0],p[1]-aimAt[1]),0);
 const killed=run.step({...idle(),trigger:true});
 expect(killed.enemies.find(e=>e.id===enemy.id).health).toBe(0);
 expect(killed.drops.filter(d=>d.id===dropId(enemy.id)).length).toBe(1);
 const drop=killed.drops.find(d=>d.id===dropId(enemy.id));
 run.combat.setPoses([{id:"player",position:[drop.position[0],0,drop.position[1]],height:1.8}]);
 const collected=run.step(idle());expect(collected.collected.includes(drop.id)).toBe(true);
 const after=run.step(idle());expect(after.timer.reserve).toBe(collected.timer.reserve);
 expect(after.drops.filter(d=>d.id===drop.id).length).toBe(1);
});

test("close visible enemies retreat with bounded speed and stop inside the spacing band",()=>{
 for(const role of Object.keys(ROLES)){
  const l=corridor(3),w=compileLevel(l),solids=w.boxes.map((b,i)=>({id:"b-"+i,box:{min:[...b.min],max:[...b.max]}}));
  const at=[7.5,16.5],player=role==="hunter"?[6.5,16.5]:l.spawn;
  const brain=createBrain({...l.enemies[0],role});
  const p=planHostile(brain,{floor:w.floor,solids,at,player,tick:0});
  const next=w.floor.move(at,p.delta);
  expect(distance(next,player)).toBeGreaterThan(distance(at,player));
  expect(Math.hypot(...p.delta)<=ROLES[role].speed/60+1e-10).toBe(true);
  expect(w.floor.clear(at,next)).toBe(true);
  const spaced=[player[0]+ROLES[role].preferred,player[1]];
  expect(planHostile(brain,{floor:w.floor,solids,at:spaced,player,tick:1}).delta).toEqual([0,0]);
 }
});
test("retreat along a wall uses a clear side step rather than crossing the wall",()=>{
 const l=corridor(35),w=compileLevel(l),solids=w.boxes.map((b,i)=>({id:"b-"+i,box:{min:[...b.min],max:[...b.max]}}));
 const at=[45.699,16.5],player=[42.699,16.5],brain=createBrain({...l.enemies[0],role:"sentinel"});
 expect(w.floor.clear(at,[at[0]+ROLES.sentinel.speed/60,at[1]])).toBe(false);
 const p=planHostile(brain,{floor:w.floor,solids,at,player,tick:0});
 const next=at.map((v,i)=>v+p.delta[i]);
 expect(w.floor.clear(at,next)).toBe(true);
 expect(distance(next,player)).toBeGreaterThan(distance(at,player));
 expect(Math.abs(p.delta[1])).toBeGreaterThan(0);
});
test("authored supply matching old derived ID stays independent of generated drop and keeps full ammo value",()=>{
 const level=structuredClone(generateLevel(0).level),enemy=hostileRoster(level).find(e=>e.role==="sentinel");
 level.supplies[0].id="drop-"+enemy.id;
 validateLevel(level);
 const run=new Session(level),p=xz(run.snapshot().player),target=[p[0]+1,p[1]];
 expect(run.world.floor.clear(p,target)).toBe(true);
 const supply=level.supplies[0];
 run.combat.setPoses([{id:"player",position:[supply.position[0],0,supply.position[1]],height:1.8}]);
 const before=run.snapshot().timer.reserve;
 const picked=run.step(idle());
 expect(picked.collected.includes(supply.id)).toBe(true);
 expect(picked.timer.reserve-before).toBe(48);
 run.combat.setPoses([{id:"player",position:[p[0],0,p[1]],height:1.8},{id:enemy.id,position:[target[0],0,target[1]],height:1.8}]);
 run.step({...idle(),select:2});
 for(let i=0;i<25;i++)run.step(idle());
 const aimAt=xz(run.snapshot().enemies.find(e=>e.id===enemy.id));
 run.feel.setAim(Math.atan2(p[0]-aimAt[0],p[1]-aimAt[1]),0);
 const killed=run.step({...idle(),trigger:true});
 const drop=killed.drops.find(d=>d.id===dropId(enemy.id));
 expect(!!drop).toBe(true);
 expect(killed.collected.includes(drop.id)).toBe(false);
 const reserve=killed.timer.reserve;
 run.combat.setPoses([{id:"player",position:[drop.position[0],0,drop.position[1]],height:1.8}]);
 const after=run.step(idle());
 expect(after.collected.includes(drop.id)).toBe(true);
 expect(after.collected.includes(supply.id)).toBe(true);
 expect(after.timer.reserve-reserve).toBe(12);
 expect(run.step(idle()).timer.reserve).toBe(after.timer.reserve);
});
