// SPDX-License-Identifier: Apache-2.0
// A conservative test for a whole upright rig behind one opaque floor-to-
// ceiling wall. Use it for culling and hidden arrivals only. Sight, impact
// and movement queries still go through the combat and floor contracts.
// In plan view a 0.62 m disc contains the rotating rig, markers and the
// camera's offset shadow light. Every sight segment lies inside the strip
// of that radius about the centre line by convexity. At a wall's midplane,
// the strip has half-width R / abs(cos(angle to the plane normal)).
const R=.62;
function spans(start,end,mid,lo,hi,other,delta,length){
  if(Math.min(start,end)+R>=mid||Math.max(start,end)-R<=mid)return false;
  const d=end-start;
  const intercept=other+(mid-start)*delta/d;
  const extent=R*length/Math.abs(d);
  return lo<intercept-extent&&hi>intercept+extent;
}
export function hiddenRig(walls,[x,,z],[u,,v]){
  const dx=u-x,dz=v-z,distance=Math.hypot(dx,dz);
  for(const {center,min,max} of walls){
    if(spans(x,u,center[0],min[2],max[2],z,dz,distance)||
       spans(z,v,center[2],min[0],max[0],x,dx,distance))return true;
  }
  return false;
}
