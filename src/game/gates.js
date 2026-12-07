// SPDX-License-Identifier: Apache-2.0
import {createFloor} from "../../vendor/fpsjs/modules/hybrid/floor.js";
export function gateBox(gate){
 const {id,center,size}=gate;
 return {id,center:[...center],size:[...size],min:center.map((v,i)=>v-size[i]/2),max:center.map((v,i)=>v+size[i]/2),material:"wall"};
}
export function closedGateBoxes(gates,opened){
 return gates.filter(g=>!opened.has(g.id)).map(gateBox);
}
export function nearbyGates(gates,opened,position){
 return gates.filter(g=>{
  if(opened.has(g.id))return false;
  const axis=g.size[0]===.2?0:1,across=1-axis,center=[g.center[0],g.center[2]],width=g.size[across===0?0:2];
  return Math.abs(position[axis]-center[axis])<=1.75&&Math.abs(position[across]-center[across])<=width/2-.3;
 });
}
export function collisionForGates(staticWorld,gates,opened){
 const doors=closedGateBoxes(gates,opened);
 const boxes=[...staticWorld.boxes,...doors];
 return {floor:createFloor(staticWorld.scene.grid,boxes),solids:boxes.map((b,i)=>({id:b.id??"box-"+i,box:{min:[...b.min],max:[...b.max]},material:"stone"}))};
}
