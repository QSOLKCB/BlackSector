// SPDX-License-Identifier: Apache-2.0
// Browser-only observation and steering hints. Only production input handlers
// and the application's own frame loop may issue simulation commands.
import {Session,verifyReplay} from "../../src/game/session.js";
import {View} from "../../src/render/view.js";
import {raycast} from "../../vendor/fpsjs/vendor/vanillajs/modules/collision/index.js";

const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const xz=a=>[a.position[0],a.position[2]];
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
export function steeringHints(){
 let route=[],goal=null,nextPlan=0;
 return (run,s)=>{
  const p=xz(s.player),live=s.enemies.filter(e=>e.health>0).sort((a,b)=>dist(p,xz(a))-dist(p,xz(b)));
  const target=live.find(e=>{
   const q=xz(e),d=dist(p,q);
   return d>.01&&!raycast([p[0],1.59,p[1]],[q[0]-p[0],0,q[1]-p[1]],d,run.solids);
  });
  const hint={yaw:0,pitch:-s.aim.pitch,forward:false,fire:false,reload:s.timer.ammo===0&&s.timer.reloadRemaining===0,interact:false,ticks:6};
  const aim=q=>wrap(Math.atan2(p[0]-q[0],p[1]-q[1])-s.aim.yaw);
  if(target){
   hint.yaw=aim(xz(target));hint.fire=!hint.reload&&s.timer.cooldown<=1e-10&&s.timer.reloadRemaining===0;
   nextPlan=0;return hint;
  }
  const q=live.length?xz(live[0]):run.level.exit;
  if(!live.length&&dist(p,q)<1){hint.interact=true;return hint;}
  if(s.tick>=nextPlan||!goal||dist(goal,q)>1){route=run.staticWorld.floor.route(p,q);goal=[...q];nextPlan=s.tick+20;}
  while(route.length&&dist(p,route[0])<.12)route.shift();
  let n=null;for(let i=route.length-1;i>=0;i--)if(run.staticWorld.floor.clear(p,route[i])){n=route[i];break;}
  if(n&&dist(p,n)>.001){
   hint.yaw=aim(n);hint.forward=true;hint.ticks=Math.max(1,Math.min(6,Math.floor(dist(p,n)/(3.8/60))));
  }
  return hint;
 };
}

export function observeComplexUI(){
 const step=Session.prototype.step,render=View.prototype.render,hint=steeringHints();
 let run=null,initial=null,latest=null,gate=null;
 const counts={movementCommands:0,movedTicks:0,shots:0,damage:0,eliminations:0,gates:0,interactCommands:0};
 const input={KeyW:0,KeyE:0,Digit4:0,KeyM:0,mouseLook:0,mouseFire:0};
 const record=e=>{
  if(!e.isTrusted||document.pointerLockElement!==document.getElementById("view"))return;
  if(e.type==="keydown"&&Object.hasOwn(input,e.code))input[e.code]++;
  if(e.type==="mousemove"&&(e.movementX||e.movementY))input.mouseLook++;
  if(e.type==="mousedown"&&e.button===0)input.mouseFire++;
 };
 const types=["keydown","mousemove","mousedown"];
 for(const type of types)document.addEventListener(type,record,true);
 View.prototype.render=function(s,settings){
  const result=render.call(this,s,settings);
  if(!initial&&s.doors?.length){initial=structuredClone(s);latest=initial;}
  return result;
 };
 Session.prototype.step=function(command){
  // The observer neither creates commands nor changes the returned state.
  const result=step.call(this,command);
  if(!result.doors?.length)return result;
  if(run&&run!==this)throw Error("unexpected second observed session");
  run=this;
  if(latest&&result.tick>latest.tick){
   if(command.x||command.z)counts.movementCommands++;
   if(dist(xz(latest.player),xz(result.player))>1e-8)counts.movedTicks++;
   if(command.interact)counts.interactCommands++;
   for(const e of result.events){
    if(e.type==="shot"&&e.source==="player")counts.shots++;
    if(e.type==="damage"&&e.source==="player")counts.damage++;
    if(e.type==="elimination"&&e.source==="player")counts.eliminations++;
    if(e.type==="gate-open"){counts.gates++;gate??=structuredClone(result);}
   }
  }
  latest=structuredClone(result);
  return result;
 };
 return {
  read:()=>structuredClone({snapshot:latest,counts,input}),
  hint:()=>{if(!run||!latest)throw Error("UI session has not stepped");return hint(run,latest);},
  finish(){
   Session.prototype.step=step;View.prototype.render=render;
   for(const type of types)document.removeEventListener(type,record,true);
   if(!run||!initial||!gate||latest.phase!=="extracted")throw Error("UI extraction not observed");
   const replayEqual=JSON.stringify(verifyReplay(run.replay()))===JSON.stringify(latest);
   return {run,initial,gate,end:latest,counts:structuredClone(counts),input:structuredClone(input),replayEqual};
  }
 };
}
