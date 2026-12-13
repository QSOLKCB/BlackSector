// SPDX-License-Identifier: Apache-2.0
// Deep Shift. One planar FPSJS world per stop, built from a deck-specific outline.
export const SHIFT_FORMAT = "blacksector.shift.v1";
const VERSION = "blacksector.shift-generator.v1";
const PITCH = 16;

// E is the airlock, X the lift, T an objective, G a dedicated guardian position.
// A dot is solid rock. Only orthogonal neighbours can share a passage.
const plans = [
  {rows:["XCT", "CCC", ".E."], population:5},
  {rows:["TC.", "CCX", ".CT", ".E."], population:7},
  {rows:[".CX.", "CTCC", "CC.E"], population:9},
  {rows:["GCC.", "CXGE", "GCC."], population:10},
  {rows:["X.CT", "GCCC", "TCCE"], population:12}
];

// Each expanded floor fits the same 64x64 floor and 16-actor limit.
// All rooms except the airlock and the guarded final lift have a bypass.
const expandedPlans = [
  {rows:["XCCT","CCCC","CCCE"], population:9},
  {rows:["TC..","CCCX","CCCC",".TCE"], population:10},
  {rows:["CCC.","CTCC","CCCC",".CXE"], population:11},
  {rows:["GCC.","CCCG","CXCC","GCCE"], population:13},
  {rows:["XCTC","GCCC","CCCT","CCCE"], population:15}
];

function mix(x){
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  return (x ^ (x >>> 16)) >>> 0;
}

function stream(seed){
  return n => Math.floor(mix(seed = (seed + 0x9e3779b9) >>> 0) / 4294967296 * n);
}

function shuffle(items, random){
  for(let i = items.length - 1; i > 0; i--){
    const j = random(i + 1);
    [items[i],items[j]] = [items[j],items[i]];
  }
  return items;
}

function freeze(value){
  if(value && typeof value === "object"){
    for(const child of Object.values(value)) freeze(child);
    Object.freeze(value);
  }
  return value;
}

const point = r => [r.cx + .5, r.cz + .5];
const box = (center,size,material) => ({center,size,material});

// Remove each interior room in turn. The rest must still be reachable,
// so even a blocked junction cannot cut a whole wing off from the lift.
function hasBypasses(edges, core, removed){
  const adjacent=Array.from({length:16},()=>[]);
  for(const edge of edges){
    if(edge===removed)continue;
    const [a,b]=edge;
    adjacent[a].push(b);
    adjacent[b].push(a);
  }
  for(const closed of core){
    const seen=new Set([closed,core[0]===closed?core[1]:core[0]]);
    for(const i of seen)if(i!==closed)for(const neighbour of adjacent[i])seen.add(neighbour);
    if(core.some(i=>!seen.has(i)))return false;
  }
  return true;
}

// Keep the airlock as a safe spur, and preserve every approach into
// the Smelter defence chamber. Only the Warden's hall leads to the last lift.
function links(rooms, entry, first, hub, random, expanded, lastLift, warden){
  const edges = [[entry,first]];
  for(let i = 0; i < rooms.length; i++){
    for(let j = i+1; j < rooms.length; j++){
      if(i === entry || j === entry) continue;
      const a = rooms[i], b = rooms[j];
      if((i===lastLift || j===lastLift) && i!==warden && j!==warden) continue;
      if(Math.abs(a.cx-b.cx) + Math.abs(a.cz-b.cz) === PITCH) edges.push([i,j]);
    }
  }
  const core=expanded?rooms.map((_,i)=>i).filter(i=>i!==entry&&i!==lastLift):null;
  const min = rooms.length + (expanded?2:0);
  if(expanded&&(edges.length<min||!hasBypasses(edges,core)))throw Error("invalid expanded connections");
  const target = min + random(edges.length - min);
  for(const edge of shuffle(edges.slice(1),random)){
    if(edges.length <= target) break;
    if(edge.includes(hub)) continue;
    if(expanded){
      if(!edge.includes(lastLift)&&hasBypasses(edges,core,edge))edges.splice(edges.indexOf(edge),1);
      continue;
    }
    const seen = new Set([entry]);
    for(const i of seen){
      for(const e of edges){
        if(e !== edge && e.includes(i)) seen.add(e[0] === i ? e[1] : e[0]);
      }
    }
    if(seen.size === rooms.length) edges.splice(edges.indexOf(edge),1);
  }
  return edges;
}

