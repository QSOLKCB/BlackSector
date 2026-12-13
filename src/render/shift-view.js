// SPDX-License-Identifier: Apache-2.0
// Original BlackSector environments. All dimensions below are presentation
// offsets from the admitted floor, equipment, walls or the overhead band.
import * as T from "../../vendor/three/build/three.module.min.js";
import {DECKS} from "../game/shift.js";
import {industrialPlan,FAMILIES} from "./industrial-data.js";
import {surfacePatchGeometry} from "./industrial-view.js";
import {materialMaps} from "./materials.js";

const palettes=[
 {paint:"#df7522",glow:"#ff9531",fill:"#9bddff",fog:"#2c2826",sky:"#abbad4"},
 {paint:"#4e9cb2",glow:"#30ceff",fill:"#c5f2ff",fog:"#254352",sky:"#b1dbff"},
 {paint:"#bb4621",glow:"#ff4d09",fill:"#ffca6c",fog:"#47231c",sky:"#e6ae8c"},
 {paint:"#8267be",glow:"#b57cff",fill:"#86e5ff",fog:"#2c294d",sky:"#d2c7ff"},
 {paint:"#ab2438",glow:"#ff233d",fill:"#34ffd3",fog:"#271c2a",sky:"#80bfd5"}
];
const steel="#66737c",shell="#303e4b",iron="#161f28",half=Math.PI/2;

// Scan the four room boundaries against wall occupancy. The local X axis
// goes to the viewer's right, local Z points from the wall into the room.
function wallGrid(level){
 const walls=new Uint8Array(level.grid.width*level.grid.height),stride=level.grid.width;
 for(const b of level.solids)if(b.material==="wall"){
  const [cx,,cz]=b.center,[w,,h]=b.size;
  for(let z=cz-h/2;z<cz+h/2;z++)walls.fill(1,z*stride+cx-w/2,z*stride+cx+w/2);
 }
 return walls;
}
export function shiftSpans(level,walls=wallGrid(level)){
 const spans=[],stride=level.grid.width;
 for(const [index,{id,x,z,w,h,cx,cz}] of level.rooms.entries()){
  for(const [x0,z0,n,dx,dz] of [[x,z,w,0,1],[x+w,z+h,w,0,-1],[x,z+h,h,1,0],[x+w,z,h,-1,0]]){
   const blocked=i=>walls[Math.floor(z0-dx*(i+.5)-dz*.5)*stride+Math.floor(x0+dz*(i+.5)-dx*.5)];
   for(let i=0;i<n;){
    const start=i,wall=blocked(i++);
    while(i<n&&blocked(i)===wall)i++;
    const mid=(start+i)/2;
    const span={id,index,x:x0+dz*mid,z:z0-dx*mid,length:i-start,dx,dz,wall:!!wall};
    if(!wall){
     // Look up the actual adjacent room for the outgoing sign. Inward signs
     // identify this room, so both ends of a hall agree on the destination.
     for(const [a,b] of level.edges)if(a===index||b===index){
      const to=a===index?b:a,r=level.rooms[to];
      if(Math.sign(cx-r.cx)===dx&&Math.sign(cz-r.cz)===dz)span.to=to;
     }
     if(span.to===undefined)throw Error("unconnected deck doorway");
    }
    spans.push(span);
   }
  }
 }
 return spans;
}

