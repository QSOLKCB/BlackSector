// SPDX-License-Identifier: Apache-2.0
import {test,expect} from "bun:test";
import {Session,idle,verifyReplay} from "../src/game/session.js";
import {Controls} from "../src/game/input.js";
import {DEFAULT_ARMOURY,tuneArmoury,admitArmoury,serializeArmoury,WEAPON_IDS,SENTINEL} from "../src/game/armoury.js";
import {Combat3D} from "../src/game/engine/combat3d.js";
import {MODELS} from "../assets/armoury.js";
import {fixedFixture,generateLevel,validateLevel} from "../src/generation/level.js";

for(const [index,id] of WEAPON_IDS.entries())test(id+" fires, damages, reports impact and replays without touching other magazines",()=>{
 const run=new Session(fixedFixture());run.step({...idle(),select:index});
 for(let j=0;j<25;j++)run.step(idle());
 const before=run.snapshot(),after=run.step({...idle(),trigger:true});
 expect(after.weapon).toBe(id);
 expect(after.timer.ammo).toBe(before.timer.ammo-1);
 expect(after.inventory.every((t,j)=>j===index||t.ammo===before.inventory[j].ammo)).toBe(true);
 expect(after.events.some(e=>e.type==="shot"&&e.source==="player"&&e.weapon===id)).toBe(true);
 expect(after.events.some(e=>e.type==="damage"&&e.source==="player"&&e.target==="enemy-0")).toBe(true);
 expect(after.enemies[0].health).toBeLessThan(before.enemies[0].health);
 expect(after.lastHit.target).toBe("enemy-0");
 expect(after.feedback.some(e=>e.type==="impact")).toBe(true);
 expect(verifyReplay(run.replay())).toEqual(after);
});
test("solid wall intercepts the actual shot, with no damage or hit marker",()=>{
 const blocked=structuredClone(fixedFixture());
 blocked.solids.push({center:[21.5,1.6,17.5],size:[1,3.2,1],material:"wall"});
 validateLevel(blocked);
 const s=new Session(blocked).step({...idle(),trigger:true});
 expect(s.events.some(e=>e.type==="impact"&&e.source==="player"&&e.part==="wall")).toBe(true);
 expect(s.events.some(e=>e.type==="damage"&&e.source==="player")).toBe(false);
 expect(s.enemies[0].health).toBe(64);
 expect(s.lastHit).toBeNull();
 expect(s.presentation.hit).toBe(0);
});
test("switch during reload preserves both magazines and cancels a same-tick trigger",()=>{
 const run=new Session(fixedFixture());run.step({...idle(),trigger:true});run.step({...idle(),reload:true});
 const before=run.snapshot();run.step({...idle(),select:1,trigger:true,held:true});
 expect(run.snapshot().timer.ammo).toBe(36);
 for(let j=0;j<100;j++)run.step(idle());
 run.step({...idle(),select:0});
 const s=run.snapshot();
 expect(s.timer.ammo).toBe(24);expect(s.timer.ammo+s.timer.reserve).toBe(before.timer.ammo+before.timer.reserve);
 expect(s.inventory[1].ammo).toBe(36);
});
test("switch clears held and pending input without swallowing fresh click",()=>{
 const c=new Controls();c.capture();c.lock(true);c.take();c.up(0);c.down(0);c.key("Digit2",true);
 const sw=c.take();expect(sw.select).toBe(1);expect(sw.trigger).toBe(false);expect(sw.held).toBe(false);
 c.up(0);c.down(0);expect(c.take().trigger).toBe(true);
 c.up(0);c.key("Digit3",true);c.take();c.down(0);expect(c.take().trigger).toBe(true);
});
test("tuning is bounded, immutable, and part of replay identity",()=>{
 const a=tuneArmoury(DEFAULT_ARMOURY,0,{recoil:.06,interval:.2,spread:.01,reload:1.5});
 expect(a.profiles[0].weapon.interval).toBe(.2);expect(DEFAULT_ARMOURY.profiles[0].weapon.interval).toBe(.13);
 expect(()=>tuneArmoury(a,1,{recoil:.99,interval:.2,spread:.01,reload:1.5})).toThrow();
 const run=new Session(fixedFixture(),a);const s=run.step({...idle(),trigger:true});
 expect(run.replay().armoury).toEqual(a);expect(verifyReplay(run.replay())).toEqual(s);
 expect(()=>admitArmoury({...a,profiles:a.profiles.slice(0,3)})).toThrow();
});
test("five-definition admission is bounded and pickup credits only selected weapon",()=>{
 const weapons=[...DEFAULT_ARMOURY.profiles.map(p=>p.weapon),SENTINEL];
 const args={actors:[{id:"player",team:0,position:[0,0,0],health:100,armour:0}],weapons};
 const combat=new Combat3D(args),before=combat.snapshot().weapons[0].timers;
 expect(combat.pickup("player","ammo",48,"pulse")).toBe(48);
 const after=combat.snapshot().weapons[0].timers;
 expect(after.map(t=>t.reserve)).toEqual(before.map(t=>t.reserve+(t.id==="pulse"?48:0)));
 expect(()=>new Combat3D({...args,weapons:[...weapons,{...SENTINEL,id:"extra"}]})).toThrow();
});
test("four finite distinct model recipes and live generated-sector selection",()=>{
 expect(Object.keys(MODELS)).toEqual(WEAPON_IDS);
 expect(new Set(Object.values(MODELS).map(m=>JSON.stringify(m.parts))).size).toBe(4);
 for(const m of Object.values(MODELS)){
  expect(m.parts.length).toBeGreaterThan(0);expect(m.parts.length).toBeLessThan(64);
  expect(m.parts.every(p=>p.center.every(Number.isFinite)&&p.size.every(n=>Number.isFinite(n)&&n>0))).toBe(true);
  expect(m.muzzles.every(p=>p.length===3&&p.every(Number.isFinite))).toBe(true);
 }
 for(const seed of [0,1,2096])expect(new Session(generateLevel(seed).level).step({...idle(),select:3}).weapon).toBe("signal");
});
test("empty magazine does not create a shot or damage; reload restores only its own reserve",()=>{
 const run=new Session(fixedFixture());run.feel.setAim(run.snapshot().aim.yaw+Math.PI,0);
 for(let i=0;i<240;i++)run.step({...idle(),held:true});
 const before=run.snapshot();expect(before.timer.ammo).toBe(0);
 const dry=run.step({...idle(),trigger:true});
 expect(dry.events.some(e=>e.type==="dry-fire"&&e.source==="player")).toBe(true);
 expect(dry.events.some(e=>e.type==="shot"&&e.source==="player")).toBe(false);
 expect(dry.events.some(e=>e.type==="damage"&&e.source==="player")).toBe(false);
 run.step({...idle(),reload:true});for(let i=0;i<80;i++)run.step(idle());
 const after=run.snapshot();expect(after.timer.ammo).toBe(24);expect(after.timer.reserve).toBe(before.timer.reserve-24);
 expect(after.inventory.slice(1)).toEqual(before.inventory.slice(1));
});
test("v3 replay rejects missing recipe and obsolete commands instead of inventing defaults",()=>{
 const run=new Session(fixedFixture());const record=run.replay();
 expect(()=>verifyReplay({...record,armoury:undefined})).toThrow();
 expect(()=>verifyReplay({...record,format:"blacksector.commands.v1"})).toThrow();
 expect(()=>verifyReplay({...record,format:"blacksector.commands.v2"})).toThrow();
});

