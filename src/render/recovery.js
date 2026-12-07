// SPDX-License-Identifier: Apache-2.0
// Optional HDR is never required for a playable direct-render frame.
export function checkTarget(renderer,target){
 const gl=renderer.getContext();
 renderer.setRenderTarget(target);
 const status=gl.checkFramebufferStatus(gl.FRAMEBUFFER),error=gl.getError();
 if(status!==gl.FRAMEBUFFER_COMPLETE||error!==gl.NO_ERROR)throw Error("HDR framebuffer incomplete/error: "+status+"/"+error);
}
export function disableHDR(view,reason){
 const bloom=view.bloom,environment=view.environment;
 view.bloom=null;view.environment=null;view.scene.environment=null;
 Object.assign(view.metrics,{bloom:false,activeBloom:false,hdrStatus:"fallback",hdrReason:String(reason?.message??reason)});
 // Release both even if one disposal fails. Do not let optional cleanup block direct rendering.
 for(const resource of [bloom,environment])try{resource?.dispose();}catch(e){console.warn("HDR cleanup:",e);}
}
export function setupHDR(view,makeBloom,makeEnvironment){
 const metrics=view.metrics;
 metrics.hdrAvailable=view.renderer.extensions.has("EXT_color_buffer_float");
 metrics.hdrStatus=!view.profile.bloom?"not-requested":metrics.hdrAvailable?"initializing":"unsupported";
 metrics.hdrReason=metrics.hdrStatus==="unsupported"?"EXT_color_buffer_float unavailable":null;
 if(metrics.hdrStatus!=="initializing")return;
 try{
  view.bloom=makeBloom();
  view.environment=makeEnvironment();
  view.scene.environment=view.environment.texture;view.scene.environmentIntensity=.45;
  metrics.bloom=true;metrics.hdrStatus="ready";
 }catch(e){disableHDR(view,e);}
}
export function drawWithFallback(view,settings){
 const r=view.renderer;
 if(view.bloom&&settings.bloom>0){
  try{view.bloom.draw(view.scene,view.camera,settings.bloom);view.metrics.activeBloom=true;return;}
  catch(e){disableHDR(view,e);r.setRenderTarget(null);r.info.reset();}
 }
 view.metrics.activeBloom=false;
 r.setRenderTarget(null);
 r.render(view.scene,view.camera);
}
