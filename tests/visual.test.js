// SPDX-License-Identifier: Apache-2.0
import {test,expect} from "bun:test";
import * as T from "../vendor/three/build/three.core.min.js";
import {PROFILES,visualProfile,renderRatio,frameSummary} from "../src/render/visual-profile.js";
import {makeMaterialData} from "../src/render/material-data.js";
import {materialMaps} from "../src/render/materials.js";
import {ImpactFX} from "../src/render/impact-fx.js";
import {Bloom} from "../src/render/bloom.js";
import {setupHDR,drawWithFallback} from "../src/render/recovery.js";

test("five immutable visual profiles and bounded resolution",()=>{
 expect(Object.keys(PROFILES)).toEqual(["classic","low","medium","high","ultra"]);
 for(const p of Object.values(PROFILES)){
  expect(Object.isFrozen(p)).toBe(true);
  for(const [w,h,dpr,max] of [[1920,1080,2,8192],[3840,2160,3,4096],[8000,1000,4,4096]]){
   const ratio=renderRatio(p,w,h,dpr,max);
   expect(ratio>0&&ratio<=dpr&&ratio<=p.dpr).toBe(true);
   expect(w*ratio<=max+1e-7&&h*ratio<=max+1e-7&&w*h*ratio*ratio<=4194304+1e-7).toBe(true);
  }
 }
 expect(()=>visualProfile("constructor")).toThrow();
 expect(()=>renderRatio(PROFILES.high,0,1080,1,8192)).toThrow();
});
test("frame percentiles use nearest rank without modifying samples",()=>{
 const a=[40,5,20,10,30];expect(frameSummary(a)).toEqual({count:5,p50:20,p95:40,p99:40});expect(a).toEqual([40,5,20,10,30]);expect(frameSummary([])).toBeNull();
});
test("all procedural tiles are deterministic, distinct and have valid normal maps",()=>{
 const unique=new Set();
 for(const size of [128,256])for(const kind of ["wall","floor","ceiling","cover"]){
  const a=makeMaterialData(kind,size),b=makeMaterialData(kind,size);
  for(const key of ["color","normal","packed"]){
   expect(a[key].length).toBe(size*size*4);
   expect(a[key].every((v,i)=>v===b[key][i])).toBe(true);
   expect(a[key].every((v,i)=>i%4!==3||v===255)).toBe(true);
  }
  for(let i=0;i<a.normal.length;i+=4){
   const n=[0,1,2].map(k=>a.normal[i+k]/127.5-1);
   if(n[2]<=0||Math.abs(Math.hypot(...n)-1)>.014)throw Error("invalid normal");
  }
  expect(a.packed.some((v,i)=>i%4===0&&v<200)).toBe(true);
  unique.add(a.color.reduce((n,v,i)=>(Math.imul(n,33)+v+i)>>>0,0));
 }
 expect(unique.size).toBe(8);
 expect(()=>makeMaterialData("unknown",128)).toThrow();
 expect(()=>makeMaterialData("wall",1024)).toThrow();
});
test("actual Three.js texture objects share packed data and own exactly three textures",()=>{
 const owned=new Set();
 try{
  const m=materialMaps("wall",128,owned,16);
  expect(owned.size).toBe(3);expect(m.map.colorSpace).toBe(T.SRGBColorSpace);
  expect(m.normalMap.colorSpace).toBe(T.NoColorSpace);expect(m.aoMap.colorSpace).toBe(T.NoColorSpace);
  expect(m.aoMap===m.roughnessMap&&m.aoMap===m.metalnessMap).toBe(true);
  expect(m.aoMap.channel).toBe(0);
  expect(m.map.anisotropy).toBe(8);expect(m.normalMap.generateMipmaps).toBe(true);
 }finally{for(const t of owned)t.dispose();}
});
test("impact particle pool is bounded, deterministic, and does not mutate feedback",()=>{
 const geos=new Set(),mats=new Set(),scene=new T.Scene(),fx=new ImpactFX(48,scene,geos,mats);
 const s={tick:10,feedback:Array.from({length:24},(_,i)=>({type:"impact",tick:8,shot:i,point:[1,2,3],part:"wall"}))};
 const before=JSON.stringify(s);fx.update(s);expect(fx.mesh.geometry.drawRange.count).toBe(48);
 const a=Array.from(fx.positions);fx.update(s);expect(Array.from(fx.positions)).toEqual(a);
 expect(JSON.stringify(s)).toBe(before);
 fx.update({...s,tick:99});expect(fx.mesh.geometry.drawRange.count).toBe(0);
 expect(geos.size).toBe(1);expect(mats.size).toBe(1);
 for(const g of geos)g.dispose();for(const m of mats)m.dispose();
});
function fakeRenderer(){
 const original={id:"caller"},passes=[],checks=[],r={
  original,passes,checks,current:original,toneMapping:T.ACESFilmicToneMapping,fail:false,incomplete:null,w:1919,h:1079,
  getDrawingBufferSize(v){v.set(this.w,this.h);},getRenderTarget(){return this.current;},getActiveCubeFace(){return 0;},getActiveMipmapLevel(){return 0;},
  setRenderTarget(t){this.current=t;},render(){passes.push({target:this.current,tone:this.toneMapping});if(this.fail&&this.current!==null)throw Error("injected render failure");},
  extensions:{has(){return true;}},info:{reset(){}},
  getContext(){return {FRAMEBUFFER:1,FRAMEBUFFER_COMPLETE:2,NO_ERROR:0,checkFramebufferStatus:()=>{checks.push(r.current);return r.current===r.incomplete?3:2;},getError:()=>0};}
 };return r;
}
test("HDR targets validate after resize, tone-map once, restore renderer state, and dispose",()=>{
 const r=fakeRenderer(),bloom=new Bloom(r,.22);
 const resources=[bloom.main,bloom.a,bloom.b,bloom.geometry,bloom.bright,bloom.blur,bloom.composite];
 let disposed=0;for(const x of resources)x.addEventListener("dispose",()=>disposed++);
 bloom.draw({}, {}, 1);
 expect(r.passes.map(p=>p.target)).toEqual([bloom.main,bloom.a,bloom.b,bloom.a,r.original]);
 expect(r.passes.map(p=>p.tone)).toEqual([T.NoToneMapping,T.NoToneMapping,T.NoToneMapping,T.NoToneMapping,T.ACESFilmicToneMapping]);
 expect(r.current===r.original).toBe(true);expect(r.toneMapping).toBe(T.ACESFilmicToneMapping);
 expect(bloom.main.width).toBe(1919);expect(bloom.a.width).toBe(959);expect(bloom.a.height).toBe(539);
 expect(r.checks.length).toBe(3);
 expect(bloom.composite.uniforms.texel.value.x).toBe(1/1919);
 expect(bloom.composite.fragmentShader.includes("sceneColor(vUv-axis*0.5)")).toBe(true);
 bloom.draw({}, {}, 1);expect(r.checks.length).toBe(3);
 r.w=1280;r.h=720;bloom.draw({}, {}, 1);expect(r.checks.length).toBe(6);
 r.fail=true;expect(()=>bloom.draw({}, {}, 1)).toThrow();
 expect(r.current===r.original).toBe(true);expect(r.toneMapping).toBe(T.ACESFilmicToneMapping);
 disposed=0;bloom.dispose();bloom.dispose();expect(disposed).toBe(resources.length);
});
test("incomplete HDR target prevents all HDR draw passes and falls back once",()=>{
 const r=fakeRenderer(),bloom=new Bloom(r,.22),view={renderer:r,bloom,scene:{environment:{}},camera:{},metrics:{hdrAvailable:true,hdrStatus:"ready"},environment:{dispose(){this.dead=true;}}};
 const env=view.environment;r.incomplete=bloom.b;
 drawWithFallback(view,{bloom:1});
 expect(r.passes.length).toBe(1);expect(r.passes[0].target).toBeNull();expect(r.passes[0].tone).toBe(T.ACESFilmicToneMapping);
 expect(view.bloom).toBeNull();expect(env.dead).toBe(true);expect(bloom.disposed).toBe(true);expect(view.scene.environment).toBeNull();
 expect(view.metrics.hdrStatus).toBe("fallback");expect(view.metrics.activeBloom).toBe(false);
 drawWithFallback(view,{bloom:1});expect(r.passes.length).toBe(2);
});
test("optional setup failure releases partial HDR and unsupported extension skips allocation",()=>{
 const r=fakeRenderer(),view={renderer:r,profile:PROFILES.high,scene:{},metrics:{}};
 const partial={dispose(){this.dead=true;}};
 setupHDR(view,()=>partial,()=>{throw Error("environment failed");});
 expect(partial.dead).toBe(true);expect(view.metrics.hdrStatus).toBe("fallback");expect(view.metrics.hdrReason).toBe("environment failed");
 drawWithFallback(view,{bloom:1});expect(r.passes.length).toBe(1);
 r.extensions.has=()=>false;let allocations=0;
 setupHDR(view,()=>{allocations++;},()=>{allocations++;});
 expect(allocations).toBe(0);expect(view.metrics.hdrStatus).toBe("unsupported");
});
test("draw-time HDR failure restores tone mapping, disposes optional resources and renders directly",()=>{
 const r=fakeRenderer(),view={renderer:r,profile:PROFILES.high,scene:{},camera:{},metrics:{}};
 setupHDR(view,()=>new Bloom(r,.22),()=>({texture:{},dispose(){this.dead=true;}}));
 const bloom=view.bloom,env=view.environment;r.fail=true;
 drawWithFallback(view,{bloom:1});
 expect(r.passes.at(-1).target).toBeNull();expect(r.toneMapping).toBe(T.ACESFilmicToneMapping);
 expect(bloom.disposed&&env.dead).toBe(true);expect(view.metrics.hdrStatus).toBe("fallback");
});
test("opposite texture borders match exactly across all channels",()=>{
 for(const size of [128,256])for(const kind of ["wall","floor","ceiling","cover"]){
  const a=makeMaterialData(kind,size);
  for(const map of [a.color,a.normal,a.packed])for(let i=0;i<size;i++)for(let c=0;c<4;c++){
   expect(map[(i*size)*4+c]).toBe(map[(i*size+size-1)*4+c]);
   expect(map[i*4+c]).toBe(map[((size-1)*size+i)*4+c]);
  }
 }
});