// One atlas for all door headers, bay numbers and grilles in the sector.
function signs(view,theme,level,rooms){
 const c=document.createElement("canvas");c.width=2048;c.height=1024;
 const ctx=c.getContext("2d");if(!ctx)throw Error("deck signage unavailable");
 const paint=(i,background,draw)=>{
  ctx.save();ctx.translate((i%4)*512,Math.floor(i/4)*128);
  ctx.beginPath();ctx.rect(0,0,512,128);ctx.clip();
  ctx.fillStyle=background;ctx.fillRect(0,0,512,128);draw();ctx.restore();
 };
 function text(label,x,y,font,color,width){
  ctx.fillStyle=color;ctx.font=font;ctx.textBaseline="middle";ctx.fillText(label,x,y,width);
 }
 const header=(number,title)=>{
  ctx.fillStyle=theme.paint;ctx.fillRect(0,0,126,128);
  text(number,10,68,"900 100px sans-serif","#fff",108);
  text(title,146,58,"900 50px sans-serif","#e8f0f5",342);
  ctx.fillStyle=theme.glow;ctx.fillRect(149,98,219,6);
  for(let j=0;j<8;j++)ctx.fillRect(391+j*13,98,7,6);
 };
 paint(0,"#101920",()=>header("0"+(level.deck+1),DECKS[level.deck].name.toUpperCase()));
 for(const [i,r] of rooms.entries()){
  const title=r.role==="entry"?"ACCESS":r.role==="exit"?"LIFT":level.nodes.some(n=>n.room===r.id)?["KEY","PUMP","UPLINK","","RELAY"][level.deck]:level.supplies.some(n=>n.room===r.id)?"SUPPLIES":FAMILIES[r.family].label;
  paint(i+1,"#101920",()=>header(r.number,title));
 }
 paint(16,"#0c131a",()=>{
  for(let i=0;i<8;i++){
   ctx.fillStyle="#363f49";ctx.fillRect(6,6+15*i,500,7);
   ctx.fillStyle="#606e79";ctx.fillRect(6,5+15*i,500,2);
  }
  for(let j=1;j<4;j++){ctx.fillStyle="#19232e";ctx.fillRect(128*j-4,0,8,128);}
 });
 paint(17,"#101820",()=>{
  ctx.transform(1,0,-.36,1,0,0);ctx.fillStyle=theme.paint;
  for(let i=0;i<9;i++)ctx.fillRect(64*i,0,32,128);
 });
 // A diagram of the admitted room graph, showing stations and the lift.
 paint(18,"#0b191e",()=>{
  const px=r=>325+2.6*r.cx,pz=r=>8+1.72*r.cz;
  ctx.fillStyle="#183039";
  for(let x=0;x<512;x+=13)for(let y=0;y<128;y+=13)ctx.fillRect(x,y,2,2);
  text("DEEP SHIFT",17,27,"bold 22px monospace",theme.glow,260);
  text(DECKS[level.deck].name.toUpperCase(),16,65,"900 39px sans-serif","#d2f4ff",285);
  text(DECKS[level.deck].task.toUpperCase(),17,102,"bold 15px monospace","#84a5b6",285);
  ctx.strokeStyle="#608091";ctx.lineWidth=3;
  for(const [a,b] of level.edges){
   ctx.beginPath();ctx.moveTo(px(rooms[a]),pz(rooms[a]));ctx.lineTo(px(rooms[b]),pz(rooms[b]));ctx.stroke();
  }
  for(const r of rooms){
   ctx.fillStyle=r.role==="entry"?"#fff":r.role==="exit"?"#48ffc9":level.nodes.some(n=>n.room===r.id)?"#ffb333":"#537181";
   ctx.fillRect(px(r)-11,pz(r)-7,22,14);
  }
 });
 for(const side of [-1,1])paint(19+(side+1)/2,"#0c1219",()=>{
  ctx.translate(256,64);ctx.scale(side,1);
  for(let i=-2;i<=2;i++){
   ctx.strokeStyle=theme.glow;ctx.lineWidth=26;ctx.beginPath();
   ctx.moveTo(94*i-23,-48);ctx.lineTo(94*i+18,0);ctx.lineTo(94*i-23,48);ctx.stroke();
  }
 });
 paint(21,"#141c23",()=>{
  for(let i=0;i<3;i++){
   for(let j=0;j<8;j++){
    ctx.fillStyle="#344652";ctx.fillRect(i*169+7,j*15+5,160,11);
    ctx.fillStyle="#090e14";ctx.fillRect(i*169+11,j*15+7,112,7);
    ctx.fillStyle=(i+j)%3?theme.glow:theme.fill;ctx.fillRect(i*169+129,j*15+8,14,5);
   }
  }
 });
 const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;
 texture.anisotropy=Math.min(4,view.renderer.capabilities.getMaxAnisotropy());view.textures.add(texture);
 const vertices=[],uv=[],indices=[];
 return {
  add(slot,span,x,y,z,w,h){
   const a=vertices.length/3,u=(slot%4)*512,v=Math.floor(slot/4)*128;
   for(const [s,t] of [[0,0],[1,0],[1,1],[0,1]]){
    const q=x+(s-.5)*w;
    vertices.push(span.x+span.dz*q+span.dx*z,y+(t-.5)*h,span.z-span.dx*q+span.dz*z);
    uv.push((u+2+508*s)/c.width,1-(v+2+124*(1-t))/c.height);
   }
   indices.push(a,a+1,a+2,a+2,a+3,a);
  },
  get count(){return indices.length/6;},
  finish(){
   const geometry=new T.BufferGeometry();view.geos.add(geometry);
   geometry.setAttribute("position",new T.Float32BufferAttribute(vertices,3));
   geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));geometry.setIndex(indices);
   const m=new T.MeshBasicMaterial({map:texture});view.mats.add(m);
   view.scene.add(new T.Mesh(geometry,m));
  }
 };
}

