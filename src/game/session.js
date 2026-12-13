// SPDX-License-Identifier: Apache-2.0
import {compileLevel} from "../generation/world.js";
import {SHIFT_FORMAT} from "../generation/shift.js";
import {ShiftMission,shiftRoster,EXIT_RANGE,ESCAPE_TICKS} from "./shift.js";
import {returnPatrol} from "./reinforcements.js";
import {COMPLEX_FORMAT} from "../generation/complex.js";
import {collisionForGates,nearbyGates} from "./gates.js";
import {Combat3D} from "./engine/combat3d.js";
import {WeaponFeel} from "./engine/weapon-feel.js";
import {admitArmoury,SENTINEL} from "./armoury.js";
import {hostileRoster,ROLES,createBrain,planHostile,confirmHostileShot,canHostileFire,HEARING_RANGE,dropId} from "./hostiles.js";
export const MAX_TICKS=36000;
const STEP=1/60, DRY_FIRE_TICKS=12;
const xyz=(p,y=0)=>[p[0],y,p[1]],xz=p=>[p[0],p[2]],distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
export const idle=()=>({x:0,z:0,yaw:0,pitch:0,held:false,trigger:false,reload:false,interact:false,ads:false,cancel:false,select:-1});
const SHIFT_REPLAY="blacksector.commands.v5",INTAKE_REPLAY="blacksector.commands.v6",EXPANDED_REPLAY="blacksector.commands.v7";
const PRE_ALARM=Symbol("original Intake replay");
function replayFormat(level){
 if(level.format===SHIFT_FORMAT){
  if(Object.getOwnPropertyDescriptor(level,"routeSize")?.value==="expanded")return EXPANDED_REPLAY;
  return level.deck===0?INTAKE_REPLAY:SHIFT_REPLAY;
 }
 return level.format===COMPLEX_FORMAT?"blacksector.commands.v4":"blacksector.commands.v3";
}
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
 #intake;
 constructor(level,recipe,replayMode){
  this.armoury=admitArmoury(recipe);
  this.world=compileLevel(level);this.level=structuredClone(level);
  this.#intake=this.level.format===SHIFT_FORMAT&&this.level.deck===0&&replayMode!==PRE_ALARM;
  this.staticWorld=this.world;this.gates=this.level.format===COMPLEX_FORMAT?this.level.doors:[];this.opened=new Set();
  this.roster=hostileRoster(level);
  if(this.level.format===SHIFT_FORMAT){
   this.roster=shiftRoster(level.deck,this.roster);
   this.mission=new ShiftMission(this.level,this.roster);
  }
  this.brains=new Map(this.roster.map(e=>[e.id,createBrain(e)]));
  this.solids=this.world.boxes.map((b,i)=>({id:"box-"+i,box:{min:[...b.min],max:[...b.max]},material:"stone"}));
  if(this.gates.length){const collision=collisionForGates(this.staticWorld,this.gates,this.opened);this.world={...this.staticWorld,floor:collision.floor};this.solids=collision.solids;}
  this.drops=[];this.lastPlayerShot=null;this.recentDamage=new Set();
  this.combat=new Combat3D({actors:[{id:"player",team:0,position:xyz(level.spawn),health:100,armour:0},...this.roster.map(e=>({id:e.id,team:1,position:xyz(e.position),health:this.mission&&e.marked?e.health:ROLES[e.role].health,armour:0}))],weapons:[...this.armoury.profiles.map(p=>p.weapon),SENTINEL],solids:this.solids});
  this.feel=new WeaponFeel({...this.armoury,seed:level.acceptedSeed});
  const target=this.mission?level.facing:level.enemies[0].position;this.feel.setAim(Math.atan2(level.spawn[0]-target[0],level.spawn[1]-target[1]),0);
  this.phase="running";this.collected=new Set();this.events=[];this.commands=[];this.feedback=[];this.lastHit=null;this.lastKill=null;this.lastDryTick=-DRY_FIRE_TICKS;
 }
 snapshot(){const s=this.combat.snapshot();return {phase:this.phase,tick:s.tick,...(this.mission?{mission:this.mission.snapshot()}:{}),...(this.level.format===COMPLEX_FORMAT?{doors:this.gates.map(g=>({id:g.id,open:this.opened.has(g.id)}))}:{}),player:s.actors.find(a=>a.id==="player"),enemies:s.actors.filter(a=>a.team===1).map(a=>({...a,role:this.brains.get(a.id).role,mode:a.health>0?this.brains.get(a.id).mode:"disabled",alert:a.health>0&&this.brains.get(a.id).mode==="engage"&&s.tick<this.brains.get(a.id).readyAt&&this.brains.get(a.id).readyAt-s.tick<=12})),drops:structuredClone(this.drops),timer:s.weapons.find(w=>w.actor==="player").timers.find(t=>t.id===this.feel.profile().id),inventory:s.weapons.find(w=>w.actor==="player").timers.filter(t=>t.id!=="sentinel"),weapon:this.feel.profile().id,weaponLabel:this.feel.profile().label,reloadDuration:this.feel.profile().weapon.reload,feedback:structuredClone(this.feedback),lastHit:structuredClone(this.lastHit),lastKill:this.lastKill,aim:this.feel.aim(),presentation:this.feel.presentation(),collected:[...this.collected],events:structuredClone(this.events)};}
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
  const openedNow=c.cancel?[]:nearbyGates(this.gates,this.opened,positions.get("player"));
  if(openedNow.length){
   const next=new Set([...this.opened,...openedNow.map(g=>g.id)]),collision=collisionForGates(this.staticWorld,this.gates,next);
   this.combat.setSolids(collision.solids);this.solids=collision.solids;this.world={...this.staticWorld,floor:collision.floor};this.opened=next;
   for(const brain of this.brains.values()){brain.route=[];brain.routeTarget=null;brain.nextPlan=s.tick;}
  }
  const advance=(id,delta)=>{const prev=positions.get(id),next=this.world.floor.move(prev,delta);if([...positions].some(([other,pos])=>other!==id&&distance(next,pos)<.75&&distance(next,pos)<distance(prev,pos)))return prev;positions.set(id,next);return next;};
  const pos=advance("player",move.map(v=>v*3.8*STEP)),enemyCommands=[];
  for(const e of actors.filter(a=>a.team===1)){
   const brain=this.brains.get(e.id),at=positions.get(e.id);
   const heard=this.mission?.alarmAt(s.tick,at)??(this.lastPlayerShot!==null&&this.lastPlayerShot.tick===s.tick&&distance(at,this.lastPlayerShot.position)<=HEARING_RANGE?this.lastPlayerShot.position:null);
   const plan=planHostile(brain,{floor:this.world.floor,solids:this.solids,at,player:pos,tick:s.tick,heard,hurt:this.recentDamage.has(e.id)?this.lastPlayerShot?.position??null:null});
   const next=advance(e.id,plan.delta);
   const timer=s.weapons.find(w=>w.actor===e.id).timers.find(t=>t.id==="sentinel");
   const origin=xyz(next,1.45),target=xyz(pos,1.25);
   enemyCommands.push({actor:e.id,weapon:"sentinel",origin,direction:direction(origin,target),fire:canHostileFire(brain,this.solids,next,pos,s.tick),reload:timer.ammo===0});
  }
  this.combat.setPoses([...positions].map(([id,p])=>({id,position:xyz(p),height:1.8})));
  const {id,...timer}=s.weapons.find(w=>w.actor==="player").timers.find(t=>t.id===this.feel.profile().id);
  const command=this.feel.step({actor:"player",origin:xyz(pos,1.59),timer,held:c.held&&!switched,reload:c.reload&&!switched});
  this.events=this.combat.step([command,...enemyCommands]);
  for(const gate of openedNow)this.events.push({type:"gate-open",id:gate.id,tick:s.tick});
  this.recentDamage=new Set(this.events.filter(e=>e.type==="damage"&&e.source==="player").map(e=>e.target));
  this.lastPlayerShot=this.events.some(e=>e.type==="shot"&&e.source==="player")?{tick:s.tick+1,position:[...pos]}:null;
  for(const e of this.events)if(e.type==="shot"&&this.brains.has(e.source))confirmHostileShot(this.brains.get(e.source),s.tick);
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
   if(e.type==="trace"||e.type==="impact")this.feedback.push({...e,tick:current.tick});
   if(e.type==="damage"&&e.source==="player")this.lastHit={tick:current.tick,target:e.target,amount:e.amount,part:e.part};
   if(e.type==="elimination"&&e.source==="player")this.lastKill=current.tick;
   if(e.type==="death"&&this.brains.has(e.target)&&this.level.kind!=="fixture"){
    const actor=enemies.find(a=>a.id===e.target),role=ROLES[this.brains.get(e.target).role];
    // A machine carries one supply, even if the key later reboots it.
    if(actor.deaths===1)this.drops.push({id:dropId(e.target),position:xz(actor.position),kind:role.drop});
   }
  }
  this.feedback=this.feedback.slice(-24);
  if(player.health<=0)this.phase="dead";
  else{
   for(const supply of [...this.level.supplies,...this.drops])if(!this.collected.has(supply.id)&&distance(pos,supply.position)<.8){
    const amount=supply.kind==="health"?this.combat.pickup("player","health",20):this.combat.pickup("player","ammo",supply.id.startsWith("drop:")?12:48,this.feel.profile().id);
    if(amount>0){this.collected.add(supply.id);this.events.push({type:"supply",actor:"player",kind:supply.kind,amount});}
   }
   this.mission?.step({pos,interact:c.interact,enemies,tick:current.tick,events:this.events});
   if(this.#intake&&this.events.some(e=>e.type==="node-active")){
    const patrol=returnPatrol(this.level,this.world,pos,enemies,this.drops);
    for(const {id,position} of patrol){
     this.events.push(this.combat.respawn(id,xyz(position)));
     const brain=createBrain({role:this.brains.get(id).role,position});
     // The one-tick alarm supplies a last-known location. Give the player
     // one second of warning even if a rebooted machine finds sight early.
     brain.mode="investigate";
     brain.readyAt=current.tick+60;
     this.brains.set(id,brain);
     this.recentDamage.delete(id);
    }
    this.mission.keyAlarm(current.tick,patrol.map(e=>e.id),this.events);
   }
   const unlocked=this.mission?this.mission.ready:enemies.every(e=>e.health===0);
   if(this.mission?.deadline && current.tick>=this.mission.deadline)this.phase="timeout";
   else if(c.interact&&distance(pos,this.level.exit)<EXIT_RANGE&&unlocked)this.phase="extracted";
   else if(current.tick>=MAX_TICKS&&!this.mission?.deadline)this.phase="timeout";
  }
  return this.snapshot();
 }
 replay(){return {format:replayFormat(this.level),armoury:structuredClone(this.armoury),level:structuredClone(this.level),commands:this.commands.map(c=>({...c}))};}
}
export function verifyReplay(record){
 const format=record?.level&&replayFormat(record.level);
 const oldIntake=format===INTAKE_REPLAY&&record.format===SHIFT_REPLAY;
 if(!format||(!oldIntake&&record.format!==format)||!record.armoury||!Array.isArray(record.commands)||record.commands.length>MAX_TICKS+(record.level.format===SHIFT_FORMAT?ESCAPE_TICKS:0))throw Error("invalid replay");
 const run=new Session(record.level,record.armoury,oldIntake?PRE_ALARM:undefined);
 for(const command of record.commands){if(run.phase!=="running")throw Error("commands after terminal state");run.step(command);}
 return run.snapshot();
}
