// SPDX-License-Identifier: Apache-2.0
import {hiddenRig} from "./occlusion.js";

const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const xyz=([x,z])=>[x,0,z];

// Only on key pickup. Pick two flanking positions near the return route,
// inside rooms rather than doorways or the lift. Require a full wall
// between the camera and each body, even if the player turns around.
export function returnPatrol(level,world,pos,enemies,drops){
  const disabled=enemies.filter(e=>e.health===0).slice(0,2);
  if(!disabled.length)return [];
  const route=world.floor.route(pos,level.exit);
  if(!route.length)return [];
  const walls=world.boxes.filter(b=>b.material==="wall"&&b.min[1]<=0&&b.max[1]>=3.2);
  const occupied=enemies.filter(e=>e.health>0).map(e=>[e.position[0],e.position[2]]);
  const pickups=[...level.supplies,...drops].map(s=>s.position);
  const candidates=[];
  for(const r of level.rooms){
    if(r.role==="entry"||r.role==="exit"||r.id===level.nodes[0].room)continue;
    for(let x=r.x;x<r.x+r.w;x++)for(let z=r.z;z<r.z+r.h;z++){
      const p=[x+.5,z+.5];
      if(distance(pos,p)<10||occupied.some(q=>distance(p,q)<2)||pickups.some(q=>distance(p,q)<1.5))continue;
      if(!hiddenRig(walls,xyz(pos),xyz(p))||!world.floor.clear(p,p))continue;
      if(route.some(q=>distance(p,q)<1.5))continue;
      candidates.push(p);
    }
  }
  const patrol=[];
  for(const e of disabled){
    // FPSJS returns just two endpoints when the path is a straight line.
    const f=(patrol.length+1)/(disabled.length+1);
    const target=route.length===2?pos.map((v,i)=>v+f*(level.exit[i]-v)):route[Math.round((route.length-1)*f)];
    candidates.sort((a,b)=>distance(a,target)-distance(b,target));
    const position=candidates.find(p=>patrol.every(other=>distance(other.position,p)>=5)&&world.floor.route(p,pos).length);
    if(position)patrol.push({id:e.id,position});
  }
  return patrol;
}
