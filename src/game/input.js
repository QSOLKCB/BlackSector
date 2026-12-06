// SPDX-License-Identifier: Apache-2.0
import {idle} from "./session.js";
const allowed=new Set(["KeyW","KeyA","KeyS","KeyD","KeyR","KeyE"]);
export class Controls{
 constructor(){this.locked=false;this.suppressed=false;this.keys=new Set();this.reset();}
 reset(){this.keys.clear();this.held=false;this.ads=false;this.trigger=false;this.reload=false;this.interact=false;this.yaw=0;this.pitch=0;this.cancel=true;}
 capture(){this.suppressed=true;this.reset();}
 lock(value){this.locked=value;this.reset();}
 down(button){if(!this.locked)return;if(button===0&&!this.suppressed&&!this.held){this.held=true;this.trigger=true;}if(button===2)this.ads=true;}
 up(button){if(button===0){this.suppressed=false;this.held=false;}if(button===2)this.ads=false;}
 key(code,down){if(!allowed.has(code))return;if(!down){this.keys.delete(code);return;}if(!this.locked||this.keys.has(code))return;this.keys.add(code);if(code==="KeyR")this.reload=true;if(code==="KeyE")this.interact=true;}
 look(dx,dy,sensitivity,invert){if(!this.locked||!Number.isFinite(dx)||!Number.isFinite(dy))return;const bound=v=>Math.max(-Math.PI,Math.min(Math.PI,v));this.yaw=bound(this.yaw-dx*sensitivity*.002);this.pitch=bound(this.pitch+dy*sensitivity*.002*(invert?1:-1));}
 take(){const c={...idle(),x:Number(this.keys.has("KeyD"))-Number(this.keys.has("KeyA")),z:Number(this.keys.has("KeyS"))-Number(this.keys.has("KeyW")),yaw:this.yaw,pitch:this.pitch,held:this.held,trigger:this.trigger,reload:this.reload,interact:this.interact,ads:this.ads,cancel:this.cancel};this.trigger=this.reload=this.interact=this.cancel=false;this.yaw=this.pitch=0;return c;}
}
