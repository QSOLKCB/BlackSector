// SPDX-License-Identifier: Apache-2.0
import {test,expect} from "bun:test";
import {generateShift} from "../src/generation/shift.js";
import {Session,idle,verifyReplay} from "../src/game/session.js";
import {returnPatrol} from "../src/game/reinforcements.js";
import {hiddenRig} from "../src/game/occlusion.js";
import {sightClear} from "../src/game/hostiles.js";
import {guideShift} from "./support/shift-driver.js";

const xz=actor=>[actor.position[0],actor.position[2]];
const xyz=([x,z])=>[x,0,z];
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const place=(run,pos)=>run.combat.setPoses([{id:"player",position:xyz(pos),height:1.8}]);
const use={...idle(),interact:true};

test("Intake alarm alerts survivors once without spawning new machines or locking the lift",()=>{
  const run=new Session(generateShift(2096,0).level);
  const key=run.level.nodes[0].position;
  place(run,key);
  expect(run.step({...use,cancel:true}).mission.alarmTick).toBeUndefined();
  const activated=run.step(use);
  expect(activated.mission.returning).toEqual([]);
  expect(activated.events).toContainEqual({type:"key-alarm",count:0,tick:activated.tick});
  expect(activated.mission.ready).toBe(true);
  const chasing=run.step(use);
  expect(chasing.events.some(e=>e.type==="key-alarm"||e.type==="respawn")).toBe(false);
  expect(chasing.enemies.every(e=>e.mode==="engage"||e.mode==="investigate"||e.mode==="pursue")).toBe(true);
  expect(run.mission.alarmAt(chasing.tick,key)).toBeNull();
  place(run,run.level.exit);
  expect(run.step(use).phase).toBe("extracted");
});

test("Return patrol has safe, hidden, connected positions across Intake layouts and pickup offsets",()=>{
  // Include all seven edge sets seen in seeds 0 through 999.
  for(const seed of [0,1,2,4,7,11,19,2096,0xffffffff]){
    const run=new Session(generateShift(seed,0).level);
    const {world,level,solids}=run;
    const walls=world.boxes.filter(b=>b.material==="wall");
    const enemies=run.snapshot().enemies;
    const [x,z]=level.nodes[0].position;
    enemies[0].health=0;
    expect(returnPatrol(level,world,[x,z],enemies,[]).map(e=>e.id)).toEqual([enemies[0].id]);
    enemies[1].health=0;
    const drops=enemies.slice(0,2).map(e=>({position:xz(e)}));
    for(const pos of [[x,z],[x-1.5,z],[x+1.5,z],[x,z-1.5],[x,z+1.5]]){
      const patrol=returnPatrol(level,world,pos,enemies,drops);
      expect(patrol.map(e=>e.id)).toEqual(enemies.slice(0,2).map(e=>e.id));
      expect(distance(patrol[0].position,patrol[1].position)).toBeGreaterThanOrEqual(5);
      for(const {position:p} of patrol){
        expect(distance(p,pos)).toBeGreaterThanOrEqual(10);
        expect(distance(p,level.exit)).toBeGreaterThanOrEqual(9);
        expect(hiddenRig(walls,xyz(pos),xyz(p))).toBe(true);
        expect(sightClear(solids,p,pos)).toBe(false);
        expect(world.floor.clear(p,p)).toBe(true);
        expect(world.floor.route(p,level.exit).length).toBeGreaterThan(0);
        expect(enemies.slice(2).every(e=>distance(xz(e),p)>=2)).toBe(true);
        expect([...drops,...level.supplies].every(s=>distance(s.position,p)>=1.5)).toBe(true);
      }
    }
    // A lack of cover must skip the reboot rather than reveal it to the player.
    expect(returnPatrol(level,{...world,boxes:[]},[x,z],enemies,[])).toEqual([]);
  }
});

test("Command-only Intake reboots two once, preserves loot and replays both mission versions",()=>{
  const run=new Session(generateShift(2096,0).level);
  let s=run.step({...idle(),select:3}),alarm;
  while(s.phase==="running"&&s.tick<4000){
    const h=guideShift(run,s);
    for(let i=0;i<h.ticks&&s.phase==="running";i++){
      s=run.step({...idle(),z:h.forward?-1:0,
        yaw:i===0?Math.max(-Math.PI,Math.min(Math.PI,Math.round(h.yaw/.002)*.002)):0,
        trigger:i===0&&h.fire,reload:i===0&&h.reload,interact:i===0&&h.interact});
      if(s.events.some(e=>e.type==="key-alarm")){
        expect(alarm).toBeUndefined();
        alarm=s;
        expect(s.mission.alarmTick).toBe(s.tick);
        expect(s.mission.returning).toHaveLength(2);
        expect(s.events.filter(e=>e.type==="respawn").map(e=>e.actor)).toEqual(s.mission.returning);
        expect(s.enemies.filter(e=>e.health>0).map(e=>e.id)).toEqual(s.mission.returning);
        const ids=s.mission.returning.slice();
        s.mission.returning.length=0;
        expect(run.snapshot().mission.returning).toEqual(ids);
        for(const actor of ids){
          const enemy=s.enemies.find(e=>e.id===actor);
          expect(enemy.health).toBe(enemy.maxHealth);
          expect(enemy.deaths).toBe(1);
          expect(enemy.deadAt).toBeNull();
          expect(run.brains.get(actor).readyAt).toBe(s.tick+60);
        }
      }
      if(alarm&&s.tick<=alarm.tick+60){
        expect(s.events.some(e=>e.type==="shot"&&e.source!=="player")).toBe(false);
      }
    }
  }
  expect(s.phase).toBe("extracted");
  expect(s.player.kills).toBe(7);
  expect(s.drops).toHaveLength(5);
  expect(s.drops).toEqual(alarm.drops);
  const record=run.replay();
  expect(record.format).toBe("blacksector.commands.v6");
  expect(verifyReplay(record)).toEqual(s);
  const prior=verifyReplay({...record,format:"blacksector.commands.v5",commands:record.commands.slice(0,alarm.tick)});
  expect(prior.mission.ready).toBe(true);
  expect(prior.mission.returning).toBeUndefined();
  expect(prior.enemies.every(e=>!e.health)).toBe(true);
  expect(prior.drops).toEqual(alarm.drops);
  const other=new Session(generateShift(2096,1).level).replay();
  expect(()=>verifyReplay({...other,format:record.format})).toThrow("invalid replay");
},30000);
