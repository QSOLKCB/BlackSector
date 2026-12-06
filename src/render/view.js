// SPDX-License-Identifier: Apache-2.0
import * as T from "../../vendor/three/build/three.module.min.js";
import {MODELS} from "../../assets/armoury.js";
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
  this.canvas=canvas;this.geos=new Set();this.mats=new Set();this.textures=new Set();
  this.renderer=new T.WebGLRenderer({canvas,antialias:quality==="high",powerPreference:"high-performance"});
  try{
   this.renderer.setPixelRatio(Math.min(devicePixelRatio,quality==="high"?1.5:1));this.renderer.shadowMap.enabled=quality==="high";this.renderer.shadowMap.type=T.PCFSoftShadowMap;
   this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.25;
   this.scene=new T.Scene();this.scene.background=new T.Color("#101519");this.scene.fog=new T.FogExp2("#101519",.034);
   this.camera=new T.PerspectiveCamera(68,1,.035,90);this.scene.add(this.camera);
   const make=(...a)=>{const m=mat(...a);this.mats.add(m);return m;};
   const wall=surface(false),floor=surface(true);this.textures.add(wall);this.textures.add(floor);
   const mats={wall:make("#b5bec4",.48,.64,{map:wall}),floor:make("#949da1",.4,.76,{map:floor}),ceiling:make("#434b53",.3,.82),cover:make("#81715e",.6,.5)};
   const dark=make("#21292f",.75,.4),steel=make("#687781",.65,.36),amber=make("#b87832",.3,.45,{emissive:"#ffad55",emissiveIntensity:1.5}),red=make("#d33320",.25,.45,{emissive:"#ff392a",emissiveIntensity:2}),green=make("#328d73",.3,.4,{emissive:"#45ffc2",emissiveIntensity:1.3});
   const box=(pos,size,m,parent=this.scene,shadows=true)=>{
    const g=new T.BoxGeometry(...size),uv=g.attributes.uv;
    for(let i=0;i<uv.count;i++){const f=Math.floor(i/4);const u=f<2?size[2]:size[0],v=f===2||f===3?size[2]:size[1];uv.setXY(i,uv.getX(i)*u,uv.getY(i)*v);}
    this.geos.add(g);const mesh=new T.Mesh(g,m);mesh.position.set(...pos);mesh.castShadow=shadows;mesh.receiveShadow=shadows;parent.add(mesh);return mesh;
   };
   for(const b of run.world.boxes)box(b.center,b.size,mats[b.material]);
   this.scene.add(new T.HemisphereLight("#bad1e5","#343038",1.7));
   this.key=new T.PointLight("#d8e9ff",15,13,2);this.key.position.set(0,.35,-.5);this.camera.add(this.key);
   this.lights=[];
   for(const d of run.level.details){const room=run.level.rooms.find(r=>r.id===d.room);const x=room.cx+.5,z=room.cz+.5;
    box([x,3.13,z],[2.7,.11,.33],dark);box([x,3.06,z],[2.5,.055,.21],amber);
    const light=new T.PointLight(d.accent%2?"#ffb56a":"#b7ddff",38,13,2);light.position.set(x,2.91,z);this.scene.add(light);this.lights.push(light);
    for(const dx of [-1.3,1.3])box([x+dx,2.99,z],[.13,.14,Math.max(2,room.h-2)],steel);
   }
   this.shadow=new T.SpotLight("#c7e0ff",45,24,.58,.6,2);this.shadow.position.set(0,.25,-.2);this.shadow.target.position.set(0,0,-8);this.shadow.castShadow=quality==="high";this.shadow.shadow.mapSize.set(1024,1024);this.shadow.shadow.bias=-.0003;this.camera.add(this.shadow,this.shadow.target);
   this.enemies=new Map();
   // Keep the visible silhouette inside the authoritative upright hit regions.
   for(const e of run.level.enemies){
    const group=new T.Group();this.scene.add(group);
    const armour=make("#56646d",.7,.36),visor=make("#da422a",.35,.35,{emissive:"#ff3821",emissiveIntensity:2});
    box([0,.94,0],[.48,.83,.34],armour,group);
    box([0,1.24,.18],[.46,.22,.08],dark,group);
    box([0,.91,.19],[.25,.29,.055],dark,group);
    box([0,.94,.225],[.18,.09,.035],visor,group);
    box([0,1.59,0],[.34,.37,.30],steel,group);
    box([0,1.60,.165],[.31,.095,.025],visor,group);
    const legs=[];
    for(const x of [-.15,.15]){
     const leg=new T.Group();leg.position.set(x,.55,0);group.add(leg);
     box([0,-.16,0],[.18,.36,.24],dark,leg);box([0,-.43,.045],[.19,.19,.29],armour,leg);legs.push(leg);
     box([x,.58,0],[.13,.16,.24],steel,group);
    }
    for(const x of [-.27,.27]){box([x,1.14,0],[.10,.25,.24],steel,group);box([x,.87,.025],[.10,.28,.20],dark,group);}
    const bars=[];for(let n=0;n<4;n++){const light=box([-.15+n*.1,1.31,.225],[.065,.037,.025],visor,group);bars.push(light);}
    this.enemies.set(e.id,{group,armour,visor,legs,bars,previous:null,moved:0});
   }
   this.supplies=new Map();for(const s of run.level.supplies){const group=new T.Group();group.position.set(s.position[0],0,s.position[1]);this.scene.add(group);box([0,.16,0],[.48,.32,.48],dark,group);box([0,.33,0],[.4,.06,.4],amber,group);this.supplies.set(s.id,group);}
   box([run.level.exit[0],.025,run.level.exit[1]],[1.4,.04,1.4],green);
   this.weapons=new Map();
   const flashGeo=new T.SphereGeometry(.12,8,6);this.geos.add(flashGeo);
   for(const [id,model] of Object.entries(MODELS)){
    const group=new T.Group();this.camera.add(group);group.scale.setScalar(model.scale);group.visible=false;
    const cells=[],flashes=[],flashMat=make(model.energy,.2,.4,{emissive:model.energy,emissiveIntensity:3});
    for(const part of model.parts){
     const [w,h,l]=part.size,u=w/2,v=h/2,k=Math.min(w,h)*part.bevel;
     const shape=new T.Shape(),pts=[[-u+k,-v],[u-k,-v],[u,-v+k],[u,v-k],[u-k,v],[-u+k,v],[-u,v-k],[-u,-v+k]];
     pts.forEach(([x,y],i)=>i?shape.lineTo(x,y):shape.moveTo(x,y));shape.closePath();
     const geo=new T.ExtrudeGeometry(shape,{depth:l,bevelEnabled:false,steps:1});geo.translate(0,0,-l/2);this.geos.add(geo);
     const mesh=new T.Mesh(geo,make(part.color,.75,.34,part.role==="emitter"?{emissive:part.color,emissiveIntensity:.65}:{}));mesh.position.set(part.center[0],part.center[1],-part.center[2]);group.add(mesh);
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
   this.previousPlayer=null;this.walkPhase=0;
  }catch(e){this.dispose();throw e;}
 }
 render(s,settings){
  const w=this.canvas.clientWidth,h=this.canvas.clientHeight;if(!w||!h)return;
  const aspect=w/h;if(this.camera.aspect!==aspect||this.renderer.domElement.width!==Math.floor(w*this.renderer.getPixelRatio())||this.renderer.domElement.height!==Math.floor(h*this.renderer.getPixelRatio())){this.renderer.setSize(w,h,false);this.camera.aspect=aspect;}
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
   const m=this.enemies.get(e.id);m.group.visible=e.health>0;m.group.position.set(...e.position);
   m.group.rotation.y=Math.atan2(s.player.position[0]-e.position[0],s.player.position[2]-e.position[2]);
   if(m.previous){m.moved+=Math.hypot(e.position[0]-m.previous[0],e.position[2]-m.previous[2])*7;}
   m.previous=[...e.position];m.legs.forEach((leg,i)=>leg.rotation.x=Math.sin(m.moved+i*Math.PI)*.16);
   const hit=s.lastHit?.target===e.id&&s.tick-s.lastHit.tick<=9;
   m.armour.emissive.set(hit?"#ff6030":"#000000");m.armour.emissiveIntensity=hit?1.3:0;
   m.visor.emissiveIntensity=hit?4:2;
   m.bars.forEach((bar,i)=>bar.visible=e.health/e.maxHealth>i/4);
  }
  const traces=s.feedback.filter(e=>e.type==="trace"),impacts=s.feedback.filter(e=>e.type==="impact");
  for(let i=0;i<this.traces.length;i++){
   const line=this.traces[i],e=traces[i];line.visible=!!e;
   if(e){const attr=line.geometry.attributes.position;const d=e.to.map((n,j)=>n-e.from[j]),len=Math.hypot(...d),start=e.from.map((n,j)=>n+d[j]*Math.min(.5/Math.max(len,1e-6),1));attr.setXYZ(0,...start);attr.setXYZ(1,...e.to);attr.needsUpdate=true;line.material.opacity=.65*(1-(s.tick-e.tick)/13);}
   const dot=this.impacts[i],p=impacts[i];dot.visible=!!p;
   if(p){dot.position.set(...p.point);dot.material.color.set(p.part==="wall"?"#ffd188":"#ff4735");dot.material.opacity=1-(s.tick-p.tick)/13;dot.scale.setScalar(1+(s.tick-p.tick)*.12);}
  }
  for(const [id,m] of this.supplies)m.visible=!s.collected.includes(id);
  this.renderer.render(this.scene,this.camera);
 }
 dispose(){for(const g of this.geos)g.dispose();for(const m of this.mats)m.dispose();for(const t of this.textures)t.dispose();for(const l of this.lights??[])l.dispose();this.shadow?.dispose();this.key?.dispose();this.flashLight?.dispose();this.renderer?.dispose();}
}
