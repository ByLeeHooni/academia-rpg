import { tableActions } from "./table-actions.js?v=shared2";
import { tablePresence } from "./table-presence.js?v=motion3";
import { createLibrary, applyAsset } from "./table-library.js?v=manual1";
import { flatPick } from "./table-hit.js?v=world1";
import {
  addWall,
  distanceToLine,
  travel,
  upgrade,
  walls,
} from "./table-world.js?v=manual1";
const $ = (id) => document.getElementById(id),
  board = $("board"),
  view = $("viewport");
const paths = {
  library: "M3 4h4v16H3zM10 4h3v16h-3zM16 5l3-1 3 15-3 1z",
  wall: "M2 5h20v14H2zM2 12h20M8 5v7m8-7v7m-4 0v7",
  close: "M5 5l14 14M5 19 19 5",
  back: "M19 12H5m7-7-7 7 7 7",
  undo: "M9 5 3 11l6 6M3 11h11q7 0 7 8",
  redo: "M15 5l6 6-6 6m6-6H10q-7 0-7 8",
  help: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3q-1 .5-1 2m0 3h.01",
  full: "M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6",
  map: "M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3ZM9 2v17m6-14v17",
  layers: "M2 8l10-5 10 5-10 5ZM2 12l10 5 10-5M2 16l10 5 10-5",
  cursor: "M4 3l17 9-8 1-4 8Z",
  hand: "M7 13V5a1.5 1.5 0 0 1 3 0v6-8a1.5 1.5 0 0 1 3 0v8-6a1.5 1.5 0 0 1 3 0v7-4a1.5 1.5 0 0 1 3 0v7a7 7 0 0 1-12 5l-5-7q0-3 3-1l2 2",
  ruler: "M2 16 16 2l6 6L8 22ZM6 12l3 3m0-6 2 2m1-5 3 3",
  pen: "M3 21l1-5L17 3q1-1 2 0l2 2q1 1 0 2L8 20ZM14 6l4 4",
  pin: "M12 22Q4 14 4 9a8 8 0 0 1 16 0q0 5-8 13ZM15 9a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
  erase: "M3 14 15 2l7 7-12 12H8ZM8 9l7 7m-6 5h13",
  grid: "M3 3h18v18H3ZM9 3v18m6-18v18M3 9h18M3 15h18",
  users:
    "M13 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M2 21q0-6 7-6t7 6m0-17q7 4 0 8m2 3q4 1 4 6",
  plus: "M4 12h16M12 4v16",
  minus: "M4 12h16",
  up: "M6 15l6-6 6 6",
  fit: "M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 1v5m0 12v5M1 12h5m12 0h5",
  d4: "M12 2 1 21h22ZM12 2v13L1 21m11-6 11 6",
  d6: "M12 1 2 6v12l10 5 10-5V6ZM2 6l10 5 10-5M12 11v12",
  d8: "M12 1 2 12l10 11 10-11ZM2 12l10 3 10-3M12 1v14",
  d10: "M12 1 1 11l11 12 11-12ZM12 1 6 14l6 9 6-9ZM1 11l5 3 6-3 6 3 5-3",
  d12: "M12 1 2 7v11l10 5 10-5V7ZM12 5 5 10l3 7h8l3-7ZM12 1v4M2 7l3 3m3 7-3 3m11-3 3 3m0-10 3-3",
  d20: "M12 1 2 6v12l10 5 10-5V6ZM2 6l10-1 10 1-4 11 4 1M2 6l4 11-4 1M6 17 12 5l6 12H6l6 6 6-6",
};
const icon = (k) =>
  '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' +
  paths[k] +
  '"/></svg>';
for (const el of document.querySelectorAll("[data-icon]")) {
  el.insertAdjacentHTML("afterbegin", icon(el.dataset.icon));
  if (el.title) el.setAttribute("aria-label", el.title);
}
const id = new URLSearchParams(location.search).get("campaign");
if (id) $("back").href = "./#campanha-" + encodeURIComponent(id);

const residenceDemo =
  new URLSearchParams(location.search).get("scene") === "residencial" && !id;
const demo =
  residenceDemo ||
  new URLSearchParams(location.search).get("scene") === "corredor";
if (id) $("demo").href += "&campaign=" + encodeURIComponent(id);
const key = JSON.stringify(id),
  empty = () => ({ pieces: [], lines: [], walls: [], grid: false });
let state = empty(),
  db,
  selected = -1,
  tool = "select",
  drag,
  zoom = 1,
  dx = 0,
  dy = 0,
  w,
  h,
  dimension = "flat",
  volume,
  engine;
async function ensureVolume() {
  if (!volume) {
    engine = await import("./table-volume.js?v=classroom1");
    volume = engine.createVolume(
      view,
      url,
      notify,
      (a, b) => travel(state, players, null, a, b, actions.closed),
      actions,
    );
  }
  return volume;
}
function rotate(x, y) {
  volume.look(x, y);
}
for (const [id, x, y] of [
  ["left", 48, 0],
  ["right", -48, 0],
  ["up", 0, 30],
  ["down", 0, -30],
]) {
  $(id).onclick = () => rotate(x, y);
}
const past = [],
  future = [],
  urls = new Map(),
  clamp = (n, a, b) => Math.max(a, Math.min(n, b));
let players = [],
  sendPose,
  shared = false;
