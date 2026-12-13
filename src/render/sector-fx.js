// SPDX-License-Identifier: Apache-2.0
// Cosmetic wear and mechanical breakup. All ages are simulation ticks, so
// pausing, skipping WebGL frames or redrawing a frame cannot advance the FX.
import * as T from "../../vendor/three/build/three.module.min.js";

const TAU=Math.PI*2, smooth=T.MathUtils.smoothstep;
const steel=new T.Color("#91abb9"),charcoal=new T.Color("#313e4c"),copper=new T.Color("#de8949");
const hot=new T.Color(8,2.9,.46), arc=new T.Color(.62,3,8);
const smoke=new T.Color("#788290"),soot=new T.Color("#110e0c");
const vapour=["#bee2ec","#b2e7ff","#ffae7b","#c1bbff","#a5f5e9"].map(c=>new T.Color(c));
const floorFace=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-Math.PI/2);
function noise(n){
 n=Math.imul(n^(n>>>16),0x7feb352d);
 n=Math.imul(n^(n>>>15),0x846ca68b);
 return ((n^(n>>>16))>>>0)/4294967296;
}

// A single textured batch for rotating steam billboards and marks lying
// flat on actual surfaces. Per-vertex alpha lets each patch fade separately.
class Plumes{
 constructor(view,capacity){
  const size=64,pixels=new Uint8Array(size*size*4).fill(255);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   const u=(x+.5)/size*2-1,v=(y+.5)/size*2-1;
   const r=Math.hypot(u,v)+.085*Math.sin(u*13+v*5)*Math.cos(v*16)+.035*Math.sin(u*28-v*25);
   pixels[(y*size+x)*4+3]=255*(1-smooth(r,.02,1))*(.8+.2*noise(y*size+x));
  }
  const texture=new T.DataTexture(pixels,size,size);
  texture.magFilter=texture.minFilter=T.LinearFilter;
  texture.needsUpdate=true;view.textures.add(texture);
  const g=new T.BufferGeometry(),indices=[],uv=[];
  for(let i=0;i<capacity;i++){
   const n=i*4;
   indices.push(n,n+1,n+2,n,n+2,n+3);uv.push(0,0,1,0,1,1,0,1);
  }
  g.setIndex(indices);g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  this.xyz=new T.BufferAttribute(new Float32Array(capacity*12),3).setUsage(T.DynamicDrawUsage);
  this.rgba=new T.BufferAttribute(new Float32Array(capacity*16),4).setUsage(T.DynamicDrawUsage);
  g.setAttribute("position",this.xyz);g.setAttribute("color",this.rgba);
  const m=new T.MeshBasicMaterial({map:texture,vertexColors:true,transparent:true,depthWrite:false});
  view.geos.add(g);view.mats.add(m);
  this.mesh=new T.Mesh(g,m);this.mesh.frustumCulled=false;view.scene.add(this.mesh);
  this.capacity=capacity;this.count=0;
  this.right=new T.Vector3();this.up=new T.Vector3();
 }
 add(x,y,z,face,radius,roll,color,alpha){
  if(this.count>=this.capacity||alpha<=0)return;
  const c=radius*Math.cos(roll),s=radius*Math.sin(roll);
  const a=this.right.set(c,s,0).applyQuaternion(face),b=this.up.set(-s,c,0).applyQuaternion(face);
  const i=this.count++*4;
  this.xyz.setXYZ(i,x-a.x-b.x,y-a.y-b.y,z-a.z-b.z);
  this.xyz.setXYZ(i+1,x+a.x-b.x,y+a.y-b.y,z+a.z-b.z);
  this.xyz.setXYZ(i+2,x+a.x+b.x,y+a.y+b.y,z+a.z+b.z);
  this.xyz.setXYZ(i+3,x-a.x+b.x,y-a.y+b.y,z-a.z+b.z);
  for(let j=0;j<4;j++)this.rgba.setXYZW(i+j,color.r,color.g,color.b,alpha);
 }
 finish(){
  this.mesh.visible=this.count>0;
  this.mesh.geometry.setDrawRange(0,this.count*6);
  if(this.count)this.xyz.needsUpdate=this.rgba.needsUpdate=true;
 }
}

function instances(view,g,m,capacity){
 view.geos.add(g);view.mats.add(m);
 const batch=new T.InstancedMesh(g,m,capacity);
 batch.frustumCulled=false;batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
 batch.setColorAt(0,steel);batch.instanceColor.setUsage(T.DynamicDrawUsage);
 batch.count=0;view.scene.add(batch);
 return batch;
}

