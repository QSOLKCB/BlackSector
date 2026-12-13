// SPDX-License-Identifier: Apache-2.0
// Optional facility map. Only mission-specific marked targets disclose positions.
import {ShiftRoute,destinations} from "./shift-route.js";
import {industrialPlan} from "./industrial-data.js";
import {COMPLEX_FORMAT} from "../generation/complex.js";
const colors={corridor:"#32434d",machine:"#66503b",reactor:"#315b59",laboratory:"#4a6379",cargo:"#776340",control:"#365676"};
export function mapData(level){
 const plan=industrialPlan(level),{width,height}=plan;
 const cells=new Uint8Array(width*height);
 for(const b of level.solids){
  if(b.material!=="wall"&&b.material!=="cover")continue;
  const [x,,z]=b.center,[w,,d]=b.size;
  for(let j=z-d/2;j<z+d/2;j++)for(let i=x-w/2;i<x+w/2;i++)cells[j*width+i]=b.material==="wall"?1:2;
 }
 return {width,height,cells,rooms:plan.rooms,patches:plan.patches,doors:level.format===COMPLEX_FORMAT?level.doors.map(g=>({id:g.id,center:[...g.center],size:[...g.size]})):[],exit:[...level.exit],supplies:level.supplies.map(s=>({id:s.id,kind:s.kind,position:[...s.position]}))};
}
export class Automap{
 constructor(canvas,level){
  this.canvas=canvas;this.data=mapData(level);
  if(level.kind==="shift")this.route=new ShiftRoute(this.data);
  this.canvas.width=320;this.canvas.height=260;
  this.background=document.createElement("canvas");this.background.width=320;this.background.height=260;
  const {width,height,patches,cells,rooms}=this.data;
  this.scale=Math.min(304/width,230/height);this.x=(320-width*this.scale)/2;this.z=8;
  const g=this.background.getContext("2d");this.ctx=canvas.getContext("2d");
  if(!g||!this.ctx)throw Error("automap canvas unavailable");
  g.fillStyle="#0c141b";g.fillRect(0,0,320,260);
  const rect=(x,z,w,h,color)=>{g.fillStyle=color;g.fillRect(this.x+x*this.scale,this.z+z*this.scale,w*this.scale,h*this.scale);};
  for(const p of patches)rect(p.x,p.z,p.w,p.h,colors[p.family]);
  for(let i=0;i<cells.length;i++)if(cells[i])rect(i%width,Math.floor(i/width),1,1,cells[i]===1?"#15212a":"#aa8b62");
  g.font="9px monospace";g.textAlign="center";g.textBaseline="middle";g.fillStyle="#f1f3f4";
  for(const room of rooms)g.fillText(room.number,this.x+room.cx*this.scale,this.z+room.cz*this.scale);

 }
 draw(s,pad=false){
  const g=this.ctx,scale=this.scale,x=this.x,z=this.z,at=p=>[x+p[0]*scale,z+p[1]*scale];
  g.drawImage(this.background,0,0);
  g.font="11px monospace";g.textAlign="left";g.fillStyle="#afc5ce";
  g.fillText((pad?"VIEW":"M")+"  MAP    "+(this.route?"◆ TASK    ◇ LIFT    + HEALTH":"◇ EXIT   ■ GATE"),8,249);
  const states=new Map((s.doors??[]).map(d=>[d.id,d.open]));
  for(const gate of this.data.doors){
   const [gx,gz]=at([gate.center[0],gate.center[2]]);
   g.fillStyle=states.get(gate.id)?"#75cba0":"#ff8a67";
   g.fillRect(gx-gate.size[0]*scale/2-1,gz-gate.size[2]*scale/2-1,gate.size[0]*scale+2,gate.size[2]*scale+2);
  }
  if(this.route){
   const goals=destinations(s,this.data.exit);
   const path=this.route.nearest([s.player.position[0],s.player.position[2]],goals);
   g.strokeStyle=s.mission.ready?"#77ffce":"#ffd073";g.lineWidth=2;
   g.beginPath();g.moveTo(...at([s.player.position[0],s.player.position[2]]));
   for(const p of path)g.lineTo(...at(p));
   g.stroke();
   for(const goal of goals){
    if(goal.kind==="lift")continue;
    const [gx,gz]=at(goal.position);
    g.save();g.translate(gx,gz);g.rotate(Math.PI/4);
    g.fillStyle=goal.kind==="target"?"#ff6567":"#ffc344";
    g.fillRect(-5,-5,10,10);g.lineWidth=1.5;g.strokeStyle="#2a1706";g.strokeRect(-5,-5,10,10);
    g.restore();
   }
  }
  const [ex,ez]=at(this.data.exit);g.strokeStyle=s.mission&&!s.mission.ready?"#76b5dc":"#8bffc2";g.lineWidth=2;g.beginPath();g.moveTo(ex,ez-5);g.lineTo(ex+5,ez);g.lineTo(ex,ez+5);g.lineTo(ex-5,ez);g.closePath();g.stroke();
  for(const item of this.data.supplies)if(!s.collected.includes(item.id)){const [sx,sz]=at(item.position);if(item.kind==="health"){
   g.fillStyle="#9bffc3";g.fillRect(sx-5,sz-1.5,10,3);g.fillRect(sx-1.5,sz-5,3,10);
  }else{g.fillStyle="#ffc46b";g.fillRect(sx-2,sz-2,4,4);}}
  const [px,pz]=at([s.player.position[0],s.player.position[2]]);
  g.save();g.translate(px,pz);g.rotate(-s.aim.yaw);g.fillStyle="#eaf8ff";g.beginPath();g.moveTo(0,-7);g.lineTo(4,4);g.lineTo(-4,4);g.closePath();g.lineWidth=3;g.strokeStyle="#081016";g.stroke();g.fill();g.restore();
 }
}
