// SPDX-License-Identifier: Apache-2.0
import * as T from "three";
import {GLTFLoader} from "../vendor/three/examples/jsm/loaders/GLTFLoader.js";
import {inspectGLB} from "./glb.js";
export function disposeModel(root){
 const geometries=new Set(),materials=new Set(),textures=new Set(),images=new Set();
 root.traverse(o=>{if(o.geometry)geometries.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:o.material?[o.material]:[]){materials.add(m);for(const v of Object.values(m))if(v?.isTexture)textures.add(v);}});
 for(const t of textures){if(t.image?.close)images.add(t.image);t.dispose();}
 for(const i of images)i.close();for(const m of materials)m.dispose();for(const g of geometries)g.dispose();
}
export function normaliseModel(root,height=1.8){
 if(!Number.isFinite(height)||height<=0||height>10)throw Error("invalid target height");
 root.updateMatrixWorld(true);const bounds=new T.Box3().setFromObject(root,true),size=bounds.getSize(new T.Vector3());
 if(!size.toArray().every(v=>Number.isFinite(v)&&v>=0)||size.y<1e-6||Math.max(...size.toArray())>1e7)throw Error("degenerate model bounds");
 const scale=height/size.y,center=bounds.getCenter(new T.Vector3()),group=new T.Group();
 group.add(root);group.scale.setScalar(scale);group.position.set(-center.x*scale,-bounds.min.y*scale,-center.z*scale);
 group.updateMatrixWorld(true);const fitted=new T.Box3().setFromObject(group,true);
 return {group,size:fitted.getSize(new T.Vector3()).toArray(),sourceSize:size.toArray(),scale};
}
export async function loadLocalModel(buffer){
 inspectGLB(buffer);
 const manager=new T.LoadingManager();
 manager.setURLModifier(url=>{if(!url.startsWith("blob:"))throw Error("external resource denied");return url;});
 const gltf=await new GLTFLoader(manager).parseAsync(buffer,"");
 try{return normaliseModel(gltf.scene);}catch(e){disposeModel(gltf.scene);throw e;}
}