// Repeated kit parts cost one draw per material/shape, including the
// frames, ceiling runs, columns and light strips across all rooms.
function kit(view,make){
 const machined=make("#ffffff",.57,.43);
 const lit=new T.MeshBasicMaterial({color:new T.Color(3.5,3.5,3.5)});view.mats.add(lit);
 const batches=new Map(),pivot=new T.Object3D(),instances=[];
 function part(kind,x,y,z,w,h,d,color,yaw=0,roll=0){
  pivot.position.set(x,y,z);pivot.scale.set(w,h,d);pivot.rotation.set(0,yaw,roll,"YXZ");pivot.updateMatrix();
  if(!batches.has(kind))batches.set(kind,[]);
  batches.get(kind).push([pivot.matrix.clone(),color]);
 }
 return {part,instances,finish(){
  for(const [kind,items] of batches){
   const geo=kind==="pipe"?new T.CylinderGeometry(.5,.5,1,12):new T.BoxGeometry();
   view.geos.add(geo);
   const mesh=new T.InstancedMesh(geo,kind==="light"?lit:machined,items.length);
   instances.push(mesh);
   for(const [i,[matrix,color]] of items.entries()){mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,new T.Color(color));}
   mesh.receiveShadow=kind!=="light";view.scene.add(mesh);
  }
 }};
}

// A shared world-space contact mask anchors each static solid to the floor.
// Restrict evaluation to a metre-wide strip around its footprint.
export function contactMask(level){
 const scale=8,width=level.grid.width*scale,height=level.grid.height*scale;
 const data=new Uint8Array(width*height).fill(255);
 for(const b of level.solids){
  if(b.material!=="wall"&&b.material!=="cover")continue;
  const [cx,,cz]=b.center,[w,,h]=b.size;
  const x0=(cx-w/2)*scale,x1=(cx+w/2)*scale,z0=(cz-h/2)*scale,z1=(cz+h/2)*scale;
  for(let j=Math.max(0,z0-scale);j<Math.min(height,z1+scale);j++){
   const dz=Math.max(z0-j-.5,j+.5-z1,0);
   for(let i=Math.max(0,x0-scale);i<Math.min(width,x1+scale);i++){
    if(!dz&&i>=x0&&i<x1)continue;
    const dx=Math.max(x0-i-.5,i+.5-x1,0);
    const value=255-230*Math.max(0,1-Math.sqrt(dx*dx+dz*dz)/scale)**2;
    data[j*width+i]=Math.min(data[j*width+i],value);
   }
  }
 }
 const t=new T.DataTexture(data,width,height,T.RedFormat);
 t.channel=1;t.magFilter=t.minFilter=T.LinearFilter;t.needsUpdate=true;
 return t;
}

// Extend the kick plates and recessed light runs along the true hall edges,
// including the staggered entry. A corner is always fully open to the eye.
function hallTrim(level,part,theme,walls){
 const {width}=level.grid,cells=walls.slice();
 for(const r of level.rooms)for(let z=r.z;z<r.z+r.h;z++)cells.fill(2,z*width+r.x,z*width+r.x+r.w);
 for(let i=0;i<cells.length;i++)if(cells[i]===0){
  const x=i%width+.5,z=Math.floor(i/width)+.5;
  for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
   if(cells[i+dx+dz*width]!==1)continue;
   const yaw=Math.atan2(dx,dz);
   part("box",x+dx*.46,.14,z+dz*.46,1,.28,.08,iron,yaw);
   part("light",x+dx*.415,.21,z+dz*.415,.94,.033,.025,theme.glow,yaw);
   part("box",x+dx*.4,2.97,z+dz*.4,1,.4,.2,shell,yaw);
   part("light",x+dx*.39,2.756,z+dz*.39,.91,.025,.055,theme.fill,yaw);
  }
 }
}

