// SPDX-License-Identifier: Apache-2.0
import {createShotSound} from "./shot-sound.js";
import {percussion,plantLoops} from "./industrial.js";
import {placement,spatialBus} from "./spatial.js";

const MAX_EFFECTS=16;
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2]);

// One motor and one vent loop serve the whole floor. Crossfade the perceived
// direction near doorways instead of starting a sound source in every room.
function field(s,points){
  let gain=0,weight=0,side=0;
  for(const p of points){
    const mix=placement(s,p,6);
    gain=Math.max(gain,mix.gain);
    const w=mix.gain**3;
    weight+=w;side+=mix.pan*w;
  }
  return {gain,pan:weight?side/weight:0};
}

function stations(level){
  const machines=new Map();
  for(const e of level.equipment??[]){
    if(e.kind==="machine")machines.set(e.room,level.solids[e.solidIndex].center);
  }
  const motor=[],duct=[];
  for(const r of level.rooms){
    motor.push(machines.get(r.id)??[r.cx-1,2.8,r.cz+.5]);
    duct.push([r.cx+2,2.8,r.cz+.5]);
  }
  return {motor,duct};
}

export function createSoundscape(context){
  const shots=createShotSound(context),effects=percussion(context);
  const ambience=context.createGain();
  ambience.connect(shots.input);
  const loops=[],voices=new Map(),walkers=new Map();
  let playing=false,disposed=false,deck,plant,lastTick;

  function release(source){
    const route=voices.get(source);
    source.onended=null;
    source.disconnect();
    route.dispose();
    voices.delete(source);
  }
  function schedule(source,route,delay=0){
    if(voices.size>=MAX_EFFECTS){
      const oldest=voices.keys().next().value;
      oldest.stop();release(oldest);
    }
    source.connect(route.input);
    voices.set(source,route);
    source.onended=()=>release(source);
    source.start(context.currentTime+delay);
  }
  function tone(freq,duration,level=.035,type="triangle",delay=0){
    const oscillator=context.createOscillator(),gain=context.createGain(),t=context.currentTime+delay;
    oscillator.type=type;
    oscillator.frequency.setValueAtTime(freq,t);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(35,freq/3),t+duration);
    gain.gain.setValueAtTime(level,t);
    gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
    gain.connect(shots.input);
    schedule(oscillator,{input:gain,dispose:()=>gain.disconnect()},delay);
    oscillator.stop(t+duration);
  }
  function strike(buffer,mix,level,rate=1){
    const source=context.createBufferSource();
    source.buffer=buffer;
    source.playbackRate.value=rate;
    schedule(source,spatialBus(context,shots.input,{...mix,gain:mix.gain*level}));
  }

  // Measure actual travel including collisions. A respawn, a frozen player
  // leaning on a wall or a new session cannot advance the previous stride.
  function feet(s,actor,local){
    const {id,position,health}=actor;
    if(health<=0){walkers.delete(id);return;}
    const state=walkers.get(id);
    if(!state){walkers.set(id,{at:position,travel:0,left:false});return;}
    const moved=distance(state.at,position);
    state.at=position;
    if(moved>1){state.travel=0;return;}
    const spacing=local?1.37:1.08;
    state.travel+=moved;
    if(state.travel<spacing)return;
    state.travel-=spacing;
    state.left=!state.left;
    const rate=state.left ? .95 : 1.04;
    if(local)strike(effects.boot,{pan:state.left?-.14:.14,gain:1},.105,rate);
    else if(distance(s.player.position,position)<15)
      strike(effects.servo,placement(s,position,4),.12,rate);
  }

  function stop(){
    playing=false;
    shots.stop();
    for(const source of voices.keys()){source.stop();release(source);}
    for(const {source,bus} of loops){
      source.stop();source.disconnect();bus.dispose();
    }
    loops.length=0;
    walkers.clear();
  }

  function start(level,s){
    if(disposed)return;
    stop();
    const next=level.deck??0;
    if(deck!==next){plant=plantLoops(context,next);deck=next;}
    const positions=stations(level);
    for(const name of ["motor","duct"]){
      const points=positions[name],bus=spatialBus(context,ambience,field(s,points));
      const source=context.createBufferSource();
      source.buffer=plant[name];source.loop=true;
      source.connect(bus.input);
      loops.push({source,bus,points});
      source.start(0,(s.tick/60)%source.buffer.duration);
    }
    feet(s,s.player,true);
    for(const e of s.enemies)feet(s,e,false);
    lastTick=s.tick;
    playing=true;
  }

  function step(s){
    if(!playing||s.tick<=lastTick||context.state!=="running")return;
    lastTick=s.tick;
    if(s.tick%3===0){
      shots.listen(s);
      for(const {bus,points} of loops)bus.move(field(s,points));
    }
    feet(s,s.player,true);
    for(const e of s.enemies)feet(s,e,false);
    const key=s.events.some(e=>e.type==="key-alarm");
    for(const e of s.events){
      switch(e.type){
        case "shot":shots.play(e,s);break;
        case "impact":
          if(e.part==="wall")strike(effects.impact,placement(s,e.point,6),.115,.87+(e.shot%5)*.067);
          break;
        case "death":{
          const actor=s.enemies.find(a=>a.id===e.target);
          if(actor)strike(effects.crash,placement(s,actor.position,11),.49);
          break;
        }
        case "damage":if(e.source==="player")tone(850,.045,.018);break;
        case "elimination":if(e.source==="player")tone(1150,.11,.026);break;
        case "dry-fire":tone(90,.045,.025,"square");break;
        case "supply":case "reload-complete":tone(440,.13);break;
        case "uplink-start":case "node-active":case "guardian-down":if(!key)tone(990,.25);break;
        case "gate-open":tone(310,.18,.035,"triangle");break;
        case "lift-ready":if(!key){tone(990,.15);tone(1320,.22,.03,"triangle",.09);}break;
        case "key-alarm":
          tone(600,.24,.068,"sawtooth");
          tone(460,.32,.060,"sawtooth",.27);
          break;
      }
    }
  }
  return {
    start,step,stop,setVolume:shots.setVolume,
    setAmbience(value){
      if(disposed||!Number.isFinite(value)||value<0||value>1)return false;
      ambience.gain.setTargetAtTime(value,context.currentTime,value===0?0:.008);
      return true;
    },
    dispose(){
      if(disposed)return;
      disposed=true;
      stop();
      ambience.disconnect();
      shots.dispose();
      plant=null;
    }
  };
}
