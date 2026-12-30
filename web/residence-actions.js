import { waterFitting, teaSteam } from "./residence-water.js";
import { practiceTable, timingGame } from "./residence-leisure.js";
import { Vector3 } from "three";

// Stable IDs use the Blender object name, never the traversal order. GLTFLoader
// removes periods from Blender suffixes (.001). Append new rooms at the end.
const televisionRooms = [
  "Atrio",
  "Atrio2",
  "Convivencia",
  "Cozinha",
  "Deposito",
  "Elevador",
  "Enfermaria",
  "Lavanderia",
  "Limpeza",
  "Refeitorio",
  "Saida",
];

export function controlId(type, name) {
  const room = name.split("_")[0];
  const copy = Number(name.match(/(\d{3})$/)?.[1] || 0);
  if (type === "Solid_nightstand") return "radio" + name.split("_")[1];
  if (type === "Solid_arcade") return "arcade" + (copy + 1);
  if (type === "Solid_monitor") {
    const id =
      room === "Quarto"
        ? Number(name.split("_")[1])
        : 15 + televisionRooms.indexOf(room + (copy ? copy + 1 : ""));
    return "tv" + id;
  }
  if (type === "Solid_washer") return "wash" + (copy + 1);
  if (type === "Solid_shower_set") return "shower" + (copy + 1);
  if (type === "Solid_basin")
    return "tap" + (1 + (room === "WC1" ? 2 : 0) + copy);
  if (type === "Solid_tub_fitting") return "tap" + (10 + copy);
  if (type === "Solid_wash")
    return (
      "tap" +
      ({ Cozinha: 5, Enfermaria: 7, Lavanderia: 8, Limpeza: 9 }[room] + copy)
    );
  return name;
}

