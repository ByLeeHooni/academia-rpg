// Local playback only. Never route UI sounds through the voice graph.
(() => {
  const court = document.currentScript.hasAttribute("data-court");
  const key = court ? "dsrf.court.volume.v1" : "dsrf.sfx.v1";
  const listeners = new Set(), buffers = new Map(), channels = new Map();
  let context, output;
  function read() {
    try {
      const saved = localStorage.getItem(key);
      if (saved === null) return court ? 50 : 0;
      const value = Number(saved);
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
    if (!volume) for (const channel of [...channels.keys()]) stop(channel);
    if (output) output.gain.value = volume / 100;
    listeners.forEach(fn => fn());
  }
  addEventListener("storage", e => { if (e.key === key || !e.key) set(read(), false); });

  function stop(channel) {
    channels.get(channel)?.source?.stop();
    channels.delete(channel);
  }

  async function play(name, channel = "menu") {
    if (!volume || !output || document.hidden) return;
    const now = performance.now(), previous = channels.get(channel);
    if (previous?.name === name && now - previous.at < 75) return;
    stop(channel);
    const ticket = {name, at: now};
    channels.set(channel, ticket);
    try {
      if (!buffers.has(name)) {
        buffers.set(name, fetch("assets/sons/" + name + ".wav").then(r => {
          if (!r.ok) throw Error(name);
          return r.arrayBuffer();
        }).then(data => context.decodeAudioData(data)));
      }
      const buffer = await buffers.get(name);
      if (channels.get(channel) !== ticket || !volume || document.hidden ||
          context.state !== "running" || performance.now() - now > 1200) return;
      const source = context.createBufferSource();
      ticket.source = source;
      source.buffer = buffer;
      source.connect(output);
      source.start();
    } catch { buffers.delete(name); }
  }
  window.DsrfSound = {
    roll: () => play("dados"), play, stop, set, volume: () => volume,
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }
  };
})();
