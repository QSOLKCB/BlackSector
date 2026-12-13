// SPDX-License-Identifier: Apache-2.0
// The camera looks down -Z at yaw zero. Pan across its local right axis,
// soften sounds behind it and halve the direct level at the reference range.
export function placement(s,point,reach){
  const [x,,z]=s.player.position,dx=point[0]-x,dz=point[2]-z;
  const distance=Math.hypot(dx,dz),r=Math.max(1,distance);
  const a=Math.cos(s.aim.yaw),b=Math.sin(s.aim.yaw);
  const rear=Math.max(0,(dx*b+dz*a)/r);
  const pan=.94*(dx*a-dz*b)/r;
  const gain=(1-.32*rear)/(1+(distance/reach)**1.6);
  return {pan,gain};
}

// Continuous sources glide between listener-relative positions. Set the
// first values immediately to avoid a centre click on short transients.
export function spatialBus(context,destination,initial){
  const panner=context.createStereoPanner(),level=context.createGain();
  panner.pan.value=initial.pan;
  level.gain.value=initial.gain;
  panner.connect(level);
  level.connect(destination);
  return {
    input:panner,
    move({pan,gain}){
      panner.pan.setTargetAtTime(pan,context.currentTime,.042);
      level.gain.setTargetAtTime(gain,context.currentTime,.042);
    },
    dispose(){panner.disconnect();level.disconnect();}
  };
}
