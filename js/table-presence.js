const palette = [
  "#ffbd55",
  "#5df2ed",
  "#ff71aa",
  "#ab92ff",
  "#9bea62",
  "#61a8ff",
  "#ff775b",
  "#f8ed60",
];
export function tablePresence(view, locate, project) {
  const count = document.getElementById("onlineCount"),
    list = document.getElementById("onlineList"),
    dot = document.getElementById("myColor");
  const pointers = new Map();
  let send,
    people = new Map(),
    pending,
    timer,
    last = 0,
    frame = 0,
    hideTimer,
    visible = false;
  function clear(uid) {
    pointers.get(uid)?.node.remove();
    pointers.delete(uid);
  }
  function draw(now) {
    frame = 0;
    for (const [uid, p] of pointers) {
      if (now - p.time > 4000) {
        clear(uid);
        continue;
      }
      const t = Math.max(0, Math.min(1, (now - p.time) / 90));
      p.position = p.origin.map((v, i) => v + (p.target[i] - v) * t);
      const xy = project(p.position);
      p.node.hidden = !xy;
      if (xy)
        p.node.style.transform =
          "translate3d(" + xy[0] + "px," + xy[1] + "px,0)";
      p.node.style.opacity = Math.min(1, (4000 - now + p.time) / 450);
    }
    if (pointers.size) frame = requestAnimationFrame(draw);
  }
  function hide() {
    clearTimeout(timer);
    clearTimeout(hideTimer);
    pending = null;
    if (visible) send?.(null);
    visible = false;
  }
  function flush() {
    if (!pending || !send) return;
    last = performance.now();
    const pos = locate(pending);
    pending = null;
    if (!pos) return hide();
    send(pos);
    visible = true;
  }
  view.addEventListener("pointermove", (e) => {
    if (
      !send ||
      !people.size ||
      document.pointerLockElement ||
      e.target.closest("button, input, a")
    )
      return hide();
    pending = { clientX: e.clientX, clientY: e.clientY };
    clearTimeout(timer);
    clearTimeout(hideTimer);
    timer = setTimeout(flush, Math.max(0, 95 + last - performance.now()));
    hideTimer = setTimeout(hide, 4100);
  });
  view.addEventListener("pointerleave", hide);
  view.addEventListener("pointercancel", hide);
  window.addEventListener("blur", hide);
  document.addEventListener("pointerlockchange", hide);
  return {
    start(fn) {
      send = fn;
    },
    stop() {
      send = null;
      hide();
      for (const uid of pointers.keys()) clear(uid);
      people.clear();
      list.replaceChildren();
      count.textContent = "Reconectando…";
      dot.style.color = "#999";
      view.style.removeProperty("--my-pointer");
    },
    update(rows, me) {
      people = new Map();
      list.replaceChildren();
      for (const row of rows) {
        const color =
          palette[row.slot] ||
          "hsl(" + ((row.slot * 137.508) % 360) + " 85% 68%)";
        const name = row.name || "Jogador";
        const chip = document.createElement("span");
        chip.style.color = color;
        chip.textContent =
          name +
          (row.master ? " · Mestre" : "") +
          (me === row.uid ? " · Você" : "");
        list.append(chip);
        if (row.uid === me) {
          dot.style.color = color;
          const arrow =
            '<svg xmlns="http://www.w3.org/2000/svg" width="22" height="26"><path stroke="#151420" stroke-width="1.6" stroke-linejoin="round" fill="' +
            color +
            '" d="M1 1L20 16H11L5 24Z"/></svg>';
          view.style.setProperty(
            "--my-pointer",
            'url("data:image/svg+xml,' +
              encodeURIComponent(arrow) +
              '") 1 1, grab',
          );
        } else people.set(row.uid, { color, name });
      }
      for (const uid of pointers.keys()) if (!people.has(uid)) clear(uid);
      count.textContent = rows.length + " online";
    },
    receive({ uid, cursor }) {
      const user = people.get(uid);
      if (!cursor || !user) return clear(uid);
      let p = pointers.get(uid);
      if (!p) {
        const node = document.createElement("div");
        node.className = "tablePointer";
        node.style.color = user.color;
        const label = document.createElement("span");
        label.textContent = user.name;
        node.append(label);
        view.append(node);
        p = { node, position: cursor };
        pointers.set(uid, p);
      }
      p.time = performance.now();
      p.origin = p.position;
      p.target = cursor;
      if (!frame) frame = requestAnimationFrame(draw);
    },
  };
}
