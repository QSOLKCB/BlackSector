// SPDX-License-Identifier: Apache-2.0
import {idle} from "./session.js";
const allowed=new Set(["KeyW","KeyA","KeyS","KeyD","KeyR","KeyE","Digit1","Digit2","Digit3","Digit4"]);
export class Controls{
 constructor(){this.locked=false;this.suppressed=false;this.keys=new Set();this.selected=0;this.reset();}
 reset(selected=this.selected){this.selected=selected;this.keys.clear();this.held=false;this.ads=false;this.trigger=false;this.reload=false;this.interact=false;this.yaw=0;this.pitch=0;this.cancel=true;this.select=-1;}
 capture(x,y,selected){this.captureX=x;this.captureY=y;this.suppressed=true;this.reset(selected);}
 lock(value){if(!value)this.captureX=this.captureY=undefined;this.locked=value;this.firstLook=value;this.reset();}
 down(button){if(!this.locked)return;if(button===0&&!this.suppressed&&!this.held){this.held=true;this.trigger=true;}if(button===2)this.ads=true;}
 up(button){if(button===0){this.suppressed=false;this.held=false;}if(button===2)this.ads=false;}
 key(code,down){if(!allowed.has(code))return;if(!down){this.keys.delete(code);return;}if(!this.locked||this.keys.has(code))return;this.keys.add(code);if(code==="KeyR")this.reload=true;if(code==="KeyE")this.interact=true;if(/^Digit[1-4]$/.test(code))this.choose(Number(code.at(-1))-1);}
 choose(index){if(!this.locked||!Number.isInteger(index)||index<0||index>3||index===(this.select>=0?this.select:this.selected))return;this.select=index;this.trigger=false;this.suppressed=this.suppressed||this.held;this.held=false;}
 look(dx,dy,sensitivity,invert,clientX,clientY){
  if(!this.locked||!Number.isFinite(dx)||!Number.isFinite(dy)||(!dx&&!dy))return;
  // Chromium can repeat the move from the capture click to (0,0) on
  // button events. It reports either the old coordinates or the origin.
  // Ignore only that displacement until the first intentional movement.
  if(this.firstLook){
   const origin=clientX===0&&clientY===0;
   const x=origin?this.captureX:clientX,y=origin?this.captureY:clientY;
   if(Math.hypot(dx,dy)>32&&Math.abs(dx+x)<1&&Math.abs(dy+y)<1)return;
   this.firstLook=false;
  }
  const bound=v=>Math.max(-Math.PI,Math.min(Math.PI,v));
  this.yaw=bound(this.yaw-dx*sensitivity*.002);
  this.pitch=bound(this.pitch+dy*sensitivity*.002*(invert?1:-1));
 }
 take(){if(this.cancel){this.cancel=false;return {...idle(),cancel:true};}const c={...idle(),x:Number(this.keys.has("KeyD"))-Number(this.keys.has("KeyA")),z:Number(this.keys.has("KeyS"))-Number(this.keys.has("KeyW")),yaw:this.yaw,pitch:this.pitch,held:this.held,trigger:this.trigger,reload:this.reload,interact:this.interact,ads:this.ads,cancel:this.cancel,select:this.select};this.trigger=this.reload=this.interact=this.cancel=false;this.yaw=this.pitch=0;if(this.select>=0)this.selected=this.select;this.select=-1;return c;}
}
