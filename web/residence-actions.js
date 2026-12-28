import { Vector3 } from "three";

export function fixtures(actions, lighting, invalidate) {
  const panels = [],
    circuits = new Map(),
    curtains = [],
    eye = new Vector3(),
    forward = new Vector3();
  let previous;
  function reset() {
    curtains.length = panels.length = 0;
    circuits.clear();
    previous = undefined;
    actions?.show([]);
    if (actions) actions.closed.length = 0;
  }
  function register(o) {
    const num = /^Quarto_(\d+)/.exec(o.name)?.[1];
    if (num && o.material.uniforms?.roomOff)
      circuits.set(o.material.uniforms.roomOff, "lamp" + num);
    const bell = o.userData.bellRoom;
    if (bell || o.userData.fixture === "Solid_service") {
      const normal = new Vector3(0, 0, 1).applyQuaternion(o.quaternion);
      const id = bell
        ? "bell" + String(bell).padStart(2, "0")
        : "lamp" + (num || "");
      panels.push({ id, bell, normal, origin: o.position.clone() });
    }
    if (!o.userData.fixture?.startsWith("Solid_drape_")) return;
    const north = o.userData.fixture.endsWith("_188");
    const kitchen = o.userData.fixture.endsWith("_120");
    curtains.push({
      o,
      channel: kitchen ? "w" : north ? "y" : "z",
      width: o.scale.x,
    });
  }
  function frame(camera, inverse, doors, now, reduced) {
    if (!actions) return;
    const dt =
      previous == null || reduced ? 1 : Math.min(0.1, (now - previous) / 1000);
    previous = now;
    const state = actions.values;
    for (const [uniform, id] of circuits) {
      const gap = Number(!!state[id]) - uniform.value;
      uniform.value += Math.sign(gap) * Math.min(Math.abs(gap), dt / 0.24);
      if (Math.abs(gap) > dt / 0.24) invalidate();
    }
    for (const [channel, id, seconds] of [
      ["x", "lamp", 0.24],
      ["y", "north", 0.82],
      ["z", "west", 0.68],
      ["w", "kitchen", 0.78],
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
      if (dot < (id.startsWith("door") ? 0.65 : 0.34) && d > 13) return;
      options.push({ id, label, on, rank: d * 0.24 - 66 * dot });
    }
    for (const { id, bell, normal, origin } of panels) {
      const front =
        (eye.x - origin.x) * normal.x + (eye.z - origin.z) * normal.z;
      if (front < 0.035) continue;
      const name = bell
        ? "Tocar campainha · " + id.slice(-2)
        : state[id]
          ? "Acender luz"
          : "Apagar luz";
      offer(
        id,
        origin.x * 25 + 909,
        origin.z * 25 + 630.5,
        name,
        !!state[id],
        46,
      );
    }
    actions.closed.length = 0;
    for (const [n, door] of doors) {
      const id = "door" + n,
        ends = door.leaves[0].leaf.userData.doorEnds;
      if (ends && (!door.open || door.progress < 0.72))
        actions.closed.push(ends);
      if (n === "32" && !actions.canControlGate?.()) continue;
      // Keep every collider, but don't offer doors through the stall partitions.
      if (+n >= 35) {
        const dx = px - (door.center.x * 25 + 909);
        const dy = py - (door.center.z * 25 + 630.5);
        if (Math.abs(dx) > 18 || Math.abs(dy) > 53) continue;
      }
      offer(
        id,
        door.center.x * 25 + 909,
        door.center.z * 25 + 630.5,
        (door.open ? "Fechar " : "Abrir ") + (n === "32" ? "grade" : "porta"),
        door.open,
        63,
      );
    }
    if (px >= 1075 && px <= 1374 && py >= 160 && py <= 346 && px + py >= 1292) {
      for (const [key, x, y] of [
        ["north", Math.max(1151, Math.min(px, 1339)), 165],
        ["west", 1080, Math.max(232, Math.min(py, 306))],
      ])
        offer(key, x, y, state[key] ? "Abrir cortina" : "Fechar cortina");
    }
    if (px >= 1382 && px <= 1584 && py >= 160 && py <= 346) {
      offer("kitchen", Math.max(1430, Math.min(px, 1550)), 164,
        state.kitchen ? "Abrir cortina" : "Fechar cortina", !!state.kitchen, 73);
    }
    actions.show(options.sort((a, b) => a.rank - b.rank));
  }
  return { register, frame, reset };
}
