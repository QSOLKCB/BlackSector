// SPDX-License-Identifier: Apache-2.0
// BlackSector original donor-independent generator. FPSJS admission is pending.
const W=48,H=32,VERSION="blacksector.generator.v1";
function seedValue(seed){if(!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw new RangeError("seed must be uint32");return seed>>>0;}

function prng(seed){let state=seed>>>0;return n=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return Math.floor(state/4294967296*n);};}

function derived(seed,attempt){return attempt===0?seed:(seed+Math.imul(attempt,0x9e3779b9))>>>0;}

function freezeTree(value){if(value&&typeof value==="object"){for(const v of Object.values(value))freezeTree(v);Object.freeze(value);}return value;}

function carve(grid,x,z,w,h){for(let j=z;j<z+h;j++)for(let i=x;i<x+w;i++){if(i<1||j<1||i>=W-1||j>=H-1)throw new RangeError("carve outside boundary");grid[j*W+i]=1;}}

function point(room){return [room.cx+.5,room.cz+.5];}

function box(center,size,material){return {center,size,material};}

function solidsFrom(grid){const out=[box([W/2,-.1,H/2],[W,.2,H],"floor"),box([W/2,3.3,H/2],[W,.2,H],"ceiling")];for(let z=0;z<H;z++){for(let x=0;x<W;){if(grid[z*W+x]===1){x++;continue;}const start=x;while(x<W&&grid[z*W+x]===0)x++;out.push(box([(start+x)/2,1.6,z+.5],[x-start,3.2,1],"wall"));}}return out;}

function makeLevel(requestedSeed,acceptedSeed,attempt,fixture=false){
 const layout=prng(acceptedSeed^0x46bd49d1),encounter=prng(acceptedSeed^0xa6821533),decor=prng(acceptedSeed^0x27d4eb2f);
 const grid=new Uint8Array(W*H),rooms=[],edges=[],enemies=[],supplies=[],details=[];
 if(fixture){
  rooms.push({id:"room-0",x:16,z:10,w:16,h:12,cx:24,cz:16,role:"fixture",theme:"machine-hall"});carve(grid,16,10,16,12);
 }else{
  const themes=["machine-hall","storage","reactor"];
  for(let i=0;i<6;i++){
   const cx=8+16*(i%3),cz=8+16*Math.floor(i/3),w=7+layout(4),h=7+layout(4);
   const x=cx-Math.floor(w/2),z=cz-Math.floor(h/2);
   rooms.push({id:"room-"+i,x,z,w,h,cx,cz,role:"combat",theme:themes[decor(themes.length)]});carve(grid,x,z,w,h);
  }
  const candidates=[[0,1],[1,2],[3,4],[4,5],[0,3],[1,4],[2,5]];
  for(let i=candidates.length-1;i>0;i--){const j=layout(i+1);[candidates[i],candidates[j]]=[candidates[j],candidates[i]];}
  const parent=rooms.map((_,i)=>i);
  const root=i=>{while(parent[i]!==i)i=parent[i];return i;};
  const remaining=[];
  for(const [a,b] of candidates){const ra=root(a),rb=root(b);if(ra===rb){remaining.push([a,b]);continue;}parent[ra]=rb;edges.push([a,b]);}
  if(remaining.length&&layout(2))edges.push(remaining[layout(remaining.length)]);
  for(const [a,b] of edges){const u=rooms[a],v=rooms[b];if(u.cz===v.cz)carve(grid,Math.min(u.cx,v.cx),u.cz,Math.abs(u.cx-v.cx)+2,2);else carve(grid,u.cx,Math.min(u.cz,v.cz),2,Math.abs(u.cz-v.cz)+2);}
  const start=layout(6),dist=Array(6).fill(-1),queue=[start];dist[start]=0;
  for(let i=0;i<queue.length;i++){const a=queue[i];for(const e of edges){const b=e[0]===a?e[1]:e[1]===a?e[0]:-1;if(b>=0&&dist[b]===-1){dist[b]=dist[a]+1;queue.push(b);}}}
  const end=dist.indexOf(Math.max(...dist));rooms[start].role="entry";rooms[end].role="exit";
  const combat=rooms.filter(r=>r.role==="combat");combat[encounter(combat.length)].role="supply";
 }
 const entry=fixture?rooms[0]:rooms.find(r=>r.role==="entry"),exitRoom=fixture?rooms[0]:rooms.find(r=>r.role==="exit");
 const spawn=fixture?[18.5,19.5]:point(entry),exit=fixture?[29.5,12.5]:point(exitRoom);
 const solids=solidsFrom(grid);
 for(const room of rooms){
  details.push({room:room.id,accent:decor(4),light:[room.cx+.5,3.05,room.cz+.5]});
  if(room.role==="combat"||room.role==="fixture"){
   const x=room.x+1,z=room.z+1;
   solids.push(box([x+.5,.55,z+.5],[1,1.1,1],"cover"));
   enemies.push({id:"enemy-"+enemies.length,room:room.id,position:fixture?[26.5,14.5]:[room.cx+.5,room.cz-1.5],kind:"sentinel"});
   if(!fixture&&encounter(2))enemies.push({id:"enemy-"+enemies.length,room:room.id,position:[room.cx-1.5,room.cz+.5],kind:"sentinel"});
  }
  if(room.role==="supply"||room.role==="fixture")supplies.push({id:"supply-"+supplies.length,room:room.id,position:fixture?[20.5,13.5]:point(room),kind:"ammo"});
 }
 return {format:"blacksector.level.v1",generator:VERSION,kind:fixture?"fixture":"generated",requestedSeed,acceptedSeed,attempts:attempt+1,grid:{width:W,height:H,cell:1},rooms,edges,spawn,exit,enemies,supplies,solids,details};
}

