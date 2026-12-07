// SPDX-License-Identifier: Apache-2.0
// bun scripts/asset_foundry.js inspect model.glb elite
// bun scripts/asset_foundry.js optimise source.glb output.glb elite
import {readFileSync,statSync,mkdtempSync,rmSync,linkSync,existsSync} from "node:fs";
import {createHash} from "node:crypto";
import {spawnSync} from "node:child_process";
import {resolve,dirname,join} from "node:path";
import {fileURLToPath} from "node:url";
import {inspectGLB,budgetIssues,runtimeIssues,BUDGETS,PREVIEW} from "../foundry/glb.js";
const root=fileURLToPath(new URL("../",import.meta.url));
function read(path,category){
 const st=statSync(path);if(!st.isFile()||st.size>PREVIEW.bytes)throw Error("not a bounded GLB file");
 const data=readFileSync(path),buffer=data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength);
 const report={...inspectGLB(buffer),sha256:createHash("sha256").update(data).digest("hex")};
 return {...report,category,budgetIssues:budgetIssues(report,category),runtimeIssues:runtimeIssues(report,category,null),disposition:"local-only"};
}
function main(args){
 const [mode,input,outputOrCategory,categoryArg]=args;
 const category=mode==="inspect"?outputOrCategory:categoryArg;
 if(!input||!Object.hasOwn(BUDGETS,category)||!["inspect","optimise"].includes(mode)||args.length!==(mode==="inspect"?3:4))throw Error("usage: inspect INPUT CATEGORY | optimise INPUT OUTPUT CATEGORY");
 const source=resolve(input),before=read(source,category);
 if(mode==="inspect"){console.log(JSON.stringify(before,null,2));return;}
 const output=resolve(outputOrCategory);
 if(!output.toLowerCase().endsWith(".glb")||existsSync(output)||source===output)throw Error("output must be a new .glb path");
 const temp=mkdtempSync(join(dirname(output),".foundry-")),candidate=join(temp,"candidate.glb"),budget=BUDGETS[category];
 try{
  const version=spawnSync("blender",["--version"],{encoding:"utf8",timeout:10000});
  if(version.error||version.status!==0)throw Error("Blender CLI unavailable; install locally or inspect without optimisation");
  const result=spawnSync("blender",["--background","--factory-startup","--disable-autoexec","--python-exit-code","1","--python",join(root,"scripts/foundry_blender.py"),"--",source,candidate,String(budget.triangles),String(budget.dimension)],{stdio:["ignore","inherit","inherit"],timeout:600000});
  if(result.error||result.status!==0)throw Error("Blender optimisation failed: "+(result.error?.message??result.status));
  const after=read(candidate,category);
  if(after.budgetIssues.length)throw Error("output budget rejected: "+after.budgetIssues.join(", "));
  if(read(source,category).sha256!==before.sha256)throw Error("source changed during optimisation");
  // Atomic no-overwrite publication to the requested local destination.
  linkSync(candidate,output);
  console.log(JSON.stringify({format:"blacksector.optimisation.v1",tool:version.stdout.split("\n")[0],before,after,output,disposition:"local candidate; redistribution and visual review required"},null,2));
 }finally{rmSync(temp,{recursive:true,force:true});}
}
try{main(process.argv.slice(2));}catch(e){console.error(e.message);process.exitCode=1;}
