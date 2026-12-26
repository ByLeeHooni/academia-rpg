// Local playback only. Never route UI sounds through the voice graph.
(() => {
  const key = "dsrf.sfx.v1", listeners = new Set();
  let context, output, dice, generation = 0, last = -Infinity;
  function read() {
    try {
      const value = Number(localStorage.getItem(key));
      if (value >= 0 && value <= 100) return value;
    } catch {}
    return 0;
  }
  let volume = read();
  function unlock() {
    if (!volume) return;
    try {
      if (!context) {
        context = new AudioContext();
        output = context.createGain();
        output.gain.value = volume / 100;
        output.connect(context.destination);
      }
      if (context.state === "suspended") context.resume().catch(() => {});
    } catch {}
  }
  for (const event of ["pointerdown","keydown","click"])
    addEventListener(event, unlock, {capture:true, passive:true});

  function set(value, local = true) {
    volume = Math.min(100, Math.max(0, Math.round(value) || 0));
    if (local) {
      try { localStorage.setItem(key, String(volume)); } catch {}
      unlock();
    }
    if (!volume) generation++;
    if (output) output.gain.value = volume / 100;
    listeners.forEach(fn => fn());
  }
  addEventListener("storage", e => { if (e.key === key || !e.key) set(read(), false); });

  async function roll() {
    if (!volume || !output || document.hidden) return;
    const now = performance.now(), id = generation;
    if (now - last < 95) return;
    last = now;
    try {
      dice ??= fetch("assets/sons/dados.wav").then(r => {
          if (!r.ok) throw Error("dados");
          return r.arrayBuffer();
        }).then(data => context.decodeAudioData(data));
      const buffer = await dice;
      if (id !== generation || !volume || document.hidden || context.state !== "running" ||
          last !== now || performance.now() - now > 1200) return;
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(output);
      source.start();
    } catch { dice = null; }
  }
  window.DsrfSound = {
    roll, set, volume: () => volume,
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }
  };
})();
