// SPDX-License-Identifier: Apache-2.0
// Offline geometry audit only. No model, SDK or inspector enters the game.
import {mkdtempSync, rmSync, writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join, resolve} from "node:path";
import * as T from "../vendor/three/build/three.module.min.js";
import {ShiftBeacons} from "../src/render/shift-beacons.js";

const pin = "366eeb755ec2dfcaad4fa8af287f48352a447064";

// Capture all allocated triangles, even the hidden lift glyph and unused
// portion of the progress arc. Bake transforms in metres. Geometry only.
export function geometryGLB(root) {
  root.updateMatrixWorld(true);
  const values = [], bounds = new T.Box3();
  root.traverse(object => {
    if (!object.isMesh) return;
    if (object.geometry.index || object.isInstancedMesh) throw Error("expected triangle soup");
    const pos = object.geometry.attributes.position.clone().applyMatrix4(object.matrixWorld);
    bounds.union(new T.Box3().setFromBufferAttribute(pos));
    values.push(...pos.array);
  });
  const positions = new Float32Array(values), byteLength = positions.byteLength;
  const json = new TextEncoder().encode(JSON.stringify({
    asset:{version:"2.0",generator:"BlackSector Deep Shift"}, scene:0,
    scenes:[{nodes:[0]}], nodes:[{mesh:0}],
    meshes:[{primitives:[{attributes:{POSITION:0}}]}],
    buffers:[{byteLength}], bufferViews:[{buffer:0,byteLength}],
    accessors:[{bufferView:0,componentType:5126,type:"VEC3",count:positions.length/3,
      min:bounds.min.toArray(),max:bounds.max.toArray()}]
  }));
  const n = (json.byteLength+3)&~3, bytes = new Uint8Array(28+n+byteLength);
  const data = new DataView(bytes.buffer);
  for (const [offset,value] of [[0,0x46546c67],[4,2],[8,bytes.length],[12,n],
    [16,0x4e4f534a],[20+n,byteLength],[24+n,0x004e4942]]) data.setUint32(offset,value,true);
  bytes.fill(32,20,20+n);
  bytes.set(json,20);
  bytes.set(new Uint8Array(positions.buffer),28+n);
  return bytes;
}

function read(command) {
  const result = Bun.spawnSync(command,{timeout:15000});
  if (!result.success) throw Error("inspection command failed: "+result.stderr.toString());
  return result.stdout.toString().trim();
}

const sha = bytes => new Bun.CryptoHasher("sha256").update(bytes).digest("hex");

if (import.meta.main) {
  if (Bun.argv.length !== 3) throw Error("usage: bun scripts/check_shift_beacons.js /path/to/FOUNDRY");
  const donor = resolve(Bun.argv[2]);
  const git = (...args) => read(["git","-C",donor,...args]);
  if (git("rev-parse","HEAD") !== pin || git("status","--porcelain")) {
    throw Error("expected clean QSOLKCB/FOUNDRY at "+pin);
  }
  const receipt = {
    tool:"QSOLKCB/FOUNDRY", commit:pin, tree:git("rev-parse","HEAD^{tree}"),
    bun:Bun.version, profile:"compact", format:"blacksector.projector-audit.v1",
    renderSourceSha256:sha(await Bun.file(join(import.meta.dir,"../src/render/shift-beacons.js")).bytes()),
    fixtures:[]
  };
  const dir = mkdtempSync(join(tmpdir(),"shift-"));
  try {
    for (const [deck,name] of ["access","coolant","uplink","lift","overload"].entries()) {
      const nodes = deck === 3 ? [] : [{id:"node",position:[0,0],active:false}];
      const scene = new T.Scene(), beacons = new ShiftBeacons(scene,{deck,nodes,exit:[0,0]});
      try {
        beacons.update({tick:0,player:{position:[0,0,4]},mission:{nodes,ready:false,linking:deck===2,progress:.5}});
        const bytes = geometryGLB(scene.children[0]), path = join(dir,name+".glb");
        writeFileSync(path,bytes,{flag:"wx"});
        const report = JSON.parse(read([process.execPath,join(donor,"scripts/asset_foundry.js"),"inspect",path,"compact"]));
        if (report.sha256 !== sha(bytes) || report.previewIssues.length || report.budgetIssues.length) {
          throw Error(name+" rejected by FOUNDRY or changed during inspection");
        }
        const {sha256,triangles,vertices,previewIssues,budgetIssues,runtimeIssues,equivalence,disposition} = report;
        receipt.fixtures.push({name,sha256,bytes:report.bytes,triangles,vertices,
          previewIssues,budgetIssues,runtimeIssues,equivalence,disposition});
      } finally {
        beacons.dispose();
      }
    }
    console.log(JSON.stringify(receipt,null,2));
  } finally {
    rmSync(dir,{recursive:true,force:true});
  }
}
