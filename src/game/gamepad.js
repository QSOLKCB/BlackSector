// SPDX-License-Identifier: Apache-2.0
import {idle} from "./session.js";

// Gamepad "standard" mapping. Keep the last sampled levels and latch edges
// between animation frames so a short press survives until the next 60 Hz tick.
const A=1, B=2, X=4, LB=16, RB=32, LT=64, RT=128, VIEW=256, MENU=512;
const UP=4096, DOWN=8192, LEFT=16384, RIGHT=32768;
const axis=n=>Number.isFinite(n)?Math.max(-1,Math.min(1,n)):0;
function stick(axes,i,deadzone,curve){
 const x=axis(axes[i]),y=axis(axes[i+1]),length=Math.hypot(x,y);
 if(length<=deadzone)return [0,0];
 const scale=((Math.min(1,length)-deadzone)/(1-deadzone))**curve/length;
 return [x*scale,y*scale];
}
function sample(pad,previous){
 let buttons=0;
 for(let i=0;i<16;i++){
  const b=pad.buttons[i],bit=1<<i;
  if(b?.pressed||axis(b?.value)>((previous&bit) ? .28 : .55))buttons|=bit;
 }
 const move=stick(pad.axes,0,.18,1),look=stick(pad.axes,2,.15,2);
 // Left stick doubles as a menu cursor. Use the dominant axis on diagonals.
 const [x,y]=move;
 if(Math.max(Math.abs(x),Math.abs(y))>.58)
  buttons|=Math.abs(y)>=Math.abs(x)?(y<0?UP:DOWN):(x<0?LEFT:RIGHT);
 return {buttons,move,look};
}
function usable(pad){
 return pad?.connected!==false && pad?.mapping==="standard" &&
        pad.axes?.length>=4 && pad.buttons?.length>=16;
}
function adjust(el,delta){
 if(el.tagName==="SELECT"){
  const options=Array.from(el.options).filter(o=>!o.disabled);
  if(!options.length)return true;
  const i=options.indexOf(el.selectedOptions[0]);
  el.value=options[(i+delta+options.length)%options.length].value;
 }else if(el.type==="number"||el.type==="range"){
  if(delta>0)el.stepUp();else el.stepDown();
 }else if(el.type==="checkbox"){
  el.click();return true;
 }else return false;
 for(const type of ["input","change"])el.dispatchEvent(new Event(type,{bubbles:true}));
 return true;
}

