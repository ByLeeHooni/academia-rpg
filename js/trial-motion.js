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
const durations={idle:.72,talking:1.12,thinking:1.68,point:.74,happy:.97,
  angry:.95,confused:1.18,sad:1.64,shock:.76,despair:1.16,hurt:.92};
// Start on the impact frame. The second beat either hits again or recoils.
const hit=(t,hold,end)=>1-ramp((t-hold)/(end-hold));
export function sampleMotion(pose,seat,seconds) {
  if(!Object.hasOwn(durations,pose))return null;
  const [arc,lift,bank,tempo,curve]=seats[seat];
  const t=seconds/(durations[pose]*tempo);
  if(t<0||t>=1)return null;
  const beat=pulse(t,.19,1);
  const path=[beat,beat*Math.cos(t*Math.PI),pulse(t,.63,1),beat*Math.sin(2*Math.PI*t)][curve];
  const dir=Math.sign(arc);
  let push=0,pan=0,tilt=0,roll=0,lean=0,energy=1;
  switch(pose){
    case "despair": {
      // Fast attack, fading, non-repeating vibration, then a quiet release.
      const tremor=hit(t,.09,.49);
      const wave=seconds*(55+seat*.68);
      pan=.023*tremor*(Math.sin(wave)+.46*Math.sin(wave*1.63));
      tilt=.016*tremor*Math.sin(wave*.78);
      roll=dir*(.132*hit(t,.12,.73)+.038*tremor*Math.sin(wave*1.19));
      push=.32*hit(t,.11,.53)-.15*pulse(t-.31,.19,.69);
      lean=dir*.024*beat;
      break;
    }
    case "shock":
      push=-.39*hit(t,.09,.48)+.18*pulse(t-.18,.19,.82);
      roll=-dir*.12*hit(t,.07,.48);lean=-dir*.022*beat;
      break;
    case "angry":
      push=.31*hit(t,.04,.32)+.345*pulse(t-.15,.105,.79);
      roll=dir*(.105*hit(t,.05,.3)-.085*pulse(t-.15,.105,.66));tilt=.006*beat;lean=dir*.019*beat;
      break;
    case "point":
      push=.335*hit(t,.19,.94);pan=dir*.049*hit(t,.11,.84);
      roll=-dir*.145*hit(t,.14,.84);lean=-dir*.028*beat;
      break;
    case "thinking":
      push=.09*hit(t,.48,.95)+.14*pulse(t,.46,1);pan=.022*dir*beat;
      roll=dir*.025*path;energy=1.32;lean=dir*.012*beat;
      break;
    case "confused":
      roll=dir*.142*(hit(t,.05,.38)-pulse(t-.19,.15,.74));
      pan=-.32*roll;push=.14*beat;lean=-.22*roll;
      break;
    case "happy":
      tilt=.038*(pulse(t,.12,.35)+.68*pulse(t-.25,.12,.59));
      push=.155*hit(t,.09,.83);roll=dir*.078*path;lean=-dir*.013*path;
      break;
    case "sad":
      push=-.13*hit(t,.28,.95)-.14*pulse(t,.4,1);tilt=-.033*beat;energy=.55;
      roll=bank*beat;lean=dir*.009*beat;
      break;
    case "hurt":
      push=-.245*hit(t,.06,.34)+.17*pulse(t-.12,.18,.88);
      roll=dir*.139*hit(t,.08,.6);tilt=-.024*beat;lean=-dir*.023*beat;
      break;
    case "talking":
      push=(.17+bank)*hit(t,.09,.91);roll=bank*1.65*hit(t,.1,.58);pan=.015*dir*path;
      lean=dir*.009*beat;
      break;
    case "idle":
      push=-.105*hit(t,.06,.81);roll=-bank*hit(t,.06,.62);energy=.42;lean=-dir*.006*path;
      break;
  }
  return {arc:arc*path*energy,lift:lift*beat*energy,roll:roll+bank*path*energy*1.25,
    push,pan,tilt,lean};
}

// No blending across cuts: the new pose owns the very first frame.
export function reaction(track,id,pose,seat,now,enabled){
  const changed=track.id!==id || track.pose!==pose || track.seat!==seat;
  if(!enabled || !id || !track.initialized || changed){
    const start=enabled && id && track.initialized && changed ? now : null;
    Object.assign(track,{initialized:true,id,pose,seat,start});
  }
  if(track.start==null)return null;
  const move=sampleMotion(pose,seat,now-track.start);
  if(!move)track.start=null;
  return move;
}
