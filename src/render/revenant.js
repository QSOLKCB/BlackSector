// SPDX-License-Identifier: Apache-2.0
// Game skin adapted from UXC SANI via Pixabay. Asset terms and provenance
// are separate from this code. See docs/REVENANT.md.
import * as T from "../../vendor/three/build/three.module.min.js";

export const REVENANT=Object.freeze({
  bytes:360996,vertices:19179,triangles:28199,
  sha256:"96a732793efdb754092af685b76ab0b6e59a21efcb95bad077eed8f6928db71b"
});
const url=new URL("../../assets/revenant.bin",import.meta.url);

// BSR1 has one bounded layout, no external references or payload-defined
// allocation sizes. The game owns all bone transforms and materials.
export function decodeSuit(buffer){
  if(buffer.byteLength!==REVENANT.bytes)throw Error("Unexpected suit size");
  const data=new DataView(buffer);
  const {vertices:n,triangles}=REVENANT;
  if(data.getUint32(0)!==0x42535231||data.getUint32(4,true)!==n||data.getUint32(8,true)!==3*triangles)
    throw Error("Invalid suit header");
  const xyz=new Float32Array(3*n),uv=new Float32Array(2*n);
  const joints=new Uint16Array(4*n),weights=new Float32Array(4*n);
  const indices=new Uint16Array(3*triangles);
  let p=12;
  for(let i=0;i<n;i++,p+=10){
    const x=data.getInt16(p,true)/16384,y=data.getInt16(p+2,true)/16384,z=data.getInt16(p+4,true)/16384;
    const bone=data.getUint8(p+6),a=data.getUint8(p+7),b=data.getUint8(p+8);
    if(y<0||y>1.8||Math.hypot(x,z)>(y>=1.4?.24:.35))throw Error("Suit outside actor bounds");
    if(!(bone&1)||bone>7||a+b>255)throw Error("Invalid suit skin");
    xyz[3*i]=x;xyz[3*i+1]=y;xyz[3*i+2]=z;
    uv[i*2]=(data.getUint8(p+9)+.5)/256;uv[i*2+1]=.5;
    joints[4*i+1]=bone;joints[4*i+2]=bone+1;
    weights[4*i]=(255-a-b)/255;weights[4*i+1]=a/255;weights[4*i+2]=b/255;
  }
  for(let i=0;i<indices.length;i++,p+=2){
    const index=data.getUint16(p,true);
    if(index>=n)throw Error("Invalid suit index");
    indices[i]=index;
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.BufferAttribute(xyz,3));
  geometry.setAttribute("uv",new T.BufferAttribute(uv,2));
  geometry.setAttribute("skinIndex",new T.BufferAttribute(joints,4));
  geometry.setAttribute("skinWeight",new T.BufferAttribute(weights,4));
  geometry.setIndex(new T.BufferAttribute(indices,1));
  geometry.computeVertexNormals();
  return geometry;
}

// The same cool steel ramp supplies diffuse and emissive colour. This keeps
// the charcoal suit and white mask legible under the alarm and hit lights.
function suitFinish(){
  const rgba=new Uint8ClampedArray(256*4);
  for(let i=0;i<256;i++){
    rgba[i*4]=i*.96;rgba[i*4+1]=i*1.03;rgba[i*4+2]=i*1.12;rgba[i*4+3]=255;
  }
  const map=new T.DataTexture(new Uint8Array(rgba.buffer),256,1);
  map.colorSpace=T.SRGBColorSpace;
  map.minFilter=map.magFilter=T.LinearFilter;
  map.needsUpdate=true;
  return new T.MeshStandardMaterial({map});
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
  // 19,179 skinned vertices on each view, or clip a moving foot.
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

export async function loadRevenant(){
  // The portable build supplies a data URL. Both paths use the same pinned
  // fetch integrity check and bounded decoder, even without a web server.
  const payload=document.getElementById("revenant-data");
  const source=payload?"data:application/octet-stream;base64,"+payload.textContent:url;
  const integrity="sha256-"+btoa(String.fromCharCode(...REVENANT.sha256.match(/../g).map(v=>parseInt(v,16))));
  const response=await fetch(source,{mode:"same-origin",redirect:"error",integrity,signal:AbortSignal.timeout(8000)});
  if(!response.ok)throw Error("Missing Revenant game asset");
  const geometry=decodeSuit(await response.arrayBuffer()),base=suitFinish();
  let closed=false;
  function releaseGPU(){geometry.dispose();base.map.dispose();}
  return {
    create(){
      if(closed)throw Error("Revenant already disposed");
      return suitInstance(geometry,base);
    },
    releaseGPU,
    dispose(){if(!closed){closed=true;releaseGPU();base.dispose();}}
  };
}

export function revenantActor(level,roster){
  if(level.kind==="fixture")return roster[0]?.id;
  if(level.deck===4)return roster.find(e=>e.marked)?.id;
  return null;
}
