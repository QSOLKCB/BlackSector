// SPDX-License-Identifier: Apache-2.0
// Exploded survey drawing of the actual seed, generated only in the menu.
// The projection is schematic. Decks are simulated independently.
import {generateShift} from "../generation/shift.js";
import {DECKS} from "../game/shift.js";

export function drawStack(canvas,seed,current,complete=false,routeSize="standard"){
  const ctx=canvas.getContext("2d");
  if(!ctx)return;
  ctx.setTransform(2,0,0,2,0,0);
  ctx.clearRect(0,0,720,780);
  const line=(points,stroke,width=1,fill=null)=>{
    ctx.beginPath();
    for(const [x,y] of points)ctx.lineTo(x,y);
    if(fill){ctx.closePath();ctx.fillStyle=fill;ctx.fill();}
    if(stroke){ctx.lineWidth=width;ctx.strokeStyle=stroke;ctx.stroke();}
  };
  const glow=(x,y,r,color)=>{
    const g=ctx.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);g.addColorStop(1,"transparent");
    ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);
  };
  const text=(value,x,y,size,color)=>{
    ctx.fillStyle=color;ctx.font="bold "+size+"px monospace";ctx.fillText(value,x,y);
  };
  const y0=138,gap=127;
  const base=i=>y0+i*gap;
  ctx.setLineDash([3,7]);
  for(const x of [69,160,256,352,443])line([[x,48],[x,733]],"#76d1e637");
  ctx.setLineDash([]);
  // Short ticks on the depth scale.
  for(let i=-8;i<=88;i++){
    const y=base(i/20);
    line([[32,y],[32+(i%20?i%5?4:8:14),y]],i%20?"#6f96a544":"#a9c9d6");
  }
  for(let i=DECKS.length-1;i>=0;i--){
    const row=generateShift(seed,i,routeSize);
    if(!row.ok)continue;
    const {solids,grid:{width:w,height:h},rooms,nodes,exit}=row.level;
    const y=base(i),selected=i===current&&!complete,done=i<current||complete;
    const accent=selected?"#ffaf5c":done?"#73ffce":"#86d4f4";
    const cells=new Uint8Array(w*h);
    for(const b of solids){
      if(b.material!=="wall"&&b.material!=="cover")continue;
      const [x,,z]=b.center,[a,,c]=b.size;
      for(let j=z-c/2;j<z+c/2;j++)cells.fill(b.material==="wall"?1:2,j*w+x-a/2,j*w+x+a/2);
    }
    const scale=450/(w+h);
    const project=(x,z,d=0)=>[256+scale*(x-z-(w-h)/2),y+.36*scale*(x+z-(w+h)/2)+d];
    const floor=(x,z)=>x>=0&&x<w&&z>=0&&z<h&&cells[z*w+x]!==1;
    glow(256,y,216,selected?"#cb642c49":"#2c95c432");
    // Draw visible vertical faces, then a gridded plan and a single clean
    // glowing rim around the union of rooms and passageways.
    const rim=[];
    for(let z=0;z<h;z++)for(let x=0;x<w;x++){
      if(!floor(x,z))continue;
      const a=project(x,z),b=project(x+1,z),c=project(x+1,z+1),d=project(x,z+1);
      const face=(p,q,col)=>{
        rim.push([p,q]);
        const lower=([u,v])=>[u,v+14];
        line([p,q,lower(q),lower(p)],"#061219cc",.6,col);
        line([lower(p),lower(q)],accent+"88");
      };
      if(!floor(x+1,z))face(b,c,selected?"#905330":"#235067");
      if(!floor(x,z+1))face(c,d,selected?"#482719":"#112b3a");
      if(!floor(x-1,z))rim.push([a,d]);
      if(!floor(x,z-1))rim.push([a,b]);
    }
    for(let z=0;z<h;z++)for(let x=0;x<w;x++){
      if(!floor(x,z))continue;
      const tile=cells[z*w+x]===2?"#0b151c":selected?"#ae6131":done?"#225c5b":"#234d61";
      const points=[project(x,z),project(x+1,z),project(x+1,z+1),project(x,z+1)];
      line(points,tile,.9,tile);
      if(x%3===0)line([points[0],points[3]],accent+"45",.8);
      if(z%3===0)line([points[0],points[1]],accent+"45",.8);
    }
    for(const r of rooms){
      const [x,z]=[r.x+.65,r.z+.65],u=r.x+r.w-.65,v=r.z+r.h-.65;
      line([project(x,z),project(u,z),project(u,v),project(x,v),project(x,z)],accent+"af",.8);
      const [a,b]=project(r.cx+.5,r.cz+.5);
      ctx.fillStyle=accent;ctx.fillRect(a-1.5,b-1.5,3,3);
    }
    for(const edge of rim)line(edge,accent,selected?1.85:1.15);
    for(const p of [exit,...nodes.map(n=>n.position)]){
      const [a,b]=project(...p);
      glow(a,b,20,accent);
      line([[a,b+1],[a,b-18]],accent,1.2);
      line([[a-4,b-18],[a,b-22],[a+4,b-18],[a,b-14]],null,0,"#f3fcff");
    }
    line([[435,y+12],[466,y+12],[478,y],[504,y]],accent+"a0");
    ctx.fillStyle=accent;ctx.fillRect(501,y-3,6,6);
    text("0"+(i+1),521,y-4,16,accent);
    text(DECKS[i].name.toUpperCase(),554,y-4,17,selected?"#fff5dc":"#d1e5ee");
    text(done?"CLEARED":rooms.length+" ROOMS",522,y+18,14,selected?accent:"#8dacbc");
  }
}
