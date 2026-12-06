// SPDX-License-Identifier: Apache-2.0
import {compileLevel} from "../generation/world.js";
import {Combat3D} from "./engine/combat3d.js";
import {WeaponFeel} from "./engine/weapon-feel.js";
import {admitArmoury,SENTINEL} from "./armoury.js";
const STEP=1/60, MAX_TICKS=36000, DRY_FIRE_TICKS=12;
const xyz=(p,y=0)=>[p[0],y,p[1]],xz=p=>[p[0],p[2]],distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
export const idle=()=>({x:0,z:0,yaw:0,pitch:0,held:false,trigger:false,reload:false,interact:false,ads:false,cancel:false,select:-1});
function admitCommand(c){
 const keys=Object.keys(idle());
 if(!c||Object.getPrototypeOf(c)!==Object.prototype||Reflect.ownKeys(c).length!==keys.length||
 !keys.every(k=>Object.hasOwn(Object.getOwnPropertyDescriptor(c,k)??{},"value"))||
 !["x","z","yaw","pitch"].every(k=>Number.isFinite(c[k])&&Math.abs(c[k])<=(k==="x"||k==="z"?1:Math.PI))||
 !["held","trigger","reload","interact","ads","cancel"].every(k=>typeof c[k]==="boolean")||!Number.isInteger(c.select)||c.select< -1||c.select>3)throw TypeError("invalid command");
 return {...c};
}
function direction(a,b){const d=b.map((v,i)=>v-a[i]),n=Math.hypot(...d);return n>0?d.map(v=>v/n):[0,0,-1];}
export class Session{
 constructor(level,recipe){
  this.armoury=admitArmoury(recipe);
  this.world=compileLevel(level);this.level=structuredClone(level);
  this.combat=new Combat3D({actors:[{id:"player",team:0,position:xyz(level.spawn),health:100,armour:0},...level.enemies.map(e=>({id:e.id,team:1,position:xyz(e.position),health:64,armour:0}))],weapons:[...this.armoury.profiles.map(p=>p.weapon),SENTINEL],solids:this.world.boxes.map((b,i)=>({id:"box-"+i,box:{min:[...b.min],max:[...b.max]},material:"stone"}))});
  this.feel=new WeaponFeel({...this.armoury,seed:level.acceptedSeed});
  const target=level.enemies[0].position;this.feel.setAim(Math.atan2(level.spawn[0]-target[0],level.spawn[1]-target[1]),0);
  this.phase="running";this.collected=new Set();this.events=[];this.commands=[];this.feedback=[];this.lastHit=null;this.lastKill=null;this.lastDryTick=-DRY_FIRE_TICKS;
 }
 snapshot(){const s=this.combat.snapshot();return {phase:this.phase,tick:s.tick,player:s.actors.find(a=>a.id==="player"),enemies:s.actors.filter(a=>a.team===1),timer:s.weapons.find(w=>w.actor==="player").timers.find(t=>t.id===this.feel.profile().id),inventory:s.weapons.find(w=>w.actor==="player").timers.filter(t=>t.id!=="sentinel"),weapon:this.feel.profile().id,weaponLabel:this.feel.profile().label,reloadDuration:this.feel.profile().weapon.reload,feedback:structuredClone(this.feedback),lastHit:structuredClone(this.lastHit),lastKill:this.lastKill,aim:this.feel.aim(),presentation:this.feel.presentation(),collected:[...this.collected],events:structuredClone(this.events)};}
 step(raw){
  const admitted=admitCommand(raw);if(this.phase!=="running")return this.snapshot();
  this.commands.push(admitted);this.events=[];
  // Cancellation is a barrier: retain the raw command for replay, suppress all player actions.
  const c=admitted.cancel?{...idle(),cancel:true}:admitted;
  const switched=c.select>=0&&this.feel.select(c.select);
  if(c.cancel||switched){this.feel.cancel();this.combat.cancelTriggers();}
  this.feel.setADS(c.ads);this.feel.addLook(c.yaw,c.pitch);if(c.trigger&&!switched)this.feel.trigger();this.feel.consumeLook();
  const s=this.combat.snapshot(),aim=this.feel.aim(),yaw=aim.yaw;
  let move=[c.x*Math.cos(yaw)+c.z*Math.sin(yaw),-c.x*Math.sin(yaw)+c.z*Math.cos(yaw)];
  const len=Math.hypot(...move);if(len>1)move=move.map(v=>v/len);
  const actors=s.actors.filter(a=>a.health>0),positions=new Map(actors.map(a=>[a.id,xz(a.position)]));
  const advance=(id,delta)=>{const prev=positions.get(id),next=this.world.floor.move(prev,delta);if([...positions].some(([other,pos])=>other!==id&&distance(next,pos)<.75&&distance(next,pos)<distance(prev,pos)))return prev;positions.set(id,next);return next;};
  const pos=advance("player",move.map(v=>v*3.8*STEP)),enemyCommands=[];
  for(const e of actors.filter(a=>a.team===1)){
   let at=positions.get(e.id),d=distance(at,pos);
   if(d<14&&d>3){at=advance(e.id,pos.map((v,i)=>(v-at[i])/d*1.25*STEP));d=distance(at,pos);}
   const timer=s.weapons.find(w=>w.actor===e.id).timers.find(t=>t.id==="sentinel");
   const origin=xyz(at,1.35),target=xyz(pos,1.3);
   enemyCommands.push({actor:e.id,weapon:"sentinel",origin,direction:direction(origin,target),fire:d<12&&this.world.floor.clear(at,pos),reload:timer.ammo===0});
  }
  this.combat.setPoses([...positions].map(([id,p])=>({id,position:xyz(p),height:1.8})));
  const {id,...timer}=s.weapons.find(w=>w.actor==="player").timers.find(t=>t.id===this.feel.profile().id);
  const command=this.feel.step({actor:"player",origin:xyz(pos,1.59),timer,held:c.held&&!switched,reload:c.reload&&!switched});
  this.events=this.combat.step([command,...enemyCommands]);
  const auto=this.feel.profile().weapon.archetype==="automatic";
  if(!switched&&!c.cancel&&!c.reload&&timer.ammo===0&&timer.reloadRemaining===0&&timer.cooldown<=1e-12&&
     (c.trigger||(auto&&c.held&&s.tick-this.lastDryTick>=DRY_FIRE_TICKS))){
   this.lastDryTick=s.tick;
   this.events.push({type:"dry-fire",source:"player",weapon:this.feel.profile().id});
  }
  const current=this.combat.snapshot(),player=current.actors.find(a=>a.id==="player"),enemies=current.actors.filter(a=>a.team===1);
  this.feel.confirm({shot:this.events.some(e=>e.type==="shot"&&e.source==="player"),hit:this.events.some(e=>e.type==="damage"&&e.source==="player"),damage:this.events.filter(e=>e.type==="damage"&&e.target==="player").reduce((n,e)=>n+e.amount,0),reloading:current.weapons.find(w=>w.actor==="player").timers.find(t=>t.id===this.feel.profile().id).reloadRemaining>0});
  this.feedback=this.feedback.filter(e=>current.tick-e.tick<=12);
  for(const e of this.events){
   if(e.source==="player"&&(e.type==="trace"||e.type==="impact"))this.feedback.push({...e,tick:current.tick});
   if(e.type==="damage"&&e.source==="player")this.lastHit={tick:current.tick,target:e.target,amount:e.amount,part:e.part};
   if(e.type==="elimination"&&e.source==="player")this.lastKill=current.tick;
  }
  this.feedback=this.feedback.slice(-24);
  if(player.health<=0)this.phase="dead";
  else{
   for(const supply of this.level.supplies)if(!this.collected.has(supply.id)&&distance(pos,supply.position)<.8){this.combat.pickup("player","ammo",48,this.feel.profile().id);this.collected.add(supply.id);this.events.push({type:"supply",actor:"player"});}
   if(c.interact&&distance(pos,this.level.exit)<1.1&&enemies.every(e=>e.health===0))this.phase="extracted";
   else if(current.tick>=MAX_TICKS)this.phase="timeout";
  }
  return this.snapshot();
 }
 replay(){return {format:"blacksector.commands.v2",armoury:structuredClone(this.armoury),level:structuredClone(this.level),commands:this.commands.map(c=>({...c}))};}
}
export function verifyReplay(record){
 if(record?.format!=="blacksector.commands.v2"||!record.armoury||!Array.isArray(record.commands)||record.commands.length>MAX_TICKS)throw Error("invalid replay");
 const run=new Session(record.level,record.armoury);
 for(const command of record.commands){if(run.phase!=="running")throw Error("commands after terminal state");run.step(command);}
 return run.snapshot();
}
