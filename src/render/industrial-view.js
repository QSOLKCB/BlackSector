// SPDX-License-Identifier: Apache-2.0
// Original room-specific presentation: overhead, flush wall and existing cover details.
import * as T from "../../vendor/three/build/three.module.min.js";
import {FAMILIES,industrialPlan} from "./industrial-data.js";
import {materialMaps} from "./materials.js";

export function surfacePatchGeometry(p,y,ceiling){
 const g=new T.PlaneGeometry(p.w,p.h);
 g.rotateX(ceiling?Math.PI/2:-Math.PI/2);
 const pos=g.attributes.position,uv=g.attributes.uv;
 for(let i=0;i<pos.count;i++){
  // Align texture to world metres, independent of patch boundaries.
  uv.setXY(i,pos.getX(i)+p.x+p.w/2,pos.getZ(i)+p.z+p.h/2);
 }
 g.translate(p.x+p.w/2,y,p.z+p.h/2);return g;
}
export function installIndustrial(view,run,make,box){
 const plan=industrialPlan(run.level),owned=view.textures,anisotropy=view.renderer.capabilities.getMaxAnisotropy();
 const size=view.profile.texture,cache=new Map();
 const material=kind=>{
  if(!cache.has(kind))cache.set(kind,make("#e4e8eb",1,1,materialMaps(kind,size,owned,anisotropy)));
  return cache.get(kind);
 };
 for(const p of plan.patches){
  const family=FAMILIES[p.family];
  for(const [y,ceiling,kind] of [[0,false,family.floor],[3.2,true,family.ceiling]]){
   const g=surfacePatchGeometry(p,y,ceiling);view.geos.add(g);
   const mesh=new T.Mesh(g,material(kind));mesh.receiveShadow=true;mesh.userData.industrialKind="surface";view.scene.add(mesh);
  }
 }
 const dark=make("#242d34",.55,.66),steel=make("#65727a",.72,.46),yellow=make("#b9873f",.22,.65);
 const signal=make("#d5dfe3",.1,.45,{emissive:"#91dbed",emissiveIntensity:1.2});
 const signs=new Map();
 const signMaterial=(text,color,diagram="")=>{
  const key=text+":"+color+":"+diagram;
  if(signs.has(key))return signs.get(key);
  const canvas=document.createElement("canvas");canvas.width=512;canvas.height=128;
  const ctx=canvas.getContext("2d");if(!ctx)throw Error("sign canvas unavailable");
  ctx.fillStyle="#101a21";ctx.fillRect(0,0,512,128);ctx.strokeStyle=color;ctx.lineWidth=5;ctx.strokeRect(4,4,504,120);
  ctx.fillStyle=color;ctx.font="bold 30px monospace";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(text,256,35);
  if(diagram){
   ctx.strokeStyle=color;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(22,76);
   for(let i=0;i<20;i++)ctx.lineTo(22+i*13,76+(i%3-1)*((i+diagram.length)%5)*3);
   ctx.stroke();
   for(let j=0;j<5;j++){ctx.fillStyle=j===4?"#d58a4d":color;ctx.fillRect(307+j*34,59,24,16+(j%3)*8);}
  }
  ctx.fillStyle="#93a4ac";ctx.font="16px monospace";ctx.fillText(diagram||"BLACKSECTOR / INDUSTRIAL",256,106);
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;owned.add(tex);
  const m=new T.MeshBasicMaterial({map:tex,side:T.FrontSide,toneMapped:false});view.mats.add(m);signs.set(key,m);return m;
 };
 // Cylinder geometries shared across the entire facility. No frame-time allocations.
 const pipeGeo=new T.CylinderGeometry(1,1,1,12);view.geos.add(pipeGeo);
 const pipe=(position,radius,length,axis,m)=>{
  const mesh=new T.Mesh(pipeGeo,m);mesh.position.set(...position);mesh.scale.set(radius,length,radius);
  if(axis==="x")mesh.rotation.z=Math.PI/2;if(axis==="z")mesh.rotation.x=Math.PI/2;
  mesh.castShadow=true;mesh.receiveShadow=true;view.scene.add(mesh);return mesh;
 };
 const fanGeo=new T.CylinderGeometry(1,1,1,16);view.geos.add(fanGeo);
 const fans=[];
 for(const room of plan.rooms){
  const family=FAMILIES[room.family],x=room.cx,z=room.cz;
  // All overhead pieces have lower bound >=2.45m. No pretend walkable cover.
  const length=Math.max(2,Math.min(6,room.w-1)),depth=Math.max(2,Math.min(6,room.h-1));
  if(room.family==="machine"||room.family==="reactor"){
   for(const offset of [-.65,.65]){
    pipe([x+offset,2.99,z],.13,depth,"z",steel);
    for(const dz of [-depth*.3,depth*.3])pipe([x+offset,2.99,z+dz],.18,.11,"z",dark);
   }
   box([x,3.04,z],[.58,.28,depth*.68],dark);
   if(room.family==="reactor"){
    for(const dx of [-1.12,1.12])box([x+dx,2.87,z],[.08,.05,depth*.7],signal,view.scene,false);
   }
  }else if(room.family==="cargo"){
   for(const dz of [-1.1,1.1]){box([x,2.92,z+dz],[length,.34,.16],steel);box([x,2.73,z+dz],[length,.045,.17],yellow);}
   box([x,3.02,z],[.32,.23,depth],dark);
  }else if(room.family==="control"){
   for(const dz of [-1.1,1.1]){
    box([x,3.08,z+dz],[length*.78,.18,.42],dark);
    box([x,2.975,z+dz],[length*.70,.035,.30],signal,view.scene,false);
   }
  }else{
   for(const dx of [-.85,.85]){
    box([x+dx,3.08,z],[.5,.2,depth*.76],dark);
    box([x+dx,2.965,z],[.4,.035,depth*.68],signal,view.scene,false);
   }
   pipe([x,3.04,z],.08,depth,"z",steel);
  }
  // Vent fan mounted entirely in the overhead band.
  if(room.family==="machine"||room.family==="reactor"){
   const rotor=new T.Group();rotor.position.set(x+1.55,2.92,z);view.scene.add(rotor);
   const hub=new T.Mesh(fanGeo,steel);hub.scale.set(.11,.08,.11);rotor.add(hub);
   for(let j=0;j<4;j++){
    const pivot=new T.Group();pivot.rotation.y=j*Math.PI/2;rotor.add(pivot);
    box([.2,0,0],[.31,.04,.10],steel,pivot,false);
   }
   fans.push({rotor,phase:room.variant*Math.PI/3});
  }
  // Overhead sign, above the player and clear of the firing-height silhouette.
  const text=room.number+" / "+(room.role==="entry"?"ACCESS":room.role==="exit"?"EXTRACTION":family.label);
  const signGeo=new T.PlaneGeometry(2.2,.55);view.geos.add(signGeo);
  for(const side of [-1,1]){
   const sign=new T.Mesh(signGeo,signMaterial(text,family.light));
   sign.position.set(x,2.76,z-.85+side*.006);sign.rotation.y=side<0?Math.PI:0;view.scene.add(sign);
  }
 }
 const diagrams={machine:"TURBINE / DRIVE STATUS",cargo:"CARGO / INVENTORY",reactor:"REACTOR / CORE OUTPUT",control:"CONTROL / SYSTEM ONLINE",laboratory:"LAB / CONTAINMENT"};
 const wallGeo=new T.PlaneGeometry(1.85,.68);view.geos.add(wallGeo);
 for(const mount of plan.mounts){
  const room=plan.rooms.find(p=>p.id===mount.room),family=FAMILIES[room.family];
  const panel=new T.Mesh(wallGeo,signMaterial(family.label,family.light,diagrams[room.family]));
  panel.userData.industrialKind="wall-panel";panel.position.set(mount.x,1.95,mount.z);panel.rotation.y=mount.yaw;view.scene.add(panel);
 }
 // Existing 1m cover boxes are the only floor-standing machinery. Surface
 // panels sit just off the solid face to avoid z-fighting; no new obstacles.
 for(const b of run.world.boxes){
  if(b.material!=="cover")continue;
  const [x,y,z]=b.center,[w,h,d]=b.size;
  const room=plan.rooms.find(p=>x>=p.x&&x<p.x+p.w&&z>=p.z&&z<p.z+p.h);
  const family=room?.family??"cargo";
  // Keep the existing solid cover casing and add a flush diagnostic face.
  const front=new T.PlaneGeometry(w*.68,h*.44);view.geos.add(front);
  const label=family==="reactor"?"POWER":family==="laboratory"?"CONTAINMENT":"SERVICE";
  for(const side of [-1,1]){
   const panel=new T.Mesh(front,signMaterial(label,"#e2b775","MACHINE / STATUS"));
   panel.userData.industrialKind="cover-panel";panel.position.set(x,y,z+side*(d/2+.001));panel.rotation.y=side<0?Math.PI:0;view.scene.add(panel);
  }
 }
 return {plan,fans,material,textureFamilies:cache.size,signTextures:signs.size};
}
export function animateIndustrial(state,tick){
 if(!state)return;
 for(const f of state.fans)f.rotor.rotation.y=f.phase+tick/60*2.1;
}
