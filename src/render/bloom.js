// SPDX-License-Identifier: Apache-2.0
// Small bounded HDR bloom, using the existing Three.js renderer. No addon imports.
import * as T from "../../vendor/three/build/three.module.min.js";
import {checkTarget} from "./recovery.js";
const vertexShader=`varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.0,1.0);}`;
const header=`uniform sampler2D inputTex; varying vec2 vUv;`;
const bright=header+`void main(){vec3 c=texture2D(inputTex,vUv).rgb;float b=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(1.0,2.5,b),1.0);}`;
const blur=header+`uniform vec2 direction;void main(){vec3 c=texture2D(inputTex,vUv).rgb*0.227027; c+=(texture2D(inputTex,vUv+direction*1.384615).rgb+texture2D(inputTex,vUv-direction*1.384615).rgb)*0.316216;c+=(texture2D(inputTex,vUv+direction*3.230769).rgb+texture2D(inputTex,vUv-direction*3.230769).rgb)*0.070270;gl_FragColor=vec4(c,1.0);}`;
const composite=header+`uniform sampler2D glow;uniform float strength;uniform vec2 texel;
vec3 sceneColor(vec2 uv){return texture2D(inputTex,uv).rgb;}
float luma(vec3 c){c=c/(1.0+c);return dot(c,vec3(0.299,0.587,0.114));}
void main(){
 vec3 c=sceneColor(vUv);
 float m=luma(c),n=luma(sceneColor(vUv-vec2(0.0,texel.y))),s=luma(sceneColor(vUv+vec2(0.0,texel.y)));
 float w=luma(sceneColor(vUv-vec2(texel.x,0.0))),e=luma(sceneColor(vUv+vec2(texel.x,0.0)));
 float lo=min(m,min(min(n,s),min(w,e))),hi=max(m,max(max(n,s),max(w,e)));
 if(hi-lo>max(0.035,hi*0.12)){
  vec2 axis=abs(n+s-2.0*m)>abs(w+e-2.0*m)?vec2(0.0,texel.y):vec2(texel.x,0.0);
  c=mix(c,0.5*(sceneColor(vUv-axis*0.5)+sceneColor(vUv+axis*0.5)),0.75);
 }
 gl_FragColor=vec4(c+texture2D(glow,vUv).rgb*strength,1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
export class Bloom{
 constructor(renderer,strength){
  this.renderer=renderer;this.strength=strength;this.disposed=false;this.validated=false;
  try{
  this.scene=new T.Scene();this.camera=new T.Camera();this.geometry=new T.PlaneGeometry(2,2);
  const target=depthBuffer=>new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer});
  this.main=target(true);this.a=target(false);this.b=target(false);
  const make=(fragmentShader,uniforms,toneMapped=false)=>new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,depthTest:false,depthWrite:false,toneMapped});
  this.bright=make(bright,{inputTex:{value:null}});
  this.blur=make(blur,{inputTex:{value:null},direction:{value:new T.Vector2()}});
  this.composite=make(composite,{inputTex:{value:this.main.texture},glow:{value:this.a.texture},strength:{value:strength},texel:{value:new T.Vector2(1,1)}},true);
  this.quad=new T.Mesh(this.geometry,this.bright);this.quad.frustumCulled=false;this.scene.add(this.quad);
  this.size=new T.Vector2();
  }catch(e){this.dispose();throw e;}
 }
 draw(scene,camera,strength){
  const r=this.renderer;r.getDrawingBufferSize(this.size);
  const w=this.size.x,h=this.size.y,bw=Math.max(1,Math.floor(w/2)),bh=Math.max(1,Math.floor(h/2));
  if(this.main.width!==w||this.main.height!==h){this.validated=false;this.main.setSize(w,h);this.a.setSize(bw,bh);this.b.setSize(bw,bh);}
  const old=r.getRenderTarget(),face=r.getActiveCubeFace(),mip=r.getActiveMipmapLevel(),tone=r.toneMapping;
  const pass=(material,target)=>{this.quad.material=material;r.setRenderTarget(target);r.render(this.scene,this.camera);};
  try{
   if(!this.validated){for(const target of [this.main,this.a,this.b])checkTarget(r,target);this.validated=true;}
   // r180 already skips tone mapping for ordinary targets; explicit contract here.
   r.toneMapping=T.NoToneMapping;
   r.setRenderTarget(this.main);r.render(scene,camera);
   this.bright.uniforms.inputTex.value=this.main.texture;pass(this.bright,this.a);
   this.blur.uniforms.inputTex.value=this.a.texture;this.blur.uniforms.direction.value.set(1/bw,0);pass(this.blur,this.b);
   this.blur.uniforms.inputTex.value=this.b.texture;this.blur.uniforms.direction.value.set(0,1/bh);pass(this.blur,this.a);
   r.toneMapping=tone;
   this.composite.uniforms.texel.value.set(1/w,1/h);
   this.composite.uniforms.strength.value=this.strength*strength;pass(this.composite,old);
   const gl=r.getContext(),error=gl.getError();if(error!==gl.NO_ERROR)throw Error("HDR render error: "+error);
  }finally{r.toneMapping=tone;r.setRenderTarget(old,face,mip);}
 }
 dispose(){if(this.disposed)return;this.disposed=true;for(const x of [this.main,this.a,this.b,this.geometry,this.bright,this.blur,this.composite])x?.dispose();}
}