// Frustum culling for the actors remains Three.js's job. All moving contact
// shadows fit in one transparent draw, even on decks with twelve machines.
function machineContacts(view,level){
 const size=32,rgba=new Uint8Array(size*size*4).fill(255);
 for(let j=0;j<size;j++)for(let i=0;i<size;i++){
  const distance=Math.hypot(i+.5-size/2,j+.5-size/2)/(size/2);
  rgba[(j*size+i)*4+3]=210*(1-T.MathUtils.smoothstep(distance,.1,1));
 }
 const texture=new T.DataTexture(rgba,size,size);
 texture.magFilter=texture.minFilter=T.LinearFilter;texture.needsUpdate=true;view.textures.add(texture);
 const material=new T.MeshBasicMaterial({color:0x000000,map:texture,transparent:true,depthWrite:false});
 const geometry=new T.PlaneGeometry(1.16,1.16).rotateX(-Math.PI/2);
 view.geos.add(geometry);view.mats.add(material);
 const mesh=new T.InstancedMesh(geometry,material,level.enemies.length);
 mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);view.scene.add(mesh);
 const matrix=new T.Matrix4();
 return {update(enemies){
  mesh.count=0;
  for(const enemy of enemies)if(enemy.health>0){
   const [x,,z]=enemy.position;
   mesh.setMatrixAt(mesh.count++,matrix.makeTranslation(x,.015,z));
  }
  mesh.instanceMatrix.needsUpdate=true;
 },dispose(){mesh.dispose();}};
}

