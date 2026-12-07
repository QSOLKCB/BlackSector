// SPDX-License-Identifier: Apache-2.0
// Original, deterministic tile recipes. RGBA arrays; no DOM, network or gameplay RNG.
const palette=Object.freeze({wall:[104,114,122,.65,.55],floor:[64,70,75,.76,.42],ceiling:[67,75,83,.82,.3],cover:[129,113,94,.55,.6]});
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const byte=x=>Math.round(clamp(x,0,255));
function noise(x,y,seed){let n=Math.imul(x+1,0x9e3779b1)^Math.imul(y+1,0x85ebca77)^seed;n=Math.imul(n^(n>>>16),0x7feb352d);return ((n^(n>>>15))>>>0)/4294967295;}
export function makeMaterialData(kind,size=256){
 if(!Object.hasOwn(palette,kind)||![128,256].includes(size))throw RangeError("invalid material recipe");
 const [r,g,b,rough,metal]=palette[kind],seed=Object.keys(palette).indexOf(kind)+71,n=size*size;
 const color=new Uint8Array(n*4),normal=new Uint8Array(n*4),packed=new Uint8Array(n*4),height=new Float32Array(n);
 const floor=kind==="floor";
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const u=(x+.5)/size,v=(y+.5)/size,edge=Math.min(u,v,1-u,1-v);
  // Fade stochastic detail to a uniform recessed border on both axes.
  const detail=clamp((edge-.025)/.035,0,1);
  const grain=(noise(x,y,seed)-.5)*detail,brush=(noise(x,y>>2,seed+19)-.5)*detail;
  const groove=edge<.022,bevel=clamp((edge-.022)/.025,0,1);
  let bolt=0,rim=0;
  for(const cx of [.082,.918])for(const cy of [.082,.918]){
   const d=Math.hypot(u-cx,v-cy);if(d<.019)bolt=1;else if(d<.027)rim=1;
  }
  const scratch=noise(x>>2,y,seed+43)>.995?9*detail:0;
  const wear=grain*14+brush*9+scratch;
  const tone=groove?-34:bevel<1?(-18+bevel*35):0;
  const stripe=kind==="cover"&&v>.84&&v<.91?(Math.floor((u+v)*10)%2?18:-14)*detail:0;
  const i=y*size+x,j=i*4;
  height[i]=groove?0:bevel*.65+grain*.065+brush*.025+rim*.19-bolt*.12;
  const shade=tone+wear+stripe-bolt*43+rim*13;
  color.set([byte(r+shade),byte(g+shade),byte(b+shade),255],j);
  packed.set([byte(255*(groove?.48:bolt?.58:.83+.17*bevel)),byte(255*clamp(rough+grain*.13+(groove?.1:0),.08,1)),byte(255*clamp(metal+(floor?-.03:0)+brush*.09,0,1)),255],j);
 }
 // Toroidal central differences avoid a special-case normal at UV tile seams.
 const at=(x,y)=>height[((y+size)%size)*size+(x+size)%size];
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const dx=(at(x+1,y)-at(x-1,y))*1.9,dy=(at(x,y+1)-at(x,y-1))*1.9,len=Math.hypot(dx,dy,1);
  normal.set([byte(127.5*(1-dx/len)),byte(127.5*(1-dy/len)),byte(127.5*(1+1/len)),255],(y*size+x)*4);
 }
 return {size,color,normal,packed};
}
