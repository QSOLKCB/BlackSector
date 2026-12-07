// SPDX-License-Identifier: Apache-2.0
import {test,expect} from "bun:test";
import * as T from "../vendor/three/build/three.core.min.js";
import {generateLevel,fixedFixture,canonical} from "../src/generation/level.js";
import {industrialPlan,industrialMaterial,FAMILIES,FLOOR_KINDS,CEILING_KINDS,INDUSTRIAL_KINDS} from "../src/render/industrial-data.js";
import {surfacePatchGeometry,installIndustrial,animateIndustrial} from "../src/render/industrial-view.js";
import {materialMaps} from "../src/render/materials.js";
import {assertRoomFamilies,assertSurfaceMaterials} from "./support/industrial-contract.js";
test("1,000 seeded plans cover each cell exactly once and preserve all five room themes",()=>{
 let maximum=0;
 for(let seed=0;seed<1000;seed++){
  const result=generateLevel(seed);if(!result.ok)throw Error("generator exhausted "+seed);
  const l=result.level,before=canonical(l),p=industrialPlan(l),again=industrialPlan(l);
  if(canonical(p)!==canonical(again)||canonical(l)!==before)throw Error("unstable or mutated plan "+seed);
  assertRoomFamilies(l,p);
  const cells=new Array(p.width*p.height).fill(null);
  for(const a of p.patches){
   if(a.x<0||a.z<0||a.x+a.w>p.width||a.z+a.h>p.height||a.w<=0||a.h<=0)throw Error("patch bounds");
   for(let z=a.z;z<a.z+a.h;z++)for(let x=a.x;x<a.x+a.w;x++){
    const k=z*p.width+x;if(cells[k]!==null)throw Error("overlap");cells[k]=a.family;
   }
  }
  if(cells.includes(null))throw Error("surface hole");
  for(const room of p.rooms)for(let z=room.z;z<room.z+room.h;z++)for(let x=room.x;x<room.x+room.w;x++)if(cells[z*p.width+x]!==room.family)throw Error("room surface mismatch");
  for(const m of p.mounts){
   const dx=Math.sin(m.yaw),dz=Math.cos(m.yaw);
   for(const q of [-.9,.9]){
    const x=m.x-dx*.01+dz*q,z=m.z-dz*.01-dx*q;
    if(!l.solids.some(b=>b.material==="wall"&&Math.abs(x-b.center[0])<b.size[0]/2&&Math.abs(z-b.center[2])<b.size[2]/2))throw Error("unbacked wall panel "+seed);
   }
  }
  if(p.mounts.length!==12)throw Error("missing wall panels "+seed);
  maximum=Math.max(maximum,p.patches.length);
 }
 console.log(JSON.stringify({attempted:1000,maxPatches:maximum}));
 expect(maximum>0&&maximum<=128).toBe(true);
},30000);
test("14 distinct procedural recipes, deterministic maps and exact periodic borders",()=>{
 expect(new Set(FLOOR_KINDS).size).toBe(6);expect(new Set(CEILING_KINDS).size).toBe(6);
 const hashes=new Set();
 for(const size of [128,256])for(const kind of INDUSTRIAL_KINDS){
  const a=industrialMaterial(kind,size),b=industrialMaterial(kind,size);
  for(const name of ["color","normal","packed"]){
   const map=a[name];expect(map.length).toBe(size*size*4);
   if(!map.every((v,i)=>v===b[name][i]))throw Error("non deterministic");
   for(let i=0;i<size;i++)for(let c=0;c<4;c++){
    if(map[(i*size)*4+c]!==map[(i*size+size-1)*4+c]||map[i*4+c]!==map[((size-1)*size+i)*4+c])throw Error(kind+" seam");
   }
  }
  for(let i=0;i<a.normal.length;i+=4){
   const n=[0,1,2].map(k=>a.normal[i+k]/127.5-1);
   if(n[2]<=0||Math.abs(Math.hypot(...n)-1)>.014)throw Error("invalid normal");
  }
  hashes.add(a.color.reduce((n,v,i)=>(Math.imul(n,33)+v+i)>>>0,0));
 }
 expect(hashes.size).toBe(28);
 expect(()=>industrialMaterial("unknown",128)).toThrow();
},30000);
test("surface patch planes have exact world bounds, outward-facing normals and metre UVs",()=>{
 const p={x:5,z:7,w:3,h:4};
 for(const [y,ceiling] of [[0,false],[3.2,true]]){
  const g=surfacePatchGeometry(p,y,ceiling),pos=g.attributes.position,uv=g.attributes.uv,n=g.attributes.normal;
  try{
   g.computeBoundingBox();const b=g.boundingBox;
   expect(Math.abs(b.min.x-5)<1e-5&&Math.abs(b.max.x-8)<1e-5&&Math.abs(b.min.z-7)<1e-5&&Math.abs(b.max.z-11)<1e-5).toBe(true);
   for(let i=0;i<pos.count;i++){
    expect(Math.abs(pos.getY(i)-y)<1e-5&&Math.abs(n.getY(i)-(ceiling?-1:1))<1e-5).toBe(true);
    expect(Math.abs(uv.getX(i)-pos.getX(i))<1e-5&&Math.abs(uv.getY(i)-pos.getZ(i))<1e-5).toBe(true);
   }
  }finally{g.dispose();}
 }
});
test("weapon and environment maps use three owned textures, correct packed UV channel",()=>{
 const owned=new Set();
 try{for(const kind of ["grating","weapon-metal","weapon-grip"]){
  const m=materialMaps(kind,128,owned,16);
  expect(m.map.colorSpace).toBe(T.SRGBColorSpace);
  expect(m.aoMap.channel).toBe(0);
  expect(m.aoMap===m.roughnessMap&&m.aoMap===m.metalnessMap).toBe(true);
 }expect(owned.size).toBe(9);}finally{for(const t of owned)t.dispose();}
});