test("reselecting active weapon preserves automatic fire and pending edge",()=>{
 function simulate(reselect){
  const run=new Session(fixedFixture()),c=new Controls();c.lock(true);
  run.step(c.take());c.down(0);
  if(reselect)c.key("Digit1",true);
  run.step(c.take());if(reselect){c.key("Digit1",false);c.key("Digit1",true);}
  for(let i=0;i<30;i++)run.step(c.take());
  return run.snapshot().timer.ammo;
 }
 const control=simulate(false);
 expect(control).toBeLessThan(23);expect(simulate(true)).toBe(control);
});
test("cancel overrides simultaneous fire and selection, but a fresh post-lock click survives",()=>{
 const run=new Session(fixedFixture());
 const cancelled=run.step({...idle(),cancel:true,trigger:true,held:true,select:1});
 expect(cancelled.weapon).toBe("service");expect(cancelled.timer.ammo).toBe(24);
 expect(cancelled.events.some(e=>e.type==="shot"&&e.source==="player")).toBe(false);
 expect(run.step(idle()).timer.ammo).toBe(24);
 const c=new Controls();c.lock(true);c.down(0);c.up(0);
 expect(run.step(c.take()).timer.ammo).toBe(24);
 expect(run.step(c.take()).timer.ammo).toBe(23);
});
test("held empty automatic produces bounded dry-fire events, not shots",()=>{
 const run=new Session(fixedFixture());
 // Turn away using replayable commands so the target remains alive.
 run.step({...idle(),yaw:Math.PI});
 const clicks=[];
 for(let i=0;i<260;i++){
  const s=run.step({...idle(),held:true});
  if(s.events.some(e=>e.type==="dry-fire"))clicks.push(s.tick);
 }
 expect(run.snapshot().timer.ammo).toBe(0);
 expect(clicks.length).toBeGreaterThan(1);
 expect(clicks.every((t,i)=>i===0||t-clicks[i-1]>=12)).toBe(true);
 const s=run.step({...idle(),cancel:true,held:true,trigger:true});
 expect(s.events.some(e=>e.type==="dry-fire"||e.type==="shot"&&e.source==="player")).toBe(false);
 expect(verifyReplay(run.replay())).toEqual(s);
});
test("exported JSON round-trips and reordered fields admit without weakening fixed fields",()=>{
 const recipe=tuneArmoury(DEFAULT_ARMOURY,2,{recoil:.08,interval:.8,spread:.01,reload:2});
 const text=serializeArmoury(recipe);
 expect(text.endsWith("\n")).toBe(true);
 expect(JSON.parse(text)).toEqual(recipe);
 const reorder=o=>Object.fromEntries(Object.entries(o).reverse());
 const changed=JSON.parse(text);changed.profiles=changed.profiles.map(p=>({...p,view:reorder(p.view),handling:reorder(p.handling)}));
 const run=new Session(fixedFixture(),changed);const snapshot=run.step({...idle(),trigger:true});
 expect(verifyReplay(run.replay())).toEqual(snapshot);
 changed.profiles[0].view.hipFov=1.3;
 expect(()=>admitArmoury(changed)).toThrow();
});
