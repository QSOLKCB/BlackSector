// SPDX-License-Identifier: Apache-2.0
// Advisory map only. VANILLAJS ranks the shortest walkable routes using the
// same cell footprints that the map displays. FPSJS still owns actual motion.
import {NavigationGrid,findPath} from "../../vendor/fpsjs/vendor/vanillajs/modules/navigation/index.js";

export function destinations(s,exit){
  const m=s.mission;
  if(m.ready)return [{kind:"lift",position:exit}];
  const nodes=m.nodes.filter(n=>!n.active).map(n=>({kind:"node",position:n.position}));
  const targets=s.enemies.filter(e=>m.targets.includes(e.id)).map(e=>({
    kind:"target",position:[e.position[0],e.position[2]]
  }));
  return [...nodes,...targets];
}

export class ShiftRoute {
  constructor({width,height,cells}){
    const blocked=[];
    for(let i=0;i<cells.length;i++)if(cells[i])blocked.push([i%width,Math.floor(i/width)]);
    this.grid=new NavigationGrid({width,height,blocked});
    this.path=[];
  }
  nearest(position,goals){
    const start=this.grid.worldToCell(position);
    const cells=goals.map(g=>this.grid.worldToCell(g.position));
    const key=[start,...cells].join("|");
    if(this.key===key)return this.path;
    this.key=key;
    let best=null;
    for(const goal of cells){
      if(!goal||!start)continue;
      const result=findPath(this.grid,start,goal);
      if(result.status==="found"&&(!best||result.cost<best.cost))best=result;
    }
    this.path=best?best.path.map(p=>this.grid.cellCenter(p)):[];
    return this.path;
  }
}