export class GamepadControls{
 constructor({menu,pause,resume,toggleMap,read=()=>navigator.getGamepads?.()}){
  this.menu=menu;
  this.pause=pause;
  this.resume=resume;
  this.toggleMap=toggleMap;
  this.read=read;
  this.status=menu?.querySelector("#padStatus");
  this.mouseResume=menu?.querySelector("#resume");
  this.padResume=menu?.querySelector("#padResume");
  this.padResume?.addEventListener("click",()=>this.enter());
  this.device=null;
  this.last=0;
  this.stop();
 }
 stop(){
  this.active=false;
  this.edges=0;
  this.cancel=true;
  this.focus?.removeAttribute("data-pad-focus");
  this.focus=null;
 }
 enter(){
  if(!this.device||this.active||this.mouseResume?.hidden||this.menu?.hidden||
     this.menu?.ownerDocument.pointerLockElement)return;
  this.stop();
  this.active=true;
  this.blocked=this.state.buttons;
  this.blockMove=this.state.move.some(Boolean);
  this.blockLook=this.state.look.some(Boolean);
  this.resume();
 }
 // Paused screens share the ordinary HTML actions, including Next and Retry.
 // The Resume action skips the mouse capture request for controller players.
 navigate(pressed){
  if(!this.menu||this.menu.hidden)return;
  if(this.padResume)this.padResume.hidden=this.mouseResume.hidden;
  if(this.focus&&!pressed)return;
  const items=Array.from(this.menu.querySelectorAll("button,input,select,summary"))
   .filter(el=>el!==this.padResume&&!el.disabled&&el.getClientRects().length);
  if(!items.length)return;
  const primary=items.find(el=>el.classList.contains("primary"))??items[0];
  let el=items.includes(this.focus)?this.focus:primary;
  const focus=next=>{
   this.focus?.removeAttribute("data-pad-focus");
   this.focus=next;
   next.setAttribute("data-pad-focus","");
   next.focus({preventScroll:true});
   next.scrollIntoView({block:"nearest"});
  };
  if(pressed&MENU)el=primary;
  if(pressed&B){
   const details=el.closest("details[open]");
   if(details){details.open=false;focus(details.querySelector("summary"));}
   else if(!this.mouseResume.hidden)this.enter();
   else focus(primary);
  }else if(pressed&(A|MENU)){
   if(el===this.mouseResume){this.enter();return;}
   focus(el);
   if(!el.matches("select,input[type=range],input[type=number]"))el.click();
  }else{
   const step=pressed&(UP|LEFT)?-1:pressed&(DOWN|RIGHT)?1:0;
   if(step&&(!(pressed&(LEFT|RIGHT))||!adjust(el,step)))
    el=items[(items.indexOf(el)+step+items.length)%items.length];
   focus(el);
  }
 }
 poll(paused){
  const doc=this.menu?.ownerDocument;
  if(doc&&(doc.hidden||!doc.hasFocus())){
   this.last=null;
   return;
  }
  let pads;
  try{pads=this.read();}catch{/* Browser or embedding page denied input access. */}
  let pad=pads?.[this.device?.index];
  if(!usable(pad)||pad.id!==this.device?.id){
   if(this.device){
    if(this.active)this.pause("Controller disconnected. Reconnect or resume with the mouse.");
    this.stop();
    this.device=null;
    if(this.padResume)this.padResume.hidden=true;
    if(this.status)this.status.hidden=true;
   }
   pad=pads&&Array.from(pads).find(usable);
   if(!pad)return;
   this.device={index:pad.index,id:pad.id};
   this.last=null;
   if(this.status){
    this.status.textContent="Controller · D-pad navigate / adjust · A select · B back · Menu pause / resume";
    this.status.hidden=false;
   }
  }
  this.state=sample(pad,this.last);
  const {buttons,move,look}=this.state;
  // First sample after connection or refocus establishes held controls only.
  const pressed=this.last===null?0:buttons&~this.last;
  this.last=buttons;
  if(paused){this.navigate(pressed);return;}
  if(pressed&MENU){this.pause("Paused.");return;}
  if(!this.active)return;
  if(!move[0]&&!move[1])this.blockMove=false;
  if(!look[0]&&!look[1])this.blockLook=false;
  this.blocked&=buttons;
  this.edges|=pressed;
  if(pressed&VIEW)this.toggleMap();
 }
 take(sensitivity,invert,selected){
  const cmd=idle();
  if(!this.active||this.cancel){
   this.cancel=false;
   return {...cmd,cancel:true};
  }
  const {move,look,buttons}=this.state;
  const edges=this.edges;
  this.edges=0;
  if(!this.blockMove)[cmd.x,cmd.z]=move;
  if(!this.blockLook){
   const gain=Number.isFinite(sensitivity)?Math.max(.25,Math.min(2,sensitivity)):1;
   cmd.yaw=-look[0]*gain*.065||0;
   cmd.pitch=look[1]*gain*(invert ? .045 : -.045)||0;
  }
  const cycle=Number(!!(edges&RB))-Number(!!(edges&LB));
  if(cycle){
   cmd.select=(selected+cycle+4)%4;
   this.blocked|=buttons&RT;
  }
  const down=buttons&~this.blocked;
  cmd.ads=!!(down&LT);
  cmd.held=!!(down&RT);
  cmd.trigger=!cycle&&!!(edges&RT);
  cmd.interact=!!(edges&A);
  cmd.reload=!!(edges&X);
  return cmd;
 }
}
