import { Vector3 } from "three";

export function fixtures(actions, lighting, invalidate) {
  const curtains = [],
    eye = new Vector3(),
    forward = new Vector3();
  let previous;
  function reset() {
    curtains.length = 0;
    previous = undefined;
    actions?.show([]);
    if (actions) actions.closed.length = 0;
  }
  function register(o) {
    if (!o.userData.fixture?.startsWith("Solid_drape_")) return;
    const north = o.userData.fixture.endsWith("_188");
    curtains.push({
      o,
      channel: north ? "y" : "z",
      width: north ? 0.19 : 0.27,
    });
  }
  function frame(camera, inverse, doors, now, reduced) {
    if (!actions) return;
    const dt =
      previous == null || reduced ? 1 : Math.min(0.1, (now - previous) / 1000);
    previous = now;
    const state = actions.values;
    for (const [channel, id, seconds] of [
      ["x", "lamp", 0.24],
      ["y", "north", 0.82],
      ["z", "west", 0.68],
    ]) {
      const gap = Number(!!state[id]) - lighting[channel];
      lighting[channel] +=
        Math.sign(gap) * Math.min(Math.abs(gap), dt / seconds);
      if (Math.abs(gap) > dt / seconds) invalidate();
    }
    for (const { o, channel, width } of curtains) {
      const t = lighting[channel];
      o.scale.x = width + (1 - width) * t * t * (3 - 2 * t);
    }
    eye.copy(camera.position).applyMatrix4(inverse);
    camera.getWorldDirection(forward).transformDirection(inverse);
    const px = eye.x * 25 + 909,
      py = eye.z * 25 + 630.5;
    const options = [];
    function offer(id, x, y, label, on = !!state[id], range = 51) {
      const dx = x - px,
        dy = y - py,
        d = Math.hypot(dx, dy);
      if (!camera.isPerspectiveCamera || eye.y > 3.45 || eye.y < 0 || d > range)
        return;
      const dot = (dx * forward.x + dy * forward.z) / Math.max(1, d);
      if (dot < (id.startsWith("door") ? 0.86 : 0.08) && d > 18) return;
      options.push({ id, label, on, rank: d - 27 * dot });
    }
    actions.closed.length = 0;
    for (const [n, door] of doors) {
      const id = "door" + n,
        ends = door.leaves[0].leaf.userData.doorEnds;
      if (ends && state[id] === false) actions.closed.push(ends);
      offer(
        id,
        door.center.x * 25 + 909,
        door.center.z * 25 + 630.5,
        door.open ? "Fechar porta" : "Abrir porta",
        door.open,
        63,
      );
    }
    if (px >= 1075 && px <= 1374 && py >= 160 && py <= 346 && px + py >= 1292) {
      offer("lamp", 1218, 343, state.lamp ? "Acender luz" : "Apagar luz");
      offer("bell", 1296, 343, "Tocar campainha");
      for (const [key, x, y] of [
        ["north", Math.max(1151, Math.min(px, 1339)), 165],
        ["west", 1080, Math.max(232, Math.min(py, 306))],
      ])
        offer(key, x, y, state[key] ? "Abrir cortina" : "Fechar cortina");
    }
    actions.show(options.sort((a, b) => a.rank - b.rank));
  }
  return { register, frame, reset };
}