const pieces = () => [...state.pieces, ...players];
const editable = (p) => p && (p.card ? p.mine : !shared);
const copy = () => ({
  ...state,
  pieces: state.pieces.map((p) => ({ ...p })),
  lines: state.lines.slice(),
});
let timer;
function notify(text, ms = 2700) {
  const out = $("result");
  out.hidden = false;
  out.textContent = text;
  clearTimeout(timer);
  timer = setTimeout(() => (out.hidden = true), ms);
}
function unavailable() {
  document.querySelector(".brand small").textContent = "Sessão temporária";
  notify("Não foi possível salvar neste navegador.");
}
try {
  db = await new Promise((resolve, reject) => {
    const req = indexedDB.open("dsrf-tabletop", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("tables");
    req.onsuccess = () => resolve(req.result);
    req.onerror = reject;
  });
  if (!demo)
    state = await new Promise((resolve, reject) => {
      const req = db.transaction("tables").objectStore("tables").get(key);
      req.onsuccess = () => resolve(upgrade(req.result || empty()));
      req.onerror = reject;
    });
} catch {
  db = null;
  unavailable();
}
function historyButtons() {
  $("undo").disabled = !past.length;
  $("redo").disabled = !future.length;
  const assets = new Set(
    [state, ...past, ...future].flatMap((s) => [
      ...s.pieces.flatMap((p) => [p.file, p.preview]),
    ]),
  );
  for (const p of players) assets.add(p.file);
  engine?.releaseFiles(assets);
  for (const [file, url] of urls)
    if (!assets.has(file)) {
      URL.revokeObjectURL(url);
      urls.delete(file);
    }
}
function save() {
  historyButtons();
  if (id && master && !demo) sendPose?.changed?.();
  if (db && !demo && !shared)
    try {
      const tx = db.transaction("tables", "readwrite");
      tx.onabort = unavailable;
      tx.objectStore("tables").put(state, key);
      // Start committing before a fast reload can cancel the transaction.
      tx.commit?.();
    } catch {
      unavailable();
    }
}
function remember() {
  past.push(copy());
  if (past.length > 30) past.shift();
  future.length = 0;
}
function restore(from, to) {
  if (!from.length || drag) return;
  to.push(state);
  state = from.pop();
  selected = -1;
  render();
  save();
}
$("undo").onclick = () => restore(past, future);
$("redo").onclick = () => restore(future, past);
const actions = tableActions(
  notify,
  (key, value) => {
    if (key === "door32" && !master) return true;
    if (!id) return false;
    if (sendPose?.interact) sendPose.interact(key, value);
    else notify("Aguardando conexão com a mesa.");
    return true;
  },
  () => {
    volume?.invalidate();
    syncGateButton();
  },
);
function syncGateButton() {
  const open = actions.values.door32 ?? true;
  $("stairGate").setAttribute("aria-pressed", String(open));
  $("stairGate").textContent =
    (open ? "Fechar" : "Abrir") + " grade do 2º andar";
}
if (id && !demo) actions.play = (key, value) => sendPose?.activity(key, value);
actions.canControlGate = () => master;
actions.followStairs = (x, y) => {
  const actor = players.find((p) => p.card && p.mine);
  if (!actor) return;
  Object.assign(actor, { x, y });
  place($("pieces").children[pieces().indexOf(actor)], actor);
  sendPose?.(actor);
};
$("stairGate").onclick = () => {
  if (!master || !floorOne()) return;
  const open = !(actions.values.door32 ?? true);
  if (!id) actions.update("door32", open);
  else if (sendPose?.interact) sendPose.interact("door32", open);
  else notify("Aguardando conexão com a mesa.");
};
const floorOne = () =>
  state.pieces.find((p) => p.assetId === "school-1F" && !p.custom);
let master = !id,
  level = 0;
function directorVisibility() {
  $("sprint").hidden = $("noclip").hidden = $("masterKeys").hidden = !master;
  if (!master || dimension !== "space") {
    stopSprint();
    setNoclip(false);
  }
  $("director").hidden = !master || !floorOne();
  $("hall").hidden = !!floorOne();
  if ($("director").hidden) $("ambience").close();
}
function atmosphere(value) {
  level = value;
  volume?.setLevel(value);
  for (const b of $("stages").children)
    b.setAttribute("aria-pressed", +b.value === value);
}
$("scope").textContent = residenceDemo
  ? "Prévia local. Nada será salvo na mesa."
  : id
    ? "As mudanças chegam ao vivo a todos nesta campanha."
    : "Prévia local. A mudança fica neste navegador.";
$("director").onclick = () => {
  held.clear();
  stopSprint();
  $("ambience").showModal();
};
for (const [v, title] of [
  [0, "Campo verde"],
  [15, "Luzes instáveis"],
  [30, "Paisagem congelada"],
  [50, "Falhas de imagem"],
  [75, "Campo fragmentado"],
  [100, "Colapso da simulação"],
]) {
  const btn = document.createElement("button");
  btn.value = v;
  btn.innerHTML = "<strong>" + v + "%</strong> " + title;
  btn.onclick = () => {
    if (!master) return;
    if (id) sendPose.level(v);
    else {
      atmosphere(v);
      state.atmosphere = v;
      save();
    }
  };
  $("stages").append(btn);
}
atmosphere(id ? 0 : state.atmosphere || 0);
const spots = [
  ["Saguão", 915, 715, 0],
  ["Refeitório", 1257, 316, 0],
  ["Enfermaria", 450, 514, -0.76],
  ["Banho coletivo", 325, 980, Math.PI],
  ["Cozinha", 1480, 220, Math.PI],
  ["Convivência", 1199, 544, Math.PI / 2],
  ["Elevador", 915, 420, 0],
];
for (let i = 0; i < 14; i++) {
  const [x, y, h] =
    i < 4
      ? [320 + i * 126, 254, 0]
      : i < 7
        ? [147, 398 + (i - 4) * 126, -Math.PI / 2]
        : i < 10
          ? [1671, 520 + (i - 7) * 126, Math.PI / 2]
          : [1508 - (i - 10) * 126, 1010, Math.PI];
  spots.push(["Dormitório " + String(i + 1).padStart(2, "0"), x, y, h]);
}
spots.push(
  ["Lavanderia", 625, 635, 0],
  ["Depósito", 642, 410, Math.PI],
  ["Despensa", 1608, 255, 1.21],
  ["Vestiário masculino", 223, 908, 0],
  ["Vestiário feminino", 456, 908, 0],
  ["Banheiro masculino", 323, 698, 0],
  ["Banheiro feminino", 454, 698, 0],
  ["Material de limpeza", 1485, 801, 0],
  ["Escada", 1291, 605, Math.PI],
  ["Saída", 915, 866, Math.PI],
);
const galleries = new Map([
  ["refeitorio", ["Entrada do refeitório", 1250, 418, 0]],
  ["norte", ["Corredor norte", 226, 326, Math.PI / 2]],
  ["leste", ["Corredor leste", 1600, 464, Math.PI]],
  ["sul", ["Corredor sul", 1447, 938, -Math.PI / 2]],
  ["oeste", ["Corredor oeste", 220, 665, 0]],
]);
spots.push(...galleries.values());
spots.push(["Escada · Patamar do 1º",1200,688,0],
 ...[["Saguão",941,620,1.57],["Ginásio",624,596,-1.26],["Depósito esportivo",231,852,3.14],["Sala 2-A",1225,527,0],["Sala 2-B",1570,527,0],["Professores",790,265,1.9],["Piscina",1654,992,-1.57],["Vestiário M",1506,699,3.14],["Vestiário F",1689,699,3.14],["Grade do 3º",724,977,-1.57]].map(([n,x,y,a])=>["2º · "+n,x+1900,y,a]));
spots.forEach(([name], i) => $("jump").add(new Option(name, i)));
$("jump").onchange = () => {
  const p = floorOne();
  if (!p || !master || !$("jump").value) return;
  const [, x, y, h] = spots[+$("jump").value];
  $("jump").value = "";
  $("ambience").close();
  volume.enterRoom({ ...p, spawn: [(x - 909) * 0.04, (y - 630.5) * 0.04, h] });
  dx = dy = 0;
  resetZoom();
  camera();
};
function camera() {
  const vw = view.clientWidth,
    vh = view.clientHeight,
    aspect = state.aspect || 16 / 9;
  w = zoom * Math.min(vw, vh * aspect);
  h = w / aspect;

  if (dimension === "space") {
    dx = clamp(dx, -vw, vw);
    dy = clamp(dy, -vh, vh);
  }
  $("scale").value =
    zoom < 10000
      ? Math.round(zoom * 100) + "%"
      : (zoom * 100).toExponential(2) + "%";
  $("minus").disabled = zoom <= 0.2;
  for (const id of ["flat", "tilt", "space"])
    $(id).setAttribute("aria-pressed", id === dimension);
  $("orbit").hidden = $("pad").hidden = dimension !== "space";
  view.classList.toggle("space", dimension === "space");
  board.hidden = dimension !== "flat";
  if (board.hidden) {
    volume.setLevel(level);
    volume.resize(dimension, aspect, zoom, dx, dy, !!state.hall);
    return;
  }
  Object.assign(board.style, {
    width: w + "px",
    height: h + "px",
    left: (vw - w) / 2 + dx + "px",
    top: (vh - h) / 2 + dy + "px",
  });
  const cell = w / 32,
    left = (vw - w) / 2 + dx,
    top = (vh - h) / 2 + dy;
  Object.assign($("grid").style, {
    width: vw + "px",
    height: vh + "px",
    left: -left + "px",
    top: -top + "px",
    backgroundSize: cell + "px " + cell + "px",
    backgroundPosition: (left % cell) + "px " + (top % cell) + "px",
  });
}
// Invert the perspective projection before moving pieces or measuring.
function point(e) {
  if (board.hidden) return volume.point(e);
  const sx = e.clientX - view.clientWidth / 2 - dx,
    sy = e.clientY - view.offsetTop - view.clientHeight / 2 - dy;
  const y = sy;
  return [800 + (sx * 1600) / w, 450 + (y * 900) / h];
}
let zoomFrame = 0,
  targetZoom = 1,
  anchorX = 0,
  anchorY = 0,
  previousTime = 0;
function stopZoom() {
  cancelAnimationFrame(zoomFrame);
  zoomFrame = 0;
  targetZoom = zoom;
}
function resetZoom() {
  stopZoom();
  zoom = targetZoom = 1;
}
function advanceZoom(time) {
  const dt = clamp(time - previousTime, 1, 64);
  previousTime = time;
  const distance = Math.log(targetZoom / zoom);
  const next =
    Math.abs(distance) < 0.001
      ? targetZoom
      : zoom * Math.exp(distance * (1 - Math.exp(-dt / 54)));
  const ratio = next / zoom;
  // Pan in screen coordinates so both perspective and planar views keep the same anchor.
  dx = anchorX + (dx - anchorX) * ratio;
  dy = anchorY + (dy - anchorY) * ratio;
  zoom = next;
  camera();
  zoomFrame = zoom === targetZoom ? 0 : requestAnimationFrame(advanceZoom);
}
function changeZoom(f, e) {
  if (!e) clearHover();
  const r = view.getBoundingClientRect();
  anchorX = e && !aimLocked() ? e.clientX - r.left - r.width / 2 : 0;
  anchorY = e && !aimLocked() ? e.clientY - r.top - r.height / 2 : 0;
  const next = Math.max(0.2, targetZoom * f);
  if (!Number.isFinite(next)) return;
  targetZoom = next;
  if (!zoomFrame) {
    previousTime = performance.now();
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      dx = anchorX + ((dx - anchorX) * next) / zoom;
      dy = anchorY + ((dy - anchorY) * next) / zoom;
      zoom = next;
      camera();
    } else zoomFrame = requestAnimationFrame(advanceZoom);
  }
}
view.onwheel = (e) => {
  e.preventDefault();
  const unit =
    e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? view.clientHeight : 1;
  if (!drag)
    changeZoom(Math.exp(clamp(-e.deltaY * unit * 0.00165, -0.5, 0.5)), e);
};
$("plus").onclick = () => changeZoom(1.2);
$("minus").onclick = () => changeZoom(1 / 1.2);
$("fit").onclick = () => {
  dx = dy = 0;
  resetZoom();
  const floor = floorOne();
  if (floor && dimension === "space") volume.enterRoom(floor);
  else if (floor) fitFloor(floor);
  else volume?.reset();
  camera();
};
let switching = false;
for (const id of ["flat", "tilt", "space"])
  $(id).onclick = async () => {
    if (switching || drag || dimension === id) return;
    switching = true;
    try {
      held.clear();
      stopSprint();
      if (aimLocked()) document.exitPointerLock();
      setClean(false);
      const center =
        dimension === "space" ? volume.placement() : point(aimPoint());
      if (id !== "flat") await ensureVolume();
      else volume?.hide();
      dimension = id;
      resetZoom();
      dx = dy = 0;
      if (id === "space" && floorOne()) volume.enterRoom(floorOne());
      else if (floorOne()) fitFloor(floorOne());
      else centerOn(center);
      render();
    } catch (error) {
      dimension = "flat";
      volume?.hide();
      render();
      notify("A vista 3D precisa de WebGL 2. Verifique a aceleração gráfica.");
      console.error(error);
    } finally {
      switching = false;
    }
  };
