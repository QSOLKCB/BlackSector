// SPDX-License-Identifier: Apache-2.0
import {placement,spatialBus} from "./spatial.js";

// Original, procedurally rendered game effects. No samples or gameplay RNG.
const RATE=32000, VARIANTS=3, MAX_VOICES=12, MAX_HOSTILES=6;
const profiles={
  // body and chime in Hz, decay, return and length in seconds
  service:  {body:102,bite:1.04,decay:.032,chime:1160,returnAt:.061,length:.35,level:.76},
  pulse:    {body:157,bite:.80, decay:.020,chime:1830,returnAt:.032,length:.23,level:.62},
  heavy:    {body:62, bite:.97, decay:.067,chime:620, returnAt:.123,length:.56,level:.88},
  signal:   {body:87, bite:1.44,decay:.043,chime:2230,returnAt:.086,length:.47,level:.82},
  sentinel: {body:129,bite:.72, decay:.031,chime:850, returnAt:.045,length:.30,level:.70}
};

function render(context,p,variant) {
  const n=Math.round(RATE*p.length), buffer=context.createBuffer(2,n,RATE);
  const left=buffer.getChannelData(0), right=buffer.getChannelData(1);
  let seed=(p.chime*65537+variant*1337)>>>0;
  function noise(){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/2147483648-1;
  }
  const pitch=1+.044*noise(), body=p.body*pitch, chime=p.chime*pitch;
  const returnAt=p.returnAt*(1+.06*noise()), radians=2*Math.PI/RATE;
  let bass=0, mid=0, top=0, phase=0, room=0, peak=0;
  const pad=Math.ceil(.13*RATE), walls=new Float32Array(n+pad);
  const decay=seconds=>Math.exp(-1/(RATE*seconds));
  const crackFall=decay(.004), gritFall=decay(p.decay), bendFall=decay(.005);
  const punchFall=decay(p.decay*1.15), ringFall=decay(p.decay*.76);
  let snap=3*p.bite, texture=1, bend=3.5, weight=1, metal=.115;
  for(let i=0;i<n;i++){
    const t=i/RATE, grain=noise();
    // Broadband crack, rough midrange and a fast downward pitch envelope.
    bass+=.022*(grain-bass);
    mid+=.135*(grain-mid);
    top+=.62*(grain-top);
    const crack=(grain-top)*snap;
    const grit=(1.2*(top-mid)+2.3*(mid-bass))*texture;
    phase+=radians*body*(1+bend);
    const punch=(.59*Math.sin(phase)+.19*Math.sin(phase*1.73))*weight;

    // A short mechanical double click and inharmonic metal resonance.
    const u=t-returnAt;
    const click=u>0&&u<.046?(grain-mid+.36*Math.sin(2*Math.PI*chime*u))*
      (.35*Math.exp(-u/.006)+.18*Math.exp(-Math.abs(u-.012)/.002)):0;
    const ring=(Math.sin(2*Math.PI*chime*t)+Math.sin(2*Math.PI*chime*1.419*t))*metal;
    snap*=crackFall;texture*=gritFall;bend*=bendFall;weight*=punchFall;metal*=ringFall;
    const dry=Math.tanh(crack+grit+punch+ring+click)*Math.min(1,i/5);
    room+=.36*(dry-room);
    walls[i+pad]=room;
    left[i]=right[i]=dry;
  }
  // Common centre for punch and mono compatibility. The walls return softer,
  // filtered copies at different times on each side, with a diffuse tail.
  for(const channel of [left,right]){
    const [a,b,c,d,e]=[.014,.027,.048,.078,.111].map(t=>pad-Math.round(RATE*t*(1+.15*noise())));
    const tailFall=decay(p.length*.23);
    let air=0,mix=.36;
    for(let i=0;i<n;i++){
      air+=.19*(noise()-air);
      const echo=.33*walls[i+a]-.23*walls[i+b]+.16*walls[i+c]-.12*walls[i+d]+.08*walls[i+e];
      const tail=mix*air*Math.min(1,i/(RATE*.05));
      mix*=tailFall;
      channel[i]=(channel[i]+echo+tail)*Math.min(1,(n-1-i)/320);
      peak=Math.max(peak,Math.abs(channel[i]));
    }
  }
  const level=p.level/peak;
  for(let i=0;i<n;i++){left[i]*=level;right[i]*=level;}
  return buffer;
}

export function createShotSound(context) {
  const bank=new Map();
  for(const [id,p] of Object.entries(profiles))
    bank.set(id,Array.from({length:VARIANTS},(_,i)=>render(context,p,i)));
  const output=context.createGain(), distant=context.createGain(), limiter=context.createWaveShaper();
  distant.gain.value=.34;
  // A bounded, zero-lookahead mix when several simultaneous events arrive.
  limiter.curve=Float32Array.from({length:1025},(_,i)=>.8*Math.tanh((i-512)/410));
  distant.connect(limiter);
  limiter.connect(output);
  output.connect(context.destination);

  const active=new Set(), hostiles=new Map();
  let disposed=false;
  function release(source){
    source.onended=null;
    source.disconnect();
    active.delete(source);
    hostiles.get(source)?.bus?.dispose();
    hostiles.delete(source);
  }
  function stop(){
    for(const source of active){source.stop();release(source);}
  }
  return {
    // The other game effects join here, before limiting and master volume.
    input:limiter,
    listen(s){
      for(const {bus,point} of hostiles.values())bus?.move(placement(s,point,13));
    },
    play(event,s){
      if(disposed||context.state!=="running"||event?.type!=="shot")return false;
      const variants=bank.get(event.weapon);
      if(!variants)return false;
      const enemy=event.source!=="player";
      if(enemy&&(hostiles.size>=MAX_HOSTILES||active.size>=MAX_VOICES))return false;
      if(active.size>=MAX_VOICES){
        const oldest=(hostiles.size?hostiles:active).keys().next().value;
        oldest.stop();release(oldest);
      }
      const source=context.createBufferSource();
      const serial=Number.isSafeInteger(event.shot)&&event.shot>=0?event.shot:0;
      source.buffer=variants[serial%VARIANTS];
      const point=event.origin;
      const bus=enemy&&s&&point?spatialBus(context,distant,placement(s,point,13)):null;
      source.connect(bus?.input??(enemy?distant:limiter));
      source.onended=()=>release(source);
      source.start();
      active.add(source);
      if(enemy)hostiles.set(source,{bus,point});
      return true;
    },
    setVolume(level){
      if(disposed||!Number.isFinite(level)||level<0||level>1)return false;
      output.gain.setTargetAtTime(level,context.currentTime,level===0?0:.008);
      return true;
    },
    stop,
    dispose(){
      if(disposed)return;
      disposed=true;
      stop();
      distant.disconnect();limiter.disconnect();output.disconnect();
      bank.clear();
    }
  };
}