// Convert the complement of the carved space into maximal equal-span strips.
// Handles the irregular outline without spending one combat solid per tile.
function shell(cells, width, height){
  const solids = [
    box([width/2,-.1,height/2],[width,.2,height],"floor"),
    box([width/2,3.3,height/2],[width,.2,height],"ceiling")
  ];
  let previous = new Map();
  for(let z = 0; z < height; z++){
    const next = new Map();
    for(let x = 0; x < width;){
      if(cells[z*width+x]){ x++; continue; }
      const start = x;
      while(x < width && !cells[z*width+x]) x++;
      const key = start * (width+1) + x;
      let wall = previous.get(key);
      if(wall){
        wall.center[2] += .5;
        wall.size[2]++;
      }else{
        wall = box([(start+x)/2,1.6,z+.5],[x-start,3.2,1],"wall");
        solids.push(wall);
      }
      next.set(key,wall);
    }
    previous = next;
  }
  return solids;
}

function build(requestedSeed, deck, attempt, expanded){
  const acceptedSeed = mix(requestedSeed + Math.imul(1 + deck*4 + attempt,0x9e3779b9));
  const layout = stream(acceptedSeed ^ 0x641faa59);
  const encounter = stream(acceptedSeed ^ 0x97b1af6b);
  const decor = stream(acceptedSeed ^ 0xf06846d3);
  const {rows,population} = (expanded?expandedPlans:plans)[deck];
  const columns = rows[0].length;
  const flipX = layout(2), flipZ = layout(2), transpose = layout(2);
  const width = (transpose ? rows.length : columns) * PITCH;
  const height = (transpose ? columns : rows.length) * PITCH;
  const cells = new Uint8Array(width * height);
  const rooms = [], symbols = [], details = [];
  const themes = ["machine-hall","storage","reactor"];
  let destination;
  for(let z = 0; z < rows.length; z++) for(let x = 0; x < columns; x++){
    const symbol = rows[z][x];
    if(symbol === ".") continue;
    const u = (flipX ? columns-1-x : x) * PITCH + 8;
    const v = (flipZ ? rows.length-1-z : z) * PITCH + 8;
    // A single protected airlock exit points north, or west in the vault.
    const before = deck === 3 ? rows[z][x+1] === "E" : rows[z+1]?.[x] === "E";
    if(before) destination = rooms.length;
    const role = symbol === "E" ? "entry" : symbol === "X" ? "exit" : "combat";
    const span = () => symbol === "E" ? 11 : before ? 9 : symbol === "T" ? 13 : 9+layout(3)*2;
    const cx = transpose ? v : u, cz = transpose ? u : v;
    const w = span(), h = span(), id = "room-"+rooms.length;
    const room = {id,cx,cz,x:cx-(w-1)/2,z:cz-(h-1)/2,w,h,role,theme:themes[decor(3)]};
    rooms.push(room);
    symbols.push(symbol);
    details.push({room:id,accent:decor(4),light:[cx+.5,3.05,cz+.5]});
    for(let j = room.z; j < room.z+h; j++) cells.fill(1,j*width+room.x,j*width+room.x+w);
  }
  const entry = symbols.indexOf("E");
  const lastLift = expanded && deck===4 ? symbols.indexOf("X") : -1;
  const edges = links(rooms,entry,destination,deck === 2 ? symbols.indexOf("T") : -1,layout,expanded,lastLift,symbols.indexOf("G"));
  let spawn, facing;
  for(const [a,b] of edges){
    const origin = rooms[a], other = rooms[b];
    const dx = Math.sign(other.cx-origin.cx), dz = Math.sign(other.cz-origin.cz);
    const local = (f,s) => [origin.cx+dx*f-dz*s, origin.cz+dz*f+dx*s];
    const channel = (lo,hi,left,right) => {
      for(let f = lo; f <= hi; f++) for(let s = left; s <= right; s++){
        const [x,z] = local(f,s);
        cells[z*width+x] = 1;
      }
    };
    if(a === entry){
      // Opposite openings in a transverse gallery break every sight line
      // from the safe insertion room. Leave a full 3m mouth on each side.
      const side = layout(2) ? 1 : -1;
      channel(6,7,3*side-1,3*side+1);
      channel(8,9,-4,4);
      channel(10,11,-3*side-1,-3*side+1);
      spawn = local(-3,-2*side).map(n => n+.5);
      facing = local(7,3*side).map(n => n+.5);
    }else{
      const offset = layout(3)-1, span = 2 + layout(3);
      const left = offset - Math.floor(span/2);
      channel(0,PITCH,left,left+span-1);
    }
  }
  const solids = shell(cells,width,height);
  const equipment = [], nodes = [], supplies = [], enemies = [];
  const candidates = shuffle(rooms.filter((r,i) => symbols[i] === "C" && i !== destination),encounter);
  candidates[0].role = "supply";
  supplies.push({id:"supply-0",room:candidates[0].id,position:point(candidates[0]),kind:"ammo"});
  supplies.push({id:"supply-1",room:candidates[1].id,position:point(candidates[1]),kind:"health"});
  if(expanded){
    for(const i of [2,3]){
      const r=candidates[i];
      supplies.push({id:"supply-"+i,room:r.id,position:point(r),kind:i===2?"ammo":"health"});
    }
  }
  for(const [i,r] of rooms.entries()){
    if(symbols[i] === "T") nodes.push({id:"node-"+nodes.length,room:r.id,position:point(r)});
    if(i === entry) continue;
    // Leave a central cross free for encounters and objective interaction.
    // Crates, paired piers and long banks all use their true solid extents.
    let pattern = r.role === "exit" ? 0 : symbols[i] === "T" ? 2 : layout(3);
    if(symbols[i] === "G" && pattern === 0) pattern = 1;
    const mirror = layout(2) ? 1 : -1;
    for(const side of [-1,1]){
      const x = r.cx+.5 + 3*side;
      const z = r.cz+.5 + 3*side*mirror;
      const place = (centerX,centerZ,w,h,d,kind) => {
        equipment.push({solidIndex:solids.length,room:r.id,kind});
        solids.push(box([centerX,h/2,centerZ],[w,h,d],"cover"));
      };
      if(pattern === 1){
        place(x,r.cz+.5,1,side < 0 ? 3.2 : 1.1,3,side < 0 ? "machine" : "console");
      }else{
        // The Smelter's entire 3m uplink circle must fit between the piers.
        const offset = deck === 2 && symbols[i] === "T" ? .5 : -.5;
        place(x+offset*side,z,2,pattern === 2 ? 3.2 : 1.1,1,pattern === 2 ? "machine" : "cargo");
        if(pattern === 2) place(x,r.cz+.5 - 3*side*mirror,1,1.1,1,"console");
      }
    }
  }
  // Guarantee one machine in each combat room. Reinforcements occupy a
  // different slot. Marked targets use distinct chambers, including the
  // last guardian on the only approach to the Black Core lift.
  const sentries = rooms.filter((r,i) => symbols[i] === "G");
  const patrol = shuffle(rooms.filter(r => r.role === "combat" && !sentries.includes(r)),encounter);
  const extra = shuffle([...patrol,...sentries],encounter);
  const occupied = new Set();
  for(let i = 0; i < population; i++){
    const r = (i%3 === 0 && sentries.shift()) || patrol.shift() || extra.shift();
    const sign = occupied.has(r) ? 1 : -1;
    occupied.add(r);
    const position = [r.cx+.5+sign*2,r.cz+.5+encounter(3)-1];
    enemies.push({id:"enemy-"+i,room:r.id,position,kind:"sentinel"});
  }
  const level = {
    format:SHIFT_FORMAT, generator:expanded?"blacksector.shift-generator.v2":VERSION,
    ...(expanded?{routeSize:"expanded"}:{}),kind:"shift", requestedSeed, acceptedSeed,
    deck, attempts:attempt+1, grid:{width,height,cell:1}, rooms, edges,
    spawn, facing, exit:point(rooms[symbols.indexOf("X")]),
    nodes, enemies, supplies, solids, details, equipment
  };
  check(level);
  return level;
}

