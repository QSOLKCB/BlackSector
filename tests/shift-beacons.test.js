// SPDX-License-Identifier: Apache-2.0
import {expect,test} from "bun:test";
import * as T from "../vendor/three/build/three.module.min.js";
import {ShiftBeacons} from "../src/render/shift-beacons.js";
import {EXIT_RANGE,HOLD_RANGE,NODE_RANGE} from "../src/game/shift.js";
import {geometryGLB} from "../scripts/check_shift_beacons.js";
import {inspectGLB} from "../foundry/glb.js";
import receipt from "../docs/evidence/deep-shift-projectors.json";

test("FOUNDRY geometry snapshots cover the allocated projector meshes, even hidden glyphs",()=>{
  for(const [deck,expected] of receipt.fixtures.entries()){
    const nodes=deck===3?[]:[{id:"node",position:[0,0],active:false}];
    const scene=new T.Scene(),markers=new ShiftBeacons(scene,{deck,nodes,exit:[0,0]});
    try{
      markers.update({tick:0,player:{position:[0,0,4]},mission:{nodes,ready:false,linking:deck===2,progress:.5}});
      const bytes=geometryGLB(scene.children[0]);
      const report=inspectGLB(bytes.buffer);
      const allocated=scene.children[0].children.reduce((n,m)=>n+m.geometry.attributes.position.count/3,0);
      expect(report.triangles).toBe(allocated);
      expect(allocated).toBeLessThanOrEqual(2000);
      expect(report.triangles).toBe(expected.triangles);
      expect(report.vertices).toBe(expected.vertices);
      // The committed digest belongs to the recorded Bun build. Other engines
      // can round the last bits of procedural sin/cos differently.
      if(Bun.version===receipt.bun)expect(new Bun.CryptoHasher("sha256").update(bytes).digest("hex")).toBe(expected.sha256);
    }finally{markers.dispose();}
  }
});

test("projectors follow authoritative radii, completion and lift state without owning gameplay",()=>{
  const scene=new T.Scene(),nodes=[{id:"a",position:[10,11],active:false}];
  const markers=new ShiftBeacons(scene,{deck:2,nodes,exit:[40,41]});
  const [uplink,lift]=markers.items;
  const s={tick:0,mission:{nodes,ready:false,linking:false,progress:0},player:{position:[10,0,11]}};
  let releases=0,resources=0;
  scene.traverse(object=>{
    if(!object.isMesh)return;
    if(object.material.transparent)expect(object.material.depthWrite).toBe(false);
    for(const item of [object.geometry,object.material]){
      item.addEventListener("dispose",()=>releases++);
      resources++;
    }
  });
  try{
    expect(uplink.root.position.toArray()).toEqual([10,0,11]);
    expect(lift.root.position.toArray()).toEqual([40,0,41]);
    const before=structuredClone(s);
    markers.update(s);
    expect(s).toEqual(before);
    expect(uplink.symbol.material.opacity).toBe(0);
    expect(uplink.edge.scale.x).toBe(NODE_RANGE);
    expect(lift.edge.scale.z).toBe(EXIT_RANGE);
    expect(lift.symbol.visible).toBe(true);
    expect(lift.descent.visible).toBe(false);
    s.tick=240;
    s.mission.linking=true;
    s.mission.progress=.5;
    markers.update(s);
    expect(uplink.edge.scale.x).toBe(HOLD_RANGE);
    expect(uplink.progress.geometry.drawRange.count).toBe(uplink.progress.geometry.attributes.position.count/2);
    s.mission.linking=false;
    nodes[0].active=true;
    s.mission.ready=true;
    markers.update(s);
    expect(uplink.symbol.visible||uplink.progress.visible||uplink.beam.visible).toBe(false);
    expect(lift.symbol.visible).toBe(false);
    expect(lift.descent.visible).toBe(true);
  }finally{markers.dispose();markers.dispose();}
  expect(scene.children.length).toBe(0);
  expect(releases).toBe(resources);
});
