// SPDX-License-Identifier: Apache-2.0
import {test,expect} from "bun:test";
import * as T from "../vendor/three/build/three.module.min.js";
import {CANDIDATE,checkCandidate,weightSuit,suitInstance,previewActor} from "../src/render/revenant.js";
import {shiftHud} from "../src/render/shift-hud.js";
import {generateShift} from "../src/generation/shift.js";
import {Session} from "../src/game/session.js";

test("local candidate rejects oversized and same-size substituted files before parsing",async()=>{
 let read=false;
 await expect(checkCandidate({size:12022508,arrayBuffer(){read=true;}})).rejects.toThrow("reduced");
 expect(read).toBe(false);
 await expect(checkCandidate(new Blob([new Uint8Array(CANDIDATE.bytes)]))).rejects.toThrow("does not match");
});

test("original suit fixture animates independently on shared geometry, with normalized weights",()=>{
 const geometry=new T.BufferGeometry();
 geometry.setAttribute("position",new T.Float32BufferAttribute([
  -.125,.1,0, .125,.1,0, .25,1.08,0, -.25,1.08,0, .205,1.435,0, 0,1.7,.07, .09,.438,0
 ],3));
 weightSuit(geometry);
 const pos=geometry.attributes.position;
 for(let i=0;i<pos.count;i++){
  const weights=new T.Vector4().fromBufferAttribute(geometry.attributes.skinWeight,i);
  expect(weights.manhattanLength()).toBeCloseTo(1,6);
 }
 const mat=new T.MeshStandardMaterial(),a=suitInstance(geometry,mat),b=suitInstance(geometry,mat);
 try{
  a.update(Math.PI/2,true,true,false);b.update(0,false,false,false);
  for(const m of [a.mesh,b.mesh])m.updateMatrixWorld(true);
  expect(a.mesh.geometry).toBe(b.mesh.geometry);
  expect(a.mesh.material).not.toBe(b.mesh.material);
  expect(a.mesh.skeleton).not.toBe(b.mesh.skeleton);
  const vertex=(m,i)=>m.getVertexPosition(i,new T.Vector3());
  expect(vertex(a.mesh,0).distanceTo(vertex(b.mesh,0))).toBeGreaterThan(.05);
  expect(vertex(a.mesh,5).distanceTo(vertex(b.mesh,5))).toBeLessThan(1e-6);
  expect(a.mesh.material.emissiveIntensity).toBeGreaterThan(b.mesh.material.emissiveIntensity);
  const parent=new T.Group();parent.add(a.mesh,b.mesh);
  a.dispose();
  expect(parent.children).toEqual([b.mesh]);
 }finally{b.dispose();mat.dispose();geometry.dispose();}
});

test("only the training room and Warden start with a local suit, alarm messaging expires",()=>{
 const roster=[{id:"sample"},{id:"warden",marked:true}];
 expect(previewActor({kind:"fixture"},roster)).toBe("sample");
 expect(previewActor({deck:4},roster)).toBe("warden");
 expect(previewActor({deck:0},roster)).toBeNull();
 expect(previewActor({kind:"generated"},roster)).toBeNull();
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