function validateLevel(level){
 const fail=m=>{throw new Error("invalid level: "+m);};
 if(level.format!=="blacksector.level.v1"||level.generator!==VERSION||!["fixture","generated"].includes(level.kind))fail("identity");
 seedValue(level.requestedSeed);seedValue(level.acceptedSeed);
 if(!Number.isInteger(level.attempts)||level.attempts<1||level.attempts>4||derived(level.requestedSeed,level.attempts-1)!==level.acceptedSeed)fail("attempt identity");
 if(level.grid.width!==W||level.grid.height!==H||level.grid.cell!==1)fail("grid");
 const fixture=level.kind==="fixture";
 if(level.rooms.length!==(fixture?1:6)||level.solids.length>1600||level.enemies.length<1||level.enemies.length>12||level.supplies.length!==1||level.details.length!==level.rooms.length)fail("budget");
 const ids=[...level.rooms,...level.enemies,...level.supplies].map(x=>x.id);
 if(ids.some(id=>typeof id!=="string"||!(/^[a-z][a-z0-9-]{0,39}$/).test(id))||new Set(ids).size!==ids.length)fail("ids");
 const reserved=new Set();for(const r of level.rooms){
  if(![r.x,r.z,r.w,r.h,r.cx,r.cz].every(Number.isInteger)||r.x<1||r.z<1||r.w<5||r.h<5||r.x+r.w>=W||r.z+r.h>=H||r.cx<r.x||r.cx>=r.x+r.w||r.cz<r.z||r.cz>=r.z+r.h)fail("room bounds");
  for(let z=r.z;z<r.z+r.h;z++)for(let x=r.x;x<r.x+r.w;x++){const k=z*W+x;if(reserved.has(k))fail("overlap rooms");reserved.add(k);}
 }
 if(fixture){if(level.rooms[0].role!=="fixture"||level.edges.length)fail("fixture roles");}else{
  for(const [role,n] of [["entry",1],["exit",1],["combat",3],["supply",1]])if(level.rooms.filter(r=>r.role===role).length!==n)fail("room roles");
  if(level.edges.length<5||level.edges.length>6)fail("edge count");
  const seen=new Set();for(const e of level.edges){if(e.length!==2||!e.every(i=>Number.isInteger(i)&&i>=0&&i<6)||e[0]===e[1])fail("edge");const a=level.rooms[e[0]],b=level.rooms[e[1]];if(Math.abs(a.cx-b.cx)+Math.abs(a.cz-b.cz)!==16)fail("nonadjacent edge");const key=[...e].sort((a,b)=>a-b).join("-");if(seen.has(key))fail("duplicate edge");seen.add(key);}
  const connected=new Set([0]);for(let i=0;i<6;i++)for(const [a,b] of level.edges){if(connected.has(a))connected.add(b);if(connected.has(b))connected.add(a);}if(connected.size!==6)fail("graph disconnected");
 }
 // Reconstruct blocking occupancy from actual grid-aligned 3D solids, not the room graph.
 const occupied=new Uint8Array(W*H);
 const surfaces={floor:0,ceiling:0};
 for(const b of level.solids){
  if(!Array.isArray(b.center)||!Array.isArray(b.size)||b.center.length!==3||b.size.length!==3||!b.center.every(Number.isFinite)||!b.size.every(v=>Number.isFinite(v)&&v>0))fail("nonfinite box");
  if(b.material==="floor"||b.material==="ceiling"){const y=b.material==="floor"?-.1:3.3;if(JSON.stringify(b.center)!==JSON.stringify([W/2,y,H/2])||JSON.stringify(b.size)!==JSON.stringify([W,.2,H]))fail("surface");surfaces[b.material]++;continue;}
  if(!["wall","cover"].includes(b.material))fail("material");
  const [cx,cy,cz]=b.center,[w,h,d]=b.size;
  if(cy!==h/2||h!==(b.material==="wall"?3.2:1.1))fail("blocking height");
  const x0=cx-w/2,x1=cx+w/2,z0=cz-d/2,z1=cz+d/2;
  if(![x0,x1,z0,z1].every(Number.isInteger)||x0<0||z0<0||x1>W||z1>H)fail("box grid bounds");
  for(let z=z0;z<z1;z++)for(let x=x0;x<x1;x++){const k=z*W+x;if(occupied[k])fail("overlapping blockers");occupied[k]=1;}
 }
 if(surfaces.floor!==1||surfaces.ceiling!==1)fail("floor or ceiling");
 for(let z=0;z<H;z++)for(let x=0;x<W;x++)if((x===0||z===0||x===W-1||z===H-1)&&!occupied[z*W+x])fail("open boundary");
 const positionKey=p=>{if(!Array.isArray(p)||p.length!==2||!p.every(v=>Number.isFinite(v)&&Number.isInteger(v-.5)))fail("position grid");const x=Math.floor(p[0]),z=Math.floor(p[1]);if(x<0||x>=W||z<0||z>=H||occupied[z*W+x])fail("position blocked");return z*W+x;};
 const contains=(room,p)=>p[0]>=room.x&&p[0]<room.x+room.w&&p[1]>=room.z&&p[1]<room.z+room.h;
 const start=positionKey(level.spawn),end=positionKey(level.exit),positions=new Set([start]);if(start===end)fail("spawn equals exit");positions.add(end);
 const startRoom=level.rooms.find(r=>r.role===(fixture?"fixture":"entry")),endRoom=level.rooms.find(r=>r.role===(fixture?"fixture":"exit"));
 if(!contains(startRoom,level.spawn)||!contains(endRoom,level.exit))fail("entry or exit placement");
 for(const a of [...level.enemies,...level.supplies]){
  const k=positionKey(a.position),room=level.rooms.find(r=>r.id===a.room);
  if(!room||!contains(room,a.position)||positions.has(k))fail("overlapping or misplaced actor");
  const valid=level.enemies.includes(a)?(a.kind==="sentinel"&&["combat","fixture"].includes(room.role)):(a.kind==="ammo"&&["supply","fixture"].includes(room.role));
  if(!valid)fail("actor role");positions.add(k);
 }
 for(const r of level.rooms)if(["combat","fixture"].includes(r.role)&&!level.enemies.some(a=>a.room===r.id))fail("missing enemy");
 // For 0.6m wide footprint, centre-to-centre cardinal movement has 0.2m
 // margin to every grid-aligned blocking cell outside the two open cells.
 const reached=new Uint8Array(W*H),queue=[start];reached[start]=1;
 for(let i=0;i<queue.length;i++){const k=queue[i],x=k%W,z=Math.floor(k/W);for(const [nx,nz] of [[x-1,z],[x+1,z],[x,z-1],[x,z+1]]){if(nx<0||nx>=W||nz<0||nz>=H)continue;const n=nz*W+nx;if(!occupied[n]&&!reached[n]){reached[n]=1;queue.push(n);}}}
 for(const k of positions)if(!reached[k])fail("unreachable landmark");
 for(const r of level.rooms)if(!reached[positionKey(point(r))])fail("unreachable room");
 // Every open tile is reachable: no hidden isolated pockets.
 for(let i=0;i<occupied.length;i++)if(!occupied[i]&&!reached[i])fail("isolated free space");
 return {openCells:queue.length,solidCount:level.solids.length};
}

