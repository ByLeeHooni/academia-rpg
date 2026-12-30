import React, { useEffect, useMemo, useRef, useState } from "react";

export const OPENING_MS = 9400;

// A late joiner sees only the remaining part of the shared opening.
export function useOpening(session, duel) {
  const start =
    session?.phase === "debate" && !duel
      ? session.debateOpenedAt?.toMillis?.()
      : 0;
  // A live transition must not be skipped because the player's wall clock is ahead.
  const previousPhase=useRef();
  useEffect(()=>{previousPhase.current=session?.phase},[session?.phase]);
  const [finished, finish] = useState(0);
  const opening = useMemo(() => {
    if (!start || start === finished) return null;
    const elapsed=Math.max(0,Date.now()-start);
    const age=previousPhase.current==="preparacao" && elapsed>=OPENING_MS ? 0 : elapsed;
    if (age >= OPENING_MS) return null;
    return { start, age, origin: performance.now() - age };
  }, [start, finished]);
  useEffect(() => {
    if (!opening) return;
    const timer = setTimeout(
      () => finish(opening.start),
      opening.origin + OPENING_MS - performance.now(),
    );
    return () => clearTimeout(timer);
  }, [opening]);
  return opening;
}

const h = React.createElement;
export function OpeningTitle({ opening }) {
  return h(
    "div",
    {
      className: "debate-opening",
      role: "status",
      "data-opening": opening.start,
      style: {
        "--intro-length": OPENING_MS + "ms",
        "--intro-delay": -opening.age + "ms",
      },
    },
    h(
      "div",
      { className: "opening-mark" },
      h("span", null, "Tribunal"),
      h("strong", null, "Debate aberto"),
    ),
  );
}

function ease(t) {
  t = Math.max(0, Math.min(1, t));
  return t * t * (3 - 2 * t);
}

export const SEAT_RADIUS = 1.29;
// Offset the lens near the throne to keep the judge between silhouettes.
export const throneOffset=yaw=>.37*ease((-Math.cos(yaw)-.75)/.25);
const mix=(a,b,t)=>a+(b-a)*t;

// Start at the gallery camera, circle the rail and cross it above head height.
// yaw stays unwrapped so a new speaker cannot flip the camera at +/- pi.
export function frameOpening(camera, aspect, yaw, progress) {
  const t=Math.min(1,Math.max(0,progress));
  const sweep=ease((t-.065)/.655);
  const drift=ease(t/.65);
  const dolly=ease((t-.58)/.33);
  const descend=ease((t-.69)/.235);
  const focus=ease((t-.65)/.31);
  const push=ease((t-.805)/.195);
  const start=Math.atan2(.65,4.1);
  const pan=start+2*Math.PI*sweep+(yaw-Math.PI-start)*focus;
  const radius=mix(Math.hypot(.65,4.1)-1.09*drift,0,dolly);
  const height=mix(2.25+.68*drift,.947,descend);
  const aim=.91-.335*drift+.245*descend+.166*push;
  const reach=SEAT_RADIUS*ease((t-.69)/.224);
  const slide=throneOffset(yaw)*ease((t-.76)/.18);
  camera.position.set(Math.sin(pan)*radius-Math.cos(yaw)*slide,height,Math.cos(pan)*radius+Math.sin(yaw)*slide);
  camera.lookAt(-Math.sin(pan)*reach,aim,-Math.cos(pan)*reach);
  camera.rotateZ(.022*Math.sin(sweep*2*Math.PI)*Math.sin(Math.PI*sweep));
  const wide=Math.max(.56,.89/aspect);
  const orbit=Math.max(.65,.79/aspect);
  const middle=Math.max(.45,.4/aspect);
  const close=Math.max(.222,.217/aspect)*1.41/SEAT_RADIUS;
  const tangent=mix(mix(mix(wide,orbit,drift),middle,descend),close,push);
  camera.fov=2*Math.atan(tangent)*180/Math.PI;
  camera.updateProjectionMatrix();
}
