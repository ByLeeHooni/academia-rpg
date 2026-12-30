// The simulation uses local floor coordinates, independent of board scale and rotation.
export function tableActions(notify, broadcast, redraw) {
  const bar = document.createElement("div");
  bar.id = "floorActions";
  bar.setAttribute("role", "group");
  bar.setAttribute("aria-label", "Interagir com o cenário");
  document.body.append(bar);
  const keys = ["f"];
  let values = {},
    options = [],
    last = "",
    audio,
    lastBell = -Infinity;
  function unlock() {
    if (!window.AudioContext) return;
    audio ??= new AudioContext();
    if (audio.state === "suspended") audio.resume().catch(() => {});
  }
  for (const event of ["pointerdown", "keydown"])
    window.addEventListener(event, unlock, { once: true, capture: true });
  function ring(room) {
    notify("Campainha · Quarto " + room);
    if (!audio || audio.state !== "running") return;
    const t = audio.currentTime;
    for (const [hz, level, decay] of [
      [1215, 0.105, 1.65],
      [1980, 0.056, 0.88],
      [3180, 0.021, 0.4],
      [4655, 0.012, 0.15],
    ]) {
      const tone = audio.createOscillator(),
        gain = audio.createGain();
      tone.frequency.value = hz;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(level, t + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + decay);
      tone.connect(gain).connect(audio.destination);
      tone.start(t);
      tone.stop(t + decay);
    }
  }
  function update(id, value) {
    if (typeof id === "string" && id.startsWith("bell")) {
      ring(id.slice(-2));
      return;
    }
    if (typeof id === "string") values[id] = value;
    else values = id ?? {};
    redraw();
  }
  let events = {},
    offset = 0;
  function receive(key, value) {
    if (typeof key === "string") events[key] = value;
    else {
      events = key;
      offset = value ? value - Date.now() : 0;
    }
    redraw();
  }
  function use(i) {
    const item = options[i];
    if (!item || document.querySelector("dialog[open]")) return false;
    if (item.run) {
      item.run();
      return true;
    }
    if (item.id.startsWith("bell")) {
      if (performance.now() - lastBell < 1000) return true;
      lastBell = performance.now();
    }
    if (!broadcast(item.id, !item.on)) update(item.id, !item.on);
    return true;
  }
  function show(list) {
    options = list.slice(0, keys.length);
    const signature = options.map((o) => o.id + o.on + o.label).join(",");
    if (last === signature) return;
    last = signature;
    bar.replaceChildren(
      ...options.map(({ label }, i) => {
        const b = document.createElement("button"),
          k = document.createElement("kbd");
        k.textContent = keys[i].toUpperCase();
        b.append(k, label);
        b.onclick = () => use(i);
        return b;
      }),
    );
  }
  let residents = {};
  const photos = new Map();
  function directory({ cards, rooms = {} }, role, portrait, assign, refresh) {
    const panel = document.getElementById("housing"),
      list = document.getElementById("dorms");
    panel.hidden = role !== "master";
    if (refresh || !role) photos.clear();
    const scroll = list.scrollTop;
    list.replaceChildren();
    residents = {};
    for (let n = 1; n <= 14; n++) {
      const person = cards.find((c) => c.id === rooms[n]);
      if (person) {
        const entry = (residents[n] = { name: person.name || "Sem nome" });
        if (!photos.has(person.id))
          photos.set(
            person.id,
            portrait(person.id).catch(() => {
              photos.delete(person.id);
              return null;
            }),
          );
        photos.get(person.id).then((photo) => {
          if (photo && residents[n] === entry) {
            entry.photo = photo;
            redraw();
          }
        });
      }
      if (!panel.hidden) {
        const row = document.createElement("label"),
          choice = document.createElement("select");
        choice.add(new Option("Vago", ""));
        for (const c of cards) {
          const assigned = Object.keys(rooms).find((i) => rooms[i] === c.id);
          choice.add(
            new Option(
              (c.name || "Sem nome") +
                (assigned && +assigned !== n ? " · Quarto " + assigned : ""),
              c.id,
            ),
          );
        }
        choice.value = person?.id || "";
        choice.onchange = () => assign(n, choice.value);
        row.append(String(n).padStart(2, "0"), choice);
        list.append(row);
      }
    }
    list.scrollTop = scroll;
    redraw();
  }
  return {
    receive,
    get events() {
      return events;
    },
    time: () => Date.now() + offset,
    directory,
    get residents() {
      return residents;
    },
    show,
    update,
    get values() {
      return values;
    },
    closed: [],
    key: (key) => use(keys.indexOf(key)),
  };
}
