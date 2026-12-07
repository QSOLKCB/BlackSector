// SPDX-License-Identifier: Apache-2.0
// Small bounded HDR bloom, using the existing Three.js renderer. No addon imports.
import * as T from "../../vendor/three/build/three.module.min.js";
const vertexShader=`varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.0,1.0);}`;
const header=`uniform sampler2D inputTex; varying vec2 vUv;`;
const bright=header+`void main(){vec3 c=texture2D(inputTex,vUv).rgb;float b=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(1.0,2.5,b),1.0);}`;
const blur=header+`uniform vec2 direction;void main(){vec3 c=texture2D(inputTex,vUv).rgb*0.227027; c+=(texture2D(inputTex,vUv+direction*1.384615).rgb+texture2D(inputTex,vUv-direction*1.384615).rgb)*0.316216;c+=(texture2D(inputTex,vUv+direction*3.230769).rgb+texture2D(inputTex,vUv-direction*3.230769).rgb)*0.070270;gl_FragColor=vec4(c,1.0);}`;
const composite=header+`uniform sampler2D glow;uniform float strength;void main(){gl_FragColor=vec4(texture2D(inputTex,vUv).rgb+texture2D(glow,vUv).rgb*strength,1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
export class Bloom{
 constructor(renderer,strength){
  this.renderer=renderer;this.strength=strength;
  this.scene=new T.Scene();this.camera=new T.Camera();this.geometry=new T.PlaneGeometry(2,2);
  const target=depthBuffer=>new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer});
  this.main=target(true);this.a=target(false);this.b=target(false);
  const make=(fragmentShader,uniforms,toneMapped=false)=>new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,depthTest:false,depthWrite:false,toneMapped});
  this.bright=make(bright,{inputTex:{value:null}});
  this.blur=make(blur,{inputTex:{value:null},direction:{value:new T.Vector2()}});
  this.composite=make(composite,{inputTex:{value:this.main.texture},glow:{value:this.a.texture},strength:{value:strength}},true);
  this.quad=new T.Mesh(this.geometry,this.bright);this.quad.frustumCulled=false;this.scene.add(this.quad);
  this.size=new T.Vector2();
 }
 draw(scene,camera,strength){
  const r=this.renderer;r.getDrawingBufferSize(this.size);
  const w=this.size.x,h=this.size.y,bw=Math.max(1,Math.floor(w/2)),bh=Math.max(1,Math.floor(h/2));
  if(this.main.width!==w||this.main.height!==h){this.main.setSize(w,h);this.a.setSize(bw,bh);this.b.setSize(bw,bh);}
  const old=r.getRenderTarget();
  const pass=(material,target)=>{this.quad.material=material;r.setRenderTarget(target);r.render(this.scene,this.camera);};
  try{
   r.setRenderTarget(this.main);r.render(scene,camera);
   this.bright.uniforms.inputTex.value=this.main.texture;pass(this.bright,this.a);
   this.blur.uniforms.inputTex.value=this.a.texture;this.blur.uniforms.direction.value.set(1/bw,0);pass(this.blur,this.b);
   this.blur.uniforms.inputTex.value=this.b.texture;this.blur.uniforms.direction.value.set(0,1/bh);pass(this.blur,this.a);
   this.composite.uniforms.strength.value=this.strength*strength;pass(this.composite,old);
  }finally{r.setRenderTarget(old);}
 }
 dispose(){for(const x of [this.main,this.a,this.b,this.geometry,this.bright,this.blur,this.composite])x.dispose();}
}
