import { flatPick } from "./table-hit.js?v=aim2";
const $ = (id) => document.getElementById(id),
  board = $("board"),
  view = $("viewport");
const paths = {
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

const demo = new URLSearchParams(location.search).get("scene") === "corredor";
if (id) $("demo").href += "&campaign=" + encodeURIComponent(id);
const key = JSON.stringify(id),
  empty = () => ({ map: null, pieces: [], lines: [], grid: false });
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
    engine = await import("./table-volume.js?v=aim2");
    volume = engine.createVolume(view, url, notify);
  }
  return volume;
}
function rotate(x, y) {
  volume.orbit(x, y);
  if (!firstPerson) camera();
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
      req.onsuccess = () => resolve(req.result || empty());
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
      s.map?.file,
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
  if (db && !demo && !shared)
    try {
      const tx = db.transaction("tables", "readwrite");
      tx.onabort = unavailable;
      tx.objectStore("tables").put(state, key);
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
function camera() {
  const vw = view.clientWidth,
    vh = view.clientHeight,
    aspect = state.map?.aspect || 16 / 9;
  w = zoom * Math.min(vw, vh * aspect);
  h = w / aspect;

  dx = clamp(dx, -w * 0.55, w * 0.55);
  dy = clamp(dy, -h * 0.55, h * 0.55);
  $("scale").value =
    zoom < 10000
      ? Math.round(zoom * 100) + "%"
      : (zoom * 100).toExponential(2) + "%";
  $("minus").disabled = zoom <= 0.2;
  for (const id of ["flat", "tilt", "space"])
    $(id).setAttribute("aria-pressed", id === dimension);
  $("orbit").hidden = dimension !== "space";
  board.hidden = dimension !== "flat";
  if (board.hidden) {
    volume.resize(dimension, aspect, zoom, dx, dy);
    return;
  }
  Object.assign(board.style, {
    width: w + "px",
    height: h + "px",
    left: (vw - w) / 2 + dx + "px",
    top: (vh - h) / 2 + dy + "px",
  });
  $("grid").style.backgroundSize = "3.125% " + w / 32 + "px";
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
  volume?.reset();
  camera();
};
let switching = false;
for (const id of ["flat", "tilt", "space"])
  $(id).onclick = async () => {
    if (switching || drag || dimension === id) return;
    switching = true;
    try {
      if (firstPerson) setFirstPerson(false);
      if (id !== "flat") await ensureVolume();
      else volume?.hide();
      dimension = id;
      resetZoom();
      dx = dy = 0;
      volume?.reset();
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
window.onresize = camera;
function url(file) {
  if (!urls.has(file)) urls.set(file, URL.createObjectURL(file));
  return urls.get(file);
}
function stroke(points) {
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
    $("selectedName").textContent = p.name;
    $("size").value = p.size;
    for (const prop of ["rotation", "pitch"]) {
      const n = p[prop] || 0;
      $(prop).value = n < 0 ? n + 360 : n;
      $(prop + "Value").value = $(prop).value + "°";
    }
    $("remove").hidden = $("duplicate").hidden = !!p.card;
    $("pitch").parentElement.hidden = dimension === "flat";
  }
}
function render() {
  clearHover();
  camera();
  if (board.hidden) volume.build({ ...state, pieces: pieces() });
  board.classList.toggle("has-map", !!state.map);
  board.style.backgroundImage = state.map
    ? "url(" + url(state.map.file) + ")"
    : "none";
  $("ink").setAttribute("preserveAspectRatio", "none");
  $("grid").hidden = !state.grid;
  $("lines").setAttribute("aria-pressed", state.grid);
  $("ink").replaceChildren();
  state.lines.forEach(stroke);
  $("pieces").replaceChildren();
  pieces().forEach((p, i) => {
    const el = new Image();
    el.src = url(p.preview || p.file);
    el.alt = p.name;
    el.title = p.name;
    if (p.card) el.dataset.card = p.card;
    el.draggable = false;
    el.dataset.piece = i;
    if (p.kind === "token") el.className = "round";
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
function mode(t) {
  clearHover();
  tool = t;
  for (const b of document.querySelectorAll("[data-tool]"))
    b.setAttribute("aria-pressed", b.dataset.tool === t);
  view.style.cursor = t === "select" || t === "hand" ? "grab" : "crosshair";
  board.dataset.tool = t;
  if (t !== "select") select(-1);
}
for (const b of document.querySelectorAll("[data-tool]"))
  b.onclick = () => mode(b.dataset.tool);
$("lines").onclick = () => {
  remember();
  state.grid = !state.grid;
  render();
  save();
};
$("dismiss").onclick = () => select(-1);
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
      x: clamp(p.x + 65, 0, 1600),
      y: clamp(p.y + 50, 0, 900),
    }) - 1;
  render();
  save();
};
$("straight").onclick = () => {
  const p = pieces()[selected];
  if (!editable(p)) return;
  if (!p.card) remember();
  p.rotation = p.pitch = 0;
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
    if (prop !== "size") $(prop + "Value").value = field.value + "°";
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
let kind;
$("import").onclick = () => $("imports").showModal();
for (const b of document.querySelectorAll("[data-kind]"))
  b.onclick = () => {
    kind = b.dataset.kind;
    $("files").accept =
      kind === "model" ? ".glb" : "image/png,image/jpeg,image/webp";
    $("files").multiple = kind !== "map";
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
    for (const file of files) {
      if (type === "model") {
        if (!/\.glb$/i.test(file.name) || file.size > 30 * 1024 * 1024)
          throw Error();
        const preview = await (await ensureVolume()).preview(file);
        items.push({ file, preview, aspect: 1, name: file.name.slice(0, -4) });
        continue;
      }
      if (
        file.size > 20 * 1024 * 1024 ||
        !["image/png", "image/jpeg", "image/webp"].includes(file.type)
      )
        throw Error();
      const img = new Image();
      img.src = url(file);
      await img.decode();
      items.push({
        file,
        aspect: img.naturalWidth / img.naturalHeight,
        name: file.name.replace(/\.[^.]+$/, ""),
      });
    }
    remember();
    mode("select");
    selected = -1;
    if (type === "map") {
      state.map = items[0];
      state.hall = false;
      dx = dy = 0;
      resetZoom();
    } else {
      const [x, y] = point({
        clientX: view.clientWidth / 2,
        clientY: view.offsetTop + view.clientHeight / 2,
      });
      for (const [i, item] of items.entries())
        selected =
          state.pieces.push({
            ...item,
            kind: type,
            x: clamp(x + (i % 5) * 105, 50, 1550),
            y: clamp(y + Math.floor(i / 5) * 110, 50, 850),
            size:
              type === "actor"
                ? clamp(11 * item.aspect, 2, 30)
                : type === "token"
                  ? 6
                  : clamp((26 * item.aspect * h) / w, 2, 16),
            rotation: 0,
          }) - 1;
    }
    if (type === "model" && dimension === "flat") {
      dimension = "space";
      dx = dy = 0;
      resetZoom();
    }
    render();
    save();
  } catch {
    notify(
      type === "model"
        ? "Use um GLB autônomo de até 30 MB, sem compressão Draco ou Meshopt."
        : "Use imagens PNG, JPG ou WebP de até 20 MB.",
    );
    historyButtons();
  } finally {
    $("import").disabled = false;
  }
};
for (const b of document.querySelectorAll("[data-close]"))
  b.onclick = () => b.closest("dialog").close();
$("help").onclick = () => $("guide").showModal();
$("reset").onclick = () => {
  remember();
  state = empty();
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
    if (!walking && e.button === 0) selectAt(pickAt(aimPoint()));
    return;
  }
  stopZoom();
  clearHover();
  const [x, y] = point(e),
    i = tool === "select" && !walking ? pickAt(e) : undefined;
  let action = e.button === 1 || tool === "hand" ? "pan" : tool;
  if (e.button === 2 || walking) action = "orbit";
  if (action === "select") {
    selectAt(i);
    action = selected >= 0 ? "piece" : firstPerson ? "orbit" : "pan";
  }
  if (action === "ping") {
    const ring = document.createElement("div");
    ring.className = "ping";
    ring.style.left = e.clientX + "px";
    ring.style.top = e.clientY - view.offsetTop + "px";
    view.append(ring);
    setTimeout(() => ring.remove(), 1700);
    return;
  }
  if (action === "erase") {
    const hits = state.lines
      .map((points, i) => ({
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
      .sort((a, b) => a.d - b.d);
    if (hits[0]?.d < 20) {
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
    if (firstPerson) {
      held.clear();
      drag.feet = volume.footOffset(selected, e);
      drag.x = drag.p.x;
      drag.y = drag.p.y;
    }
    drag.ox = drag.p.x;
    drag.oy = drag.p.y;
  }
  if (action === "pen" || action === "ruler") drag.el = stroke(drag.points);
};
function selectAt(i) {
  const piece = pieces()[i];
  if (piece?.card && !piece.mine) notify(piece.name, 1400);
  select(editable(piece) ? +i : -1);
}
function pickAt(e) {
  return board.hidden ? volume.pick(e) : flatPick($("pieces"), e);
}
function clearHover() {
  volume?.hover(-1);
  $("pieces").querySelector(".hovered")?.classList.remove("hovered");
}
view.onpointerleave = clearHover;
view.onpointermove = (e) => {
  if (aimLocked()) return;
  if (!drag && tool === "select" && !walking && e.pointerType !== "touch") {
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
    d.p.x = clamp(d.ox + x - d.x, 0, 1600);
    d.p.y = clamp(d.oy + y - d.y, 0, 900);
    place($("pieces").children[selected], d.p);
    if (d.p.card) sendPose(d.p, false);
  }
  if (d.action === "pen" || d.action === "ruler") {
    if (d.action === "pen") d.points.push([x, y]);
    else {
      d.points[1] = [x, y];
      const meters =
        (Math.hypot(x - d.x, ((((y - d.y) * h) / w) * 16) / 9) * 1.5) / 50;
      notify(meters.toFixed(1).replace(".", ",") + " m");
    }
    d.el.setAttribute("points", d.points.join(" "));
    if (board.hidden) volume.draw(state, d.points);
  }
};
view.onlostpointercapture = (e) => {
  const d = drag;
  if (!d || e.pointerId !== d.id) return;
  drag = null;
  if (d.action === "pen" && d.points.length > 1) {
    remember();
    state.lines.push(d.points);
    save();
  } else d.el?.remove();
  if (d.moved) {
    if (d.p.card) sendPose(d.p);
    else save();
  }
  if (board.hidden && d.el) volume.draw(state);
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
  if (walking || aimLocked() || e.defaultPrevented) return;
  if (e.ctrlKey || e.metaKey) {
    if (code === "z" || code === "y") {
      e.preventDefault();
      $(code === "y" || e.shiftKey ? "redo" : "undo").click();
    }
    return;
  }
  const tools = {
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
  if (code === "f") $("fit").click();
  if (code === "g") $("lines").click();
  if (code === "delete") $("remove").click();
};
// The editor and the immersive view share a single first-person camera.
let firstPerson = false,
  walking = false,
  held = new Set(),
  loop,
  last,
  wasDemo = demo;
function step(now) {
  if (!firstPerson || !held.size) {
    loop = 0;
    return;
  }
  const dir = (a, b) => Number(held.has(a)) - Number(held.has(b));
  volume.move(
    dir("d", "a"),
    dir("w", "s"),
    dir("e", "q"),
    Math.min((now - last) / 1000, 0.06),
  );
  if (aimLocked() && !walking) volume.hover(pickAt(aimPoint()) ?? -1);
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
function setFirstPerson(on) {
  if (!on && aimLocked()) document.exitPointerLock();
  held.clear();
  clearHover();
  if (firstPerson !== on) {
    resetZoom();
    dx = dy = 0;
  }
  firstPerson = on;
  $("firstPerson").setAttribute("aria-pressed", on);
  volume.walk(on, walking);
  camera();
}
$("firstPerson").onclick = () => setFirstPerson(!firstPerson);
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
  clearHover();
  $("reticle").hidden = !locked;
  for (const button of document.querySelectorAll("[data-aim]")) {
    button.setAttribute("aria-pressed", locked);
    button.title = locked ? "Soltar mira (Esc)" : "Travar mira (L)";
    button.setAttribute("aria-label", button.title);
  }
  if (!locked) return;
  if (dimension !== "space" || drag) return document.exitPointerLock();
  mode("select");
  stopZoom();
  dx = dy = 0;
  setFirstPerson(true);
  if (!walking) volume.hover(pickAt(aimPoint()) ?? -1);
});
view.addEventListener("mousemove", (e) => {
  if (!aimLocked()) return;
  const gain = 0.5 / Math.max(1, zoom);
  rotate(-e.movementX * gain, -e.movementY * gain);
  if (!walking) volume.hover(pickAt(aimPoint()) ?? -1);
});
let returnToFirstPerson = false;
function explore(on) {
  if (!on && wasDemo) {
    location.href =
      "tabletop.html" + (id ? "?campaign=" + encodeURIComponent(id) : "");
    return;
  }
  if (on) returnToFirstPerson = firstPerson;
  walking = on;
  select(-1);
  mode("select");
  document.body.classList.toggle("walking", on);
  document.body.classList.remove("clean");
  $("walkbar").hidden = $("pad").hidden = !on;
  $("hall").hidden = demo || shared;
  $("hall").setAttribute("aria-pressed", !!state.hall);
  setFirstPerson(on || returnToFirstPerson);
}
$("hall").onclick = () => {
  remember();
  state.hall = !state.hall;
  volume.setHall(state.hall);
  $("hall").setAttribute("aria-pressed", state.hall);
  save();
};
$("explore").onclick = () => explore(true);
$("leave").onclick = () => explore(false);
$("home").onclick = () => $("fit").click();
$("hud").onclick = () => document.body.classList.toggle("clean");
addEventListener(
  "keydown",
  (e) => {
    if (
      dimension !== "space" ||
      e.ctrlKey ||
      e.altKey ||
      e.metaKey ||
      document.querySelector("dialog[open]") ||
      e.target.matches("input,select,textarea")
    )
      return;
    const key = e.key.toLowerCase();
    if (key === "l" && !e.repeat) {
      e.preventDefault();
      toggleAim();
      return;
    }
    if (key === "escape" && !e.repeat && !drag) {
      if (aimLocked()) document.exitPointerLock();
      else if (walking) explore(false);
      else if (firstPerson) setFirstPerson(false);
      else return;
      e.preventDefault();
      return;
    }
    if (["a", "s", "d", "w", "q", "e"].includes(key)) {
      e.preventDefault();
      if (drag && drag.action !== "orbit") return;
      if (!firstPerson) {
        if (drag) return;
        setFirstPerson(true);
      }
      press(key);
    }
    if (walking && key === "h" && !e.repeat) $("hud").click();
  },
  true,
);
addEventListener("keyup", (e) => held.delete(e.key.toLowerCase()));
addEventListener("blur", () => {
  held.clear();
  if (aimLocked()) document.exitPointerLock();
});
for (const b of document.querySelectorAll("[data-key]")) {
  b.onpointerdown = (e) => {
    b.setPointerCapture(e.pointerId);
    press(b.dataset.key);
  };
  b.onlostpointercapture = () => held.delete(b.dataset.key);
}
if (demo) {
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
    wasDemo = false;
  }
}
mode("select");
render();
historyButtons();
if (wasDemo) explore(true);
if (id && !demo) {
  const apply = (fn) => {
    if (drag || document.querySelector("#properties input:active")) {
      setTimeout(() => apply(fn), 100);
      return;
    }
    fn();
  };
  import("./table-room.js?v=party1")
    .then(({ connectTable }) => {
      sendPose = connectTable(id, {
        notify,
        scene: () => state,
        focus: (card) =>
          select(pieces().findIndex((p) => p.card === card && p.mine)),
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
        showScene: (data) =>
          apply(() => {
            shared = true;
            state = data;
            selected = -1;
            past.length = future.length = 0;
            document.body.classList.add("shared");
            document.querySelector(".brand small").textContent =
              "Mesa da campanha";
            mode("select");
            render();
            historyButtons();
            notify("Cenário do mestre carregado.");
          }),
      });
    })
    .catch(() => notify("Mesa local · conexão com a campanha indisponível."));
}
