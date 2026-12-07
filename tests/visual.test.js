// SPDX-License-Identifier: Apache-2.0
import {test,expect} from "bun:test";
import * as T from "../vendor/three/build/three.core.min.js";
import {PROFILES,visualProfile,renderRatio,frameSummary} from "../src/render/visual-profile.js";
import {makeMaterialData} from "../src/render/material-data.js";
import {materialMaps} from "../src/render/materials.js";
import {ImpactFX} from "../src/render/impact-fx.js";
import {Bloom} from "../src/render/bloom.js";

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
test("HDR bloom owns three targets, restores renderer target on failure and disposes resources",()=>{
 const original={id:"caller"},passes=[];let current=original,fail=false;
 const renderer={getDrawingBufferSize(v){v.set(1919,1079);},getRenderTarget(){return current;},setRenderTarget(t){current=t;},render(){passes.push(current);if(fail)throw Error("injected render failure");}};
 const bloom=new Bloom(renderer,.22);
 const resources=[bloom.main,bloom.a,bloom.b,bloom.geometry,bloom.bright,bloom.blur,bloom.composite];
 let disposed=0;for(const x of resources)x.addEventListener("dispose",()=>disposed++);
 bloom.draw({}, {}, 1);
 expect(passes).toEqual([bloom.main,bloom.a,bloom.b,bloom.a,original]);
 expect(current===original).toBe(true);expect(bloom.main.width).toBe(1919);expect(bloom.a.width).toBe(959);expect(bloom.a.height).toBe(539);
 fail=true;expect(()=>bloom.draw({}, {}, 1)).toThrow();expect(current===original).toBe(true);
 // RenderTarget.setSize also dispatches dispose; measure only the explicit teardown.
 disposed=0;bloom.dispose();expect(disposed).toBe(resources.length);
});
