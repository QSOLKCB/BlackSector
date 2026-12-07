// SPDX-License-Identifier: Apache-2.0
import {test,expect} from "bun:test";
import * as T from "../vendor/three/build/three.core.min.js";
import {generateComplex} from "../src/generation/complex.js";
import {canonical} from "../src/generation/level.js";
import {installIndustrial,animateIndustrial} from "../src/render/industrial-view.js";
import {assertRoomFamilies,assertSurfaceMaterials} from "./support/industrial-contract.js";
test("Generation II themed assembly matches all surface recipes and bounded overhead geometry",()=>{
 const original=Object.getOwnPropertyDescriptor(globalThis,"document");
 const ctx={fillRect(){},strokeRect(){},fillText(){},beginPath(){},moveTo(){},lineTo(){},stroke(){}};
 Object.defineProperty(globalThis,"document",{configurable:true,value:{createElement(){return {width:0,height:0,getContext:()=>ctx};}}});
 try{
  for(const seed of [0,2096]){
   const level=generateComplex(seed).level,before=canonical(level),scene=new T.Scene();
   const view={scene,geos:new Set(),mats:new Set(),textures:new Set(),profile:{texture:128},renderer:{capabilities:{getMaxAnisotropy:()=>8}}};
   const make=(color,metalness,roughness,extra)=>{const m=new T.MeshStandardMaterial({color,metalness,roughness,...extra});view.mats.add(m);return m;};
   const box=(pos,size,m,parent=scene)=>{
    const g=new T.BoxGeometry(...size);view.geos.add(g);const mesh=new T.Mesh(g,m);mesh.position.set(...pos);parent.add(mesh);return mesh;
   };
   try{
    const state=installIndustrial(view,{level,world:{boxes:level.solids}},make,box);
    assertRoomFamilies(level,state.plan);
    const surfaces=assertSurfaceMaterials(scene,state.plan,128);
    expect(surfaces.floorKinds.length).toBe(6);expect(surfaces.ceilingKinds.length).toBe(6);
    expect(view.textures.size<=80&&view.geos.size<=360&&view.mats.size<=80).toBe(true);
    expect(state.plan.mounts.length).toBe(24);
    const bounds=new T.Box3();
    for(const tick of [0,19,73]){
     animateIndustrial(state,tick);scene.updateMatrixWorld(true);
     for(const o of scene.children){
      if(o.userData.industrialKind)continue;
      bounds.setFromObject(o);
      if(bounds.min.y<2.45-1e-5||bounds.max.y>3.2+1e-5)throw Error("overhead bounds");
     }
    }
    expect(canonical(level)).toBe(before);
    console.log(JSON.stringify({seed,rootObjects:scene.children.length,textures:view.textures.size,geometries:view.geos.size,materials:view.mats.size}));
   }finally{for(const g of view.geos)g.dispose();for(const m of view.mats)m.dispose();for(const t of view.textures)t.dispose();}
  }
 }finally{if(original)Object.defineProperty(globalThis,"document",original);else delete globalThis.document;}
},30000);