window.onresize = () => {
  if (dimension !== "space" && w) {
    const ratio =
      (zoom *
        Math.min(
          view.clientWidth,
          view.clientHeight * (state.aspect || 16 / 9),
        )) /
      w;
    dx *= ratio;
    dy *= ratio;
  }
  camera();
};
function fitFloor(floor) {
  resetZoom();
  zoom = targetZoom = Math.max(0.2, Math.min(1, 90 / floor.size));
  centerOn([floor.x, floor.y]);
  dx *= zoom;
  dy *= zoom;
}
function centerOn(center) {
  if (dimension === "space") {
    volume.startAt(center);
    return;
  }
  const aspect = state.aspect || 16 / 9;
  const width = Math.min(view.clientWidth, view.clientHeight * aspect);
  const factor = dimension === "tilt" ? 0.9 : 1;
  dx = (((800 - center[0]) * width) / 1600) * factor;
  dy =
    (((450 - center[1]) * width) / aspect / 900) *
    factor *
    (dimension === "tilt" ? Math.sin(0.85) : 1);
}
$("mapList").onchange = () => {
  if (!$("mapList").value) return;
  const i = Number($("mapList").value),
    map = state.pieces[i];
  $("mapList").value = "";
  $("mapList").blur();
  if (map?.kind !== "map" && !map?.room) return;
  focusPiece(i);
};
function focusPiece(i) {
  const piece = pieces()[i];
  if (!piece) return;
  resetZoom();
  dx = dy = 0;
  if (piece.room && dimension === "space") volume.enterRoom(piece);
  else centerOn([piece.x, piece.y]);
  camera();
  select(i);
}
function url(file) {
  if (!urls.has(file)) urls.set(file, URL.createObjectURL(file));
  return urls.get(file);
}
let marks = [];
function inkState() {
  return marks.length
    ? { ...state, lines: [...state.lines, ...marks.map((m) => m.points)] }
    : state;
}
function updateMarks(msg, uid) {
  if (msg.all) marks = msg.all;
  if (msg.mark) marks.push(msg.mark);
  if (msg.eraseMark)
    marks = marks.filter(
      (m) => msg.eraseMark !== "all" && m.id !== msg.eraseMark,
    );
  $("ink")
    .querySelectorAll(".annotation")
    .forEach((el) => el.remove());
  for (const m of marks) {
    m.mine = m.uid === uid;
    stroke(m.points).classList.add("annotation");
  }
  drawWalls();
}
function projectPoint([x, y, z]) {
  return board.hidden
    ? volume.projectPointer([x, y, z])
    : [
        view.clientWidth / 2 + dx + ((x - 800) * w) / 1600,
        view.clientHeight / 2 + dy + ((y - 450) * h) / 900,
      ];
}
function pulseAt(coords) {
  const ring = document.createElement("div");
  ring.className = "ping";
  view.append(ring);
  const until = performance.now() + 1700;
  function placePing() {
    if (performance.now() > until) return ring.remove();
    const pos = projectPoint(coords);
    ring.hidden = !pos;
    if (pos) {
      ring.style.left = pos[0] + "px";
      ring.style.top = pos[1] + "px";
    }
    requestAnimationFrame(placePing);
  }
  placePing();
}
function stroke(points, wall = false) {
  const el = document.createElementNS("http://www.w3.org/2000/svg", "polyline");
  for (const [a, b] of Object.entries({
    points: points.join(" "),
    stroke: "#ffce65",
    "stroke-width": 5,
    fill: "none",
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
  }))
    el.setAttribute(a, b);
  if (wall) el.classList.add("wall-line");
  el.style.filter = "drop-shadow(0 1px 2px #000)";
  $("ink").append(el);
  return el;
}
function place(el, p) {
  if (!el) return;
  if (board.hidden) volume.position(+el.dataset.piece, p);
  el.style.left = p.x / 16 + "%";
  el.style.top = p.y / 9 + "%";
  el.style.width = p.size + "%";
  el.style.setProperty("--angle", p.rotation + "deg");
}
function select(i) {
  selected = i;
  if (board.hidden) volume.highlight(i);
  const p = pieces()[i];
  $("properties").hidden = !p;
  Array.from($("pieces").children).forEach((el, j) =>
    el.classList.toggle("active", i === j),
  );
  if (p) {
    $("size").max = p.kind === "map" || p.room ? 2000 : 100;
    $("solidRow").hidden = p.room || !["object", "model"].includes(p.kind);
    $("solid").checked = p.solid !== false;
    $("selectedName").textContent = p.name;
    $("size").value = p.size;
    $("sizeValue").value = $("size").value + "%";
    for (const prop of ["rotation", "pitch"]) {
      const n = p[prop] || 0;
      $(prop).value = n < 0 ? n + 360 : n;
      $(prop + "Value").value = $(prop).value + "°";
    }
    $("remove").hidden = !!p.card;
    $("duplicate").hidden = !!p.card || !!p.barriers;
    $("pitch").parentElement.hidden =
      dimension === "flat" || p.kind === "map" || !!p.barriers;
  }
}
function render() {
  clearHover();
  directorVisibility();
  $("hall").setAttribute("aria-pressed", !!state.hall);
  for (const name of ["hand", "ping", "erase"]) {
    const button = document.querySelector('[data-tool="' + name + '"]');
    const title = button.getAttribute("aria-label");
    button.title =
      dimension === "space" ? title.replace(/ \([A-Z]\)$/, "") : title;
  }
  camera();
  if (board.hidden) volume.build({ ...state, pieces: pieces() });
  $("ink").setAttribute("preserveAspectRatio", "none");
  $("grid").hidden = !state.grid;
  $("lines").setAttribute("aria-pressed", state.grid);
  $("ink").replaceChildren();
  state.lines.forEach((line) => stroke(line));
  for (const mark of marks) stroke(mark.points).classList.add("annotation");
  drawWalls();
  $("pieces").replaceChildren();
  $("mapList").replaceChildren(new Option("Localizar mapa…", ""));
  pieces().forEach((p, i) => {
    const el = new Image();
    el.src = url(p.preview || p.file);
    el.alt = p.name;
    el.title = p.name;
    if (p.card) el.dataset.card = p.card;
    el.draggable = false;
    el.dataset.piece = i;
    if (p.kind === "token") el.className = "round";
    if (p.kind === "map" || p.room) {
      el.className = "map";
      $("mapList").add(new Option($("mapList").length + " · " + p.name, i));
    }
    if (p.slot !== undefined) {
      el.style.aspectRatio = "384 / 1024";
      el.style.objectFit = "cover";
      el.style.objectPosition = (p.slot * 100) / 3 + "% 50%";
    }
    place(el, p);
    $("pieces").append(el);
  });
  select(selected);
}
function drawWalls() {
  $("ink")
    .querySelectorAll(".wall-line")
    .forEach((el) => el.remove());
  const show = !shared && ["wall", "erase", "map"].includes(tool);
  const visible = show ? walls(state).map(({ points }) => points) : [];
  for (const line of visible) stroke(line, true);
  if (board.hidden) volume.draw(inkState(), visible);
}
function mode(t) {
  if (shared && ["wall", "map"].includes(t)) return;
  clearHover();
  tool = t;
  for (const b of document.querySelectorAll("[data-tool]"))
    b.setAttribute("aria-pressed", b.dataset.tool === t);
  view.style.cursor =
    t === "select" || t === "hand" ? "var(--my-pointer, grab)" : "crosshair";
  board.dataset.tool = t;
  $("mapList").hidden = t !== "map";
  if (
    t !== "select" ||
    pieces()[selected]?.kind === "map" ||
    pieces()[selected]?.room
  )
    select(-1);
  drawWalls();
  if (t === "wall")
    notify("Arraste para criar uma parede · Borracha para remover");
  if (t === "map") notify("Arraste o mapa · V para voltar às peças");
}
for (const b of document.querySelectorAll("[data-tool]"))
  b.onclick = () => mode(b.dataset.tool);
