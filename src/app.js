// SPDX-License-Identifier: Apache-2.0
import {generateLevel,fixedFixture} from "./generation/level.js";
import {generateComplex} from "./generation/complex.js";
import {COMPLEX_ENABLED,requireComplexApproval} from "./game/milestone.js";
import {Automap} from "./render/automap.js";
import {Session} from "./game/session.js";
import {DEFAULT_ARMOURY,tuneArmoury,serializeArmoury} from "./game/armoury.js";
import {Controls} from "./game/input.js";
import {View} from "./render/view.js";
import {frameSummary} from "./render/visual-profile.js";
const $=id=>document.getElementById(id),canvas=$("view"),controls=new Controls();
let run=null,view=null,previous=0,accumulator=0,paused=true,audio=null;
let recipe=DEFAULT_ARMOURY;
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
function beep(freq,duration,volume=.035,type="triangle"){
 if(!audio||audio.state!=="running")return;
 const oscillator=audio.createOscillator(),gain=audio.createGain(),t=audio.currentTime;
 oscillator.type=type;oscillator.frequency.setValueAtTime(freq,t);oscillator.frequency.exponentialRampToValueAtTime(Math.max(35,freq/3),t+duration);
 gain.gain.setValueAtTime(volume,t);gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
 oscillator.connect(gain).connect(audio.destination);oscillator.start(t);oscillator.stop(t+duration);oscillator.onended=()=>{oscillator.disconnect();gain.disconnect();};
}
function audioStart(){try{audio??=new AudioContext();audio.resume().catch(()=>{});}catch{}}
function pause(message){
 paused=true;controls.lock(false);accumulator=0;resetMetrics();$("menu").hidden=false;$("resume").hidden=!run||run.phase!=="running";$("message").textContent=message;
 if(document.pointerLockElement===canvas)document.exitPointerLock();
}
function capture(suppressButton=false){if(!run||run.phase!=="running")return;controls.capture();if(!suppressButton)controls.up(0);audioStart();try{const result=canvas.requestPointerLock();result?.catch?.(()=>pause("Pointer lock denied; click Resume to retry."));}catch{pause("Pointer lock unavailable.");}}
const complexOption=$("layout").querySelector('option[value="complex"]');
complexOption.disabled=!COMPLEX_ENABLED;
$("layout").value=COMPLEX_ENABLED?"complex":"legacy";
if(!COMPLEX_ENABLED)complexOption.textContent="Complex (12 rooms) — qualification pending";
let automap=null,mapVisible=true;
function toggleMap(){mapVisible=!mapVisible;$("automap").hidden=!mapVisible;}
function start(fixture){
 if(document.pointerLockElement===canvas)document.exitPointerLock();
 let replacing=false;
 try{
  const seedText=$("seed").value;if(!fixture&&!/^\d+$/.test(seedText))throw Error("Enter a valid unsigned integer seed.");
  const layout=$("layout").value;
  if(!fixture&&layout==="complex")requireComplexApproval();
  if(!fixture&&!["legacy","complex"].includes(layout))throw Error("Unknown facility layout.");
  const result=fixture?{ok:true,level:fixedFixture()}:layout==="legacy"?generateLevel(Number(seedText)):generateComplex(Number(seedText));
  if(!result.ok)throw Error("Generation exhausted. Choose another seed or the training room.");
  const next=new Session(result.level,recipe);replacing=true;view?.dispose();view=null;run=null;
  view=new View(canvas,next,$("quality").value);run=next;automap=new Automap($("automap"),next.level);$("automap").hidden=!mapVisible;resetMetrics();controls.reset(0);$("hud").hidden=false;
  view.render(run.snapshot(),settings());pause(view.metrics.hdrStatus==="fallback"?"HDR unavailable; direct rendering active. Click Resume.":"Sector ready. Click Resume to capture the mouse.");
 }catch(e){if(replacing)renderFailure(e);else pause(String(e.message));}
}
$("start").onclick=()=>start(false);$("fixture").onclick=()=>start(true);$("resume").onclick=()=>capture(false);
canvas.addEventListener("mousedown",e=>{if(document.pointerLockElement!==canvas){if(e.button===0)capture(true);return;}controls.down(e.button);});
document.addEventListener("mouseup",e=>controls.up(e.button));
canvas.addEventListener("wheel",e=>{if(document.pointerLockElement!==canvas||!run||!e.deltaY)return;e.preventDefault();const selected=controls.select>=0?controls.select:run.snapshot().presentation.selected;controls.choose((selected+(e.deltaY>0?1:3))%4);},{passive:false});canvas.addEventListener("contextmenu",e=>e.preventDefault());
document.addEventListener("pointerlockchange",()=>{const locked=document.pointerLockElement===canvas;controls.lock(locked);paused=!locked;accumulator=0;if(locked){$("menu").hidden=true;previous=performance.now();resetMetrics();}else if(run&&run.phase==="running")pause("Paused. Resume to continue.");});
document.addEventListener("pointerlockerror",()=>pause("Pointer lock denied."));
document.addEventListener("mousemove",e=>controls.look(e.movementX,e.movementY,Number($("sense").value),$("invert").checked));
document.addEventListener("keydown",e=>{if(e.code==="Escape"&&run)pause("Paused.");if(document.pointerLockElement===canvas){if(e.code==="KeyM"&&!e.repeat)toggleMap();else controls.key(e.code,true);e.preventDefault();}});
document.addEventListener("keyup",e=>controls.key(e.code,false));
window.addEventListener("blur",()=>{if(run&&!paused)pause("Focus lost. Paused.");});
document.addEventListener("visibilitychange",()=>{if(document.hidden&&run&&!paused)pause("Paused.");});
canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();pause("Graphics context lost. Start a new sector to retry.");$("resume").hidden=true;});
function drawHud(s){
 if(mapVisible)automap?.draw(s);
 $("health").textContent=Math.ceil(s.player.health);$("ammo").textContent=s.timer.ammo+" / "+s.timer.reserve;
 const alive=s.enemies.filter(e=>e.health>0),left=alive.length,alert=alive.filter(e=>e.mode==="engage"||e.mode==="pursue"||e.mode==="investigate").length;$("objective").textContent=left?left+" HOSTILES REMAIN"+(alert?" · "+alert+" ALERT":""):"EXTRACT · E";
 const distance=Math.hypot(s.player.position[0]-run.level.exit[0],s.player.position[2]-run.level.exit[1]);
 $("status").textContent=s.timer.reloadRemaining?"RELOADING":!left&&distance<1.1?"PRESS E TO EXTRACT":s.timer.ammo===0?"EMPTY · R RELOAD":"EXIT "+Math.ceil(distance)+" m";
 $("weaponName").textContent=s.weaponLabel.split(" ")[0];
 $("cross").classList.toggle("hit",s.presentation.hit>0);$("cross").textContent=s.presentation.hit>0?"×":"+";
 $("hitFeedback").textContent=s.lastKill!==null&&s.tick-s.lastKill<36?"TARGET DISABLED":s.lastHit&&s.tick-s.lastHit.tick<24?"HIT "+Math.ceil(s.lastHit.amount):"";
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
  if(!paused&&run.phase==="running"){
   accumulator+=dt;let count=0;
   while(accumulator>=1/60&&count++<6&&run.phase==="running"){
    accumulator-=1/60;const s=run.step(controls.take());
    for(const e of s.events){if(e.type==="shot"){const sound={service:[130,.075,.045,"sawtooth"],pulse:[340,.05,.035,"square"],heavy:[65,.19,.075,"sawtooth"],signal:[520,.11,.05,"triangle"],sentinel:[230,.075,.035,"sawtooth"]}[e.weapon];if(sound)beep(...sound);}if(e.type==="damage"&&e.source==="player")beep(850,.055);if(e.type==="elimination"&&e.source==="player")beep(1150,.16);if(e.type==="dry-fire")beep(90,.045,.025,"square");if(e.type==="supply"||e.type==="reload-complete")beep(440,.13);if(e.type==="gate-open")beep(180,.18,.035,"triangle");}
   }
   if(run.phase!=="running")pause(run.phase==="extracted"?"SECTOR CLEARED — extraction complete.":run.phase==="dead"?"SIGNAL LOST — try again.":"Time limit reached.");
  }
  const s=run.snapshot();view.render(s,settings());drawHud(s);drawMetrics(elapsed);
 }
 }catch(e){renderFailure(e);}finally{requestAnimationFrame(frame);}
}
requestAnimationFrame(frame);
window.addEventListener("pagehide",()=>{view?.dispose();audio?.close().catch(()=>{});});
