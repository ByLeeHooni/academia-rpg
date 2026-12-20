import React, { useEffect, useMemo, useState } from "react";

export const OPENING_MS = 4800;

// A late joiner sees only the remaining part of the shared opening.
export function useOpening(session, duel) {
  const start =
    session?.phase === "debate" && !duel
      ? session.debateOpenedAt?.toMillis?.()
      : 0;
  const [finished, finish] = useState(0);
  const opening = useMemo(() => {
    if (!start || start === finished) return null;
    const age = Math.max(0, Date.now() - start);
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

// The camera stays inside the rail. Change the azimuth first, then lower
// the lens while tracking the upper body so the floor never fills the shot.
export function frameOpening(camera, aspect, yaw, progress) {
  const descend = ease((progress - 0.48) / 0.435);
  const push = ease((progress - 0.765) / 0.235);
  const orbit = Math.pow(1 - ease((progress - 0.05) / 0.91), 0.85);
  const pan = yaw - 2.3 * orbit - 0.36 * (1 - ease((progress - 0.69) / 0.3));
  const radius = (0.64 + 0.22 * ease(progress / 0.5)) * (1 - descend);
  const height = 3.27 - 0.24 * ease(progress / 0.5) - 2.083 * descend;
  const targetDistance = 0.055 + 1.355 * descend;
  const aim = 0.46 + 0.36 * descend + 0.166 * push;
  const x = Math.sin(pan),
    z = Math.cos(pan);
  camera.position.set(-x * radius, height, -z * radius);
  camera.lookAt(x * targetDistance, aim, z * targetDistance);
  const high = Math.max(0.91, 0.9 / aspect);
  const rail = Math.max(0.36, 0.32 / aspect);
  const close = Math.max(0.222, 0.217 / aspect);
  const tangent = high + (rail - high) * descend + (close - rail) * push;
  camera.fov = (2 * Math.atan(tangent) * 180) / Math.PI;
  camera.updateProjectionMatrix();
}