$("lines").onclick = () => {
  if (shared) return;
  remember();
  state.grid = !state.grid;
  render();
  save();
};
$("dismiss").onclick = () => select(-1);
$("solid").onchange = () => {
  const p = state.pieces[selected];
  if (!editable(p)) return;
  remember();
  p.solid = $("solid").checked;
  save();
};
$("remove").onclick = () => {
  if (selected < 0 || shared || selected >= state.pieces.length) return;
  remember();
  state.pieces.splice(selected, 1);
  selected = -1;
  render();
  save();
};
$("duplicate").onclick = () => {
  const p = state.pieces[selected];
  if (!p) return;
  remember();
  selected =
    state.pieces.push({
      ...p,
      x: p.x + 65,
      y: p.y + 50,
    }) - 1;
  render();
  save();
};
$("straight").onclick = () => {
  const p = pieces()[selected];
  if (!editable(p)) return;
  if (!p.card) remember();
  p.rotation = p.pitch = 0;
  if (p.kind === "map") drawWalls();
  place($("pieces").children[selected], p);
  select(selected);
  if (p.card) sendPose(p);
  else save();
};
for (const prop of ["size", "rotation", "pitch"]) {
  const field = $(prop);
  let changing = false;
  field.oninput = () => {
    const p = pieces()[selected];
    if (!editable(p)) return;
    if (!changing && !p.card) remember();
    changing = true;
    p[prop] = +field.value;
    if (p.kind === "map") drawWalls();
    $(prop + "Value").value = field.value + (prop === "size" ? "%" : "°");
    if (p.card) sendPose(p, false);
    place($("pieces").children[selected], p);
  };
  field.onchange = () => {
    changing = false;
    const p = pieces()[selected];
    if (p?.card) sendPose(p);
    else save();
  };
}
async function decode(file, type) {
  if (type === "model") {
    if (!/\.glb$/i.test(file.name) || file.size > 30 * 1024 * 1024)
      throw Error();
    return {
      file,
      preview: await (await ensureVolume()).preview(file),
      aspect: 1,
      name: file.name.slice(0, -4),
    };
  }
  if (
    file.size > 20 * 1024 * 1024 ||
    !["image/png", "image/jpeg", "image/webp"].includes(file.type)
  )
    throw Error();
  const img = new Image();
  img.src = url(file);
  await img.decode();
  return {
    file,
    aspect: img.naturalWidth / img.naturalHeight,
    name: file.name.replace(/\.[^.]+$/, ""),
  };
}
const library = createLibrary({
  canEdit: () => !shared && !$("openLibrary").hidden,
  decode,
  add: addItems,
  notify,
  async update(items, publish) {
    if (shared) return;
    let changed = false;
    for (const scene of [state, ...past, ...future]) {
      for (const p of scene.pieces)
        for (const item of items) changed = applyAsset(p, item) || changed;
    }
    if (changed) {
      render();
      save();
    }
    if (changed && publish && id && master)
      return "Arquivo atualizado. Sincronizando na campanha.";
    return "Arquivo atualizado na Biblioteca e nas cópias da mesa.";
  },
});
let kind;
$("import").onclick = () => $("imports").showModal();
for (const b of document.querySelectorAll("[data-kind]"))
  b.onclick = () => {
    kind = b.dataset.kind;
    $("files").accept =
      kind === "model" ? ".glb" : "image/png,image/jpeg,image/webp";
    $("files").multiple = true;
    $("files").click();
  };