// Check the physical tiles independently of room connectivity. Every open
// tile has a clear cardinal path for a 0.6m-wide standing footprint.
function check(level){
  const {grid:{width,height},spawn,exit,facing,rooms,solids,enemies,supplies,nodes} = level;
  if(solids.length > 256 || enemies.length + 1 > 16) throw Error("shift combat budget");
  const tiles = new Uint8Array(width*height);
  for(const solid of solids.slice(2)){
    const [x,,z] = solid.center, [w,,h] = solid.size;
    for(let j = z-h/2; j < z+h/2; j++) for(let i = x-w/2; i < x+w/2; i++){
      const k = j*width+i;
      if(tiles[k] !== 0) throw Error("shift overlapping solid");
      tiles[k] = 1;
    }
  }
  const key = ([x,z]) => Math.floor(z)*width + Math.floor(x);
  const actors = [spawn,exit,...[...enemies,...supplies,...nodes].map(item => item.position)];
  if(new Set(actors.map(key)).size !== actors.length) throw Error("shift overlapping positions");
  const queue = [key(spawn)];
  if(tiles[queue[0]] !== 0) throw Error("shift blocked spawn");
  tiles[queue[0]] = 2;
  for(let i = 0; i < queue.length; i++){
    const k = queue[i];
    if(k < width || k >= width*(height-1) || k%width === 0 || k%width === width-1) throw Error("shift open perimeter");
    for(const next of [k-1,k+1,k-width,k+width]){
      if(!tiles[next]){
        tiles[next] = 2;
        queue.push(next);
      }
    }
  }
  if(tiles.includes(0) || [...actors,facing,...rooms.map(point)].some(p => tiles[key(p)] !== 2)) throw Error("shift inaccessible landmark");
}

