// SPDX-License-Identifier: Apache-2.0
import {DECKS,EXIT_RANGE,HOLD_RANGE,NODE_RANGE} from "../game/shift.js";

export function clock(ticks){
  const sec=Math.max(0,Math.ceil(ticks/60));
  return Math.floor(sec/60)+":"+String(sec%60).padStart(2,"0");
}

export function shiftHud(s,exit){
  const m=s.mission, info=DECKS[m.deck];
  const distance=p=>Math.hypot(p[0]-s.player.position[0],p[1]-s.player.position[2]);
  const node=m.nodes.some(n=>!n.active&&distance(n.position)<=NODE_RANGE);
  const lift=distance(exit)<EXIT_RANGE;
  const done=m.nodes.filter(n=>n.active).length;
  let objective=info.task, prompt="";
  if(m.ready){
    objective=m.deadline?"Escape  /  "+clock(m.deadline-s.tick):"Reach the lift";
    if(lift)prompt=m.deadline?"E   Extract":"E   Take lift";
    else if(m.returning && s.tick-m.alarmTick<210){
      const n=m.returning.length;
      prompt=n===0?"Key taken  /  Patrols alerted":
        "Key taken  /  "+n+(n===1?" machine reactivated":" machines reactivated");
    }
  }else if(m.linking){
    objective="Uplink  /  "+Math.floor(m.progress*100)+"%";
    prompt=distance(m.nodes[0].position)>HOLD_RANGE?"Return to the ring":"Hold the ring";
  }else{
    if(node)prompt="E   "+info.action;
    else if(lift)prompt="Lift locked";
    if(m.deck===1)objective+="  "+done+"/2";
    if(m.deck===3)objective+="  "+(3-m.targets.length)+"/3";
    if(m.deck===4)objective="Relays  "+done+"/2   ·   Warden "+(m.targets.length?"online":"down");
  }
  return {objective,prompt};
}
