// SPDX-License-Identifier: Apache-2.0
// Presentation settings only; never passed to Session.
const profile=(label,dpr,shadow,texture,bloom,particles)=>Object.freeze({label,dpr,shadow,texture,bloom,particles});
export const PROFILES=Object.freeze({
 classic:profile("Classic",1.5,1024,0,0,0),
 low:profile("Low",1,0,128,0,0),
 medium:profile("Medium",1,1024,128,0,48),
 high:profile("High",1.5,1024,256,.22,96),
 ultra:profile("Ultra",2,2048,256,.32,144)
});
export function visualProfile(id){if(!Object.hasOwn(PROFILES,id))throw RangeError("unknown graphics profile");return PROFILES[id];}
export function renderRatio(profile,width,height,deviceRatio,maxTextureSize){
 if(![width,height,deviceRatio,maxTextureSize].every(v=>Number.isFinite(v)&&v>0))throw RangeError("invalid render dimensions");
 // Bound render-target dimensions and total pixel budget even on a large display.
 return Math.min(profile.dpr,deviceRatio,maxTextureSize/width,maxTextureSize/height,Math.sqrt(4194304/(width*height)));
}
export function frameSummary(samples){
 if(!samples.length)return null;
 const a=[...samples].sort((x,y)=>x-y);
 const at=p=>a[Math.max(0,Math.ceil(p*a.length)-1)];
 return {count:a.length,p50:at(.5),p95:at(.95),p99:at(.99)};
}
