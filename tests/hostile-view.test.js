// SPDX-License-Identifier: Apache-2.0
import {test,expect} from "bun:test";
import * as T from "../vendor/three/build/three.core.min.js";
import {createHostileRig,hostileGeometries,updateHostileRig} from "../src/render/hostile-view.js";
import {ROLES} from "../src/game/hostiles.js";

test("rounded rigs share two geometries and animated vertices stay inside authoritative regions",()=>{
 const geos=new Set(),mats=new Set(),g=hostileGeometries(geos);
 const make=(color,metalness,roughness,extra)=>{const m=new T.MeshStandardMaterial({color,metalness,roughness,...extra});mats.add(m);return m;};
 const vertex=new T.Vector3();
 try{
  for(const role of Object.keys(ROLES)){
   const rig=createHostileRig(role,g,make);
   for(let i=0;i<32;i++)for(const mode of ["guard","engage","pursue"]){
    const yaw=i*Math.PI/16;
    rig.moved=i*.4;rig.previous=[-.1,0,0];
    updateHostileRig(rig,{id:"enemy-0",role,position:[0,0,0],health:40,maxHealth:ROLES[role].health,mode,alert:true},
     {player:{position:[Math.sin(yaw)*10,0,Math.cos(yaw)*10]},tick:1,lastHit:null});
    rig.group.updateMatrixWorld(true);
    rig.group.traverse(o=>{
     if(!o.isMesh)return;
     const pos=o.geometry.attributes.position;
     for(let j=0;j<pos.count;j++){
      vertex.fromBufferAttribute(pos,j).applyMatrix4(o.matrixWorld);
      const limit=vertex.y>=1.4?.24:.35;
      if(vertex.y<0||vertex.y>1.8+1e-5||Math.abs(vertex.x)>limit+1e-5||Math.abs(vertex.z)>limit+1e-5)
       throw Error(role+" mesh outside hit region: "+vertex.toArray());
     }
    });
   }
   updateHostileRig(rig,{id:"enemy-0",role,health:0},{});
   expect(rig.group.visible).toBe(false);
  }
  expect(geos.size).toBe(2);
 }finally{for(const geo of geos)geo.dispose();for(const mat of mats)mat.dispose();}
},20000);
