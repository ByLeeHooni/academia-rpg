// The simulation uses local floor coordinates, independent of board scale and rotation.
export function tableActions(notify, broadcast, redraw) {
  const bar = document.createElement("div");
  bar.id = "floorActions";
  bar.setAttribute("role", "group");
  bar.setAttribute("aria-label", "Interagir com o cenário");
  document.body.append(bar);
  const keys = ["x", "c", "z"];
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
  function ring() {
    notify("Campainha · Refeitório");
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
    if (id === "bell") {
      ring();
      return;
    }
    if (typeof id === "string") values[id] = value;
    else values = id ?? {};
    redraw();
  }
  function use(i) {
    const item = options[i];
    if (!item || document.querySelector("dialog[open]")) return false;
    if (item.id === "bell") {
      if (performance.now() - lastBell < 1000) return true;
      lastBell = performance.now();
    }
    if (!broadcast(item.id, !item.on)) update(item.id, !item.on);
    return true;
  }
  function show(list) {
    options = list.slice(0, keys.length);
    const signature = options.map((o) => o.id + o.on).join(",");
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
  return {
    show,
    update,
    get values() {
      return values;
    },
    closed: [],
    key: (key) => use(keys.indexOf(key)),
  };
}
