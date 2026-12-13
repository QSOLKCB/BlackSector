// SPDX-License-Identifier: Apache-2.0
import {test,expect} from "bun:test";
import {Session,idle,verifyReplay} from "../src/game/session.js";
import {Controls} from "../src/game/input.js";
import {fixedFixture,generateLevel} from "../src/generation/level.js";
test("capture click suppressed, fresh sub-tick click retained, held fire and reset",()=>{
 const c=new Controls();c.capture();c.lock(true);c.down(0);expect(c.take().held).toBe(false);c.up(0);
 c.down(0);c.up(0);const edge=c.take();expect(edge.trigger).toBe(true);expect(edge.held).toBe(false);expect(c.take().trigger).toBe(false);
 c.down(0);expect(c.take().held).toBe(true);expect(c.take().held).toBe(true);
 c.key("KeyW",true);c.lock(false);expect(c.take()).toEqual({...idle(),cancel:true});
});
test("actual combat, finite ammo, damage, reload, and command replay",()=>{
 const run=new Session(fixedFixture());const first=run.step({...idle(),trigger:true});
 expect(first.timer.ammo).toBe(23);expect(first.events.some(e=>e.type==="shot"&&e.source==="player")).toBe(true);
 for(let i=0;i<60;i++)run.step({...idle(),held:true});
 expect(run.snapshot().enemies[0].health).toBe(0);
 const before=run.snapshot().timer;run.step({...idle(),reload:true});for(let i=0;i<90;i++)run.step(idle());
 const end=run.snapshot();expect(end.timer.ammo).toBe(24);expect(end.timer.ammo+end.timer.reserve).toBe(before.ammo+before.reserve);
 expect(verifyReplay(run.replay())).toEqual(end);
});
test("generated sector creates real combat session and accepts a movement tick",()=>{
 for(const seed of [0,1,2096]){
  const level=generateLevel(seed).level,run=new Session(level);
  const s=run.step({...idle(),z:-1});expect(s.tick).toBe(1);expect(s.enemies.length).toBe(level.enemies.length);
 }
});
test("idle player can die; terminal state is not stepped",()=>{
 const run=new Session(fixedFixture());for(let i=0;i<1800&&run.phase==="running";i++)run.step(idle());
 expect(run.phase).toBe("dead");const end=run.snapshot();expect(run.step(idle())).toEqual(end);
});
test("capture warp does not turn the camera, first deliberate movement and fresh click survive",()=>{
 const c=new Controls();
 c.lock(true);
 c.look(0,0,1,false,325,325);
 c.look(-325,-325,1,false,325,325);
 c.down(0);
 c.look(-325,-325,1,false,325,325);
 c.up(0);
 c.look(-325,-325,1,false,325,325);
 expect(c.take().cancel).toBe(true);
 const first=c.take();
 expect([first.yaw,first.pitch,first.trigger]).toEqual([0,0,true]);
 c.look(1,0,1,false,325,325);
 expect(c.take().yaw).toBe(-.002);
 c.look(-325,-325,1,false,325,325);
 expect(c.take().yaw).toBe(.65);
 c.lock(false);c.lock(true);
 c.look(-326,-325,1,false,325,325);
 expect(c.take().cancel).toBe(true);
 const deliberate=c.take();
 expect([deliberate.yaw,deliberate.pitch]).toEqual([.652,.65]);
});

test("the first training click survives a capture warp reported at the origin",()=>{
 const c=new Controls();
 c.capture(259,274);c.up(0);c.lock(true);
 c.take();
 c.down(0);c.look(-259,-274,1,false,0,0);
 c.up(0);c.look(-259,-274,1,false,0,0);
 const shot=c.take();
 expect([shot.yaw,shot.pitch,shot.trigger]).toEqual([0,0,true]);
 c.look(-259,-273,1,false,0,0);
 expect(c.take().yaw).toBe(.518);
 c.lock(false);c.lock(true);c.take();
 c.look(-259,-274,1,false,0,0);
 expect(c.take().pitch).toBe(.548);
});
