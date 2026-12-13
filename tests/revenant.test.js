// SPDX-License-Identifier: Apache-2.0
import {test,expect} from "bun:test";
import * as T from "../vendor/three/build/three.module.min.js";
import {REVENANT,decodeSuit,suitInstance,revenantActor} from "../src/render/revenant.js";
import {shiftHud} from "../src/render/shift-hud.js";
import {generateShift} from "../src/generation/shift.js";
import {Session} from "../src/game/session.js";

const bytes=await Bun.file(new URL("../assets/revenant.bin",import.meta.url)).arrayBuffer();

test("packaged suit has the pinned digest, indexed triangles and correct binding",async()=>{
 expect(bytes.byteLength).toBe(REVENANT.bytes);
 const digest=await crypto.subtle.digest("SHA-256",bytes);
 expect(Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,"0")).join("")).toBe(REVENANT.sha256);
 const g=decodeSuit(bytes);
 try{
  expect(g.index.count).toBe(REVENANT.triangles*3);
  expect(g.attributes.position.count).toBe(REVENANT.vertices);
  const w=new T.Vector4(),j=new T.Vector4(),used=new Set();
  for(let i=0;i<REVENANT.vertices;i++){
   w.fromBufferAttribute(g.attributes.skinWeight,i);
   j.fromBufferAttribute(g.attributes.skinIndex,i);
   if(Math.abs(w.manhattanLength()-1)>1e-6)throw Error("bad weights");
   for(let k=0;k<4;k++)if(w.getComponent(k)>0)used.add(j.getComponent(k));
  }
  expect([...used].sort()).toEqual([0,1,2,3,4,5,6,7,8]);
 }finally{g.dispose();}
});

test("bounded suit decoder rejects bad headers, positions, joints, weights and indices",()=>{
 expect(()=>decodeSuit(bytes.slice(1))).toThrow("size");
 for(const [offset,value,error] of [
  [0,0,"header"],[4,0,"header"],[8,0,"header"],[12,6553,"bounds"],
  [18,9,"skin"],[19,65535,"skin"],[bytes.byteLength-2,65535,"index"]
 ]){
  const copy=bytes.slice(0);
  new DataView(copy).setUint16(offset,value,true);
  expect(()=>decodeSuit(copy)).toThrow(error);
 }
});

test("two suits share the fitted geometry with independent animation, hits and disposal",()=>{
 const geometry=decodeSuit(bytes);
 const heights=geometry.attributes.position;
 let ankle=-1,mask=-1;
 for(let i=0;i<heights.count;i++){
  if(heights.getY(i)<.12)ankle=i;
  if(heights.getY(i)>1.66)mask=i;
 }
 expect(ankle).toBeGreaterThanOrEqual(0);
 expect(mask).toBeGreaterThanOrEqual(0);
 const mat=new T.MeshStandardMaterial(),a=suitInstance(geometry,mat),b=suitInstance(geometry,mat);
 try{
  a.update(Math.PI/2,true,true,false);b.update(0,false,false,false);
  for(const m of [a.mesh,b.mesh])m.updateMatrixWorld(true);
  expect(a.mesh.geometry).toBe(b.mesh.geometry);
  expect(a.mesh.material).not.toBe(b.mesh.material);
  expect(a.mesh.skeleton).not.toBe(b.mesh.skeleton);
  const vertex=(m,i)=>m.getVertexPosition(i,new T.Vector3());
  expect(vertex(a.mesh,ankle).distanceTo(vertex(b.mesh,ankle))).toBeGreaterThan(.05);
  expect(vertex(a.mesh,mask).distanceTo(vertex(b.mesh,mask))).toBeLessThan(1e-6);
  expect(a.mesh.material.emissiveIntensity).toBeGreaterThan(b.mesh.material.emissiveIntensity);
  const parent=new T.Group();parent.add(a.mesh,b.mesh);
  a.dispose();
  expect(parent.children).toEqual([b.mesh]);
 }finally{b.dispose();mat.dispose();geometry.dispose();}
});

test("only the training room and Warden start with Revenant, alarm messaging expires",()=>{
 const roster=[{id:"sample"},{id:"warden",marked:true}];
 expect(revenantActor({kind:"fixture"},roster)).toBe("sample");
 expect(revenantActor({deck:4},roster)).toBe("warden");
 expect(revenantActor({deck:0},roster)).toBeNull();
 expect(revenantActor({kind:"generated"},roster)).toBeNull();
 const run=new Session(generateShift(2096,0).level);
 const s=run.snapshot();s.tick=1;
 Object.assign(s.mission,{ready:true,alarmTick:1,returning:["a","b"]});
 expect(shiftHud(s,run.level.exit).prompt).toContain("2 machines");
 s.mission.returning.pop();
 expect(shiftHud(s,run.level.exit).prompt).toContain("1 machine reactivated");
 s.mission.returning.pop();
 expect(shiftHud(s,run.level.exit).prompt).toContain("Patrols alerted");
 s.tick=211;
 expect(shiftHud(s,run.level.exit).prompt).toBe("");
});
