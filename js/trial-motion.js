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
// A change of expression is a single event. Repeat takes use a different
// blocking pattern, but time alone never starts another take.
const ramp=t=>{const x=Math.min(1,Math.max(0,t));return x*x*(3-2*x)};
const fade=(t,a,b)=>1-ramp((t-a)/(b-a));
const beat=(t,a,b,c)=>ramp((t-a)/(b-a))*fade(t,b,c);
const durations={idle:.38,talking:.85,thinking:1.65,point:.72,happy:.84,
  angry:.8,confused:1.1,sad:1.48,shock:.72,despair:1.03,hurt:.85};

export function sampleMotion(pose,seat,seconds,take=0){
  if(!Object.hasOwn(durations,pose))return null;
  const [arc,lift,bank,tempo,curve]=seats[seat];
  const variation=(curve+take)%3;
  const t=seconds/(durations[pose]*tempo*[1,.88,1.12][variation]);
  if(t<0||t>=1)return null;
  const dir=Math.sign(arc)*(variation===1?-1:1);
  const power=1+Math.abs(bank)*2;
  const hold=fade(t,.16,1);
  const turn=beat(t,0,.3,1);
  const m={arc:0,lift:0,roll:0,push:0,pan:0,tilt:0,lean:0};
  switch(pose){
    case "idle":
      m.lean=-dir*.008*turn;
      break;
    case "talking":
      // Side dolly, a low-angle aside, or a quick shoulder-to-center shot.
      m.arc=variation===1?0:dir*(.13+Math.abs(arc))*hold;
      m.lift=variation===1?-.17*hold:lift*turn;
      m.pan=variation===2?-.062*dir*hold:0;
      m.lean=dir*.012*turn;
      break;
    case "thinking":
      m.arc=dir*.36*Math.sin(Math.PI*t)*(variation===2?Math.cos(Math.PI*t):1);
      m.lift=(variation===1?.19:-.12)*turn;
      m.pan=dir*.044*turn;
      m.lean=dir*.014*turn;
      break;
    case "point":
      // Whip sideways, then lock on the pointing hand.
      m.pan=dir*(.103*fade(t,0,.23)-.046*beat(t,.08,.26,.91));
      m.arc=dir*.25*hold;
      m.roll=-dir*(variation===2?.17:.085)*fade(t,.06,.64);
      m.lean=-dir*.029*turn;
      break;
    case "happy":
      m.tilt=.042*beat(t,0,.16,.45)+.022*beat(t,.34,.49,.84);
      m.roll=variation===1?0:dir*.052*turn;
      m.lean=-dir*.018*Math.sin(2*Math.PI*t)*hold;
      break;
    case "confused":
      m.roll=dir*.16*(fade(t,.17,.38)-beat(t,.26,.43,.97));
      m.pan=-.34*m.roll;
      m.lean=-.23*m.roll;
      break;
    case "sad":
      m.lift=.27*beat(t,0,.47,1);
      m.tilt=-.047*turn;
      m.arc=variation===0?0:dir*.14*turn;
      m.lean=dir*.009*turn;
      break;
    case "hurt":
      m.roll=dir*.196*fade(t,.02,.61);
      m.tilt=-.061*beat(t,0,.13,.92);
      m.pan=-dir*.059*fade(t,0,.35);
      m.lean=-dir*.028*turn;
      break;
    case "shock":
      m.push=-.37*fade(t,.34,.96);
      m.lift=(variation===1?-.18:.23)*hold;
      m.lean=-dir*.027*turn;
      break;
    case "angry":
      m.lift=-.24*hold;
      m.push=variation===2?0:.26*fade(t,.27,.89);
      m.pan=dir*.036*(fade(t,0,.16)-beat(t,.11,.21,.48));
      m.roll=dir*.07*fade(t,.02,.3);
      m.lean=dir*.02*turn;
      break;
    case "despair": {
      const tremor=fade(t,.07,.51);
      const wave=seconds*(53+seat*.7+take*3);
      m.pan=.026*dir*tremor*(Math.sin(wave)+.42*Math.sin(wave*1.63));
      m.tilt=.017*tremor*Math.sin(wave*.78);
      m.roll=dir*(.125*fade(t,.12,.72)+.044*tremor*Math.sin(wave*1.19));
      m.push=.31*fade(t,.28,.93);
      m.lean=dir*.023*turn;
      break;
    }
  }
  m.roll*=power;
  m.lean*=power;
  return m;
}

export function reaction(track,id,pose,seat,now,enabled,cue){
  const cut=cue && cue!==track.cue;
  track.cue=cue;
  const sameActor=track.id===id && track.seat===seat;
  if(!enabled || !id || ((!sameActor || !track.enabled) && !cut)){
    Object.assign(track,{enabled,id,pose,seat,start:null});
    return null;
  }
  if(cut){Object.assign(track,{id,seat,enabled});}
  if(cut||track.pose!==pose){
    track.pose=pose;
    track.start=now;
    track.takes??=new Map();
    const key=seat+"/"+pose;
    track.take=track.takes.get(key)||0;
    track.takes.set(key,(track.take+1)%3);
  }
  if(track.start==null)return null;
  const move=sampleMotion(pose,seat,now-track.start,track.take);
  if(!move)track.start=null;
  return move;
}
