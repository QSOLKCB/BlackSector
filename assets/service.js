// SPDX-License-Identifier: Apache-2.0
// QSOL-IMC: adapted from Seclusion v1.9.0 src/city/presentation.js
// instrumentGeometry service branch, 9269266c8a1d45c4721149e38a99d54e2ad42b8f.
// Changes: model-space part descriptors instead of projected polygons; moving magazine.
const metal="#637a7e",energy="#e6b16a",parts=[];
function casing(x,y,z,w,h,l,color,bevel=.18,role="body"){
 parts.push(Object.freeze({center:Object.freeze([x,y,z]),size:Object.freeze([w,h,l]),color,bevel,role}));
}
casing(0,-.12,-1.19,.53,.44,.8,"#323f49");
casing(0,0,-.35,.64,.48,1.45,metal);
casing(0,.24,-.27,.54,.09,1.33,"#a9b0a2");
casing(0,-.34,-.06,.37,.55,.44,"#344951");
casing(0,-.45,.21,.42,.56,.55,energy,.18,"magazine");
casing(0,.03,.74,.45,.31,1.06,"#42565f");
casing(0,.04,1.41,.46,.28,.19,metal);
casing(0,.03,1.54,.28,.16,.13,"#15242b");
for(let i=0;i<5;i++)casing(0,.05,.35+i*.15,.49,.35,.045,metal);
for(let i=0;i<3;i++)casing(.32,.055,-.67+i*.16,.026,.085,.088,energy);
for(const x of [-.10,.10])casing(x,.33,-.64,.06,.15,.12,"#303f48");
casing(.13,-.43,-.78,.47,.47,.71,"#393f43");
for(let i=0;i<3;i++)casing(.28,-.24-i*.09,-.52,.25,.09,.34,"#505457");
export const SERVICE_PARTS=Object.freeze(parts);
export const MUZZLE=Object.freeze([0,.04,1.76]);
