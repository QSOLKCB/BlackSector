// SPDX-License-Identifier: Apache-2.0
import {generateShift} from "./generation/shift.js";
import {DECKS} from "./game/shift.js";
import {shiftHud,clock} from "./render/shift-hud.js";
import {drawStack} from "./render/stack.js";
import {generateLevel,fixedFixture} from "./generation/level.js";
import {generateComplex} from "./generation/complex.js";
import {COMPLEX_ENABLED,requireComplexApproval} from "./game/milestone.js";
import {Automap} from "./render/automap.js";
import {Session,MAX_TICKS} from "./game/session.js";
import {DEFAULT_ARMOURY,tuneArmoury,serializeArmoury} from "./game/armoury.js";
import {Controls} from "./game/input.js";
import {createShotSound} from "./audio/shot-sound.js";
import {loadRevenant} from "./render/revenant.js";
import {View} from "./render/view.js";
import {frameSummary} from "./render/visual-profile.js";
const $=id=>document.getElementById(id),canvas=$("view"),controls=new Controls();
let run=null,view=null,previous=0,accumulator=0,paused=true,audio=null;
let recipe=DEFAULT_ARMOURY, completed=[];
let shots=null, revenant=null, modelVersion=0;
const finalDeck=DECKS.length-1;
const seedInput=()=>{
 const value=$("seed").value;
 if(!/^\d+$/.test(value)||Number(value)>0xffffffff)throw Error("Enter a seed from 0 to 4294967295.");
 return Number(value);
};
function preview(){
 if($("setup").hidden)return;
 const seed=Number($("seed").value);
 $("stack").hidden=false;
 if(Number.isInteger(seed)&&seed>=0&&seed<=0xffffffff)drawStack($("stack"),seed,0);
}
$("seed").addEventListener("input",preview);
$("shuffle").onclick=()=>{
 $("seed").value=crypto.getRandomValues(new Uint32Array(1))[0];
 preview();
};
preview();
const tuneKeys={recoil:"tuneRecoil",interval:"tuneInterval",spread:"tuneSpread",reload:"tuneReload"};
function showTune(){const p=recipe.profiles[Number($("tuneWeapon").value)].weapon;for(const [key,id] of Object.entries(tuneKeys))$(id).value=p[key];}
$("tuneWeapon").onchange=showTune;
$("tuneApply").onclick=()=>{try{const values=Object.fromEntries(Object.entries(tuneKeys).map(([key,id])=>[key,$(id).valueAsNumber]));recipe=tuneArmoury(recipe,Number($("tuneWeapon").value),values);$("tuneStatus").textContent="Accepted for next session; current run unchanged.";}catch(e){$("tuneStatus").textContent=e.message;}};
$("tuneReset").onclick=()=>{recipe=DEFAULT_ARMOURY;showTune();$("tuneStatus").textContent="Defaults restored for next session.";};
$("tuneExport").onclick=()=>{const url=URL.createObjectURL(new Blob([serializeArmoury(recipe)],{type:"application/json"}));const a=document.createElement("a");a.href=url;a.download="blacksector-armoury.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),0);};showTune();
const settings=()=>({exposure:Number($("exposure").value),light:Number($("light").value),bloom:Number($("bloom").value)});
let frameSamples=[],framesSinceReport=0;
function resetMetrics(){frameSamples=[];framesSinceReport=0;$("metrics").textContent="";}
function drawMetrics(elapsed){
 const el=$("metrics");el.hidden=!$("showMetrics").checked;if(el.hidden)return;
 if(!paused&&elapsed>0&&Number.isFinite(elapsed)){frameSamples.push(elapsed);if(frameSamples.length>180)frameSamples.shift();}
 if(++framesSinceReport<15&&el.textContent)return;framesSinceReport=0;
 const m=view.metrics,s=frameSummary(frameSamples);
 el.textContent=m.profile.toUpperCase()+" · "+m.width+"×"+m.height+" · "+m.calls+" draws · "+m.triangles+" tris · "+(m.industrial?m.roomFamilies+" room themes · ":"")+(m.activeBloom?"HDR bloom":m.hdrStatus==="fallback"?"HDR fallback: "+m.hdrReason:m.hdrStatus==="unsupported"?"HDR unavailable":"no bloom")+(s?" · frame ms p50/p95/p99 "+[s.p50,s.p95,s.p99].map(n=>n.toFixed(1)).join("/"):" · paused / no samples");
}
const volume=()=>Number($("soundLevel").value)/100;
$("soundLevel").oninput=()=>shots?.setVolume(volume());
function beep(freq,duration,level=.035,type="triangle",delay=0){
 if(!audio||audio.state!=="running"||!volume())return;
 const oscillator=audio.createOscillator(),gain=audio.createGain(),t=audio.currentTime+delay;
 oscillator.type=type;oscillator.frequency.setValueAtTime(freq,t);oscillator.frequency.exponentialRampToValueAtTime(Math.max(35,freq/3),t+duration);
 gain.gain.setValueAtTime(level*volume(),t);gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
 oscillator.connect(gain).connect(audio.destination);oscillator.start(t);oscillator.stop(t+duration);oscillator.onended=()=>{oscillator.disconnect();gain.disconnect();};
}
function audioStart(){
 try{
  audio??=new AudioContext();
  audio.resume().catch(()=>{});
  shots??=createShotSound(audio);
  shots.setVolume(volume());
 }catch{/* A browser without audio must still be playable. */}
}
function playEvents(events){
 if(!audio)return;
 const key=events.some(e=>e.type==="key-alarm");
 for(const e of events){
  switch(e.type){
   case "shot":shots?.play(e);break;
   case "damage":if(e.source==="player")beep(850,.045,.018);break;
   case "elimination":if(e.source==="player")beep(1150,.11,.026);break;
   case "dry-fire":beep(90,.045,.025,"square");break;
   case "supply":case "reload-complete":beep(440,.13);break;
   case "uplink-start":case "node-active":case "guardian-down":if(!key)beep(990,.25);break;
   case "gate-open":beep(310,.18,.035,"triangle");break;
   case "lift-ready":if(!key){beep(990,.15);beep(1320,.22,.03,"triangle",.09);}break;
   case "key-alarm":
    beep(600,.24,.068,"sawtooth");
    beep(460,.32,.060,"sawtooth",.27);
    break;
  }
 }
}
function pause(message){
 shots?.stop();
 paused=true;controls.lock(false);accumulator=0;resetMetrics();
 const shift=run?.mission, cleared=run?.phase==="extracted";
 const last=cleared&&shift?.deck===finalDeck;
 const advance=cleared&&shift&&!last;
 $("menu").hidden=false;
 $("menu").classList.toggle("ingame",!!run);
 $("resume").hidden=!run||run.phase!=="running";
 $("resume").textContent=run?.mission&&run.commands.length===0?"Enter "+DECKS[run.level.deck].name:"Resume";
 $("retry").hidden=!shift||cleared;
 $("next").hidden=!advance;
 $("restart").hidden=!run;$("restart").textContent="New game";
 $("setup").hidden=!!run;
 $("recap").hidden=!shift;
 $("message").textContent=message;
 $("stack").hidden=!!run&&!shift;
 if(shift){
  const index=shift.deck;
  const s=run.snapshot();
  const rows=[...completed,{ticks:s.tick,kills:s.player.kills}];
  const total=key=>rows.reduce((n,r)=>n+r[key],0);
  const nextDeck=index+Number(advance);
  $("recap").textContent="Seed "+run.level.requestedSeed+"   /   "+total("kills")+" kills   /   "+clock(total("ticks"));
  $("chapter").textContent=last?"All decks clear":"0"+(nextDeck+1)+"    /    "+DECKS[nextDeck].name;
  $("brief").textContent=last?"The core is offline. All five decks cleared.":DECKS[nextDeck].brief;
  $("next").textContent="Descend to "+DECKS[nextDeck].name;
  drawStack($("stack"),run.level.requestedSeed,nextDeck,last);
 }else{
  $("chapter").textContent=run?(run.level.kind==="fixture"?"Training room":"Single sector"):"Deep Shift";
  $("brief").textContent=run?"Clear the sector and use E at the green exit.":"Steal the access key, descend through five decks and shut down the Black Core.";
 }
 if(document.pointerLockElement===canvas)document.exitPointerLock();
}
function capture(suppressButton=false){if(!run||run.phase!=="running")return;controls.capture();if(!suppressButton)controls.up(0);audioStart();try{const result=canvas.requestPointerLock();result?.catch?.(()=>pause("Pointer lock denied; click Resume to retry."));}catch{pause("Pointer lock unavailable.");}}
const complexOption=$("layout").querySelector('option[value="complex"]');
complexOption.disabled=!COMPLEX_ENABLED;
$("layout").value=COMPLEX_ENABLED?"complex":"legacy";
if(!COMPLEX_ENABLED)complexOption.textContent="Complex (12 rooms) — qualification pending";
let automap=null,mapVisible=true,repaint=false;

// The private preview belongs to this tab, independently of run/retry.
// The input is cleared immediately so the same file can be selected again.
function selectModel(asset){
 view?.setRevenant(asset);
 revenant?.dispose();
 revenant=asset;
 $("removeModel").hidden=!asset;
 $("modelStatus").textContent=asset?"Revenant active · local preview only":"Select revenant-candidate.pending.glb";
 repaint=true;
}
$("pickModel").onclick=()=>$("revenantFile").click();
$("removeModel").onclick=()=>{modelVersion++;selectModel(null);};
$("revenantFile").onchange=async event=>{
 const file=event.target.files[0];
 event.target.value="";
 if(!file||$("pickModel").disabled)return;
 const current=++modelVersion;
 $("pickModel").disabled=true;
 $("modelStatus").textContent="Checking candidate…";
 let asset;
 try{
  asset=await loadRevenant(file);
  if(current!==modelVersion){asset.dispose();return;}
  selectModel(asset);
 }catch(error){
  asset?.dispose();
  if(current===modelVersion)$("modelStatus").textContent=error.message+(revenant?" Previous model still active.":"");
 }finally{$("pickModel").disabled=false;}
};
window.addEventListener("resize",()=>{repaint=true;});
$("options").addEventListener("input",()=>{repaint=true;});
function toggleMap(){mapVisible=!mapVisible;$("automap").hidden=!mapVisible;}
function start(mode){
 if(document.pointerLockElement===canvas)document.exitPointerLock();
 let replacing=false;
 try{
  const continuing=mode==="next"||mode==="retry";
  let result,history=[];
  if(continuing){
   if(!run?.mission)return;
   const advance=mode==="next";
   if(advance!==(run.phase==="extracted")||advance&&run.level.deck>=finalDeck)return;
   const s=run.snapshot();
   history=advance?[...completed,{ticks:s.tick,kills:s.player.kills}]:completed;
   result=generateShift(run.level.requestedSeed,run.level.deck+Number(advance));
  }else if(mode==="shift")result=generateShift(seedInput(),0);
  else if(mode==="fixture")result={ok:true,level:fixedFixture()};
  else{
   const layout=$("layout").value;
   if(layout==="complex")requireComplexApproval();
   if(!["legacy","complex"].includes(layout))throw Error("Unknown facility layout.");
   result=layout==="legacy"?generateLevel(seedInput()):generateComplex(seedInput());
  }
  if(!result.ok)throw Error("Generation exhausted. Choose another seed or the training room.");
  const next=new Session(result.level,continuing?run.armoury:recipe);
  replacing=true;view?.dispose();view=null;run=null;
  view=new View(canvas,next,$("quality").value);run=next;completed=history;
  if(revenant){
   try{view.setRevenant(revenant);}
   catch(error){selectModel(null);$("modelStatus").textContent=error.message;}
  }
  automap=new Automap($("automap"),next.level);$("automap").hidden=!mapVisible;
  resetMetrics();controls.reset(0);$("hud").hidden=false;
  $("revenant").open=$("tuning").open=$("options").open=false;
  $("deck").textContent=run.mission?"0"+(run.level.deck+1)+" / "+DECKS[run.level.deck].name:"BlackSector";
  const initial=run.snapshot();
  view.render(initial,settings());drawHud(initial);
  pause(view.metrics.hdrStatus==="fallback"?"HDR unavailable. Direct rendering active.":
   run.mission?"Follow the map line. Press E to interact.":"Sector ready. Resume to capture the mouse.");
 }catch(e){if(replacing)renderFailure(e);else pause(String(e.message));}
}
for(const mode of ["start","shift","next","retry","fixture"])$(mode).onclick=()=>start(mode);
$("resume").onclick=()=>capture(false);
$("restart").onclick=()=>{
 // Opening the launch controls leaves the current deck resumable until
 // another session has been generated successfully.
 $("setup").hidden=!$("setup").hidden;
 if($("setup").hidden)pause($("message").textContent);
 else{
  $("restart").textContent="Close setup";
  $("recap").hidden=true;
  $("chapter").textContent="New game";
  $("brief").textContent="Choose a seed for a new run. Starting a game replaces the current session.";
  preview();
 }
};
canvas.addEventListener("mousedown",e=>{if(document.pointerLockElement!==canvas){if(e.button===0)capture(true);return;}controls.down(e.button);});
document.addEventListener("mouseup",e=>controls.up(e.button));
canvas.addEventListener("wheel",e=>{if(document.pointerLockElement!==canvas||!run||!e.deltaY)return;e.preventDefault();const selected=controls.select>=0?controls.select:run.snapshot().presentation.selected;controls.choose((selected+(e.deltaY>0?1:3))%4);},{passive:false});canvas.addEventListener("contextmenu",e=>e.preventDefault());
document.addEventListener("pointerlockchange",()=>{const locked=document.pointerLockElement===canvas;controls.lock(locked);paused=!locked;accumulator=0;if(locked){$("menu").hidden=true;previous=performance.now();resetMetrics();}else if(run&&run.phase==="running")pause("Paused. Resume to continue.");});
document.addEventListener("pointerlockerror",()=>pause("Pointer lock denied."));
document.addEventListener("mousemove",e=>controls.look(e.movementX,e.movementY,Number($("sense").value),$("invert").checked,e.clientX,e.clientY));
document.addEventListener("keydown",e=>{if(e.code==="Escape"&&run&&!paused)pause("Paused.");if(document.pointerLockElement===canvas){if(e.code==="KeyM"&&!e.repeat)toggleMap();else controls.key(e.code,true);e.preventDefault();}});
document.addEventListener("keyup",e=>controls.key(e.code,false));
window.addEventListener("blur",()=>{if(run&&!paused)pause("Focus lost. Paused.");});
document.addEventListener("visibilitychange",()=>{if(document.hidden&&run&&!paused)pause("Paused.");});
canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();pause("Graphics context lost. Start a new sector to retry.");$("resume").hidden=true;});
function drawHud(s){
 if(mapVisible)automap?.draw(s);
 $("health").textContent=Math.ceil(s.player.health);$("ammo").textContent=s.timer.ammo+" / "+s.timer.reserve;
 const alive=s.enemies.filter(e=>e.health>0);
 const left=alive.length,alert=alive.filter(e=>["engage","pursue","investigate"].includes(e.mode)).length;
 $("hpBar").style.width=Math.max(0,s.player.health)+"%";
 $("prompt").hidden=true;
 $("prompt").classList.toggle("alarm",!!s.mission?.returning&&s.tick-s.mission.alarmTick<210);
 $("objective").classList.toggle("urgent",!!s.mission?.deadline);
 let status;
 if(s.mission){
  const {objective,prompt}=shiftHud(s,run.level.exit);
  $("objective").textContent=objective;
  $("prompt").hidden=!prompt;$("prompt").textContent=prompt;
  status=alert?alert+" ALERT":left+" HOSTILES";
  if(!s.mission.deadline&&s.tick>=MAX_TICKS-3600)status="DECK LIMIT  "+clock(MAX_TICKS-s.tick);
 }else{
  $("objective").textContent=left?left+" HOSTILES REMAIN"+(alert?" · "+alert+" ALERT":""):"EXTRACT · E";
  const distance=Math.hypot(s.player.position[0]-run.level.exit[0],s.player.position[2]-run.level.exit[1]);
  status=!left&&distance<1.1?"PRESS E TO EXTRACT":"EXIT "+Math.ceil(distance)+" m";
 }
 $("status").textContent=s.timer.reloadRemaining?"RELOADING":s.timer.ammo===0?"EMPTY · R RELOAD":status;
 $("weaponName").textContent=s.weaponLabel.split(" ")[0];
 $("cross").classList.toggle("hit",s.presentation.hit>0);$("cross").textContent=s.presentation.hit>0?"×":"+";
 const marked=s.mission?.targets.includes(s.lastHit?.target)&&s.tick-s.lastHit.tick<90?
  s.enemies.find(e=>e.id===s.lastHit.target):null;
 $("hitFeedback").textContent=marked?(s.mission.deck===4?"WARDEN ":"GUARDIAN ")+Math.ceil(marked.health/marked.maxHealth*100)+"%":s.lastKill!==null&&s.tick-s.lastKill<36?"TARGET DISABLED":s.lastHit&&s.tick-s.lastHit.tick<24?"HIT "+Math.ceil(s.lastHit.amount):"";
 $("hurt").style.opacity=String(Math.min(.7,s.presentation.hurt*2));
 const strip=$("weaponStrip");if(!strip.children.length)for(const name of ["1 AR-09","2 HX-12","3 VX-7","4 SR-4"]){const el=document.createElement("span");el.textContent=name;strip.append(el);}
 Array.from(strip.children).forEach((el,i)=>el.classList.toggle("active",i===s.presentation.selected));
}
function renderFailure(e){
 const failed=view;view=null;run=null;automap=null;
 try{failed?.dispose();}catch(cleanup){console.warn("Graphics cleanup:",cleanup);}
 $("hud").hidden=true;pause("Graphics error: "+String(e.message??e)+". Start a new sector or choose a lower quality.");
}
function frame(now){
 try{
 const elapsed=now-previous,dt=Math.min(.1,Math.max(0,elapsed/1000));previous=now;
 if(run&&view&&!view.renderer.getContext().isContextLost()){
  if(paused&&run.mission&&!repaint)return;
  repaint=false;
  if(!paused&&run.phase==="running"){
   accumulator+=dt;let count=0;
   while(accumulator>=1/60&&count++<6&&run.phase==="running"){
    accumulator-=1/60;const s=run.step(controls.take());
    playEvents(s.events);
   }
   if(run.phase!=="running"){
    const clear=run.mission?(run.level.deck===finalDeck?"SHIFT COMPLETE":"Deck cleared. Lift ready."):"SECTOR CLEARED — extraction complete.";
    pause(run.phase==="extracted"?clear:run.phase==="dead"?"Signal lost. Try again.":"Time limit reached.");
   }
  }
  const s=run.snapshot();view.render(s,settings());drawHud(s);drawMetrics(elapsed);
 }
 }catch(e){renderFailure(e);}finally{requestAnimationFrame(frame);}
}
requestAnimationFrame(frame);
window.addEventListener("pagehide",event=>{
 if(event.persisted)return;
 modelVersion++;
 view?.dispose();revenant?.dispose();
 shots?.dispose();audio?.close().catch(()=>{});
});