$("files").onchange = async (e) => {
  const files = Array.from(e.target.files);
  e.target.value = "";
  if (!files.length) return;
  const type = kind;
  $("imports").close();
  $("import").disabled = true;
  try {
    const items = [];
    for (const file of files)
      items.push(
        await library.remember({ ...(await decode(file, type)), kind: type }),
      );
    await addItems(type, items);
  } catch {
    notify(
      type === "model"
        ? "Use um GLB com texturas incorporadas de at\u00e9 30 MB."
        : "Use imagens PNG, JPG ou WebP de at\u00e9 20 MB.",
    );
    historyButtons();
  } finally {
    $("import").disabled = false;
  }
};
async function addItems(type, items) {
  if (shared) return;
  if (items.some((p) => p.barriers) && floorOne()) {
    await ensureVolume();
    dimension = "space";
    volume.enterRoom(floorOne());
    resetZoom();
    dx = dy = 0;
    render();
    notify("Ala residencial já está na mesa.");
    return;
  }
  if (type === "model") await ensureVolume();
  remember();
  mode(type === "map" ? "map" : "select");
  selected = -1;
  const [x, y] =
    dimension === "space"
      ? volume.placement()
      : point({
          clientX: view.clientWidth / 2,
          clientY: view.offsetTop + view.clientHeight / 2,
        });
  let mapEdge = x;
  for (const [i, item] of items.entries()) {
    const mapSize = clamp(56.25 * item.aspect, 2, 100);
    const mapX = i === 0 ? x : mapEdge + mapSize * 8;
    selected =
      state.pieces.push({
        ...item,
        solid: !item.room,
        kind: type,
        x: type === "map" ? mapX : x + (i % 5) * 105,
        y: type === "map" ? y : y + Math.floor(i / 5) * 110,
        size: item.defaultSize
          ? clamp(item.defaultSize, 2, item.room ? 2000 : 100)
          : type === "map"
            ? mapSize
            : type === "actor"
              ? clamp(11 * item.aspect, 2, 30)
              : type === "token"
                ? 6
                : clamp((26 * item.aspect * h) / w, 2, 16),
        rotation: 0,
      }) - 1;
    mapEdge = mapX + mapSize * 8;
  }
  if (type === "map") selected -= items.length - 1;
  const added = state.pieces[selected];
  if (added.room) state.hall = false;
  if (type === "model" && (dimension === "flat" || added.room)) {
    dimension = "space";
    if (added.room) volume.enterRoom(added);
    else volume.startAt([added.x, added.y]);
    dx = dy = 0;
    resetZoom();
  }
  if (added.room) {
    selected = -1;
    notify(
      added.barriers
        ? "Ala residencial · WASD para andar · Ambiente para dirigir"
        : "Ambiente adicionado · M para mover ou ajustar",
    );
  }
  render();
  save();
}
for (const b of document.querySelectorAll("[data-close]"))
  b.onclick = () => b.closest("dialog").close();
$("help").onclick = () => $("guide").showModal();
$("reset").onclick = () => {
  remember();
  state = empty();
  if (master && marks.length) sendPose?.annotate({ eraseMark: "all" });
  selected = -1;
  render();
  save();
  $("fit").click();
  $("guide").close();
  notify("Mesa limpa · Ctrl + Z para desfazer");
};
$("full").onclick = () =>
  document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen();
if (!document.fullscreenEnabled) $("full").hidden = true;

