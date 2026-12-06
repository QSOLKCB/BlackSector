// SPDX-License-Identifier: Apache-2.0
// Adapted from Seclusion v1.9.0, src/city/presentation.js, instrumentGeometry.
// Source commit 9269266c8a1d45c4721149e38a99d54e2ad42b8f.
// Model-space casing recipes with separately animated cells and emitter anchors.
import {SERVICE_PARTS,MUZZLE} from "./service.js";
function model(id,metal,energy,build,muzzles,scale,offset){
 const parts=[];
 const casing=(x,y,z,w,h,l,color,bevel=.18,role="body")=>parts.push(Object.freeze({center:Object.freeze([x,y,z]),size:Object.freeze([w,h,l]),color,bevel,role}));
 build(casing,metal,energy);
 if(id!=="signal"){
  const w=id==="heavy"?1.03:.88,top=id==="heavy"?.48:.33;
  for(let i=0;i<3;i++)casing(w*.5,.055,-.67+i*.16,.026,.085,.088,energy,.18,"emitter");
  for(const x of [-.10,.10])casing(x,top,-.64,.06,.15,.12,"#303f48");
 }
 casing(.13,-.43,-.78,.47,.47,.71,"#393f43");
 for(let i=0;i<3;i++)casing(.28,-.24-i*.09,-.52,.25,.09,.34,"#505457");
 return Object.freeze({parts:Object.freeze(parts),muzzles:Object.freeze(muzzles.map(Object.freeze)),scale,offset,energy});
}
export const MODELS=Object.freeze({
 service:Object.freeze({parts:SERVICE_PARTS,muzzles:Object.freeze([MUZZLE]),scale:.22,offset:.68,energy:"#e6b16a"}),
 pulse:model("pulse","#617e94","#71e9d4",(c,m,e)=>{
  c(0,0,-.32,.88,.52,.92,m,.32);c(0,-.34,-.28,.34,.58,.45,"#283946");c(0,-.13,-.95,.54,.37,.27,"#293b48",.3);
  for(const x of [-.32,.32]){c(x,.02,.44,.38,.38,.87,"#334b58",.37);c(x,.02,.89,.40,.40,.16,e,.40,"emitter");c(x,.02,.99,.20,.20,.08,"#162c33",.38);for(let i=0;i<3;i++)c(x,.02,.15+i*.21,.43,.42,.055,m,.38);}
  c(0,-.43,.06,.59,.38,.46,e,.35,"magazine");c(0,.28,-.24,.53,.12,.53,"#94b0b1");
 },[[-.32,.02,1.06],[.32,.02,1.06]],.25,.66),
 heavy:model("heavy","#735c64","#ed8c6f",(c,m,e)=>{
  c(0,.01,-.48,1.03,.66,1.22,m,.12);c(0,-.06,-1.31,.78,.54,.62,"#2c373e");c(0,-.43,-.58,.45,.68,.5,"#34434a");c(0,-.55,.21,.83,.46,.7,e,.1,"magazine");
  c(0,.02,.66,1.18,.61,.97,"#3b4b53",.1);for(const x of [-.47,.47]){c(x,.14,.19,.34,.42,.76,m,.26);c(x,-.18,.19,.34,.28,.76,e,.23,"emitter");}
  c(0,.03,1.24,1.23,.62,.21,"#786a64",.10);for(const x of [-.31,.31])c(x,.03,1.38,.35,.32,.12,"#15252d",.26);c(0,.4,-.42,.64,.13,.6,"#a8aaa0");
 },[[-.31,.03,1.51],[.31,.03,1.51]],.22,.78),
 signal:model("signal","#4c6661","#c3e184",(c,m,e)=>{
  c(0,-.07,-1.43,.45,.32,1.04,"#2e403d");c(0,-.13,-1.89,.48,.58,.17,m,.1);c(0,.09,-.49,.48,.42,1.12,m,.12);c(0,-.31,-.56,.29,.57,.36,"#354943");
  c(0,-.33,.13,.27,.43,.49,e,.18,"magazine");c(0,.04,.98,.29,.27,1.82,"#334a46",.12);for(const x of [-.19,.19])c(x,.16,.96,.09,.12,1.82,e,.1,"emitter");
  c(0,.04,2.01,.43,.35,.26,m,.14);c(0,.04,2.19,.18,.18,.13,"#14272a");c(0,.38,-.45,.15,.19,.5,"#34434a");c(0,.51,-.35,.35,.35,.96,"#3b5051",.4);c(0,.51,.17,.44,.43,.18,e,.4,"emitter");
 },[[0,.04,2.32]],.19,.79)
});
