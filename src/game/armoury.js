// SPDX-License-Identifier: Apache-2.0
import {defineWeapon3D} from "./engine/combat3d.js";
import {validateWeaponFeel} from "./engine/weapon-feel.js";
const base={id:"service",archetype:"automatic",damage:32,headMultiplier:1.5,range:55,falloff:.8,spread:.007,recoil:.055,interval:.13,reload:1.25,magazine:24,reserve:96,speed:20,radius:0,penetration:0};
const view={hipFov:1.18,adsFov:.76,adsSeconds:.12,sensitivity:1,adsSensitivity:.8,recoilReturn:.09,flashSeconds:.06,effects:true};
const handling={triggerBuffer:.15,switchSeconds:.18,spreadKick:.003,spreadRecovery:.07};
function profile(id,label,weapon={},v={},h={}){return {id,label,weapon:{...base,...weapon,id},view:{...view,...v},handling:{...handling,...h}};}
export const WEAPON_IDS=Object.freeze(["service","pulse","heavy","signal"]);
const raw=[
 profile("service","AR-09 Service Carbine"),
 profile("pulse","HX-12 Pulse Array",{damage:16,headMultiplier:1.25,range:30,falloff:.65,spread:.015,recoil:.025,interval:.08,reload:1.05,magazine:36,reserve:144},{adsFov:.86,recoilReturn:.065,flashSeconds:.045},{spreadKick:.004,spreadRecovery:.12}),
 profile("heavy","VX-7 Heavy Disruptor",{archetype:"precision",damage:85,headMultiplier:1.2,range:35,falloff:.8,spread:.012,recoil:.12,interval:.67,reload:1.9,magazine:6,reserve:24},{adsFov:.88,adsSeconds:.24,recoilReturn:.18,flashSeconds:.13},{switchSeconds:.3,triggerBuffer:.2,spreadKick:.012}),
 profile("signal","SR-4 Signal Rifle",{archetype:"precision",damage:58,headMultiplier:2,range:85,falloff:.95,spread:.002,recoil:.08,interval:.45,reload:1.6,magazine:10,reserve:40},{adsFov:.48,adsSeconds:.18,recoilReturn:.13,flashSeconds:.08},{switchSeconds:.24,spreadKick:.002,spreadRecovery:.1})
];
export const DEFAULT_ARMOURY=validateWeaponFeel({format:"qsol.vanillajs.weapon-feel.v1",version:1,seed:0,profiles:raw});
export const SENTINEL=defineWeapon3D({...base,id:"sentinel",damage:7,headMultiplier:1,range:16,spread:0,interval:.72,magazine:12,reserve:120,reload:1.8});
const sameFields=(a,b)=>Object.keys(a).length===Object.keys(b).length&&Object.keys(b).every(k=>Object.hasOwn(a,k)&&a[k]===b[k]);
export function admitArmoury(recipe=DEFAULT_ARMOURY){
 const a=validateWeaponFeel(recipe);
 if(a.profiles.length!==4||a.profiles.some((p,i)=>p.id!==WEAPON_IDS[i]))throw Error("four ordered BlackSector profiles required");
 for(let i=0;i<4;i++){
  const p=a.profiles[i],d=DEFAULT_ARMOURY.profiles[i];
  if(p.label!==d.label||Object.keys(d.weapon).some(k=>!["recoil","interval","spread","reload"].includes(k)&&p.weapon[k]!==d.weapon[k])||
     !sameFields(p.view,d.view)||!sameFields(p.handling,d.handling))throw Error("unsupported tuning field");
 }
 return a;
}
export function tuneArmoury(recipe,index,values){
 const a=structuredClone(admitArmoury(recipe));
 if(!Number.isInteger(index)||index<0||index>=4||!values||Object.keys(values).length!==4||!["recoil","interval","spread","reload"].every(k=>Object.hasOwn(values,k)&&Number.isFinite(values[k])))throw Error("invalid tuning");
 Object.assign(a.profiles[index].weapon,values);
 return admitArmoury(a);
}

export function serializeArmoury(recipe){return JSON.stringify(admitArmoury(recipe),null,2)+"\n";}
