// SPDX-License-Identifier: Apache-2.0
// Shared CPU/browser test oracle, not imported by the game.
import {industrialMaterial} from "../../src/render/industrial-data.js";
const recipes=Object.freeze({
 corridor:["tread","ribbed"],machine:["diamond","duct"],cargo:["concrete","corrugated"],
 reactor:["grating","vent"],control:["alloy","recessed"],laboratory:["resin","clean"]
});
export function assertRoomFamilies(level,plan){
 const expected=level.kind==="fixture"?["machine"]:["cargo","control","laboratory","machine","reactor"];
 const actual=[...new Set(plan.rooms.map(r=>r.family))].sort();
 if(JSON.stringify(actual)!==JSON.stringify(expected))throw Error("incorrect room family set: "+actual.join(","));
 if(plan.rooms.length!==level.rooms.length||new Set(plan.rooms.map(r=>r.id)).size!==level.rooms.length)throw Error("incorrect room identities");
 for(const room of level.rooms){
  const row=plan.rooms.find(r=>r.id===room.id);
  const allowed=room.role==="fixture"?["machine"]:room.role==="entry"||room.role==="exit"?["control"]:room.role==="supply"?["cargo"]:["machine","reactor","laboratory"];
  if(!row||!allowed.includes(row.family))throw Error("incorrect room role family: "+room.id);
 }
}
const near=(a,b)=>Math.abs(a-b)<1e-5;
export function assertSurfaceMaterials(scene,plan,size){
 const meshes=scene.children.filter(o=>o.userData.industrialKind==="surface");
 if(meshes.length!==plan.patches.length*2)throw Error("incorrect assembled surface count");
 const remaining=new Set(meshes),expected=new Map(),verified=new Set();
 const counts={floor:0,ceiling:0},used={floor:new Set(),ceiling:new Set()};
 for(const patch of plan.patches){
  const kinds=recipes[patch.family];if(!kinds)throw Error("unknown surface family");
  for(const [index,side,y] of [[0,"floor",0],[1,"ceiling",3.2]]){
   // Match physical patch bounds and plane height, not array order or a recipe tag.
   const mesh=[...remaining].find(o=>{
    if(!o.isMesh)return false;
    o.geometry.computeBoundingBox();const {min,max}=o.geometry.boundingBox;
    return near(min.x,patch.x)&&near(max.x,patch.x+patch.w)&&near(min.z,patch.z)&&near(max.z,patch.z+patch.h)&&near(min.y,y)&&near(max.y,y);
   });
   if(!mesh)throw Error("missing assembled "+side+" patch");
   remaining.delete(mesh);
   const kind=kinds[index],m=mesh.material;
   if(!m||m.aoMap!==m.roughnessMap||m.aoMap!==m.metalnessMap)throw Error("invalid packed maps for "+kind);
   if(!expected.has(kind))expected.set(kind,industrialMaterial(kind,size));
   const data=expected.get(kind);
   for(const [name,texture] of [["color",m.map],["normal",m.normalMap],["packed",m.aoMap]]){
    if(texture?.image?.width!==size||texture.image.height!==size||texture.channel!==0)throw Error("invalid texture for "+kind+"/"+name);
    // A texture reused for the wrong recipe must still be checked.
    const key=kind+":"+name+":"+texture.uuid;
    if(!verified.has(key)){
     const a=texture.image.data,b=data[name];
     if(!a||a.length!==b.length||!a.every((v,i)=>v===b[i]))throw Error("surface material mismatch: "+kind+"/"+name);
     verified.add(key);
    }
   }
   counts[side]++;used[side].add(kind);
  }
 }
 return {counts,floorKinds:[...used.floor].sort(),ceilingKinds:[...used.ceiling].sort()};
}