export function fixtures(actions, lighting, invalidate, tick) {
  const panels = [],
    circuits = new Map(),
    curtains = [],
    eye = new Vector3(),
    forward = new Vector3();
  const devices = [],
    table = practiceTable(),
    steam = teaSteam(tick);
  let previous, poolStamp, poolElapsed;
  function reset() {
    for (const device of devices) device.water?.dispose();
    devices.length = curtains.length = panels.length = 0;
    table.reset();
    steam.reset();
    circuits.clear();
    previous = poolStamp = undefined;
    actions?.show([]);
    if (actions) actions.closed.length = 0;
  }
  function register(o) {
    const num = /^Quarto_(\d+)/.exec(o.name)?.[1];
    if (num && o.material.uniforms?.roomOff)
      circuits.set(o.material.uniforms.roomOff, "lamp" + num);
    steam.register(o);
    const type = o.userData.fixture;
    if (type?.startsWith("Solid_billiard_"))
      table.add(o, Number(type.split("_")[2]));
    const water = waterFitting(o, tick);
    if (
      water ||
      [
        "Solid_monitor",
        "Solid_nightstand",
        "Solid_washer",
        "Solid_arcade",
      ].includes(type)
    ) {
      const normal = new Vector3(0, 0, 1).applyQuaternion(o.quaternion);
      const screen = o.material.uniforms?.device?.value;
      screen?.set(0, 0, 0, 0);
      const origin = o.position.clone();
      if (type === "Solid_washer") origin.addScaledVector(normal, 0.68);
      if (type === "Solid_monitor") origin.addScaledVector(normal, 0.267);
      if (water) origin.addScaledVector(normal, water.offset);
      devices.push({
        normal,
        origin,
        screen,
        type,
        water,
        game: type === "Solid_arcade" ? timingGame() : null,
        id: controlId(type, o.name),
        station: 0,
      });
    }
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
    steam.update(eye, camera.isPerspectiveCamera);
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
    // Only the device in front of the viewer takes F. Avoid activating through
    // the backs of machines or the wall behind a bedside table.
    function aim(id, x, y, height, label, range, run) {
      const dx = x - px,
        dy = y - py,
        dz = height - eye.y * 25;
      const d = Math.hypot(dx, dy, dz);
      if (!camera.isPerspectiveCamera || d > range || d < 0.01) return;
      const dot = (forward.x * dx + forward.y * dz + forward.z * dy) / d;
      if (dot < 0.91) return;
      options.push({
        id,
        label,
        on: !!state[id],
        rank: d * 0.24 - 66 * dot - 4,
        run:
          run &&
          (() => {
            run();
            invalidate();
          }),
      });
    }
    for (const device of devices) {
      const { normal, origin, screen, type, game, id } = device;
      const event = actions.events?.[id];
      if (event && device.stamp !== event.at) {
        device.stamp = event.at;
        if (game)
          game.apply(screen, event, now, actions.time() - event.at, reduced);
        else if (type === "Solid_nightstand") {
          device.station = event.value;
          screen.y = Number(event.value !== 0);
        }
      }
      if (game) game.update(screen, now, dt, reduced);
      if (type === "Solid_nightstand") {
        const gap = device.station - screen.x;
        screen.x += Math.sign(gap) * Math.min(Math.abs(gap), dt * 3.5);
        if (Math.abs(gap) > 0.001) invalidate();
      }
      if (device.water) device.water.set(!!state[id]);
      if (type === "Solid_monitor" || type === "Solid_washer")
        screen.y = Number(!!state[id]);
      if (type === "Solid_washer" && screen.y && !reduced)
        screen.x = (screen.x + dt * 2.25) % (2 * Math.PI);
      if ((eye.x - origin.x) * normal.x + (eye.z - origin.z) * normal.z < 0)
        continue;
      const x = origin.x * 25 + 909,
        y = origin.z * 25 + 630.5;
      if (type === "Solid_shower_set" && (Math.abs(x - px) > 18 || py < 1047))
        continue;
      if (device.water) {
        const w = device.water;
        const height = origin.y * 25 + w.height;
        aim(
          id,
          x,
          y,
          height,
          w.label(),
          type === "Solid_tub_fitting" ? 62 : type === "Solid_wash" ? 50 : 36,
        );
      } else if (type === "Solid_monitor") {
        aim(
          id,
          x,
          y,
          origin.y * 25 + 10,
          screen.y ? "Desligar TV" : "Ligar TV",
          57,
        );
      } else if (game) {
        const hint = reduced ? "Testar painel" : "Acertar o centro";
        aim(id, x, y, 35, hint + " · " + game.score + "/5", 46, () =>
          actions.play
            ? actions.play(id, reduced ? 0 : screen.x)
            : game.play(screen, now, reduced),
        );
      } else if (type === "Solid_washer") {
        aim(id, x, y, 26, screen.y ? "Parar lavagem" : "Iniciar lavagem", 48);
      } else {
        const label = [
          "Sintonizar rádio",
          "88,1 MHz · Trocar estação",
          "97,5 MHz · Trocar estação",
          "106,3 MHz · Desligar",
        ][device.station];
        aim(id, x, y, 16, label, 43, () => {
          if (actions.play) return actions.play(id, (device.station + 1) % 4);
          device.station = (device.station + 1) % 4;
          screen.y = Number(device.station !== 0);
        });
      }
    }
    if (table.ready) {
      const shot = actions.events?.pool;
      if (shot) {
        if (shot.at !== poolStamp) {
          poolStamp = shot.at;
          poolElapsed = 0;
          table.rack();
          if (shot.value !== 2) table.shoot(shot.value);
        }
        const elapsed = reduced
          ? 12
          : Math.min(
              12,
              Math.max(poolElapsed, (actions.time() - shot.at) / 1000),
            );
        table.update(elapsed - poolElapsed);
        poolElapsed = elapsed;
      } else table.update(reduced ? 12 : dt);
      if (table.active) invalidate();
      if (py > 430 && py < 578 && px < 1558)
        aim("pool", 1470, 505, 19, table.label, 82, () =>
          actions.play
            ? actions.play("pool", table.played ? 2 : forward.x)
            : table.shoot(forward.x),
        );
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
      offer(
        "kitchen",
        Math.max(1430, Math.min(px, 1550)),
        164,
        state.kitchen ? "Abrir cortina" : "Fechar cortina",
        !!state.kitchen,
        73,
      );
    }
    actions.show(options.sort((a, b) => a.rank - b.rank));
  }
  return { register, frame, reset };
}
