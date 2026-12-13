// SPDX-License-Identifier: Apache-2.0
// Optional, in-memory preview of the owner's AF-BENCH-001 candidate.
// Only the accepted identity is decoded. No model data is shipped or fetched.
import * as T from "../../vendor/three/build/three.module.min.js";
import {inspectGLB,budgetIssues} from "../../foundry/glb.js";

export const CANDIDATE = Object.freeze({
  bytes:3993072, sha256:"cdb2310ab900c395093390e48da2b8a22f63b71364541a2c52edcf24ea9274a6",
  triangles:28199, dimension:2048
});

export async function checkCandidate(file) {
  if(file?.size!==CANDIDATE.bytes)throw Error("Choose the reduced 3,993,072-byte Revenant GLB.");
  const buffer=await file.arrayBuffer();
  if(buffer.byteLength!==CANDIDATE.bytes)throw Error("Incomplete file.");
  if(!globalThis.crypto?.subtle)throw Error("Open BlackSector on localhost to verify the file.");
  const digest=new Uint8Array(await crypto.subtle.digest("SHA-256",buffer));
  const hash=Array.from(digest,v=>v.toString(16).padStart(2,"0")).join("");
  if(hash!==CANDIDATE.sha256)throw Error("The GLB does not match FOUNDRY’s Revenant candidate.");
  const report=inspectGLB(buffer,{maxTextureSize:CANDIDATE.dimension});
  if(budgetIssues(report,"elite").length||report.triangles!==CANDIDATE.triangles)
    throw Error("Model exceeds the local preview budget.");
  return buffer;
}

// In the fitted +Z-forward metre frame, separate the cuffs from the coat
// before blending the shoulder, hip and knee seams. CPU setup happens once.
// The bind pose is static. Bone weights never affect the simulation.
export function weightSuit(geometry) {
  const pos=geometry.getAttribute("position");
  const indices=new Uint16Array(4*pos.count), weights=new Float32Array(4*pos.count);
  const smooth=T.MathUtils.smoothstep;
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),w=Math.abs(x);
    // Ease the shoulders inside the narrower upper region for any yaw.
    // The authored GLB remains untouched on disk.
    const fit=1-.18*smooth(y,1.23,1.385);
    pos.setXYZ(i,x*fit,y,pos.getZ(i)*fit);
    const side=x<0?1:5;
    const arm=y>.735 && w>.19;
    const joint=arm?side+2:side;
    const limb=arm?smooth(w,.19,.244)*(1-smooth(y,1.34,1.51)):
      (1-smooth(y,.73,.95))*smooth(w,0,.06);
    const lower=1-(arm?smooth(y,1.02,1.19):smooth(y,.35,.52));
    const j=i*4;
    indices[j+1]=joint;
    indices[j+2]=joint+1;
    weights[j]=1-limb;
    weights[j+1]=limb*(1-lower);
    weights[j+2]=limb*lower;
  }
  pos.needsUpdate=true;
  geometry.setAttribute("skinIndex",new T.Uint16BufferAttribute(indices,4));
  geometry.setAttribute("skinWeight",new T.Float32BufferAttribute(weights,4));
  return geometry;
}

export function suitInstance(geometry,base) {
  const root=new T.Bone(), bones=[root];
  function bone(parent,x,y,z){
    const b=new T.Bone();b.position.set(x,y,z);parent.add(b);bones.push(b);return b;
  }
  for(const side of [-1,1]){
    const hip=bone(root,side*.105,.852,0);
    bone(hip,0,-.417,0);
    const shoulder=bone(root,side*.228,1.42,0);
    bone(shoulder,0,-.32,0);
  }
  const material=base.clone();
  material.metalness=.12;
  material.roughness=.7;
  material.emissiveMap=base.map;
  const mesh=new T.SkinnedMesh(geometry,material);
  mesh.name="Revenant";
  mesh.castShadow=true;mesh.receiveShadow=true;
  mesh.add(root);
  const skeleton=new T.Skeleton(bones);
  mesh.bind(skeleton);
  // Conservative sphere includes every articulated pose. Do not rescan
  // 84,563 skinned vertices on each view, or clip a moving foot.
  mesh.boundingSphere=new T.Sphere(new T.Vector3(0,.9,0),1.12);
  return {mesh,update(phase,moving,hit,alert){
    const swing=moving?Math.sin(phase):0;
    for(const n of [1,5]){
      const stride=n===1?swing:-swing;
      // Lift the advancing shoe clear of the floor as its toe rotates down.
      bones[n].position.y=.852+Math.max(.042*stride,-.030*stride);
      bones[n].rotation.x=.24*stride;
      bones[n+1].rotation.x=.28*Math.max(0,-stride);
      bones[n+2].rotation.x=-.125*stride;
      bones[n+3].rotation.x=alert?-.18:-.07;
    }
    material.emissive.set(hit?0xff6240:alert?0xff955b:0xc9d9eb);
    material.emissiveIntensity=hit?3.4:alert?1.5:.8;
  },dispose(){
    mesh.removeFromParent();
    skeleton.dispose();
    material.dispose();
  }};
}

export async function loadRevenant(file) {
  const bytes=await checkCandidate(file);
  const {loadLocalModel,disposeModel}=await import("../../foundry/model.js");
  const {group,size}=await loadLocalModel(bytes,CANDIDATE.dimension);
  try{
    const parts=[];
    group.traverse(o=>{if(o.isMesh)parts.push(o);});
    if(parts.length!==1||!parts[0].material.map||Math.abs(size[1]-1.8)>1e-5||Math.max(size[0],size[2])>.7)
      throw Error("Unexpected model bounds or material.");
    const {geometry,material,matrixWorld}=parts[0];
    // The verified static suit looks along +X. Bake the fitted transform
    // before adding the per-instance skeleton under each actor's +Z pivot.
    geometry.applyMatrix4(new T.Matrix4().makeRotationY(-Math.PI/2).multiply(matrixWorld));
    weightSuit(geometry);
    let closed=false;
    return {
      create(){
        if(closed)throw Error("The model has been removed.");
        return suitInstance(geometry,material);
      },
      // Renderer lifetime is one deck. Release its GPU buffers but retain
      // the decoded private bitmap for the next deck until explicitly cleared.
      releaseGPU(){geometry.dispose();material.map.dispose();},
      dispose(){if(!closed){closed=true;disposeModel(group);}}
    };
  }catch(error){disposeModel(group);throw error;}
}

export function previewActor(level,roster){
  if(level.kind==="fixture")return roster[0]?.id;
  if(level.deck===4)return roster.find(e=>e.marked)?.id;
  return null;
}
