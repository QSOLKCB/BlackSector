// SPDX-License-Identifier: Apache-2.0
import {expect, test} from "bun:test";
import {generateShift} from "../src/generation/shift.js";
import {Session, idle, verifyReplay} from "../src/game/session.js";
import {guideShift} from "./support/shift-driver.js";

for (const seed of [2096,0]) {
  test("Deep Shift · five command-only extractions and exact replay for seed "+seed, ()=>{
    const results = [];
    for (let deck=0;deck<5;deck++) {
      const {level} = generateShift(seed,deck);
      const run = new Session(level);
      let s = run.step({...idle(), select:3});
      // Six ticks per burst at most, same mouse quantization as browser smoke.
      while (s.phase==="running" && s.tick<8000) {
        const hint = guideShift(run,s);
        for (let i=0;i<hint.ticks && s.phase==="running";i++) {
          s = run.step({...idle(), z:hint.forward ? -1 : 0,
            yaw:i===0 ? Math.max(-Math.PI,Math.min(Math.PI,Math.round(hint.yaw/.002)*.002)) : 0,
            interact:i===0 && hint.interact, trigger:i===0 && hint.fire,
            reload:i===0 && hint.reload});
        }
      }
      expect(s.phase, "deck "+deck+" tick "+s.tick).toBe("extracted");
      expect(s.mission.ready).toBe(true);
      expect(s.mission.nodes.every(n=>n.active)).toBe(true);
      expect(s.mission.targets).toEqual([]);
      expect(s.player.health).toBeGreaterThan(0);
      expect(verifyReplay(run.replay())).toEqual(s);
      results.push({deck,tick:s.tick,hp:s.player.health,disabled:s.enemies.filter(e=>!e.health).length});
    }
    console.log(JSON.stringify({seed,results}));
  }, 120000);
}