test("themed assembly creates bounded resources and no new floor-standing obstacles",()=>{
 const original=Object.getOwnPropertyDescriptor(globalThis,"document");
 // CPU assembly only; the browser smoke owns actual Canvas/WebGL verification.
 const ctx={fillRect(){},strokeRect(){},fillText(){},beginPath(){},moveTo(){},lineTo(){},stroke(){}};
 Object.defineProperty(globalThis,"document",{configurable:true,value:{createElement(){return {width:0,height:0,getContext:()=>ctx};}}});
 try{
  for(const level of [fixedFixture(),generateLevel(2096).level]){
   const before=canonical(level),scene=new T.Scene(),view={scene,geos:new Set(),mats:new Set(),textures:new Set(),profile:{texture:128},renderer:{capabilities:{getMaxAnisotropy:()=>8}}};
   const make=(color,metalness,roughness,extra)=>{const m=new T.MeshStandardMaterial({color,metalness,roughness,...extra});view.mats.add(m);return m;};
   const box=(pos,size,m,parent=scene,shadows=true)=>{
    const g=new T.BoxGeometry(...size);view.geos.add(g);const mesh=new T.Mesh(g,m);mesh.position.set(...pos);parent.add(mesh);return mesh;
   };
   try{
    const state=installIndustrial(view,{level,world:{boxes:level.solids}},make,box);
    assertRoomFamilies(level,state.plan);
    const surfaces=assertSurfaceMaterials(scene,state.plan,128);
    expect(surfaces.floorKinds.length).toBe(level.kind==="fixture"?2:6);
    expect(surfaces.ceilingKinds.length).toBe(level.kind==="fixture"?2:6);
    // Mutate actual assembled material references, without changing plan or counts.
    const meshes=scene.children.filter(o=>o.userData.industrialKind==="surface");
    const originals=meshes.map(o=>o.material);
    try{for(const mesh of meshes)mesh.material=originals[0];
     expect(()=>assertSurfaceMaterials(scene,state.plan,128)).toThrow("surface material mismatch");
    }finally{meshes.forEach((o,i)=>{o.material=originals[i];});}
    expect(state.textureFamilies).toBe(level.kind==="fixture"?4:12);
    expect(view.textures.size<=60&&view.geos.size<=180&&view.mats.size<=60).toBe(true);
    expect(scene.children.filter(o=>o.userData.industrialKind==="surface").length).toBe(state.plan.patches.length*2);
    expect(scene.children.filter(o=>o.userData.industrialKind==="wall-panel").length).toBe(state.plan.mounts.length);
    const bounds=new T.Box3();
    for(const tick of [0,19,73]){
     animateIndustrial(state,tick);scene.updateMatrixWorld(true);
     for(const o of scene.children){
      if(o.userData.industrialKind)continue;
      bounds.setFromObject(o);
      if(bounds.min.y<2.45-1e-5||bounds.max.y>3.2+1e-5)throw Error("overhead bounds "+bounds.min.y+"/"+bounds.max.y);
     }
    }
    expect(canonical(level)).toBe(before);
    console.log(JSON.stringify({kind:level.kind,meshes:scene.children.length,textures:view.textures.size,geometries:view.geos.size,materials:view.mats.size,fans:state.fans.length}));
   }finally{for(const g of view.geos)g.dispose();for(const m of view.mats)m.dispose();for(const t of view.textures)t.dispose();}
  }
 }finally{if(original)Object.defineProperty(globalThis,"document",original);else delete globalThis.document;}
});

test("five-family count alone cannot hide missing control or swapped room roles",()=>{
 const level=generateLevel(2096).level,plan=industrialPlan(level);
 const wrong={...plan,rooms:plan.rooms.map(r=>r.family==="control"?{...r,family:"corridor"}:r)};
 expect(new Set(wrong.rooms.map(r=>r.family)).size).toBe(5);
 expect(()=>assertRoomFamilies(level,wrong)).toThrow("incorrect room family set");
 const swapped={...plan,rooms:plan.rooms.map(r=>r.family==="control"?{...r,family:"cargo"}:r.family==="cargo"?{...r,family:"control"}:r)};
 expect(()=>assertRoomFamilies(level,swapped)).toThrow("incorrect room role family");
});