export function installShift(view,level,make){
 const plan=industrialPlan(level),theme=palettes[level.deck],scene=view.scene;
 const {paint,fill,glow}=theme,panels=signs(view,theme,level,plan.rooms),parts=kit(view,make),{part}=parts;
 scene.fog=new T.FogExp2(theme.fog,level.deck===1?.055:.041);
 scene.add(new T.HemisphereLight(theme.sky,"#393236",1.34));
 const cache=new Map(),sources=[];
 const ao=contactMask(level);view.textures.add(ao);
 const walls=wallGrid(level);
 hallTrim(level,part,theme,walls);
 for(const p of plan.patches){
  // The entry and lift frame the deck with the same finish.
  const family=p.family==="control"?FAMILIES[["machine","laboratory","reactor","control","corridor"][level.deck]]:FAMILIES[p.family];
  for(const [y,ceiling,kind] of [[0,false,family.floor],[3.2,true,family.ceiling]]){
   if(!cache.has(kind)){
    const maps=materialMaps(kind,view.profile.texture,view.textures,view.renderer.capabilities.getMaxAnisotropy());
    if(!ceiling){maps.aoMap=ao;maps.aoMapIntensity=1;}
    cache.set(kind,make("#dbe3eb",1,1,maps));
   }
   const g=surfacePatchGeometry(p,y,ceiling);view.geos.add(g);
   if(!ceiling){
    const uv=g.attributes.uv.clone();
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)/plan.width,uv.getY(i)/plan.height);
    g.setAttribute("uv1",uv);
   }
   const mesh=new T.Mesh(g,cache.get(kind));mesh.receiveShadow=true;mesh.userData.industrialKind="surface";scene.add(mesh);
  }
 }

 const spans=shiftSpans(level,walls);
 const featured=new Set(plan.rooms.map(r=>{
  const options=spans.filter(s=>s.id===r.id);
  const mouth=options.find(s=>!s.wall);
  const score=s=>s.length+(r.role==="entry"&&s.dx===mouth.dx&&s.dz===mouth.dz?10:0);
  return options.filter(s=>s.wall).sort((a,b)=>score(b)-score(a))[0];
 }));
 for(const span of spans){
  const {x,z,length:w,dx,dz}=span,yaw=Math.atan2(dx,dz),edge=w/2;
  const trim=(u,y,d,l,h,b,color,angle=0,kind="box")=>part(kind,x+dz*u+dx*d,y,z-dx*u+dz*d,l,h,b,color,yaw,angle);
  const roomNo=span.index+1,room=plan.rooms[span.index];
  if(span.wall){
   // Wall skirting, inset service vents and vertical armoured ribs.
   trim(0,.15,.025,w,.29,.05,iron);
   trim(0,.32,.03,w,.05,.06,paint);
   trim(0,2.93,.05,w,.52,.1,shell);
   trim(0,2.63,.035,w,.07,.07,iron);
   if(w>=2){
    const width=Math.min(w-.65,3.6);
    trim(0,1.63,.025,width+.12,1.12,.05,iron);
    const label=featured.has(span)?(room.role==="entry"?18:roomNo)
     :(level.deck===3||dx!==0)?21:16;
    panels.add(label,span,0,1.68,.055,width,.84);
    for(const side of [-1,1]){
     trim(side*(width/2+.04),1.68,.065,.06,1.03,.065,steel);
     trim(side*(width/2+.04),1.62,.105,.035,.56,.024,paint);
    }
    if(w>=5){
     for(const end of [-1,1]){
      const column=end*(width/2+.32);
      trim(column,1.58,.075,.16,2.58,.16,paint,0,"pipe");
      for(const y of [.5,1,2.36])trim(column,y,.08,.21,.09,.21,iron,0,"pipe");
     }
    }
    trim(0,1.15,.058,width*.6,.026,.02,glow,0,"light");
   }
   for(const end of [-1,1]){
    const u=end*(edge-.16);
    trim(u,1.6,.065,.26,3.14,.13,shell);
    trim(u,1.61,.14,.14,2.45,.034,steel);
    trim(u,1.87,.165,.045,1.74,.025,fill,0,"light");
    trim(u,.4,.09,.3,.8,.18,iron);
    trim(u,.58,.19,.2,.16,.03,paint);
   }
   continue;
  }
  // Double-sided lintel and illuminated chevrons identify each threshold.
  // Every part across an opening is either floor paint or above head height.
  trim(0,2.88,0,w,.62,.62,iron);
  trim(0,2.53,0,w,.09,.68,steel);
  trim(0,2.475,0,w*.78,.035,.12,fill,0,"light");
  panels.add(room.role==="entry"?0:span.to+1,span,0,2.88,.317,w*.77,.48);
  panels.add(roomNo,{...span,dx:-dx,dz:-dz},0,2.88,.317,w*.77,.48);
  for(const side of [-1,1]){
   trim(side*(edge-.145),2.88,.323,.052,.42,.025,glow,0,"light");
   trim(side*(edge-.23),2.88,.323,.032,.42,.025,glow,0,"light");
   trim(side*(edge-.21),.006,.2,.1,.008,2.9,paint);
   trim(side*(edge-.32),.007,.2,.027,.008,2.9,paint);
   for(let j=0;j<3;j++)part("box",x+side*dz*.19+dx*(.65+j*.32),.008,z-side*dx*.19+dz*(.65+j*.32),.46,.006,.11,paint,yaw-side*.53);
  }
  if(room.role==="entry"){
   // The entry is a dogleg. Mount an arrow on its far wall showing the
   // turn toward the next chamber, using the mirrored local room axes.
   // Broken safety stripes lead from insertion to the real opening.
   const [sx,sz]=level.spawn,ax=x-sx,az=z-sz;
   const distance=Math.hypot(ax,az),angle=Math.atan2(ax,az);
   for(const side of [-1,1]){
    const px=az/distance*side,pz=-ax/distance*side;
    for(let j=0;j<8;j++){
     const t=.08+j*.095;
     const u=sx+ax*t+px,v=sz+az*t+pz;
     part("box",u,.004,v,.082,.006,.087*distance,paint,angle);
     part("box",u+px*.12,.004,v+pz*.12,.026,.006,.053*distance,steel,angle);
    }
   }
   const side=Math.sign((x-room.cx)*dz-(z-room.cz)*dx);
   for(let i=0;i<level.grid.width+level.grid.height;i++){
    if(!walls[Math.floor(z-(i+.5)*dz)*plan.width+Math.floor(x-(i+.5)*dx)])continue;
    panels.add(side===1?19:20,span,0,1.58,.01-i,2.72,.68);
    trim(0,1.13,.06-i,2.74,.03,.06,glow,0,"light");
    break;
   }
  }
  sources.push({x,z,y:2.36,color:glow,power:16,radius:6});
 }

 for(const r of plan.rooms){
  const x=r.x+r.w/2,z=r.z+r.h/2,l=Math.min(r.w,r.h)-.5;
  sources.push({x,z,y:2.57,color:fill,power:28,radius:10});
  // Intake manifolds, freezer coils, furnace fins, server rails and the
  // alternating turbine spokes of the core share a fixed 2.45m clearance.
  part("box",x,3.05,z,l*.64,.27,l*.64,iron);
  if(level.deck===0||level.deck===1){
   const count=(level.deck===0?3:6)+r.variant;
   for(let j=0;j<count;j++){
    const p=z+((j+.5)/count-.5)*l*.5;
    part("pipe",x,2.87,p,.26,l*.78,.26,j%3?steel:paint,0,half);
    for(const side of [-1,1])part("pipe",x+side*l*.25,2.87,p,.34,.1,.34,iron,0,half);
   }
   for(const side of [-1,1])part("light",x,2.83,z+side*l*.31,l*.58,.065,.12,fill);
  }else if(level.deck===2||level.deck===3){
   for(let j=-3;j<=3;j++){
    const u=x+j*.084*l;
    part("box",u,2.82,z,.055*l,.32,l*.59,shell);
    if(level.deck===2)part("light",u,2.64,z,.12,.04,l*.45,glow);
    else for(let k=-2;k<=2;k++)part("light",u,2.64,z+k*.11*l,.12,.04,l*.063,(j+k)%3?glow:fill);
   }
  }else{
   for(let j=0;j<16;j++){
    const a=j*Math.PI/8,s=Math.sin(a),c=Math.cos(a);
    part("box",x+s*l*.2,2.8,z+c*l*.2,.24,.22,l*.21,steel,a);
    part("light",x+s*l*.2,2.675,z+c*l*.2,.09,.034,l*.15,j%2?fill:glow,a);
   }
   part("pipe",x,2.75,z,l*.22,.27,l*.22,iron);
  }
 }

 for(const item of level.equipment){
  const b=level.solids[item.solidIndex],[x,,z]=b.center,[w,h,d]=b.size;
  const tall=h>2;
  for(const side of [-1,1]){
   const face={x,z:z+side*d/2,dx:0,dz:side};
   panels.add(tall?16:17,face,0,tall?1.63:.61,.008,w*.76,tall?.75:.24);
   for(const sx of [-1,1]){
    part("box",x+sx*(w/2-.1),h/2,z+side*d/2,.17,h,.08,iron);
    if(tall)part("light",x+sx*(w/2-.1),1.53,z+side*(d/2+.045),.037,1.85,.02,glow);
   }
  }
 }
 panels.finish();parts.finish();
 const contacts=machineContacts(view,level);

 // Pool nearby practical lights. A light fades to zero before losing its
 // slot so walking between rooms never recompiles a different light budget.
 const alarm=new T.Color("#ff3b25");
 const pool=Array.from({length:view.profile.texture===128?3:5},()=>{
  const light=new T.PointLight();view.lights.push(light);scene.add(light);return light;
 });
 return {plan,panelCount:panels.count,update(snapshot){
  contacts.update(snapshot.enemies);
  const [x,,z]=snapshot.player.position;
  for(const p of sources)p.distance=Math.hypot(p.x-x,p.z-z);
  sources.sort((a,b)=>a.distance-b.distance);
  const cutoff=Math.min(15,sources[pool.length]?.distance??15);
  for(const [i,light] of pool.entries()){
   const p=sources[i];
   light.position.set(p.x,p.y,p.z);light.color.set(p.color);light.distance=p.radius;
   if(snapshot.mission.deadline)light.color.lerp(alarm,.5+.3*Math.sin(snapshot.tick*.08));
   if(snapshot.mission.returning){
    const age=snapshot.tick-snapshot.mission.alarmTick;
    if(age<210)light.color.lerp(alarm,(1-age/210)*(.47+.21*Math.sin(age*.095)));
   }
   light.intensity=p.power*T.MathUtils.smoothstep(cutoff-p.distance,0,2.5);
  }
 },dispose(){contacts.dispose();for(const mesh of parts.instances)mesh.dispose();}};
}
