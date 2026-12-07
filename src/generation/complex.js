// SPDX-License-Identifier: Apache-2.0
// Generation II: bounded single-plane facility. Legacy generation remains unchanged.
import {canonical} from "./level.js";
export const COMPLEX_FORMAT="blacksector.level.v2";
const W=64,H=48,N=12,VERSION="blacksector.generator.v2",MAX_SOLIDS=256;
const themes=["machine-hall","reactor","storage"];
const seedValue=n=>{if(!Number.isInteger(n)||n<0||n>0xffffffff)throw RangeError("seed must be uint32");return n>>>0;};
function prng(seed){let state=seed>>>0;return n=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return Math.floor(state/4294967296*n);};}
function freeze(v){if(v&&typeof v==="object"){for(const item of Object.values(v))freeze(item);Object.freeze(v);}return v;}
function shuffle(a,rng){for(let i=a.length-1;i>0;i--){const j=rng(i+1);[a[i],a[j]]=[a[j],a[i]];}return a;}
const box=(center,size,material)=>({center,size,material});
const point=r=>[r.cx+.5,r.cz+.5];
function carve(grid,x,z,w,h){
 if(x<1||z<1||x+w>=W||z+h>=H)throw Error("complex boundary");
 for(let j=z;j<z+h;j++)for(let i=x;i<x+w;i++)grid[j*W+i]=1;
}
function wallBoxes(grid){
 const out=[box([W/2,-.1,H/2],[W,.2,H],"floor"),box([W/2,3.3,H/2],[W,.2,H],"ceiling")],rects=[];
 let previous=new Map();
 for(let z=0;z<H;z++){
  const next=new Map();
  for(let x=0;x<W;){
   if(grid[z*W+x]){x++;continue;}
   const start=x;while(x<W&&!grid[z*W+x])x++;
   const key=start+":"+x;
   let a=previous.get(key);if(a)a.h++;else{a={x:start,z,w:x-start,h:1};rects.push(a);}
   next.set(key,a);
  }
  previous=next;
 }
 for(const a of rects)out.push(box([a.x+a.w/2,1.6,a.z+a.h/2],[a.w,3.2,a.h],"wall"));
 return out;
}
function distances(edges,start){
 const d=Array(N).fill(-1),q=[start];d[start]=0;
 for(let i=0;i<q.length;i++)for(const [a,b] of edges){
  const next=a===q[i]?b:b===q[i]?a:-1;
  if(next>=0&&d[next]<0){d[next]=d[q[i]]+1;q.push(next);}
 }
 return d;
}
function candidate(requestedSeed,acceptedSeed,attempt){
 const layout=prng(acceptedSeed^0x46bd49d1),encounter=prng(acceptedSeed^0xa6821533),decor=prng(acceptedSeed^0x27d4eb2f);
 const grid=new Uint8Array(W*H),rooms=[],edges=[],enemies=[],supplies=[],details=[],doors=[],equipment=[];
 for(let i=0;i<N;i++){
  const cx=8+16*(i%4),cz=8+16*Math.floor(i/4),w=8+layout(5),h=8+layout(5),x=cx-Math.floor(w/2),z=cz-Math.floor(h/2);
  const room={id:"room-"+i,x,z,w,h,cx,cz,role:"combat",theme:themes[decor(3)]};rooms.push(room);carve(grid,x,z,w,h);
 }
 const options=[];
 for(let i=0;i<N;i++){if(i%4<3)options.push([i,i+1]);if(i<8)options.push([i,i+4]);}
 shuffle(options,layout);
 const parents=rooms.map((_,i)=>i),root=i=>{while(parents[i]!==i)i=parents[i];return i;},extra=[];
 for(const [a,b] of options){const ra=root(a),rb=root(b);if(ra===rb)extra.push([a,b]);else{parents[ra]=rb;edges.push([a,b]);}}
 edges.push(...extra.slice(0,2+layout(3)));
 const corridors=[];
 for(const [a,b] of edges){
  const u=rooms[a],v=rooms[b],horizontal=u.cz===v.cz,width=2+layout(2);
  const offset=width===3?1:0;
  if(horizontal)carve(grid,u.cx,u.cz-offset,v.cx-u.cx+1,width);
  else carve(grid,u.cx-offset,u.cz,width,v.cz-u.cz+1);
  corridors.push({a,b,width,horizontal,center:horizontal?[(u.cx+v.cx)/2+.5,1.6,u.cz-offset+width/2]:[u.cx-offset+width/2,1.6,(u.cz+v.cz)/2+.5]});
 }
 const start=layout(N),dist=distances(edges,start),end=dist.indexOf(Math.max(...dist));
 rooms[start].role="entry";rooms[end].role="exit";
 const available=shuffle(rooms.filter(r=>r.role==="combat"),encounter);
 for(const room of available.slice(0,2))room.role="supply";
 // Spread extra enemies across four of the eight combat rooms, capped at 12.
 const extras=new Set(shuffle(rooms.filter(r=>r.role==="combat"),encounter).slice(0,4).map(r=>r.id));
 const solids=wallBoxes(grid);
 for(const room of rooms){
  details.push({room:room.id,accent:decor(4),light:[room.cx+.5,3.05,room.cz+.5]});
  if(room.role==="combat"||room.role==="supply"){
   // Two physical 2x1/2x2 machines on opposite corners, not decorative collision.
   for(const side of [0,1]){
    const w=2,d=1+decor(2),x=side?room.x+room.w-3:room.x+1,z=side?room.z+room.h-d-1:room.z+1;
    const solidIndex=solids.length;
    solids.push(box([x+w/2,.55,z+d/2],[w,1.1,d],"cover"));
    equipment.push({solidIndex,room:room.id,kind:room.role==="supply"?"cargo":side?"console":"machine"});
   }
  }
  if(room.role==="combat"){
   enemies.push({id:"enemy-"+enemies.length,room:room.id,position:[room.cx+.5,room.cz-1.5],kind:"sentinel"});
   if(extras.has(room.id))enemies.push({id:"enemy-"+enemies.length,room:room.id,position:[room.cx-1.5,room.cz+.5],kind:"sentinel"});
  }
  if(room.role==="supply")supplies.push({id:"supply-"+supplies.length,room:room.id,position:point(room),kind:"ammo"});
 }
 for(const c of shuffle([...corridors],decor).slice(0,4)){
  doors.push({id:"gate-"+doors.length,edge:[c.a,c.b],center:c.center,size:c.horizontal?[.2,3.2,c.width]:[c.width,3.2,.2]});
 }
 const level={format:COMPLEX_FORMAT,generator:VERSION,kind:"generated",requestedSeed,acceptedSeed,attempts:attempt+1,grid:{width:W,height:H,cell:1},rooms,edges,spawn:point(rooms[start]),exit:point(rooms[end]),enemies,supplies,solids,details,doors,equipment};
 checkGeometry(level);
 return level;
}
function checkGeometry(l){
 if(l.solids.length+l.doors.length>MAX_SOLIDS||l.enemies.length+1>16)throw Error("complex combat budget");
 const occupied=new Uint8Array(W*H);
 for(const b of l.solids.slice(2)){
  const [x,,z]=b.center,[w,,d]=b.size;
  for(let j=z-d/2;j<z+d/2;j++)for(let i=x-w/2;i<x+w/2;i++){
   const k=j*W+i;if(occupied[k])throw Error("complex solid overlap");occupied[k]=1;
  }
 }
 const key=p=>Math.floor(p[1])*W+Math.floor(p[0]),landmarks=[l.spawn,l.exit,...l.rooms.map(point),...l.enemies.map(e=>e.position),...l.supplies.map(e=>e.position)];
 const reached=new Uint8Array(W*H),q=[key(l.spawn)];if(occupied[q[0]])throw Error("complex spawn blocked");reached[q[0]]=1;
 for(let i=0;i<q.length;i++){
  const k=q[i],x=k%W,z=Math.floor(k/W);
  for(const [dx,dz] of [[-1,0],[1,0],[0,-1],[0,1]]){
   const nx=x+dx,nz=z+dz,n=nz*W+nx;
   if(nx>=0&&nx<W&&nz>=0&&nz<H&&!occupied[n]&&!reached[n]){reached[n]=1;q.push(n);}
  }
 }
 if(landmarks.some(p=>!reached[key(p)])||occupied.some((b,i)=>!b&&!reached[i]))throw Error("complex unreachable");
 if(new Set([l.spawn,l.exit,...l.enemies.map(e=>e.position),...l.supplies.map(e=>e.position)].map(key)).size!==2+l.enemies.length+l.supplies.length)throw Error("complex overlapping actors");
 // Closed gates may partition the floor; each must be on an open corridor
 // with two cells of approach clearance on both sides when opened.
 for(const d of l.doors){
  const [x,,z]=d.center,along=d.size[0]===.2;
  for(const side of [-1,1])for(const offset of [0,1,2]){
   const p=along?[x+side*offset,z]:[x,z+side*offset];
   if(!reached[key(p)])throw Error("complex gate blocked");
  }
 }
 return {openCells:q.length,solidCount:l.solids.length,doorCount:l.doors.length};
}
export function generateComplex(seed){
 seed=seedValue(seed);const errors=[];
 for(let attempt=0;attempt<4;attempt++){
  try{return {ok:true,level:freeze(candidate(seed,(seed+Math.imul(attempt,0x9e3779b9))>>>0,attempt))};}
  catch(e){errors.push(String(e.message));}
 }
 return freeze({ok:false,requestedSeed:seed,attempts:4,errors,fallback:"fixture-available-explicitly"});
}
// V2 is generated-only. Strict canonical regeneration excludes injected doors,
// placements, equipment and oversized or tampered authored maps.
export function validateComplex(level){
 if(!level||level.format!==COMPLEX_FORMAT||level.generator!==VERSION)throw Error("invalid complex identity");
 for(const [key,max] of [["rooms",12],["edges",15],["enemies",12],["supplies",2],["solids",256],["details",12],["doors",4],["equipment",20]])if(!Array.isArray(level[key])||level[key].length>max)throw Error("invalid complex bounds: "+key);
 const result=generateComplex(level.requestedSeed);
 if(!result.ok||canonical(result.level)!==canonical(level))throw Error("invalid complex descriptor");
 return checkGeometry(result.level);
}
export function complexScene(level){
 validateComplex(level);
 return {format:"fpsjs.scene.v1",name:"BlackSector Complex "+level.requestedSeed,grid:{origin:[0,0],size:[W,H],cell:1},spawn:[...level.spawn],yaw:0,relays:[],exit:[...level.exit],materials:[{id:"floor",rgb:[.19,.21,.23]},{id:"ceiling",rgb:[.13,.15,.17]},{id:"wall",rgb:[.28,.31,.34]},{id:"cover",rgb:[.36,.29,.2]}],assets:[{id:"facility",boxes:level.solids.map(b=>box([...b.center],[...b.size],b.material)),splats:[]}],instances:[{id:"sector",asset:"facility",at:[0,0,0],turn:0,scale:1}]};
}
