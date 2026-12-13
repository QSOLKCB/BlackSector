// SPDX-License-Identifier: Apache-2.0
// Pure presentation plan. Never changes the admitted level or simulation.
export const FAMILIES=Object.freeze({
 corridor:Object.freeze({label:"TRANSIT",floor:"tread",ceiling:"ribbed",light:"#b4d7ef"}),
 machine:Object.freeze({label:"MACHINE HALL",floor:"diamond",ceiling:"duct",light:"#ffb36b"}),
 cargo:Object.freeze({label:"CARGO STORAGE",floor:"concrete",ceiling:"corrugated",light:"#ffd28a"}),
 reactor:Object.freeze({label:"REACTOR",floor:"grating",ceiling:"vent",light:"#78e8d5"}),
 control:Object.freeze({label:"CONTROL",floor:"alloy",ceiling:"recessed",light:"#9fc9ff"}),
 laboratory:Object.freeze({label:"LABORATORY",floor:"resin",ceiling:"clean",light:"#c6e6ff"})
});
const combatFamilies=["machine","reactor","laboratory"];
const preferences={"machine-hall":"machine",reactor:"reactor",storage:"laboratory"};
export function industrialPlan(level){
 const {width,height}=level.grid;
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width>64||height>64||level.rooms.length>(level.routeSize==="expanded"?16:12))throw RangeError("industrial plan bounds");
 const available=[...combatFamilies],rooms=level.rooms.map((room,index)=>{
  let family;
  if(room.role==="fixture")family="machine";
  else if(room.role==="entry"||room.role==="exit")family="control";
  else if(room.role==="supply")family="cargo";
  else {
   const preferred=preferences[room.theme],choice=available.indexOf(preferred);
   const i=choice>=0?choice:(level.acceptedSeed+index)%Math.max(1,available.length);
   family=available.splice(i,1)[0]??combatFamilies[index%3];
  }
  return {id:room.id,x:room.x,z:room.z,w:room.w,h:room.h,cx:room.cx+.5,cz:room.cz+.5,role:room.role,family,number:String(index+1).padStart(2,"0"),variant:(level.acceptedSeed+index)%3};
 });
 // Partition the existing floor/ceiling footprint into disjoint rectangles.
 // Rows with matching spans merge vertically. No overlapping render surfaces.
 const cells=new Array(width*height).fill("corridor");
 for(const room of rooms)for(let z=room.z;z<room.z+room.h;z++)for(let x=room.x;x<room.x+room.w;x++)cells[z*width+x]=room.family;
 let previous=new Map();const patches=[];
 for(let z=0;z<height;z++){
  const next=new Map();
  for(let x=0;x<width;){
   const start=x,family=cells[z*width+x];while(x<width&&cells[z*width+x]===family)x++;
   const key=start+":"+x+":"+family;
   let p=previous.get(key);if(p)p.h++;else{p={x:start,z,w:x-start,h:1,family};patches.push(p);}
   next.set(key,p);
  }
  previous=next;
 }
 // Mount panels only on a continuous, full-height solid wall beside a room.
 // Choose one two-cell span per axis, never a doorway.
 const walls=new Uint8Array(width*height);
 for(const b of level.solids)if(b.material==="wall"){
  const [cx,,cz]=b.center,[w,,depth]=b.size;
  for(let z=cz-depth/2;z<cz+depth/2;z++)for(let x=cx-w/2;x<cx+w/2;x++)walls[z*width+x]=1;
 }
 const solid=(x,z)=>x>=0&&x<width&&z>=0&&z<height&&walls[z*width+x]===1;
 const mounts=[];
 for(const room of rooms){
  const options=[[],[]];
  for(let x=room.x;x<room.x+room.w-1;x++){
   if(solid(x,room.z-1)&&solid(x+1,room.z-1))options[0].push({x:x+1,z:room.z+.002,yaw:0});
   if(solid(x,room.z+room.h)&&solid(x+1,room.z+room.h))options[0].push({x:x+1,z:room.z+room.h-.002,yaw:Math.PI});
  }
  for(let z=room.z;z<room.z+room.h-1;z++){
   if(solid(room.x-1,z)&&solid(room.x-1,z+1))options[1].push({x:room.x+.002,z:z+1,yaw:Math.PI/2});
   if(solid(room.x+room.w,z)&&solid(room.x+room.w,z+1))options[1].push({x:room.x+room.w-.002,z:z+1,yaw:-Math.PI/2});
  }
  for(const choices of options)if(choices.length)mounts.push({...choices[Math.floor(choices.length/2+room.variant)%choices.length],room:room.id});
 }
 return {rooms,patches,mounts,width,height};
}
export const FLOOR_KINDS=Object.freeze(Object.values(FAMILIES).map(f=>f.floor));
export const CEILING_KINDS=Object.freeze(Object.values(FAMILIES).map(f=>f.ceiling));
export const INDUSTRIAL_KINDS=Object.freeze([...FLOOR_KINDS,...CEILING_KINDS,"weapon-metal","weapon-grip"]);
const palette={
 tread:[76,83,88,.63,.65],diamond:[90,100,105,.55,.74],concrete:[96,91,82,.92,.04],grating:[54,66,70,.66,.76],alloy:[84,109,126,.42,.65],resin:[115,130,133,.73,.12],
 ribbed:[62,71,80,.69,.54],duct:[69,80,85,.58,.63],corrugated:[77,77,70,.78,.40],vent:[49,69,72,.56,.72],recessed:[83,98,112,.56,.45],clean:[123,137,144,.71,.23],
 "weapon-metal":[184,184,184,.47,.72],"weapon-grip":[115,115,115,.89,.07]
};
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),byte=x=>Math.round(clamp(x,0,255)),fract=x=>x-Math.floor(x);
function noise(x,y,seed){let n=Math.imul(x+1,0x9e3779b1)^Math.imul(y+1,0x85ebca77)^seed;n=Math.imul(n^(n>>>16),0x7feb352d);return ((n^(n>>>15))>>>0)/4294967295;}
const ridge=(q,width)=>Math.max(0,1-Math.abs(fract(q)-.5)/width);
export function industrialMaterial(kind,size){
 if(!INDUSTRIAL_KINDS.includes(kind)||![128,256].includes(size))throw RangeError("industrial material");
 const [r,g,b,rough,metal]=palette[kind],seed=INDUSTRIAL_KINDS.indexOf(kind)+401;
 const color=new Uint8Array(size*size*4),normal=new Uint8Array(color.length),packed=new Uint8Array(color.length),heights=new Float32Array(size*size);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const u=(x+.5)/size,v=(y+.5)/size,edge=Math.min(u,v,1-u,1-v),fade=clamp((edge-.025)/.055,0,1);
  const grain=(noise(x,y,seed)-.5)*fade,brush=(noise(x,y>>2,seed+11)-.5)*fade;
  let relief=0,shade=0,accent=0,occlusion=1;
  switch(kind){
   case "tread": relief=ridge(v*8,.19)*.22;shade=relief*55;break;
   case "diamond": relief=Math.max(ridge((u+v)*5,.12)*ridge((u-v)*5,.34),ridge((u-v)*5+.5,.12)*ridge((u+v)*5+.5,.34))*.45;shade=relief*65;break;
   case "concrete": shade=grain*30+brush*10;relief=grain*.08;accent=v>.09&&v<.14?1:0;break;
   case "grating": {const bar=Math.max(ridge(u*10,.22),ridge(v*5,.17));relief=bar*.38;shade=-36+bar*65;occlusion=.48+bar*.52;break;}
   case "alloy": relief=ridge(u*2,.12)*.1;shade=brush*16;accent=u>.43&&u<.47?2:0;break;
   case "resin": relief=grain*.018;shade=grain*12;accent=v>.76&&v<.81?2:0;break;
   case "ribbed": relief=ridge(u*6,.32)*.44;shade=relief*70-20;occlusion=.65+relief*.7;break;
   case "duct": relief=ridge(u*3,.38)*.35;shade=relief*50+brush*12;break;
   case "corrugated": relief=(.5+.5*Math.cos(u*Math.PI*16))*.35;shade=relief*75-20;break;
   case "vent": {const slot=ridge(v*9,.22);relief=-slot*.28;shade=-slot*40;occlusion=1-slot*.55;break;}
   case "recessed": {const inset=u>.15&&u<.85&&v>.27&&v<.73;relief=inset?-.22:.08;shade=inset?-25:6;break;}
   case "clean": relief=ridge(v*2,.1)*.08;shade=grain*7;break;
   case "weapon-metal": relief=brush*.065;shade=brush*30+grain*12;break;
   case "weapon-grip": relief=Math.max(ridge(u*12,.23),ridge(v*12,.23))*.18;shade=relief*35;break;
  }
  const q=(y*size+x)*4;
  heights[q/4]=(relief+grain*.035)*fade;
  shade=shade*fade+grain*8;
  const mix=accent?fade*.65:0,mark=accent===1?[205,157,56]:[105,191,202];
  color.set([byte((r+shade)*(1-mix)+mark[0]*mix),byte((g+shade)*(1-mix)+mark[1]*mix),byte((b+shade)*(1-mix)+mark[2]*mix),255],q);
  packed.set([byte(255*(1-(1-occlusion)*fade)),byte(255*clamp(rough+grain*.09,0,1)),byte(255*clamp(metal+brush*.06,0,1)),255],q);
 }
 const at=(x,y)=>heights[((y+size)%size)*size+(x+size)%size];
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const dx=(at(x+1,y)-at(x-1,y))*1.8,dy=(at(x,y+1)-at(x,y-1))*1.8,n=Math.hypot(dx,dy,1);
  normal.set([byte(127.5*(1-dx/n)),byte(127.5*(1-dy/n)),byte(127.5*(1+1/n)),255],(y*size+x)*4);
 }
 return {size,color,normal,packed};
}