export function generateShift(seed,deck,routeSize="standard"){
  if(!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) throw RangeError("seed must be uint32");
  if(!Number.isInteger(deck) || deck < 0 || deck >= plans.length) throw RangeError("invalid shift deck");
  if(routeSize!=="standard"&&routeSize!=="expanded")throw RangeError("invalid route size");
  const errors = [];
  for(let attempt = 0; attempt < 4; attempt++){
    try{
      return {ok:true,level:freeze(build(seed >>> 0,deck,attempt,routeSize==="expanded"))};
    }catch(error){
      errors.push(String(error.message));
    }
  }
  return freeze({ok:false,requestedSeed:seed,deck,attempts:4,errors,fallback:"fixture-available-explicitly"});
}

// Compare against the bounded generated shape, never recurse on untrusted
// extra data or invoke getters, toJSON, or custom array methods.
function matches(expected,value){
  if(typeof expected !== "object") return expected === value;
  if(!value || typeof value !== "object" || Array.isArray(expected) !== Array.isArray(value) ||
     Object.getPrototypeOf(value) !== Object.getPrototypeOf(expected)) return false;
  const keys = Reflect.ownKeys(expected);
  if(keys.length !== Reflect.ownKeys(value).length) return false;
  return keys.every(key => {
    const field = Object.getOwnPropertyDescriptor(value,key);
    return field && field.enumerable === (key !== "length") && matches(expected[key],field.value);
  });
}

export function shiftScene(level){
  const result = generateShift(Object.getOwnPropertyDescriptor(level,"requestedSeed")?.value,
    Object.getOwnPropertyDescriptor(level,"deck")?.value,
    Object.getOwnPropertyDescriptor(level,"routeSize")?.value);
  if(!result.ok || !matches(result.level,level)) throw Error("invalid shift descriptor");
  const {deck,requestedSeed,grid,spawn,exit,solids,nodes} = result.level;
  return {
    format:"fpsjs.scene.v1",name:"Deep Shift "+requestedSeed+" deck "+(deck+1),
    grid:{origin:[0,0],size:[grid.width,grid.height],cell:1},
    spawn,yaw:0,relays:nodes.map(n => n.position),exit,
    materials:[
      {id:"floor",rgb:[.19,.21,.23]}, {id:"ceiling",rgb:[.13,.15,.17]},
      {id:"wall",rgb:[.28,.31,.34]}, {id:"cover",rgb:[.36,.29,.2]}
    ],
    assets:[{id:"facility",boxes:solids,splats:[]}],
    instances:[{id:"sector",asset:"facility",at:[0,0,0],turn:0,scale:1}]
  };
}