view.oncontextmenu = (e) => {
  if (dimension === "space") e.preventDefault();
};
view.onpointerdown = (e) => {
  if (drag || (e.button > 1 && dimension !== "space")) return;
  if (aimLocked()) {
    if (e.button === 0) selectAt(pickAt(aimPoint()));
    return;
  }
  stopZoom();
  clearHover();
  const [x, y] = point(e),
    i = tool === "select" || tool === "map" ? pickAt(e) : undefined;
  let action = e.button === 1 || tool === "hand" ? "pan" : tool;
  if (e.button === 2) action = "orbit";
  if (action === "select" || action === "map") {
    selectAt(i);
    action = selected >= 0 ? "piece" : dimension === "space" ? "orbit" : "pan";
  }
  if (action === "ping") {
    if (id && !demo) {
      const pos = board.hidden ? volume.pointerAt(e) : [x, y, 0];
      if (pos) {
        pulseAt(pos);
        sendPose?.annotate({ signal: pos });
      }
      return;
    }
    const ring = document.createElement("div");
    ring.className = "ping";
    ring.style.left = e.clientX + "px";
    ring.style.top = e.clientY - view.offsetTop + "px";
    view.append(ring);
    setTimeout(() => ring.remove(), 1700);
    return;
  }
  if (action === "erase") {
    if (!shared) {
      const wall = walls(state).find(
        ({ points }) => (distanceToLine(x, y, points) * w) / 1600 < 14,
      );
      if (wall) {
        remember();
        wall.owner.walls = wall.owner.walls.filter((_, i) => i !== wall.i);
        drawWalls();
        save();
        return;
      }
    }
    const hits = inkState()
      .lines.map((points, i) => ({
        i,
        d: points.reduce(
          (min, [a, b]) =>
            Math.min(
              min,
              Math.hypot(((x - a) * w) / 1600, ((y - b) * h) / 900),
            ),
          Infinity,
        ),
      }))
      .filter((hit) => !shared || marks[hit.i - state.lines.length]?.mine)
      .sort((a, b) => a.d - b.d);
    if (hits[0]?.d < 20) {
      const mark = marks[hits[0].i - state.lines.length];
      if (mark) return sendPose?.annotate({ eraseMark: mark.id });
      remember();
      state.lines.splice(hits[0].i, 1);
      render();
      save();
    }
    return;
  }
  view.setPointerCapture(e.pointerId);
  drag = {
    action,
    id: e.pointerId,
    x,
    y,
    lastX: e.clientX,
    lastY: e.clientY,
    sx: e.clientX - dx,
    sy: e.clientY - dy,
    p: pieces()[selected],
    points: [[x, y]],
  };
  if (action === "piece") {
    if (dimension === "space" && drag.p.kind !== "map") {
      held.clear();
      stopSprint();
      drag.feet = volume.footOffset(selected, e);
      drag.x = drag.p.x;
      drag.y = drag.p.y;
    }
    drag.ox = drag.p.x;
    drag.oy = drag.p.y;
  }
  if (["pen", "ruler", "wall"].includes(action))
    drag.el = stroke(drag.points, action === "wall");
};
function selectAt(i) {
  const piece = pieces()[i];
  if (piece?.card && !piece.mine) notify(piece.name, 1400);
  select(editable(piece) ? +i : -1);
}
function pickAt(e) {
  return board.hidden
    ? volume.pick(e, tool === "map")
    : flatPick($("pieces"), e, tool === "map");
}
function clearHover() {
  volume?.hover(-1);
  $("pieces").querySelector(".hovered")?.classList.remove("hovered");
}
view.onpointerleave = clearHover;
view.onpointermove = (e) => {
  if (aimLocked()) return;
  if (
    !drag &&
    (tool === "select" || tool === "map") &&
    e.pointerType !== "touch"
  ) {
    const i = pickAt(e) ?? -1;
    if (board.hidden) volume.hover(i);
    else {
      const next = $("pieces").children[i];
      const old = $("pieces").querySelector(".hovered");
      if (next !== old) {
        old?.classList.remove("hovered");
        next?.classList.add("hovered");
      }
    }
  }
  const d = drag;
  if (!d || d.id !== e.pointerId) return;
  const [x, y] = point(
    d.feet
      ? {
          clientX: e.clientX + d.feet.x,
          clientY: e.clientY + d.feet.y,
        }
      : e,
  );
  if (d.action === "orbit") {
    rotate(e.clientX - d.lastX, e.clientY - d.lastY);
    d.lastX = e.clientX;
    d.lastY = e.clientY;
  }
  if (d.action === "pan") {
    dx = e.clientX - d.sx;
    dy = e.clientY - d.sy;
    camera();
  }
  if (d.action === "piece") {
    if (!d.moved && !d.p.card) remember();
    d.moved = true;
    const target = [d.ox + x - d.x, d.oy + y - d.y];
    [d.p.x, d.p.y] = ["actor", "token"].includes(d.p.kind)
      ? travel(state, players, d.p, [d.p.x, d.p.y], target, actions.closed)
      : target;
    place($("pieces").children[selected], d.p);
    if (d.p.kind === "map" && d.p.walls?.length) drawWalls();
    if (d.p.card) sendPose(d.p, false);
  }
  if (d.el) {
    if (d.action === "pen") d.points.push([x, y]);
    else {
      d.points[1] = [x, y];
      const meters =
        (Math.hypot(x - d.x, ((((y - d.y) * h) / w) * 16) / 9) * 1.5) / 50;
      notify(meters.toFixed(1).replace(".", ",") + " m");
    }
    d.el.setAttribute("points", d.points.join(" "));
    if (board.hidden)
      volume.draw(
        inkState(),
        d.action === "wall"
          ? [...walls(state).map((w) => w.points), d.points]
          : [],
        d.action === "wall" ? null : d.points,
      );
  }
};
view.onlostpointercapture = (e) => {
  const d = drag;
  if (!d || e.pointerId !== d.id) return;
  drag = null;
  if (
    d.action === "wall" &&
    d.points.length === 2 &&
    Math.hypot(d.points[1][0] - d.x, d.points[1][1] - d.y) > 1
  ) {
    remember();
    addWall(state, d.points);
    save();
  } else if (shared && d.action === "pen" && d.points.length > 1) {
    d.el?.remove();
    const count = Math.min(256, d.points.length);
    const mark = Array.from({ length: count }, (_, i) =>
      d.points[Math.round((i * (d.points.length - 1)) / (count - 1))].map(
        (n) => Math.round(n * 100) / 100,
      ),
    );
    sendPose?.annotate({ mark });
  } else if (d.action === "pen" && d.points.length > 1) {
    remember();
    state.lines.push(d.points);
    save();
  } else d.el?.remove();
  if (d.moved) {
    if (d.p.card) sendPose(d.p);
    else save();
  }
  if (d.el) drawWalls();
};
let sides = 20;
for (const n of [4, 6, 8, 10, 12, 20]) {
  const b = document.createElement("button");
  b.innerHTML = icon("d" + n) + "D" + n;
  b.onclick = () => {
    sides = n;
    $("roll").textContent = "Rolar D" + n;
    for (const el of $("dice").children)
      el.setAttribute("aria-pressed", el === b);
  };
  $("dice").append(b);
  if (n === 20) b.click();
}
$("roll").onclick = () => {
  window.DsrfSound.roll();
  const value = 1 + Math.floor(Math.random() * sides);
  notify("D" + sides, 4000);
  const b = document.createElement("b");
  b.textContent = value;
  $("result").append(b);
  b.animate(
    [
      { transform: "translateY(-12px) rotate(-22deg)", opacity: 0.4 },
      { transform: "none", opacity: 1 },
    ],
    { duration: 260 },
  );
};
window.onkeydown = (e) => {
  if (
    document.querySelector("dialog[open]") ||
    e.target.matches("input") ||
    drag
  )
    return;
  const code = e.key.toLowerCase();
  if (aimLocked() || e.defaultPrevented) return;
  if (e.ctrlKey || e.metaKey) {
    if (code === "z" || code === "y") {
      e.preventDefault();
      $(code === "y" || e.shiftKey ? "redo" : "undo").click();
    }
    return;
  }
  const tools = {
    m: "map",
    b: "wall",
    v: "select",
    h: "hand",
    r: "ruler",
    p: "pen",
    s: "ping",
    e: "erase",
  };
  if (tools[code]) mode(tools[code]);
  if (code === "escape") {
    mode("select");
    select(-1);
  }
  if (code === "home") {
    e.preventDefault();
    $("fit").click();
  }
  if (code === "g") $("lines").click();
  if (code === "delete") $("remove").click();
};
const held = new Set();
const boosts = new Set();
let noclip = false;
function sprint(source, on) {
  if (on && master && dimension === "space") boosts.add(source);
  else boosts.delete(source);
  $("sprint").setAttribute("aria-pressed", boosts.size > 0);
}
function stopSprint() {
  boosts.clear();
  $("sprint").setAttribute("aria-pressed", "false");
}
function setNoclip(on) {
  const active = on && master && dimension === "space";
  if (active === noclip) return;
  noclip = active;
  $("noclip").setAttribute("aria-pressed", active);
  if (!active) volume?.resumeWalk();
  notify(
    active
      ? "Noclip ligado · E sobe, Q desce · F4 para sair"
      : "Noclip desligado",
  );
}
$("sprint").onpointerdown = (e) => {
  if (!master || e.button !== 0) return;
  e.currentTarget.setPointerCapture(e.pointerId);
  sprint(e.pointerId, true);
};
$("sprint").onlostpointercapture = (e) => sprint(e.pointerId, false);
$("noclip").onclick = () => setNoclip(!noclip);
let loop, last;
function step(now) {
  if (dimension !== "space" || !held.size) {
    loop = 0;
    return;
  }
  const dir = (a, b) => Number(held.has(a)) - Number(held.has(b));
  volume.move(
    dir("d", "a"),
    dir("w", "s"),
    dir("e", "q"),
    Math.min((now - last) / 1000, 0.06),
    master && boosts.size > 0,
    master && noclip,
  );
  if (aimLocked()) volume.hover(pickAt(aimPoint()) ?? -1);
  last = now;
  loop = requestAnimationFrame(step);
}
function press(key) {
  held.add(key);
  if (!loop) {
    last = performance.now();
    loop = requestAnimationFrame(step);
  }
}
const aimLocked = () => document.pointerLockElement === view;
function aimPoint() {
  const r = view.getBoundingClientRect();
  return { clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 };
}
function lockError() {
  notify("O navegador bloqueou a mira. Arraste para olhar ou tente novamente.");
}
async function toggleAim() {
  if (aimLocked()) return document.exitPointerLock();
  if (drag || dimension !== "space") return;
  if (!view.requestPointerLock) return lockError();
  try {
    await view.requestPointerLock();
  } catch {
    lockError();
  }
}
for (const button of document.querySelectorAll("[data-aim]")) {
  button.onclick = toggleAim;
  button.hidden = !view.requestPointerLock;
}
document.addEventListener("pointerlockerror", lockError);
document.addEventListener("pointerlockchange", () => {
  const locked = aimLocked();
  held.clear();
  stopSprint();
  clearHover();
  $("reticle").hidden = !locked;
  for (const button of document.querySelectorAll("[data-aim]")) {
    button.setAttribute("aria-pressed", locked);
    button.title = locked ? "Soltar mira (F1 ou Esc)" : "Travar mira (F1)";
    button.setAttribute("aria-label", button.title);
  }
  if (!locked) return;
  if (dimension !== "space" || drag) return document.exitPointerLock();
  mode("select");
  stopZoom();
  dx = dy = 0;
  camera();
  volume.hover(pickAt(aimPoint()) ?? -1);
});
view.addEventListener("mousemove", (e) => {
  if (!aimLocked()) return;
  const gain = 0.5 / Math.max(1, zoom);
  rotate(-e.movementX * gain, -e.movementY * gain);
  volume.hover(pickAt(aimPoint()) ?? -1);
});
$("hall").onclick = () => {
  remember();
  state.hall = !state.hall;
  resetZoom();
  dx = dy = 0;
  render();
  save();
};
function setClean(on) {
  document.body.classList.toggle("clean", on);
  const label = on ? "Mostrar" : "Ocultar";
  $("hud").textContent = label + " \u00b7 H";
  $("hud").title = label + " controles (H)";
}
$("hud").onclick = () => {
  setClean(!document.body.classList.contains("clean"));
  camera();
};
addEventListener(
  "keydown",
  (e) => {
    if (
      dimension !== "space" ||
      e.ctrlKey ||
      e.altKey ||
      e.metaKey ||
      document.querySelector("dialog[open]") ||
      e.target.matches("input:not([type=range]),select,textarea")
    )
      return;
    const key = e.key.toLowerCase();
    if (key === "home") {
      e.preventDefault();
      if (!e.repeat) $("fit").click();
      return;
    }
    if (key === "f") {
      if (!e.repeat) actions.key(key);
      e.preventDefault();
      return;
    }
    if (master && key === "shift") {
      sprint(e.code || key, true);
      return;
    }
    if (master && key === "f4") {
      e.preventDefault();
      if (!e.repeat) setNoclip(!noclip);
      return;
    }
    if (key === "f1") {
      e.preventDefault();
      if (!e.repeat) toggleAim();
      return;
    }
    if (key === "escape" && !e.repeat && !drag) {
      if (aimLocked()) document.exitPointerLock();
      else if (document.body.classList.contains("clean")) $("hud").click();
      else return;
      e.preventDefault();
      return;
    }
    if (["a", "s", "d", "w", "q", "e"].includes(key)) {
      e.preventDefault();
      if (drag && drag.action !== "orbit") return;
      press(key);
    }
    if (key === "h") {
      e.preventDefault();
      if (!e.repeat && !drag) $("hud").click();
    }
  },
  true,
);
addEventListener("keyup", (e) => {
  const key = e.key.toLowerCase();
  if (key === "shift") sprint(e.code || key, false);
  held.delete(key);
});
addEventListener("blur", () => {
  held.clear();
  stopSprint();
  if (aimLocked()) document.exitPointerLock();
});
for (const b of document.querySelectorAll("[data-key]")) {
  b.onpointerdown = (e) => {
    b.setPointerCapture(e.pointerId);
    press(b.dataset.key);
  };
  b.onlostpointercapture = () => held.delete(b.dataset.key);
}
if (residenceDemo) {
  $("back").href = "./tabletop";
  $("back").title = "Voltar à mesa";
  $("demo").hidden = true;
  document.querySelector(".brand small").textContent = "Prévia da escola";
  try {
    camera(); // Establish board dimensions before converting the viewport centre.
    const floor = await library.previewFloor();
    const query = new URLSearchParams(location.search);
    const room = new Map([
      ["academia", "2º · Saguão"],["ginasio","2º · Ginásio"],["sala2a","2º · Sala 2-A"],["sala2b","2º · Sala 2-B"],["piscina","2º · Piscina"],["professores","2º · Professores"],
      ["refeitorio", "Refeitório"],
      ["cozinha", "Cozinha"],
      ["despensa", "Despensa"],
      ["lavanderia", "Lavanderia"],
      ["enfermaria", "Enfermaria"],
      ["escada", "Escada"],
      ["saguao", "Saguão"],
      ["saida", "Saída"],
      ["limpeza", "Material de limpeza"],
      ["elevador", "Elevador"],
      ["deposito", "Depósito"],
      ["banho", "Banho coletivo"],
      ["convivencia", "Convivência"],
      ["masculino", "Banheiro masculino"],
      ["feminino", "Banheiro feminino"],
      ["vestiario", "Vestiário masculino"],
      ["vestiario-f", "Vestiário feminino"],
    ]).get(query.get("local"));
    const start =
      spots.find(([name]) => name === "Dormitório " + query.get("quarto")) ??
      galleries.get(query.get("corredor")) ??
      spots.find(([name]) => name === room);
    if (start) {
      const [, x, y, h] = start;
      floor.spawn = [(x - 909) * 0.04, (y - 630.5) * 0.04, h];
    }
    await addItems("model", [floor]);
  } catch {
    notify("Erro ao carregar a prévia. Confira a conexão e o WebGL 2.");
  }
} else if (demo) {
  $("back").href =
    "tabletop.html" + (id ? "?campaign=" + encodeURIComponent(id) : "");
  $("back").title = "Voltar para a mesa";
  $("back").setAttribute("aria-label", $("back").title);
  document.querySelector(".brand small").textContent = "Exemplo sem salvamento";
  $("demo").hidden = true;
  try {
    const res = await fetch("assets/investigadores.png");
    if (!res.ok) throw Error();
    const file = await res.blob();
    await ensureVolume();
    state = {
      ...empty(),
      hall: true,
      pieces: [
        ["Ravi", 0.38, 0.22, 1.78],
        ["Nina", -0.54, -1.09, 1.68],
        ["Otávio", 0.57, -1.04, 1.87],
        ["Eva", -1.22, -0.39, 1.7],
      ].map(([name, x, z, height], slot) => ({
        name,
        slot,
        kind: "actor",
        file,
        aspect: 0.375,
        rotation: [56, 23, 40, 13][slot],
        x: 800 + x * 100,
        y: 450 + z * 100,
        size: (height * 0.375) / 0.16,
      })),
    };
    dimension = "space";
  } catch {
    notify("A cena precisa de WebGL 2 e do arquivo de personagens.");
  }
}
if (!demo) {
  try {
    if (await library.sync(state.pieces)) save();
    if (floorOne()) fitFloor(floorOne());
  } catch {
    notify("Abrindo a mesa com os arquivos salvos.");
  }
}
mode("select");
render();
historyButtons();
if (id && !demo) {
  let receivedMap = false;
  const apply = (fn) => {
    if (drag || document.querySelector("#properties input:active")) {
      setTimeout(() => apply(fn), 100);
      return;
    }
    fn();
  };
  import("./table-room.js?v=sync3")
    .then(({ connectTable }) => {
      sendPose = connectTable(id, {
        presence: tablePresence(
          view,
          () => volume?.invalidate(),
          (e) => (board.hidden ? volume.pointerAt(e) : [...point(e), 0]),
          projectPoint,
        ),
        signal: pulseAt,
        marks: updateMarks,
        notify,
        activity: actions.receive,
        interact: actions.update,
        directory: actions.directory,
        refreshBuiltins: (pieces) => library.sync(pieces, true),
        atmosphere,
        roleChanged(role) {
          master = role === "master";
          directorVisibility();
          $("openLibrary").hidden = role !== "master";
          if (role !== "master") $("library").close();
        },
        scene: () => state,
        spawn: (i) => {
          const floor = floorOne();
          const a = ((floor?.rotation || 0) * Math.PI) / 180;
          const k = floor ? floor.size / floor.defaultSize : 1;
          const u = [0, -1, 1, -2, 2, -3, 3][i % 7] * 95;
          const v = (Math.floor(i / 7) % 5) * 75;
          return {
            x: (floor?.x ?? 800) + k * (u * Math.cos(a) - v * Math.sin(a)),
            y:
              (floor?.y ?? 450) +
              (k *
                (u * Math.sin(a) + v * Math.cos(a)) *
                (state.aspect || 16 / 9) *
                9) /
                16,
          };
        },
        focus: (card) => {
          mode("select");
          focusPiece(pieces().findIndex((p) => p.card === card && p.mine));
        },
        party: (list) =>
          apply(() => {
            const prev = pieces()[selected];
            players = list;
            selected = prev?.card
              ? pieces().findIndex((p) => p.card === prev.card && p.mine)
              : selected;
            render();
            historyButtons();
          }),
        move: (pose) => {
          const i = pieces().findIndex((p) => p.card === pose.card);
          if (i < 0) return;
          const p = pieces()[i];
          if (p === drag?.p) return;
          Object.assign(p, pose);
          place($("pieces").children[i], p);
          if (i === selected) select(i);
        },
        showScene: (data, owner) =>
          apply(() => {
            const initial =
              !receivedMap ||
              (!floorOne() &&
                data.pieces.some(
                  (p) => p.assetId === "school-1F" && !p.custom,
                ));
            receivedMap = true;
            shared = !owner;
            state = upgrade(data);
            if (initial && floorOne() && dimension !== "space")
              fitFloor(floorOne());
            if (initial && floorOne() && dimension === "space")
              volume.enterRoom(floorOne());
            selected = -1;
            past.length = future.length = 0;
            document.body.classList.toggle("shared", shared);
            document.querySelector(".brand small").textContent =
              "Mesa da campanha";
            if (initial) mode("select");
            render();
            historyButtons();
            // The 2D floor plan is a static preview. Enter the actual shared
            // building on arrival, without overriding later changes of view.
            if (initial && floorOne() && dimension === "flat")
              $("space").click();
            if (initial && state.pieces.length)
              notify("Mapa da campanha carregado.");
          }),
      });
    })
    .catch(() => notify("Mesa local · conexão com a campanha indisponível."));
}
