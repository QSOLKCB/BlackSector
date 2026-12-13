// SPDX-License-Identifier: Apache-2.0
// The simulation owns objectives and alarms. A deck is one replayable Session.
export const DECKS = Object.freeze([
  {name:"Intake", task:"Recover the access key", action:"Take access key", brief:"Steal the gold key and reach the lift. The alarm can reboot two disabled machines."},
  {name:"Cold Storage", task:"Restart coolant pumps", action:"Start coolant pump", brief:"Restart both pumps in either order. Each start draws machines to the noise."},
  {name:"Smelter", task:"Secure the uplink", action:"Start uplink", brief:"Start the uplink and stay inside its ring for 8 seconds. Stepping out pauses the transfer."},
  {name:"Relay Vault", task:"Hunt marked guardians", brief:"Track down three marked guardians. The other machines are optional."},
  {name:"Black Core", task:"Overload the core", action:"Overload relay", brief:"Overload both relays and destroy the Warden in any order. You then have 90 seconds to escape."}
].map(Object.freeze));

export const EXIT_RANGE=1.1, NODE_RANGE=1.5, HOLD_RANGE=3, LINK_TICKS=8*60, ESCAPE_TICKS=90*60;
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const guardianIndices=[0,3,6];

// Marked actors are ordinary combatants with their own health bars, never
// invisible progression switches. A pre-emptive kill always counts.
export function shiftRoster(deck,roster){
  return roster.map((enemy,i)=>{
    const marked=deck===3?guardianIndices.includes(i):deck===4&&i===0;
    if(marked)return {...enemy,role:"guardian",marked:true,health:deck===4?320:145};
    if(deck>=3&&enemy.role==="guardian")return {...enemy,role:"hunter"};
    return enemy;
  });
}

export class ShiftMission {
  constructor(level,roster){
    this.deck=level.deck;
    this.nodes=level.nodes.map(n=>({...n,active:false}));
    this.targets=roster.filter(e=>e.marked).map(e=>e.id);
    this.linking=false;
    this.transfer=0;
    this.ready=false;
    this.deadline=null;
    this.alarm=null;
  }
  snapshot(){
    return {
      deck:this.deck,ready:this.ready,deadline:this.deadline,
      ...(this.returning?{alarmTick:this.alarm.tick,returning:[...this.returning]}:{}),
      nodes:structuredClone(this.nodes),targets:[...this.targets],
      linking:this.linking,progress:this.transfer/LINK_TICKS
    };
  }
  keyAlarm(tick,returning,events){
    this.returning=returning;
    this.alarm={tick,position:[...this.nodes[0].position],radius:96};
    events.push({type:"key-alarm",count:returning.length,tick});
  }
  // Each transmission lasts one tick. AI uses its normal sight, hearing and route
  // planning after that tick. Nobody knows the player's future position.
  alarmAt(tick,at){
    return this.alarm?.tick===tick && dist(this.alarm.position,at)<=this.alarm.radius
      ? this.alarm.position : null;
  }
  step({pos,interact,enemies,tick,events}){
    if(this.ready)return;
    const pulse=(position,radius)=>{this.alarm={tick,position:[...position],radius};};
    const node=this.nodes.find(n=>!n.active&&dist(pos,n.position)<=NODE_RANGE);
    if(node&&interact&&!this.linking){
      if(this.deck===2){
        this.linking=true;
        events.push({type:"uplink-start",tick});
      }else{
        node.active=true;
        events.push({type:"node-active",id:node.id,tick});
      }
      pulse(node.position,[12,23,42,0,28][this.deck]);
    }
    if(this.linking&&dist(pos,this.nodes[0].position)<=HOLD_RANGE){
      this.transfer++;
      // A second transmission halfway through keeps the machines moving
      // during the hold, even if the operator steps away and returns.
      if(this.transfer===LINK_TICKS/2)pulse(this.nodes[0].position,42);
      if(this.transfer===LINK_TICKS){
        this.nodes[0].active=true;
        this.linking=false;
        events.push({type:"node-active",id:this.nodes[0].id,tick});
      }
    }
    for(const enemy of enemies){
      if(enemy.health>0||!this.targets.includes(enemy.id))continue;
      this.targets.splice(this.targets.indexOf(enemy.id),1);
      events.push({type:"guardian-down",id:enemy.id,tick});
    }
    if(this.nodes.every(n=>n.active)&&!this.targets.length){
      this.ready=true;
      if(this.deck===4){
        this.deadline=tick+ESCAPE_TICKS;
        pulse(pos,96);
      }
      events.push({type:"lift-ready",tick});
    }
  }
}
