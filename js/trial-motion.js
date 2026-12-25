// Angles are radians, offsets are in courtroom units. Each seat has a
// repeatable camera path so different clients see the same choreography.
//                 arc, lift, roll, tempo, curve
const seats = [
  [ .13, .04,  .019, 1.00, 0], [-.16,-.04,-.038, .93, 1],
  [ .09,-.08,  .052, .86, 2], [-.12, .09, .024,1.10, 3],
  [ .18,-.03, -.032, .96, 1], [-.08, .07,-.056,1.14, 0],
  [ .14, .065, .038,1.07, 3], [-.19,-.05, .018, .89, 2],
  [-.12, .03, -.024,1.05, 0], [ .17,-.07, .046, .91, 3],
  [-.10,-.09, -.047, .98, 1], [ .11, .085,-.03,1.12, 2],
  [-.18, .055, .033, .87, 3], [ .07,-.06, .058,1.16, 0],
  [-.14,-.065,-.045,1.08, 2], [ .19, .035,-.02, .95, 1]
];
export function seatAccent(seat){
  const [arc,lift,bank,tempo]=seats[seat];
  return {arc,lift,bank,tempo};
}
const smooth=t=>t*t*(3-2*t);
const clamp=t=>Math.max(0,Math.min(1,t));
const ramp=t=>smooth(clamp(t));
const pulse=(t,peak,end)=>ramp(t/peak)*(1-ramp((t-peak)/(end-peak)));
const durations={idle:1.2,talking:2.15,thinking:2.75,point:1.16,happy:1.58,
  angry:1.34,confused:1.94,sad:2.64,shock:1.05,despair:1.72,hurt:1.48};
export function sampleMotion(pose,seat,seconds) {
  if(!Object.hasOwn(durations,pose))return null;
  const [arc,lift,bank,tempo,curve]=seats[seat];
  const t=seconds/(durations[pose]*tempo);
  if(t<0||t>=1)return null;
  const beat=pulse(t,.35,1);
  const path=[beat,beat*Math.cos(t*Math.PI),pulse(t,.63,1),beat*Math.sin(2*Math.PI*t)][curve];
  const dir=Math.sign(arc);
  let push=0,pan=0,tilt=0,roll=0,lean=0,energy=1;
  switch(pose){
    case "despair": {
      // Fast attack, fading, non-repeating vibration, then a quiet release.
      const tremor=ramp(t/.065)*(1-ramp((t-.09)/.48));
      const wave=seconds*(42+seat*.62);
      pan=.015*tremor*(Math.sin(wave)+.46*Math.sin(wave*1.63));
      tilt=.011*tremor*Math.sin(wave*.78);
      roll=dir*(.069*beat+.019*tremor*Math.sin(wave*1.19));
      push=.19*pulse(t,.16,.92)-.08*pulse(t-.36,.26,.64);
      lean=dir*.016*beat;
      break;
    }
    case "shock":
      push=-.24*pulse(t,.18,.72)+.08*pulse(t-.28,.21,.72);
      roll=-dir*.058*pulse(t,.16,.6);lean=-dir*.022*beat;
      break;
    case "angry":
      push=.205*pulse(t,.17,.95)+.052*pulse(t-.28,.11,.39);
      roll=dir*.046*beat;tilt=-.012*beat;lean=dir*.019*beat;
      break;
    case "point":
      push=.22*pulse(t,.23,1);pan=dir*.042*beat;
      roll=-dir*.072*beat;lean=-dir*.028*beat;
      break;
    case "thinking":
      push=.135*pulse(t,.62,1);pan=.022*dir*beat;
      roll=dir*.025*path;energy=1.32;lean=dir*.012*beat;
      break;
    case "confused":
      roll=dir*.084*beat*Math.sin(2*Math.PI*t);
      pan=-.32*roll;push=.07*beat;lean=-.22*roll;
      break;
    case "happy":
      tilt=.026*(pulse(t,.21,.52)+.54*pulse(t-.36,.17,.58));
      push=.095*beat;roll=dir*.037*path;lean=-dir*.013*path;
      break;
    case "sad":
      push=-.165*pulse(t,.57,1);tilt=-.033*beat;energy=.55;
      roll=bank*beat;lean=dir*.009*beat;
      break;
    case "hurt":
      push=-.135*pulse(t,.13,.53)+.075*pulse(t-.24,.33,.76);
      roll=dir*.072*pulse(t,.15,.66);tilt=-.024*beat;lean=-dir*.023*beat;
      break;
    case "talking":
      push=.117*pulse(t,.46,1);pan=.015*dir*path;
      lean=dir*.009*beat;
      break;
    case "idle":
      push=-.055*beat;energy=.42;lean=-dir*.006*path;
      break;
  }
  return {arc:arc*path*energy,lift:lift*beat*energy,roll:roll+bank*path*energy,
    push,pan,tilt,lean};
}

// Smoothly release the previous pose when several expressions arrive in a burst.
export function reaction(track, id, pose, seat, now, enabled, delay=0) {
  const changed=track.id!==id || track.pose!==pose || track.seat!==seat;
  if(!enabled || !id || !track.initialized){
    Object.assign(track,{initialized:true,id,pose,seat,start:null,last:null,tail:null});
    return null;
  }
  if(changed){
    Object.assign(track,{id,pose,seat,start:now+delay,tail:track.last,cut:now});
  }
  if(track.start==null)return null;
  const sample=sampleMotion(pose,seat,now-track.start);
  if(track.tail){
    const weight=1-ramp((now-track.cut)/.21);
    if(weight>0){
      const mixed={};
      for(const key in track.tail)mixed[key]=weight*track.tail[key]+(1-weight)*(sample?.[key]||0);
      return track.last=mixed;
    }
    track.tail=null;
  }
  if(!sample && now>=track.start)track.start=null;
  return track.last=sample;
}
