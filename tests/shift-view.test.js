// SPDX-License-Identifier: Apache-2.0
import {expect,test} from "bun:test";
import * as T from "../vendor/three/build/three.module.min.js";
import {generateShift} from "../src/generation/shift.js";
import {contactMask,installShift,shiftSpans} from "../src/render/shift-view.js";

test("Mirroring and rotating a deck keeps every posted destination on its actual corridor",()=>{
 for(let seed=0;seed<200;seed++)for(let deck=0;deck<5;deck++){
  const level=generateShift(seed,deck).level,spans=shiftSpans(level);
  const exits=spans.filter(s=>!s.wall);
  expect(exits.length).toBe(level.edges.length*2);
  for(const [a,b] of level.edges){
   const away=exits.find(s=>s.index===a&&s.to===b);
   const back=exits.find(s=>s.index===b&&s.to===a);
   if(!away||!back||away.dx!==-back.dx||away.dz!==-back.dz)throw Error("inconsistent exit signage");
   if(away.length!==back.length||away.length<2)throw Error("inconsistent lintel width");
   if(level.rooms[a].role!=="entry"&&level.rooms[b].role!=="entry"){
    if(away.dx*(away.z-back.z)!==0||away.dz*(away.x-back.x)!==0)throw Error("misaligned portal");
   }
  }
 }
},20000);

test("Floor mask shades actual wall and cover boundaries, leaving open floor clear",()=>{
 const mask=contactMask({grid:{width:6,height:4},solids:[
  {material:"wall",center:[.5,1.6,2],size:[1,3.2,4]},
  {material:"cover",center:[4.5,.55,1.5],size:[1,1.1,1]}
 ]});
 try{
  const {width,height,data}=mask.image;
  expect([width,height,mask.channel]).toEqual([48,32,1]);
  const at=(x,z)=>data[z*width+x];
  expect(at(8,12)).toBeLessThan(at(12,12));
  expect(at(31,12)).toBeLessThan(at(27,12));
  expect(at(20,12)).toBe(255);
  expect(at(31,24)).toBe(255);
 }finally{mask.dispose();}
});

test("All five scenery assemblies own their resources and add no walkable-height blocks",()=>{
 const original=Object.getOwnPropertyDescriptor(globalThis,"document");
 // CPU assembly with a stub atlas. The browser test exercises Canvas and GL.
 const ctx={};
 for(const op of ["save","restore","translate","scale","transform","rect","clip","fillRect","fillText","beginPath","moveTo","lineTo","stroke"])ctx[op]=()=>{};
 Object.defineProperty(globalThis,"document",{configurable:true,value:{createElement:()=>({getContext:()=>ctx})}});
 try{
  const palettes=new Set();
  for(let deck=0;deck<5;deck++){
   const level=generateShift(2096,deck).level,before=JSON.stringify(level);
   const scene=new T.Scene();
   const view={scene,lights:[],geos:new Set(),mats:new Set(),textures:new Set(),profile:{texture:deck%2?128:256},renderer:{capabilities:{getMaxAnisotropy:()=>8}}};
   const make=(color,metalness,roughness,extra)=>{
    const material=new T.MeshStandardMaterial({color,metalness,roughness,...extra});
    view.mats.add(material);return material;
   };
   const art=installShift(view,level,make);
   const instances=scene.children.filter(o=>o.isInstancedMesh);
   let disposed=0;
   for(const mesh of instances)mesh.addEventListener("dispose",()=>disposed++);
   try{
    palettes.add(scene.fog.color.getHex());
    expect(view.lights.length).toBe(deck%2?3:5);
    expect(view.textures.size).toBeLessThanOrEqual(39);
    expect(instances.length).toBeLessThanOrEqual(4);
    const enemies=level.enemies.map(({position:[x,z]})=>({health:100,position:[x,0,z]}));
    const contacts=instances.find(m=>m.material.transparent);
    for(const pt of [level.spawn,level.exit]){
     const snapshot={enemies,player:{position:[pt[0],0,pt[1]]},tick:120,mission:{deadline:deck===4?800:null}};
     art.update(snapshot);
     expect(view.lights.some(light=>light.intensity>0)).toBe(true);
     expect(contacts.count).toBe(enemies.filter(e=>e.health>0).length);
     enemies[0].health=0;
    }
    const matrix=new T.Matrix4(),bounds=new T.Box3(),point=new T.Vector3();
    const surfaces=level.solids.filter(b=>b.material==="wall"||b.material==="cover");
    for(const mesh of instances){
     mesh.geometry.computeBoundingBox();
     for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,matrix);bounds.copy(mesh.geometry.boundingBox).applyMatrix4(matrix);
      if(bounds.min.y<0||bounds.max.y>3.20001)throw Error("part outside facility");
      if(bounds.min.y>=2.45||bounds.max.y<.02)continue;
      bounds.getCenter(point);
      // Every non-overhead support and light sits within the standing
      // footprint margin of an existing collision face.
      if(!surfaces.some(b=>Math.abs(point.x-b.center[0])<=b.size[0]/2+.21&&
          Math.abs(point.z-b.center[2])<=b.size[2]/2+.21))throw Error("unsupported decoration");
     }
    }
    expect(JSON.stringify(level)).toBe(before);
   }finally{
    art.dispose();
    for(const set of [view.geos,view.mats,view.textures,view.lights])for(const item of set)item.dispose();
   }
   expect(disposed).toBe(instances.length);
  }
  expect(palettes.size).toBe(5);
 }finally{
  if(original)Object.defineProperty(globalThis,"document",original);else delete globalThis.document;
 }
},20000);
