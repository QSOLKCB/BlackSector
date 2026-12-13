// SPDX-License-Identifier: Apache-2.0
// Narrow FPSJS scene/collision seam; no donor renderer.
import {admitScene} from "../../vendor/fpsjs/modules/hybrid/scene.js";
import {compileScene} from "../../vendor/fpsjs/modules/hybrid/world.js";
import {sceneDescriptor} from "./level.js";
import {complexScene,COMPLEX_FORMAT} from "./complex.js";
import {shiftScene,SHIFT_FORMAT} from "./shift.js";
export function compileLevel(level) {
  const descriptor=level.format===SHIFT_FORMAT ? shiftScene :
    level.format===COMPLEX_FORMAT ? complexScene : sceneDescriptor;
  const scene=admitScene(descriptor(level));
  const world=compileScene(scene);
  const landmarks=[...level.rooms.map(r=>({id:r.id,position:[r.cx+.5,r.cz+.5]})),...level.enemies,...level.supplies,{id:"exit",position:level.exit}];
  if(level.format===SHIFT_FORMAT) landmarks.push(...level.nodes,{id:"airlock",position:level.facing});
  if(!world.floor.clear(scene.spawn,scene.spawn))throw Error("FPSJS rejected spawn clearance");
  for(const {id,position} of landmarks){
    const route=world.floor.route(scene.spawn,position);
    if(!route.length||!route.every((p,i)=>i===0||world.floor.clear(route[i-1],p)))throw Error("FPSJS rejected route: "+id);
  }
  if(world.boxes.length!==level.solids.length)throw Error("FPSJS box count mismatch");
  for(let i=0;i<world.boxes.length;i++){
    const box=world.boxes[i],original=level.solids[i];
    if(box.material!==original.material||!box.center.every((v,k)=>v===original.center[k])||
       !box.size.every((v,k)=>v===original.size[k]))throw Error("FPSJS box projection mismatch");
  }
  return world;
}
