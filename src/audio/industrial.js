// SPDX-License-Identifier: Apache-2.0
// Original PCM synthesised once per sound. These streams do not consume
// the layout generator or simulation RNG.
const RATE=16000,TAU=2*Math.PI;
const sin=cycles=>Math.sin(TAU*cycles);

function noise(seed){
  return ()=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/2147483648-1;
  };
}

function sample(context,seconds,fn){
  const n=Math.round(seconds*RATE),buffer=context.createBuffer(1,n,RATE);
  const channel=buffer.getChannelData(0);
  for(let i=0;i<n;i++)channel[i]=fn(i/RATE,i,n);
  return buffer;
}

// Five-second drives and seven-second ducts drift in and out of phase.
// The periodic components complete whole cycles at each loop boundary.
// Stochastic layers taper at the seam to avoid repeating a hard edge.
const plants=[
  {driveHz:52,blades:13,vent:2,ring:356,thump:.35}, // Intake fans
  {driveHz:64,blades: 5,vent:4,ring:212,thump:.68}, // Coolant pistons
  {driveHz:41,blades:17,vent:3,ring:127,thump:1.0}, // Smelter presses
  {driveHz:83,blades:23,vent:6,ring:905,thump:.25}, // Relay contactors
  {driveHz:37,blades: 3,vent:5,ring:165,thump:.85}  // Core pulse
];

export function plantLoops(context,deck){
  const {driveHz,blades,vent,ring,thump}=plants[deck];
  const random=noise(9701+deck);
  let low=0,mid=0;
  const motor=sample(context,5,t=>{
    const spin=driveHz*t+.06*sin(t/5);
    const vibration=.78+.13*sin(blades*t)+.09*sin(.6*t);
    return (.050*sin(spin)+.024*sin(2*spin)+.012*sin(3*spin+.4*t))*vibration
      +.010*sin((4*driveHz+.2)*t+.18*sin(blades*t));
  });
  const duct=sample(context,7,(t,i,n)=>{
    const grain=random();
    low+=.058*(grain-low);
    mid+=.47*(grain-mid);
    const air=(.12*low+.032*(mid-low))*Math.min(1,i/240,(n-1-i)/240);
    const cycle=t*vent/7,age=(cycle%1)*7/vent;
    const pressure=Math.max(0,sin(cycle-.17))**4;
    const strike=thump*(.11*sin(ring*age)+.053*sin(1.53*ring*age))
      *Math.min(1,age*320)*Math.exp(-age*16);
    return air*(.56+1.15*pressure)+strike;
  });
  return {motor,duct};
}

// Heel, actuator, wall ping and machine collapse use different resonances.
// The collapse leaves a staggered trail of smaller metal impacts.
export function percussion(context){
  function metal(length,seed,pitch,decay,grit,rattle=false){
    const random=noise(seed);
    let low=0,mid=0;
    return sample(context,length,(t,i,n)=>{
      const v=random();
      low+=.08*(v-low);
      mid+=.56*(v-mid);
      let value=(.48*sin(pitch*t)+.2*sin(pitch*2.71*t)+grit*mid)*Math.exp(-t/decay);
      if(rattle){
        value+=low*2.4*Math.exp(-t*7);
        for(const [delay,hz] of [[.061,821],[.12,430],[.245,685],[.38,1490]]){
          const age=t-delay;
          if(age>0)value+=(.24*sin(hz*age)+.35*(v-mid))*Math.exp(-age*27);
        }
      }
      return Math.tanh(value)*Math.min(1,i/24,(n-1-i)/110);
    });
  }
  return {
    boot:metal(.14,13,92,.028,.85),
    servo:metal(.18,19,219,.046,.62),
    impact:metal(.23,23,790,.041,1.1),
    crash:metal(.68,41,59,.10,1.65,true)
  };
}
