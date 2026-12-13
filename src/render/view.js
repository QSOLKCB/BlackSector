// SPDX-License-Identifier: Apache-2.0
import * as T from "../../vendor/three/build/three.module.min.js";
import {MODELS} from "../../assets/armoury.js";
import {dropId} from "../game/hostiles.js";
import {visualProfile,renderRatio} from "./visual-profile.js";
import {materialMaps,industrialEnvironment} from "./materials.js";
import {Bloom} from "./bloom.js";
import {setupHDR,drawWithFallback} from "./recovery.js";
import {ImpactFX} from "./impact-fx.js";
import {SectorFX} from "./sector-fx.js";
import {installIndustrial,animateIndustrial} from "./industrial-view.js";
import {revenantActor} from "./revenant.js";
import {hiddenRig} from "./occlusion.js";
import {ShiftBeacons} from "./shift-beacons.js";
import {installShift} from "./shift-view.js";
import {FAMILIES} from "./industrial-data.js";
import {createHostileRig,hostileGeometries,updateHostileRig} from "./hostile-view.js";
const mat=(color,metalness=.3,roughness=.6,extra={})=>new T.MeshStandardMaterial({color,metalness,roughness,...extra});
function surface(floor){
 const c=document.createElement("canvas");c.width=c.height=128;const g=c.getContext("2d");
 g.fillStyle=floor?"#40464b":"#68727a";g.fillRect(0,0,128,128);
 let seed=1647;for(let i=0;i<1900;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;g.fillStyle=i%2?"rgba(0,0,0,.13)":"rgba(255,255,255,.08)";g.fillRect(seed&127,seed>>>8&127,1+(seed>>>16&3),1);}
 g.strokeStyle="#252b2f";g.lineWidth=3;g.strokeRect(2,2,124,124);g.strokeStyle="#929ca1";g.lineWidth=1;g.strokeRect(6,6,116,116);
 for(const x of [10,118])for(const y of [10,118]){g.fillStyle="#14191c";g.beginPath();g.arc(x,y,2.5,0,Math.PI*2);g.fill();}
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;return t;
}
export class View{
 constructor(canvas,run,quality="high"){
  this.canvas=canvas;this.geos=new Set();this.mats=new Set();this.textures=new Set();this.profile=visualProfile(quality);this.disposed=false;
  this.lastSize=null;this.metrics={profile:quality,bloom:false,calls:0,triangles:0};
  this.renderer=new T.WebGLRenderer({canvas,antialias:this.profile.shadow>0,powerPreference:"high-performance"});
  try{
   this.renderer.shadowMap.enabled=this.profile.shadow>0;this.renderer.shadowMap.type=T.PCFSoftShadowMap;
   this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.25;
   this.scene=new T.Scene();this.scene.background=new T.Color("#101519");this.scene.fog=new T.FogExp2("#101519",.034);
   this.camera=new T.PerspectiveCamera(68,1,.035,90);this.scene.add(this.camera);
   const make=(...a)=>{const m=mat(...a);this.mats.add(m);return m;};
   let mats;
   if(this.profile.texture===0){
    const wall=surface(false),floor=surface(true);this.textures.add(wall);this.textures.add(floor);
    mats={wall:make("#b5bec4",.48,.64,{map:wall}),floor:make("#949da1",.4,.76,{map:floor}),ceiling:make("#434b53",.3,.82),cover:make("#81715e",.6,.5)};
   }else{
    const anisotropy=this.renderer.capabilities.getMaxAnisotropy();
    mats=Object.fromEntries(["wall","cover"].map(kind=>[kind,make("#e4e8eb",1,1,materialMaps(kind,this.profile.texture,this.textures,anisotropy))]));
   }
   setupHDR(this,()=>new Bloom(this.renderer,this.profile.bloom),()=>industrialEnvironment(this.renderer));
   const dark=make("#21292f",.75,.4),steel=make("#687781",.65,.36),amber=make("#b87832",.3,.45,{emissive:"#ffad55",emissiveIntensity:1.5}),red=make("#d33320",.25,.45,{emissive:"#ff392a",emissiveIntensity:2}),green=make("#328d73",.3,.4,{emissive:"#45ffc2",emissiveIntensity:1.3});
   const box=(pos,size,m,parent=this.scene,shadows=true)=>{
    const g=new T.BoxGeometry(...size),uv=g.attributes.uv;
    for(let i=0;i<uv.count;i++){const f=Math.floor(i/4);const u=f<2?size[2]:size[0],v=f===2||f===3?size[2]:size[1];uv.setXY(i,uv.getX(i)*u,uv.getY(i)*v);}
    this.geos.add(g);const mesh=new T.Mesh(g,m);mesh.position.set(...pos);mesh.castShadow=shadows;mesh.receiveShadow=shadows;parent.add(mesh);return mesh;
   };
   const shift=run.level.kind==="shift";
   const equipment=new Map((run.gates.length||shift?run.level.equipment:[]).map(e=>[e.solidIndex,e.kind]));
   const equipmentMaterials=new Map();
   for(const [kind,color] of [["cargo","#b29a68"],["console","#728b99"],["machine","#6d9089"]]){
    if(![...equipment.values()].includes(kind))continue;
    const m=mats.cover.clone();m.color.set(color);this.mats.add(m);equipmentMaterials.set(kind,m);
   }
   run.world.boxes.forEach((b,i)=>{if(this.profile.texture>0&&(b.material==="floor"||b.material==="ceiling"))return;
    box(b.center,b.size,this.profile.texture>0&&equipment.has(i)?equipmentMaterials.get(equipment.get(i)):mats[b.material]);});
   // Closed slab is precisely the authoritative gate collider; opening removes
   // both on the same fixed tick. Overhead marker does not obstruct the floor.
   this.gateMeshes=new Map();
   for(const gate of run.gates){
    const horizontal=gate.size[0]===.2,group=new T.Group();this.scene.add(group);
    box(gate.center,gate.size,mats.wall,group);
    const [x,,z]=gate.center;
    for(const side of [-1,1]){
     const pos=horizontal?[x+side*.101,1.68,z]:[x,1.68,z+side*.101];
     const size=horizontal?[.001,.12,gate.size[2]*.82]:[gate.size[0]*.82,.12,.001];
     box(pos,size,red,group,false);
    }
    const marker=box([x,3.13,z],horizontal?[.23,.10,gate.size[2]]:[gate.size[0],.10,.23],green,this.scene,false);
    marker.visible=false;this.gateMeshes.set(gate.id,{group,marker});
   }
   this.lights=[];
   if(shift&&this.profile.texture>0)this.shift=installShift(this,run.level,make);
   this.industrial=this.shift??(this.profile.texture>0?installIndustrial(this,run,make,box):null);
   Object.assign(this.metrics,{industrial:!!this.industrial,roomFamilies:this.industrial?new Set(this.industrial.plan.rooms.map(p=>p.family)).size:0,surfacePatches:this.industrial?.plan.patches.length??0,wallPanels:this.shift?.panelCount??this.industrial?.plan.mounts.length??0});
   if(!this.shift)this.scene.add(new T.HemisphereLight("#bad1e5","#343038",1.7));
   this.key=new T.PointLight("#d8e9ff",15,13,2);this.key.position.set(0,.35,-.5);this.camera.add(this.key);
   if(!this.shift)for(const d of run.level.details){const room=run.level.rooms.find(r=>r.id===d.room);const x=room.cx+.5,z=room.cz+.5;
    const themed=this.industrial?.plan.rooms.find(p=>p.id===room.id);
    if(!themed){box([x,3.13,z],[2.7,.11,.33],dark);box([x,3.06,z],[2.5,.055,.21],amber);
     for(const dx of [-1.3,1.3])box([x+dx,2.99,z],[.13,.14,Math.max(2,room.h-2)],steel);
    }else{
     box([x,3.08,z+1.05],[1.7,.18,.27],dark);
     box([x,2.975,z+1.05],[1.48,.035,.18],amber, this.scene,false);
    }
    const light=new T.PointLight(themed?FAMILIES[themed.family].light:d.accent%2?"#ffb56a":"#b7ddff",38,13,2);light.position.set(x,2.91,z);this.scene.add(light);this.lights.push(light);
   }
   this.shadow=new T.SpotLight("#c7e0ff",45,24,.58,.6,2);this.shadow.position.set(0,.25,-.2);this.shadow.target.position.set(0,0,-8);this.shadow.castShadow=this.profile.shadow>0;const shadowSize=Math.min(this.profile.shadow||1024,this.renderer.capabilities.maxTextureSize);this.shadow.shadow.mapSize.set(shadowSize,shadowSize);this.shadow.shadow.bias=-.0003;this.camera.add(this.shadow,this.shadow.target);
   this.enemies=new Map();
   this.revenantId=revenantActor(run.level,run.roster);
   this.occluders=shift?run.world.boxes.filter(b=>b.material==="wall"&&b.min[1]<=0&&b.max[1]>=3.2):[];
   const rigGeometry=hostileGeometries(this.geos);
   for(const e of run.roster){
    const rig=createHostileRig(e.role,rigGeometry,make);this.scene.add(rig.group);this.enemies.set(e.id,rig);
    if(e.marked){
     // The boss and marked guardians use the same collision silhouette.
     // A floating, depth-tested chevron stays above the actual head.
     const warden=run.level.deck===4;
     rig.armour.color.set(warden?"#963848":"#ad713c");
     rig.visor.color.set("#ffb422");rig.visor.emissive.set("#ffb422");
     const marker=make("#ffa129",0,1,{emissive:"#ffac28",emissiveIntensity:2.6});
     for(let i=0;i<(warden?2:1);i++)for(const side of [-1,1]){
      const arm=box([side*.085,2.03+.15*i,0],[.22,.045,.035],marker,rig.group,false);
      arm.rotation.z=side*.62;
     }
    }
   }
   // Preallocate exactly one optional drop mesh per actor; no allocations on death.
   this.dropMeshes=new Map();
   for(const e of run.roster){
    const group=new T.Group();group.visible=false;this.scene.add(group);
    box([0,.12,0],[.36,.24,.36],dark,group);
    box([0,.25,0],[.29,.045,.29],e.role==="hunter"?green:amber,group);
    this.dropMeshes.set(dropId(e.id),group);
   }
   this.supplies=new Map();for(const s of run.level.supplies){const group=new T.Group();group.position.set(s.position[0],0,s.position[1]);this.scene.add(group);box([0,.16,0],[.48,.32,.48],dark,group);box([0,.33,0],[.4,.06,.4],s.kind==="health"?green:amber,group);this.supplies.set(s.id,group);}
   if(shift)this.beacons=new ShiftBeacons(this.scene,run.level);
   else box([run.level.exit[0],.025,run.level.exit[1]],[1.4,.04,1.4],green);
   this.weapons=new Map();
   const flashGeo=new T.SphereGeometry(.12,8,6);this.geos.add(flashGeo);
   const weaponMaps=this.industrial?Object.fromEntries(["weapon-metal","weapon-grip"].map(kind=>[kind,materialMaps(kind,this.profile.texture,this.textures,this.renderer.capabilities.getMaxAnisotropy())])):null;
   for(const [id,model] of Object.entries(MODELS)){
    const group=new T.Group();this.camera.add(group);group.scale.setScalar(model.scale);group.visible=false;
    const cells=[],flashes=[],flashMat=make(model.energy,.2,.4,{emissive:model.energy,emissiveIntensity:3});
    for(const part of model.parts){
     const [w,h,l]=part.size,u=w/2,v=h/2,k=Math.min(w,h)*part.bevel;
     const shape=new T.Shape(),pts=[[-u+k,-v],[u-k,-v],[u,-v+k],[u,v-k],[u-k,v],[-u+k,v],[-u,v-k],[-u,-v+k]];
     pts.forEach(([x,y],i)=>i?shape.lineTo(x,y):shape.moveTo(x,y));shape.closePath();
     const geo=new T.ExtrudeGeometry(shape,{depth:l,bevelEnabled:false,steps:1});geo.translate(0,0,-l/2);this.geos.add(geo);
     const grip=part.center[1]<-.24&&part.role!=="magazine";
     const maps=weaponMaps?.[grip?"weapon-grip":"weapon-metal"];
     const extra=part.role==="emitter"?{emissive:part.color,emissiveIntensity:.65}:maps?{...maps,normalScale:new T.Vector2(.28,.28)}:{};
     const mesh=new T.Mesh(geo,make(part.color,maps&&part.role!=="emitter"?1:.75,maps&&part.role!=="emitter"?1:.34,extra));mesh.position.set(part.center[0],part.center[1],-part.center[2]);group.add(mesh);
     if(part.role==="magazine")cells.push({mesh,y:part.center[1]});
    }
    for(const anchor of model.muzzles){const flash=new T.Mesh(flashGeo,flashMat);flash.position.set(anchor[0],anchor[1],-anchor[2]);flash.visible=false;group.add(flash);flashes.push(flash);}
    this.weapons.set(id,{group,cells,flashes,model});
   }
   this.flashLight=new T.PointLight("#ffc47e",0,6,2);this.flashLight.position.set(.2,-.1,-1);this.camera.add(this.flashLight);
   this.traces=[];this.impacts=[];
   const impactGeo=new T.SphereGeometry(.045,6,5);this.geos.add(impactGeo);
   for(let n=0;n<24;n++){
    const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(new Float32Array(6),3));this.geos.add(g);
    const lm=new T.LineBasicMaterial({color:"#ffbd69",transparent:true,opacity:.75});this.mats.add(lm);
    const line=new T.Line(g,lm);line.frustumCulled=false;line.visible=false;this.scene.add(line);this.traces.push(line);
    const im=new T.MeshBasicMaterial({color:"#ffbd69",transparent:true,opacity:.9});this.mats.add(im);
    const impact=new T.Mesh(impactGeo,im);impact.visible=false;this.scene.add(impact);this.impacts.push(impact);
   }
   this.fx=this.profile.particles?new ImpactFX(this.profile.particles,this.scene,this.geos,this.mats):null;
   if(this.profile.texture)this.sectorFX=new SectorFX(this,run);
   this.renderer.info.autoReset=false;
   this.previousPlayer=null;this.walkPhase=0;
  }catch(e){this.dispose();throw e;}
 }
 setRevenant(asset){
  if(this.revenant===asset)return;
  for(const rig of this.enemies?.values()??[]){
   rig.suit?.dispose();
   rig.suit=null;
   rig.chassis.visible=true;
  }
  this.revenant?.releaseGPU();
  this.revenant=asset;
 }
 observe(s){this.sectorFX?.observe(s);}
 render(s,settings){
  const w=this.canvas.clientWidth,h=this.canvas.clientHeight;if(!w||!h)return;
  if(this.disposed)return;
  const ratio=renderRatio(this.profile,w,h,devicePixelRatio,this.renderer.capabilities.maxTextureSize);
  if(!this.lastSize||this.lastSize[0]!==w||this.lastSize[1]!==h||this.lastSize[2]!==ratio){this.renderer.setPixelRatio(ratio);this.renderer.setSize(w,h,false);this.camera.aspect=w/h;this.lastSize=[w,h,ratio];}
  this.camera.position.set(s.player.position[0],1.59,s.player.position[2]);this.camera.quaternion.set(...s.aim.orientation);
  this.camera.fov=s.presentation.fov*180/Math.PI;this.camera.updateProjectionMatrix();
  this.renderer.toneMappingExposure=settings.exposure;this.key.intensity=settings.light;
  const a=s.presentation.ads,k=s.presentation.recoil,active=this.weapons.get(s.weapon);
  if(this.previousPlayer){this.walkPhase+=Math.hypot(s.player.position[0]-this.previousPlayer[0],s.player.position[2]-this.previousPlayer[2])*5;}
  this.previousPlayer=[...s.player.position];
  for(const [id,w] of this.weapons){
   w.group.visible=id===s.weapon;if(!w.group.visible)continue;
   const reload=s.timer.reloadRemaining?Math.sin(Math.PI*Math.min(1,s.timer.reloadRemaining/s.reloadDuration)):0;
   const sway=Math.sin(this.walkPhase)*.012*(1-a);
   w.group.position.set(.32*(1-a)+sway,-.27+.11*a-reload*.13+Math.abs(sway)*.5,-w.model.offset+k*.75);
   w.group.rotation.set(k*.4+reload*.22,0,sway*.5);
   for(const cell of w.cells)cell.mesh.position.y=cell.y-reload*.8;
   for(const flash of w.flashes)flash.visible=s.presentation.flash>0;
  }
  this.flashLight.color.set(active.model.energy);this.flashLight.intensity=s.presentation.flash>0?3:0;
  for(const e of s.enemies){
   const rig=this.enemies.get(e.id);
   if(this.revenant && !rig.suit && (e.id===this.revenantId || s.mission?.returning?.includes(e.id))){
    rig.suit=this.revenant.create();
    rig.group.add(rig.suit.mesh);
    rig.chassis.visible=false;
    rig.previous=null;
   }
   updateHostileRig(rig,e,s);
   if(rig.group.visible&&this.occluders.length&&hiddenRig(this.occluders,s.player.position,e.position))rig.group.visible=false;
  }
  for(const [id,m] of this.dropMeshes){
   const drop=s.drops.find(p=>p.id===id);
   m.visible=!!drop&&!s.collected.includes(id);
   if(drop)m.position.set(drop.position[0],0,drop.position[1]);
  }
  const traces=s.feedback.filter(e=>e.type==="trace"),impacts=s.feedback.filter(e=>e.type==="impact");
  for(let i=0;i<this.traces.length;i++){
   const line=this.traces[i],e=traces[i];line.visible=!!e;
   if(e){const attr=line.geometry.attributes.position;const d=e.to.map((n,j)=>n-e.from[j]),len=Math.hypot(...d),start=e.from.map((n,j)=>n+d[j]*Math.min(.5/Math.max(len,1e-6),1));attr.setXYZ(0,...start);attr.setXYZ(1,...e.to);attr.needsUpdate=true;line.material.color.set(e.source==="player"?"#ffbd69":"#ff4534");line.material.opacity=.65*(1-(s.tick-e.tick)/13);}
   const dot=this.impacts[i],p=impacts[i];dot.visible=!!p;
   if(p){dot.position.set(...p.point);dot.material.color.set(p.part==="wall"?"#ffd188":"#ff4735");dot.material.opacity=1-(s.tick-p.tick)/13;dot.scale.setScalar(1+(s.tick-p.tick)*.12);}
  }
  for(const [id,m] of this.supplies)m.visible=!s.collected.includes(id);
  for(const gate of s.doors??[]){const mesh=this.gateMeshes.get(gate.id);mesh.group.visible=!gate.open;mesh.marker.visible=gate.open;}
  this.beacons?.update(s);
  if(this.shift)this.shift.update(s);else animateIndustrial(this.industrial,s.tick);
  this.fx?.update(s);
  this.sectorFX?.update(s,this.camera.quaternion);
  this.renderer.info.reset();
  drawWithFallback(this,settings);
  const info=this.renderer.info;Object.assign(this.metrics,{calls:info.render.calls,triangles:info.render.triangles,width:this.canvas.width,height:this.canvas.height,ratio});
 }
 dispose(){if(this.disposed)return;this.disposed=true;this.setRevenant(null);this.sectorFX?.dispose();this.beacons?.dispose();this.shift?.dispose();this.bloom?.dispose();if(this.scene)this.scene.environment=null;this.environment?.dispose();for(const g of this.geos)g.dispose();for(const m of this.mats)m.dispose();for(const t of this.textures)t.dispose();for(const l of this.lights??[])l.dispose();this.shadow?.dispose();this.key?.dispose();this.flashLight?.dispose();this.renderer?.dispose();}
}
