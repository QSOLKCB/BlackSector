// SPDX-License-Identifier: Apache-2.0
import * as T from "../../vendor/three/build/three.module.min.js";
import {makeMaterialData} from "./material-data.js";
import {industrialMaterial,INDUSTRIAL_KINDS} from "./industrial-data.js";
import {checkTarget} from "./recovery.js";
export function materialMaps(kind,size,owned,anisotropy){
 const data=INDUSTRIAL_KINDS.includes(kind)?industrialMaterial(kind,size):makeMaterialData(kind,size);
 const texture=(bytes,srgb=false)=>{
  const t=new T.DataTexture(bytes,size,size,T.RGBAFormat,T.UnsignedByteType);
  t.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace;t.channel=0;
  t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;
  t.anisotropy=Math.min(8,anisotropy);t.needsUpdate=true;owned.add(t);return t;
 };
 const map=texture(data.color,true),normalMap=texture(data.normal),packed=texture(data.packed);
 // AO red, roughness green, metalness blue; all sample UV0.
 return {map,normalMap,normalScale:new T.Vector2(.62,.62),aoMap:packed,aoMapIntensity:.65,roughnessMap:packed,metalnessMap:packed};
}
// Original approximate studio lighting environment, not a spatially accurate reflection.
export function industrialEnvironment(renderer){
 const w=128,h=64,data=new Float32Array(w*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const u=(x+.5)/w,v=(y+.5)/h;
  const panel=(center)=>Math.exp(-((u-center)**2/.002+(v-.67)**2/.015));
  const cool=panel(.25)*1.6,warm=panel(.75)*1.2,base=.055+.11*v,i=(y*w+x)*4;
  data.set([base+cool*.75+warm,base+cool*.9+warm*.6,base+cool+warm*.25,1],i);
 }
 const source=new T.DataTexture(data,w,h,T.RGBAFormat,T.FloatType);
 source.mapping=T.EquirectangularReflectionMapping;source.colorSpace=T.LinearSRGBColorSpace;
 source.minFilter=source.magFilter=T.NearestFilter;source.needsUpdate=true;
 // r180's _allocateTargets returns the output before any render pass. Capture
 // ownership so a failed generation cannot strand the output target.
 let output=null,pmrem=null,success=false;
 const previous=renderer.getRenderTarget(),face=renderer.getActiveCubeFace(),mip=renderer.getActiveMipmapLevel(),xr=renderer.xr.enabled;
 class OwnedPMREM extends T.PMREMGenerator{
  _allocateTargets(){
   output=super._allocateTargets();
   try{checkTarget(renderer,output);checkTarget(renderer,this._pingPongRenderTarget);return output;}
   finally{renderer.setRenderTarget(previous,face,mip);}
  }
 }
 try{
  pmrem=new OwnedPMREM(renderer);
  output=pmrem.fromEquirectangular(source);
  checkTarget(renderer,output);
  success=true;return output;
 }finally{
  renderer.xr.enabled=xr;renderer.setRenderTarget(previous,face,mip);
  if(!success)output?.dispose();
  source.dispose();pmrem?.dispose();
 }
}
