// SPDX-License-Identifier: Apache-2.0
import {expect,test} from "bun:test";
import {GamepadControls} from "../src/game/gamepad.js";
import {idle,Session,verifyReplay} from "../src/game/session.js";
import {fixedFixture} from "../src/generation/level.js";

function rig(initial=[]){
 const raw={id:"test",index:1,connected:true,mapping:"standard",axes:[0,0,0,0],
            buttons:Array.from({length:17},()=>({value:0,pressed:false}))};
 const state={resumes:0,pauses:0,maps:0,raw};
 const pad=new GamepadControls({
  read:()=>[null,raw],resume(){state.resumes++;},
  pause(){state.pauses++;pad.stop();},toggleMap(){state.maps++;}
 });
 function frame(buttons=[],axes=[0,0,0,0]){
  raw.axes=axes;
  raw.buttons.forEach((b,i)=>b.pressed=buttons.includes(i));
  pad.poll(!pad.active);
 }
 frame(initial);
 pad.enter();
 expect(pad.take(1,false,0)).toEqual({...idle(),cancel:true});
 return {pad,state,frame,take:(index=0)=>pad.take(1,false,index)};
}

test("pad cancel and neutral barriers survive held triggers, sticks, pause and re-entry",()=>{
 const {pad,frame,state,take}=rig([0,6,7]);
 frame([0,6,7]);
 expect(take()).toEqual(idle());
 frame();frame([0,6,7]);
 expect(take()).toMatchObject({trigger:true,held:true,ads:true,interact:true});
 frame([7,9],[1,0,.9,0]);
 expect(state.pauses).toBe(1);
 expect(pad.active).toBe(false);
 pad.enter();
 frame([7,9],[1,0,.9,0]);
 expect(take().cancel).toBe(true);
 expect(take()).toEqual(idle());
 frame();frame([7],[1,0,.9,0]);
 expect(take()).toMatchObject({trigger:true,held:true,x:1});
});

test("pad edges survive sub-tick taps and are consumed only once",()=>{
 const {frame,take,state}=rig();
 frame([0,2,7,8]);frame([0,2,7,8]);frame();
 expect(state.maps).toBe(1);
 expect(take()).toEqual({...idle(),trigger:true,interact:true,reload:true});
 expect(take()).toEqual(idle());
 frame([7]);expect(take().trigger).toBe(true);
 expect(take()).toEqual({...idle(),held:true});
 frame([4,7]);expect(take()).toEqual({...idle(),select:3});
 frame([7]);expect(take(3)).toEqual(idle());
 frame();frame([5]);expect(take(3)).toEqual({...idle(),select:0});
});

test("radial dead zones, rate per tick, inversion and invalid axes stay bounded",()=>{
 const {pad,frame,take}=rig();
 frame([],[.1,.1,-.08,.1]);expect(take()).toEqual(idle());
 frame([],[Infinity,-Infinity,NaN,NaN]);expect(take()).toEqual(idle());
 frame([],[1,-1,1,-1]);
 const c=take();
 expect(Math.hypot(c.x,c.z)).toBeCloseTo(1);
 expect(c.z).toBeLessThan(0);
 expect(c.yaw).toBeLessThan(0);
 expect(c.pitch).toBeGreaterThan(0);
 expect(take()).toEqual(c);
 const inverted=pad.take(2,true,0);
 expect(inverted.pitch).toBeCloseTo(-2*c.pitch);
 expect(inverted.yaw).toBeCloseTo(2*c.yaw);
 frame([],[0,-.5,.5,0]);
 expect(take().z).toBeCloseTo(-.32/.82);
 expect(take().yaw).toBeCloseTo(-.065*(.35/.85)**2);
});

test("disconnect and denied or unsupported APIs leave no actionable input",()=>{
 const {pad,state,take,frame}=rig();
 frame([7]);
 state.raw.connected=false;
 frame([7]);
 expect(state.pauses).toBe(1);
 expect(pad.active).toBe(false);
 expect(take()).toEqual({...idle(),cancel:true});
 state.raw.connected=true;
 state.raw.mapping="";
 frame([7]);pad.enter();expect(pad.active).toBe(false);
 state.raw.mapping="standard";
 frame([7]);pad.enter();frame([7]);
 expect(take().cancel).toBe(true);
 expect(take()).toEqual(idle());
 pad.read=()=>{throw Error("denied");};
 pad.poll(false);
 expect(state.pauses).toBe(2);
 pad.poll(true);pad.enter();expect(pad.active).toBe(false);
});

test("gamepad commands play and replay through the existing session",()=>{
 const {frame,take}=rig(),run=new Session(fixedFixture());
 frame([6,7]);const hit=run.step(take());
 expect(hit.timer.ammo).toBe(23);
 expect(hit.lastHit).toBeTruthy();
 for(let t=0;t<20;t++)run.step(take());
 frame([2],[.2,-.6,.6,-.25]);
 for(let t=0;t<14;t++)run.step(take());
 frame([5]);const final=run.step(take());
 expect(final.presentation.selected).toBe(1);
 expect(verifyReplay(JSON.parse(JSON.stringify(run.replay())))).toEqual(final);
});