function generateLevel(seed){seed=seedValue(seed);const errors=[];for(let attempt=0;attempt<4;attempt++){const candidate=makeLevel(seed,derived(seed,attempt),attempt);try{validateLevel(candidate);return {ok:true,level:freezeTree(candidate)};}catch(e){errors.push(String(e.message));}}return freezeTree({ok:false,requestedSeed:seed,attempts:4,errors,fallback:"fixture-available-explicitly"});}

function fixedFixture(){const level=makeLevel(0,0,0,true);validateLevel(level);return freezeTree(level);}

function sceneDescriptor(level){
 validateLevel(level);
 return freezeTree({format:"fpsjs.scene.v1",name:level.kind==="fixture"?"BlackSector training room":"BlackSector "+level.requestedSeed,grid:{origin:[0,0],size:[W,H],cell:1},spawn:[...level.spawn],yaw:0,relays:[],exit:[...level.exit],materials:[{id:"floor",rgb:[.19,.21,.23]},{id:"ceiling",rgb:[.13,.15,.17]},{id:"wall",rgb:[.28,.31,.34]},{id:"cover",rgb:[.36,.29,.2]}],assets:[{id:"facility",boxes:level.solids.map(b=>box([...b.center],[...b.size],b.material)),splats:[]}],instances:[{id:"sector",asset:"facility",at:[0,0,0],turn:0,scale:1}]});
}

function canonical(value){if(Array.isArray(value))return "["+value.map(canonical).join(",")+"]";if(value!==null&&typeof value==="object")return "{"+Object.keys(value).sort().map(k=>JSON.stringify(k)+":"+canonical(value[k])).join(",")+"}";return JSON.stringify(value);}

export {generateLevel,fixedFixture,validateLevel,sceneDescriptor,canonical};
