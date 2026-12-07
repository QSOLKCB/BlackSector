// SPDX-License-Identifier: Apache-2.0
import {test,expect} from "bun:test";
import {inspectGLB,budgetIssues,runtimeIssues,imageSize} from "../foundry/glb.js";
import {demoGLB} from "../foundry/demo.js";
test("original embedded fixture counts and no automatic publication approval",()=>{
 const r=inspectGLB(demoGLB());expect(r.triangles).toBe(4);expect(r.vertices).toBe(4);expect(r.images).toEqual([]);
 expect(budgetIssues(r,"elite")).toEqual([]);
 expect(runtimeIssues(r,"elite",null)).toEqual(["redistribution review","asset SHA-256 identity"]);
});
test("malformed headers, external data, unsupported extensions, invalid indices and node cycles reject",()=>{
 const broken=demoGLB();new DataView(broken).setUint32(8,1,true);
 expect(()=>inspectGLB(broken)).toThrow("header");
 for(const [change,error] of [
 [g=>g.buffers[0].uri="https://example.invalid/a.bin","external"],
 [g=>g.extensionsRequired=["KHR_draco_mesh_compression"],"unsupported"],
 [g=>g.accessors[0].count=100,"accessor bounds"],
 [(g,b)=>new DataView(b.buffer).setUint16(48,99,true),"index out of range"],
 [g=>g.nodes[0].children=[0],"node cycle"],
 [g=>g.animations=[{}],"static meshes"],
 [g=>g.nodes[0].translation=[0,1e9,0],"node transform"]
 ])expect(()=>inspectGLB(demoGLB(change))).toThrow(error);
});
test("instance triangle counts and runtime budget are distinct",()=>{
 const r=inspectGLB(demoGLB(g=>{g.nodes.push({mesh:0});g.scenes[0].nodes.push(1);}));
 expect(r.triangles).toBe(8);
 const large={...r,triangles:516184,bytes:12022508,images:[{width:4096,height:4096}]};
 expect(budgetIssues(large,"elite")).toEqual(["file bytes","triangles","texture dimensions"]);
});
test("image header dimensions and reviewed byte identity",()=>{
 const png=new Uint8Array(33),d=new DataView(png.buffer);
 d.setUint32(0,0x89504e47);d.setUint32(4,0x0d0a1a0a);png.set([73,72,68,82],12);d.setUint32(16,4096);d.setUint32(20,2048);
 expect(imageSize(png,"image/png")).toEqual([4096,2048]);
 expect(()=>imageSize(new Uint8Array(2),"image/jpeg")).toThrow();
 const sha256="a".repeat(64),r={...inspectGLB(demoGLB()),sha256},p={licence:"CC0-1.0",source:"original",author:"QSOL",permissionEvidence:"original work",reviewed:true,sha256};
 expect(runtimeIssues(r,"prop",p)).toEqual([]);
 expect(runtimeIssues(r,"prop",{...p,sha256:"b".repeat(64)})).toEqual(["asset SHA-256 identity"]);
 expect(runtimeIssues(r,"prop",{...p,licence:"Pixabay Content License"})).toEqual(["redistribution review"]);
});
test("source mesh scans are bounded before scene traversal",()=>{
 expect(()=>inspectGLB(demoGLB(g=>{
  const p=g.meshes[0].primitives[0];
  g.meshes=[{primitives:Array(65).fill(p)},{primitives:Array(65).fill(p)}];
 }))).toThrow("source primitive budget");
 expect(()=>inspectGLB(demoGLB((g,b)=>new DataView(b.buffer).setFloat32(0,NaN,true)))).toThrow("position range");
});
