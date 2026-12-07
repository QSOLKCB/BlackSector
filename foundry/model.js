// SPDX-License-Identifier: Apache-2.0
import * as T from "three";
import {GLTFLoader} from "../vendor/three/examples/jsm/loaders/GLTFLoader.js";
import {inspectGLB} from "./glb.js";
import {normaliseModel,disposeModel} from "./model-bounds.js";
export {disposeModel} from "./model-bounds.js";
export async function loadLocalModel(buffer){
 inspectGLB(buffer);
 const manager=new T.LoadingManager();
 manager.setURLModifier(url=>{if(!url.startsWith("blob:"))throw Error("external resource denied");return url;});
 const gltf=await new GLTFLoader(manager).parseAsync(buffer,"");
 try{return normaliseModel(gltf.scene);}catch(e){disposeModel(gltf.scene);throw e;}
}
