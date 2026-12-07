// SPDX-License-Identifier: Apache-2.0
// Deterministic fictional machine encounters. No renderer or damage ownership.
import {raycast} from "../../vendor/fpsjs/vendor/vanillajs/modules/collision/index.js";
const role=(id,label,health,speed,range,preferred,windup,cadence,drop)=>Object.freeze({id,label,health,speed,range,preferred,windup,cadence,drop});
export const ROLES=Object.freeze({
 sentinel:role("sentinel","SENTINEL",64,1.25,30,7,12,48,"ammo"),
 hunter:role("hunter","HUNTER",42,2.65,8,2.8,9,48,"health"),
 guardian:role("guardian","GUARDIAN",105,.85,40,14,24,96,"ammo")
});
const ids=Object.keys(ROLES);
export const DISTANCE_LIMIT=60, HEARING_RANGE=12, MEMORY_TICKS=360, REPLAN_TICKS=30;
const SPACING_BAND=.35;
const STEP=1/60,dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),xyz=(p,y)=>[p[0],y,p[1]];
export function hostileRoster(level){
 return level.enemies.map((e,i)=>({...e,role:level.kind==="fixture"?"sentinel":ids[((level.acceptedSeed%3)+i)%3]}));
}
// Colon cannot appear in admitted level IDs; concatenation is injective for actor IDs.
export const dropId=enemyId=>"drop:"+enemyId;
export function createBrain(e){
 return {role:e.role,home:[...e.position],mode:"guard",lastSeen:null,expires:-1,readyAt:0,route:[],routeTarget:null,nextPlan:0};
}
export function sightClear(solids,at,target){
 const origin=xyz(at,1.45),end=xyz(target,1.25),delta=end.map((v,i)=>v-origin[i]),length=Math.hypot(...delta);
 return length>0&&!raycast(origin,delta,length,solids);
}
function routeStep(brain,floor,at,target,tick,speed){
 if(dist(at,target)<.15)return [0,0];
 let goal=target;
 if(!floor.clear(at,target)){
  if(tick>=brain.nextPlan||!brain.routeTarget||dist(brain.routeTarget,target)>1){
   brain.route=floor.route(at,target);brain.routeTarget=[...target];brain.nextPlan=tick+REPLAN_TICKS;
  }
  while(brain.route.length&&dist(at,brain.route[0])<.12)brain.route.shift();
  // Skip obsolete waypoints only when the swept footprint admits the shortcut.
  let found=-1;for(let i=brain.route.length-1;i>=0;i--){if(floor.clear(at,brain.route[i])){found=i;break;}}
  if(found<0)return [0,0];goal=brain.route[found];if(found>0)brain.route.splice(0,found);
 }
 const d=dist(at,goal);return d<1e-8?[0,0]:goal.map((v,i)=>(v-at[i])*Math.min(speed*STEP,d)/d);
}
// A short swept-floor step away, with deterministic side alternatives if blocked.
// The caller still admits the move against other living actors.
function retreatStep(floor,at,player,preferred,speed){
 const d=dist(at,player);if(d<1e-8)return [0,0];
 const length=Math.min(speed*STEP,preferred-d);
 const x=(at[0]-player[0])/d,z=(at[1]-player[1])/d;
 for(const angle of [0,Math.PI/4,-Math.PI/4,Math.PI/2,-Math.PI/2]){
  const c=Math.cos(angle),s=Math.sin(angle),delta=[length*(x*c-z*s),length*(x*s+z*c)];
  const next=at.map((v,i)=>v+delta[i]);
  if(dist(next,player)>d+1e-9&&floor.clear(at,next))return delta;
 }
 return [0,0];
}
export function planHostile(brain,{floor,solids,at,player,tick,heard=null,hurt=null}){
 const p=ROLES[brain.role],d=dist(at,player);
 const seen=d<=DISTANCE_LIMIT&&sightClear(solids,at,player);
 const wasAlert=brain.mode==="engage"||brain.mode==="pursue"||brain.mode==="investigate";
 if(seen||heard||hurt){
  brain.lastSeen=[...(seen?player:hurt??heard)];brain.expires=tick+MEMORY_TICKS;
  if(!wasAlert){brain.readyAt=tick+p.windup;brain.nextPlan=tick;}
 }
 let target=null,fire=false,retreat=null;
 if(seen){
  brain.mode="engage";
  if(d>p.preferred+SPACING_BAND)target=player;
  else if(d<p.preferred-SPACING_BAND)retreat=retreatStep(floor,at,player,p.preferred,p.speed);
  fire=d<=p.range&&tick>=brain.readyAt;
 }else if(brain.lastSeen&&tick<brain.expires){
  brain.mode=heard&&!wasAlert?"investigate":"pursue";target=brain.lastSeen;
 }else{
  brain.lastSeen=null;brain.mode=dist(at,brain.home)>.2?"return":"guard";
  if(brain.mode==="return")target=brain.home;
 }
 return {delta:retreat??(target?routeStep(brain,floor,at,target,tick,p.speed):[0,0]),fire,seen};
}
export function confirmHostileShot(brain,tick){
 brain.readyAt=tick+ROLES[brain.role].cadence;
}
export function canHostileFire(brain,solids,at,player,tick){
 return brain.mode==="engage"&&tick>=brain.readyAt&&dist(at,player)<=ROLES[brain.role].range&&sightClear(solids,at,player);
}
