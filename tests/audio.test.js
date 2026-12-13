// SPDX-License-Identifier: Apache-2.0
import {test,expect} from "bun:test";
import {WEAPON_IDS,SENTINEL} from "../src/game/armoury.js";
import {createShotSound} from "../src/audio/shot-sound.js";

// Exercise the actual PCM generator. Only the browser's playback graph is a double.
function graph(){
  const node=()=>({connect(to){this.to=to;},disconnect(){this.to=null;}});
  return {
    destination:{},state:"running",currentTime:1,buffers:[],sources:[],
    createBuffer(channels,length,sampleRate){
      const data=Array.from({length:channels},()=>new Float32Array(length));
      this.buffers.push(data);
      return {sampleRate,length,getChannelData:i=>data[i]};
    },
    createGain(){
      return {...node(),gain:{value:1,setTargetAtTime(level){this.value=level;}}};
    },
    createWaveShaper:node,
    createBufferSource(){
      const voice={...node(),start(){this.started=true;},stop(){this.stopped=true;}};
      this.sources.push(voice);
      return voice;
    }
  };
}
function rms(samples){return Math.sqrt(samples.reduce((sum,x)=>sum+x*x,0)/samples.length);}
const event=(weapon,shot)=>Object.freeze({type:"shot",source:weapon==="sentinel"?"bot":"player",weapon,shot});

test("five distinct stereo effects have repeatable variants, brief attacks and fading tails",()=>{
  const ctx=graph(), sound=createShotSound(ctx);
  const ids=[...WEAPON_IDS,SENTINEL.id], fingerprints=new Set();
  const bytes=ctx.buffers.flat().reduce((sum,channel)=>sum+channel.byteLength,0);
  expect(bytes).toBeLessThan(1.5*1024*1024);
  const lengths={};
  for(const id of ids){
    for(let serial=0;serial<3;serial++){
      expect(sound.play(event(id,serial))).toBe(true);
      const source=ctx.sources.at(-1), buffer=source.buffer;
      const l=buffer.getChannelData(0), r=buffer.getChannelData(1);
      fingerprints.add(Bun.hash(l));
      lengths[id]=buffer.length;
      for(const channel of [l,r]){
        expect(channel.every(v=>Number.isFinite(v)&&Math.abs(v)<.90)).toBe(true);
        expect(Math.abs(channel[0])+Math.abs(channel.at(-1))).toBe(0);
        expect(rms(channel.subarray(0,buffer.sampleRate*.005))).toBeGreaterThan(.28);
        expect(rms(channel.subarray(-buffer.sampleRate*.02))).toBeLessThan(.02);
      }
      const correlation=l.reduce((sum,v,i)=>sum+v*r[i],0)/(rms(l)*rms(r)*l.length);
      expect(correlation).toBeGreaterThan(.75); // centre survives mono playback
      expect(correlation).toBeLessThan(.99); // room response differs per side
      source.onended();
      expect(source.to).toBeNull();
    }
  }
  expect(fingerprints.size).toBe(15);
  expect(lengths.heavy).toBeGreaterThan(2*lengths.pulse);
  const other=graph();
  createShotSound(other).dispose();
  const hashes=context=>context.buffers.flat().map(c=>Bun.hash(c));
  expect(hashes(other)).toEqual(hashes(ctx));
  sound.dispose();
});

test("only confirmed shots play, with cached buffers, gain control and a bounded mix",()=>{
  const ctx=graph(), sound=createShotSound(ctx), shot=event("service",1);
  for(const bad of [undefined,{...shot,type:"dry-fire"},event("toString",1)])
    expect(sound.play(bad)).toBe(false);
  ctx.state="suspended";
  expect(sound.play(shot)).toBe(false);
  expect(ctx.sources).toHaveLength(0);
  ctx.state="running";
  for(const e of [shot,event("service",2),event("service",4),event("sentinel",5)])sound.play(e);
  const [a,b,c,enemy]=ctx.sources;
  expect(a.started).toBe(true);
  expect(a.buffer).toBe(c.buffer);
  expect(a.buffer).not.toBe(b.buffer);
  expect(ctx.buffers).toHaveLength(15);
  expect(enemy.to.gain.value).toBeLessThan(.5);
  const limiter=a.to, master=limiter.to;
  expect(enemy.to.to).toBe(limiter);
  expect(limiter.curve.every(v=>Math.abs(v)<=.7)).toBe(true);
  expect(limiter.curve[limiter.curve.length>>1]).toBe(0);
  expect(master.to).toBe(ctx.destination);
  for(const bad of [NaN,Infinity,-1,1.1,".5"])expect(sound.setVolume(bad)).toBe(false);
  for(const value of [0,.65,1]){
    expect(sound.setVolume(value)).toBe(true);
    expect(master.gain.value).toBe(value);
  }
  sound.dispose();
  expect(limiter.to).toBeNull();
  expect(master.to).toBeNull();
});

test("hostile bursts reserve player voices and pause and teardown release every active source",()=>{
  const ctx=graph(), sound=createShotSound(ctx);
  for(let i=0;i<30;i++)sound.play(event("sentinel",i));
  expect(ctx.sources).toHaveLength(6);
  const playing=()=>ctx.sources.filter(s=>s.to);
  for(let i=0;i<50;i++){
    expect(sound.play(event("pulse",i))).toBe(true);
    expect(playing().length).toBeLessThanOrEqual(12);
  }
  expect(playing()).toHaveLength(12);
  expect(ctx.sources.slice(0,6).every(s=>s.stopped)).toBe(true);
  expect(sound.play(event("sentinel",99))).toBe(false);
  sound.stop();
  expect(playing()).toHaveLength(0);
  expect(sound.play(event("sentinel",100))).toBe(true);
  sound.dispose();sound.dispose();
  expect(ctx.sources.every(s=>s.stopped&&!s.to&&!s.onended)).toBe(true);
  expect(sound.play(event("service",101))).toBe(false);
});
