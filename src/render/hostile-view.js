// SPDX-License-Identifier: Apache-2.0
// Original BlackSector mechanical rigs. All solids are presentation only.
// Conservative upright combat regions are 0.7m body / 0.48m head, height 1.8m.
import * as T from "../../vendor/three/build/three.module.min.js";

const PALETTE=Object.freeze({
 sentinel:Object.freeze({shell:"#647b88",trim:"#b2c3cb",signal:"#ff713d",torso:[.24,.39,.18],head:[.20,.18,.12]}),
 hunter:Object.freeze({shell:"#566d5d",trim:"#a4be93",signal:"#b4ff70",torso:[.19,.35,.17],head:[.16,.18,.16]}),
 guardian:Object.freeze({shell:"#756b7e",trim:"#c4b1ca",signal:"#e79cff",torso:[.28,.38,.18],head:[.22,.17,.10]})
});
export function createHostileRig(role,geometries,make){
 const p=PALETTE[role];if(!p)throw Error("unknown hostile rig");
 const group=new T.Group(),armour=make(p.shell,.73,.34),trim=make(p.trim,.72,.3),joint=make("#222b32",.55,.52);
 const visor=make(p.signal,.25,.32,{emissive:p.signal,emissiveIntensity:2});
 const mesh=(parent,shape,pos,scale,material)=>{
  const m=new T.Mesh(geometries[shape],material);m.position.set(...pos);m.scale.set(...scale);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;
 };
 const ell=(parent,pos,scale,m)=>mesh(parent,"sphere",pos,scale,m);
 const cylinder=(parent,pos,scale,m)=>mesh(parent,"cylinder",pos,scale,m);
 // Rounded torso shell, central core and recessed mechanical details.
 ell(group,[0,.97,0],p.torso,armour);
 ell(group,[0,1.13,.13],[p.torso[0]*.77,.18,.07],trim);
 ell(group,[0,.93,.17],[.10,.13,.045],joint);
 ell(group,[0,.95,.208],[.065,.07,.015],visor);
 cylinder(group,[0,1.38,0],[.10,.12,.10],joint);
 ell(group,[0,1.60,0],p.head,armour);
 // Visor is an actual curved illuminated surface, not a painted rectangle.
 ell(group,[0,1.60,p.head[2]*.86],[p.head[0]*.75,.055,.025],visor);
 if(role==="guardian"){
  ell(group,[0,1.19,-.05],[.27,.14,.15],armour);
  ell(group,[0,1.12,.15],[.20,.09,.055],trim);
 }else if(role==="hunter"){
  ell(group,[0,1.27,-.06],[.16,.10,.15],trim);
  ell(group,[0,1.68,0],[.10,.10,.10],trim);
 }
 const legs=[],arms=[];
 for(const side of [-1,1]){
  const hip=new T.Group();hip.position.set(side*.13,.63,0);group.add(hip);
  ell(hip,[0,0,0],[.09,.09,.09],joint);
  cylinder(hip,[0,-.13,0],[.072,.23,.072],trim);
  ell(hip,[0,-.26,0],[.075,.075,.075],joint);
  cylinder(hip,[0,-.37,0],[.057,.19,.057],armour);
  ell(hip,[0,-.51,.025],[.085,.075,.13],trim);
  legs.push(hip);
  const shoulder=new T.Group();shoulder.position.set(side*.225,1.22,0);group.add(shoulder);
  ell(shoulder,[0,0,0],[.075,.09,.085],trim);
  cylinder(shoulder,[0,-.125,0],[.048,.17,.048],joint);
  ell(shoulder,[0,-.23,.02],[.052,.065,.055],trim);
  cylinder(shoulder,[0,-.31,.035],[.06,.14,.06],armour);
  arms.push(shoulder);
 }
 const bars=[];for(let i=0;i<4;i++)bars.push(ell(group,[-.12+i*.08,1.21,.195],[.026,.018,.013],visor));
 const sensor=ell(group,[0,1.31,.17],[.047,.026,.018],visor);
 const pivot=new T.Group();pivot.add(group);
 return {group:pivot,chassis:group,armour,visor,sensor,legs,arms,bars,previous:null,moved:0};
}
export function hostileGeometries(owned){
 const sphere=new T.SphereGeometry(1,16,10),cylinder=new T.CylinderGeometry(1,1,1,12);
 owned.add(sphere);owned.add(cylinder);
 return {sphere,cylinder};
}
export function updateHostileRig(m,e,s){
 m.group.visible=e.health>0;if(!m.group.visible){m.previous=null;m.moved=0;return;}
 m.group.position.set(...e.position);
 m.group.rotation.y=Math.atan2(s.player.position[0]-e.position[0],s.player.position[2]-e.position[2]);
 const distance=m.previous?Math.hypot(e.position[0]-m.previous[0],e.position[2]-m.previous[2]):0;
 m.moved+=distance*9;m.previous=[...e.position];
 const moving=distance>1e-6;
 m.legs.forEach((leg,i)=>leg.rotation.x=moving?Math.sin(m.moved+i*Math.PI)*.15:0);
 m.arms.forEach((arm,i)=>arm.rotation.x=e.mode==="engage"?-.38:moving?Math.sin(m.moved+i*Math.PI)*-.12:0);
 const hit=s.lastHit?.target===e.id&&s.tick-s.lastHit.tick<=9;
 if(m.suit){
  m.suit.update(m.moved*.75,moving,hit,e.alert);
  return;
 }
 m.armour.emissive.set(hit?"#ff6030":"#000000");m.armour.emissiveIntensity=hit?1.6:0;
 m.visor.emissiveIntensity=hit?4:e.mode==="engage"?2.7:1.3;
 m.sensor.scale.set(.047,e.alert?.037:.026,.018);
 m.bars.forEach((bar,i)=>bar.visible=e.health/e.maxHealth>i/4);
}
