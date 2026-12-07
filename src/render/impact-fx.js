// SPDX-License-Identifier: Apache-2.0
import * as T from "../../vendor/three/build/three.module.min.js";
export class ImpactFX{
 constructor(capacity,scene,geos,mats){
  this.capacity=capacity;this.positions=new Float32Array(capacity*3);this.colors=new Float32Array(capacity*3);
  const geo=new T.BufferGeometry();geo.setAttribute("position",new T.BufferAttribute(this.positions,3).setUsage(T.DynamicDrawUsage));geo.setAttribute("color",new T.BufferAttribute(this.colors,3).setUsage(T.DynamicDrawUsage));geo.setDrawRange(0,0);geos.add(geo);
  const mat=new T.PointsMaterial({size:.055,vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending});mats.add(mat);
  this.mesh=new T.Points(geo,mat);this.mesh.frustumCulled=false;scene.add(this.mesh);
 }
 update(s){
  let count=0;
  for(const e of s.feedback){
   if(e.type!=="impact"||count>=this.capacity)continue;
   const age=(s.tick-e.tick)/60;if(age<0||age>.2)continue;
   for(let j=0;j<6&&count<this.capacity;j++){
    const phase=((e.shot??0)*2.399963+j*1.0472),v=.45+(j%3)*.22;
    const i=count++*3,fade=Math.max(0,1-age/.21);
    this.positions.set([e.point[0]+Math.cos(phase)*v*age,e.point[1]+(.6+(j%3)*.35)*age-2*age*age,e.point[2]+Math.sin(phase)*v*age],i);
    this.colors.set([fade,fade*(e.part==="wall"?.65:.22),fade*.08],i);
   }
  }
  const geo=this.mesh.geometry;geo.setDrawRange(0,count);geo.attributes.position.needsUpdate=true;geo.attributes.color.needsUpdate=true;
 }
}