// Only place marks on a supporting face of the existing solid. Trim at edges
// to avoid floating decals across a doorway or beside a narrow equipment case.
function scar(boxes,point,tick,seed){
 for(const b of boxes){
  if(!point.every((v,k)=>v>=b.min[k]-.001&&v<=b.max[k]+.001))continue;
  for(let k=0;k<3;k++){
   const side=Math.sign(point[k]-b.center[k]);
   if(Math.abs(point[k]-(side>0?b.max[k]:b.min[k]))>.001)continue;
   const u=(k+1)%3,v=(k+2)%3;
   const radius=Math.min(.17,point[u]-b.min[u],b.max[u]-point[u],point[v]-b.min[v],b.max[v]-point[v]);
   if(radius<.025)continue;
   const normal=new T.Vector3().setComponent(k,side);
   const face=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),normal);
   const pos=new T.Vector3(...point).addScaledVector(normal,.016);
   return {pos,face,radius,tick,seed,metal:b.material==="cover"};
  }
 }
}

export class SectorFX{
 constructor(view,run){
  this.detail=view.profile.particles/48;
  this.deck=run.level.kind==="shift"?run.level.deck:0;
  this.floor=run.world.floor;
  this.surfaces=run.world.boxes.filter(b=>b.material==="cover"||b.material==="wall");
  this.vents=run.level.rooms.map((r,i)=>({
   x:r.x+r.w/2+1.5,z:r.z+r.h/2,seed:run.level.acceptedSeed+173*i
  }));
  this.fragments=5+3*this.detail;
  this.shards=instances(view,new T.CylinderGeometry(.8,1,1,6),
   new T.MeshStandardMaterial({metalness:.52,roughness:.45,flatShading:true}),6*this.fragments);
  this.sparks=instances(view,new T.BoxGeometry(1,1,1),
   new T.MeshBasicMaterial({transparent:true,blending:T.AdditiveBlending,depthWrite:false}),48+this.detail*48);
  this.plumes=new Plumes(view,48+this.detail*32);
  this.pivot=new T.Object3D();this.color=new T.Color();
  this.bursts=[];this.scars=[];this.seen=new Map();this.tick=-1;
 }
 observe(s){
  if(this.tick===s.tick)return;
  if(s.tick<this.tick){this.bursts.length=this.scars.length=0;this.seen.clear();}
  this.tick=s.tick;
  for(const enemy of s.enemies){
   if(enemy.health>0||enemy.deadAt===null||this.seen.get(enemy.id)===enemy.deadAt)continue;
   this.seen.set(enemy.id,enemy.deadAt);
   const tick=enemy.deadAt+1;
   if(s.tick-tick>360)continue;
   const [x,,z]=enemy.position,seed=tick+enemy.deaths*31;
   const pieces=[];
   for(let i=0;i<this.fragments;i++){
    const k=seed*23+i*7,a=i*2.4+noise(k)*.3,r=.52+noise(k+1)*.98;
    const dx=r*Math.cos(a),dz=r*Math.sin(a);
    // Limit the flight once at breakup. No per-frame collision queries
    // and no new colliders or changes to the canonical floor.
    let travel=1;
    while(travel>=.125&&!this.floor.clear([x,z],[x+dx*travel,z+dz*travel]))travel*=.5;
    if(travel<.125)travel=0;
    const h=.36+1.26*noise(k+2),vy=.6+2.6*noise(k+3);
    const fall=(vy+Math.sqrt(vy*vy+19.62*h))/9.81;
    pieces.push({dx:dx*travel,dz:dz*travel,h,vy,fall,a,size:.07+.12*noise(k+4)});
   }
   if(this.bursts.length===6)this.bursts.shift();
   this.bursts.push({x,z,seed,tick,pieces,guardian:enemy.role==="guardian"});
  }
  for(const e of s.events)if(e.type==="impact"&&e.part==="wall"){
   const mark=scar(this.surfaces,e.point,s.tick,e.shot);
   if(!mark)continue;
   if(this.scars.length===8+8*this.detail)this.scars.shift();
   this.scars.push(mark);
  }
 }
 spray(x,y,z,seed,age,color,count,speed){
  if(age>.65)return;
  const batch=this.sparks,p=this.pivot;
  for(let i=0;i<count&&batch.count<batch.instanceMatrix.count;i++){
   const k=seed*47+i*3,life=.21+.44*noise(k);
   if(age>=life)continue;
   const a=TAU*noise(k+1),vy=(noise(k+2)*1.8-.43)*speed;
   const r=(.48+noise(k+3)*.52)*speed,py=y+age*(vy-4.905*age);
   if(py<.02||py>3.17)continue;
   p.position.set(x+Math.sin(a)*r*age,py,z+Math.cos(a)*r*age);
   p.rotation.set(-Math.atan2(vy-9.81*age,r),a,0,"YXZ");
   p.scale.set(.012,.012,.028+speed*.042*(1-age/life));p.updateMatrix();
   batch.setMatrixAt(batch.count,p.matrix);
   batch.setColorAt(batch.count++,this.color.copy(color).multiplyScalar(1-age/life));
  }
 }
 breakup(b,age,face){
  if(age>=6)return;
  const {x,z,seed,pieces,guardian}=b,fade=1-smooth(age,4,6),p=this.pivot;
  this.plumes.add(x,.013,z,floorFace,.9,seed,soot,.85*fade);
  this.spray(x,1.04,z,seed,age,guardian?arc:hot,18+this.detail*7,3.5);
  for(let i=0;i<pieces.length;i++){
   const {dx,dz,h,vy,fall,a,size}=pieces[i];
   const t=Math.max(0,age-fall),bounce=.23*(9.81*fall-vy);
   const landed=age>=fall;
   const y=landed?Math.max(0,t*(bounce-4.905*t)):h+age*(vy-4.905*age);
   const travel=.85*Math.min(1,age/fall)+.15*Math.min(1,t/.35);
   const settle=smooth(t,0,2*bounce/9.81);
   p.position.set(x+dx*travel,.028+y,z+dz*travel);
   p.rotation.set((a+age*8)*(1-settle),a+Math.min(age,fall)*4,age*7*(1-settle));
   p.scale.set(size*fade,.047*fade,size*.52*fade);p.updateMatrix();
   this.shards.setMatrixAt(this.shards.count,p.matrix);
   this.shards.setColorAt(this.shards.count++,i%4===0?copper:i%2?charcoal:steel);
  }
  for(let j=0;j<3+this.detail;j++){
   const a=age-j*.12;
   if(a<0||a>1.6)continue;
   const q=seed+j*2.4;
   this.plumes.add(x+.28*Math.sin(q+a),.88+.9*a,z+.28*Math.cos(q+a),face,
    .25+.46*a,q+a*.7,a<.18?hot:smoke,.62*(1-a/1.6));
  }
 }
 update(s,face){
  this.observe(s);
  this.shards.count=this.sparks.count=this.plumes.count=0;
  for(const b of this.bursts)this.breakup(b,(s.tick-b.tick)/60,face);
  for(const mark of this.scars){
   const age=(s.tick-mark.tick)/60;
   if(age>16)continue;
   const {pos:{x,y,z},seed,metal,radius}=mark;
   this.plumes.add(x,y,z,mark.face,radius,0,soot,1-smooth(age,13,16));
   this.spray(x,y,z,seed,age,metal?arc:hot,metal?11:5,metal?2.4:1.6);
   if(metal&&age<1.8)this.plumes.add(x,y+age*.46,z,face,.08+.24*age,age+seed,smoke,.5*(1-age/1.8));
  }
  const [px,,pz]=s.player.position;
  const hotDeck=this.deck===2||this.deck===4,urgent=s.mission?.deadline!=null;
  for(const {x,z,seed} of this.vents){
   const d=Math.hypot(px-x,pz-z);
   if(d>18)continue;
   const phase=(s.tick+Math.floor(noise(seed)*260))%(urgent?97:265);
   if(hotDeck||this.deck===3)this.spray(x,2.59,z,seed,phase/60,this.deck===3?arc:hot,7+this.detail*2,1.25);
   // Coolant falls from freezer coils, warm vapour drifts under intake pipes.
   const n=3+this.detail;
   for(let j=0;j<n;j++){
    const f=((s.tick/130)+noise(seed)+j/n)%1;
    const q=seed+f*3.2,opacity=(1-smooth(d,11,18))*(this.deck===1?.44:.29);
    this.plumes.add(x+.34*f*Math.cos(q),2.64-f*(this.deck===1?1.64:.67),z+.54*f,face,
     .12+.52*f,q,vapour[this.deck],opacity*Math.sin(f*Math.PI));
   }
  }
  this.plumes.finish();
  for(const m of [this.shards,this.sparks]){
   m.visible=m.count>0;
   if(m.count)m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true;
  }
 }
 dispose(){
  this.shards.dispose();this.sparks.dispose();
  this.shards.removeFromParent();this.sparks.removeFromParent();this.plumes.mesh.removeFromParent();
 }
}
