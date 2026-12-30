import { auth } from "./firebase/firebase.js?v=session2";

// Keep the audio graph alive across signalling reconnects. Only a failed
// peer pair switches to the room relay, never the rest of the call.
export function joinVoice(room, notify) {
  const ctx = new AudioContext(),
    output = ctx.createMediaStreamDestination(),
    peers = new Map();
  let socket,
    closed = false,
    ready = false,
    attempt = 0,
    retry,
    timeout,
    renew,
    frames,
    starting;
  const send = (p) => {
    if (!closed && socket?.readyState === 1) socket.send(JSON.stringify(p));
  };
  function status() {
    if (closed || !ready) return;
    const list = [...peers.values()],
      relay = list.filter((p) => p.relay).length;
    notify(
      list.filter((p) => p.relay && !p.failed).length +
        list.filter((p) => p.pc?.connectionState === "connected").length,
      list.some((p) => p.failed),
      relay,
    );
  }
  function stopDirect(p) {
    clearTimeout(p.timeout);
    if (p.audio) {
      p.audio.pause();
      p.audio.srcObject = null;
      p.audio = null;
    }
    p.source?.disconnect();
    p.source = null;
    if (p.pc) {
      p.pc.onicecandidate = p.pc.ontrack = p.pc.onconnectionstatechange = null;
      p.pc.close();
      p.pc = null;
    }
  }
  function drop(id) {
    const p = peers.get(id);
    if (!p) return;
    peers.delete(id);
    stopDirect(p);
    p.speaker?.disconnect();
    status();
  }
  function transmit({ data }) {
    if (!ready || socket.bufferedAmount > 16000) return;
    const targets = [...peers].filter(([, p]) => p.relay).map(([id]) => id);
    if (!targets.length) return;
    send({
      targets,
      voice: btoa(String.fromCharCode(...new Uint8Array(data.buffer))),
    });
  }
  async function startFrames() {
    await ctx.audioWorklet.addModule(
      new URL("./voice-frames.js?v=1", import.meta.url),
    );
    if (closed) return;
    frames = new AudioWorkletNode(ctx, "speech-frames", { numberOfOutputs: 0 });
    frames.port.onmessage = transmit;
    ctx.createMediaStreamSource(output.stream).connect(frames);
  }
  function relay(p, announce = true) {
    if (closed || p.relay || peers.get(p.id) !== p) return;
    stopDirect(p);
    p.relay = true;
    if (announce) send({ to: p.id, relay: true });
    starting ??= startFrames();
    starting.catch(() => {
      p.failed = true;
      status();
    });
    status();
  }
  function play(p, encoded) {
    if (!p.relay || ctx.state !== "running" || encoded.length !== 3416) return;
    const bytes = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0));
    if (bytes.length !== 2560) return;
    const samples = new Int16Array(bytes.buffer),
      buffer = ctx.createBuffer(1, samples.length, 16000);
    const channel = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) channel[i] = samples[i] / 32768;
    const now = ctx.currentTime;
    if (p.next > now + 0.4) return;
    if (!p.next || p.next < now + 0.005) p.next = now + 0.11;
    if (!p.speaker) {
      p.speaker = ctx.createGain();
      p.speaker.connect(ctx.destination);
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(p.speaker);
    src.start(p.next);
    p.next += buffer.duration;
  }
  function create(id) {
    const p = { id, pending: [], chain: Promise.resolve() };
    peers.set(id, p);
    try {
      const pc = (p.pc = new RTCPeerConnection({
        iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
      }));
      pc.addTrack(output.stream.getAudioTracks()[0], output.stream);
      pc.onicecandidate = (e) => {
        if (e.candidate) send({ to: id, candidate: e.candidate });
      };
      p.timeout = setTimeout(() => relay(p), 8500);
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === "connected") clearTimeout(p.timeout);
        if (pc.connectionState === "failed") return relay(p);
        if (pc.connectionState === "disconnected") {
          clearTimeout(p.timeout);
          p.timeout = setTimeout(() => relay(p), 2300);
        }
        status();
      };
      pc.ontrack = (e) => {
        const stream = new MediaStream([e.track]);
        p.audio = new Audio();
        p.audio.muted = true;
        p.audio.srcObject = stream;
        p.audio.play().catch(() => {});
        p.source?.disconnect();
        p.source = ctx.createMediaStreamSource(stream);
        p.source.connect(ctx.destination);
      };
    } catch {
      relay(p);
    }
    return p;
  }
  async function signal(p, msg) {
    const pc = p.pc,
      to = p.id;
    if (!pc) return;
    if (msg.offerTo) {
      await pc.setLocalDescription(await pc.createOffer());
      if (p.pc === pc) send({ to, description: pc.localDescription });
    } else if (msg.description) {
      await pc.setRemoteDescription(msg.description);
      for (const c of p.pending.splice(0)) await pc.addIceCandidate(c);
      if (msg.description.type === "offer") {
        await pc.setLocalDescription(await pc.createAnswer());
        if (p.pc === pc) send({ to, description: pc.localDescription });
      }
    } else if (msg.candidate) {
      if (!pc.remoteDescription) p.pending.push(msg.candidate);
      else await pc.addIceCandidate(msg.candidate);
    }
  }
  function connect() {
    if (closed) return;
    const ws = (socket = new WebSocket(
      (location.protocol === "https:" ? "wss://" : "ws://") +
        location.host +
        "/api/live",
    ));
    timeout = setTimeout(() => ws.close(), 15000);
    ws.onopen = async () => {
      try {
        const token = await auth.currentUser.getIdToken();
        if (!closed && ws === socket) ws.send(token);
      } catch {
        ws.close();
      }
    };
    ws.onmessage = (e) => {
      if (closed || socket !== ws) return;
      const packet = JSON.parse(e.data);
      if (packet === null) return send({ join: room });
      if (packet.joined || packet.renewed) {
        clearTimeout(timeout);
        attempt = 0;
        ready = true;
        status();
        clearTimeout(renew);
        renew = setTimeout(
          async () => {
            timeout = setTimeout(() => ws.close(), 15000);
            try {
              const token = await auth.currentUser.getIdToken();
              if (!closed && ws === socket) ws.send("renew " + token);
            } catch {
              ws.close();
            }
          },
          27 * 60 * 1000,
        );
        return;
      }
      if (!ready) return;
      if (packet.left) return drop(packet.left);
      const id = packet.offerTo || packet.from || packet.waitFor;
      if (!id) return;
      if (packet.voice) {
        const p = peers.get(id);
        if (p) play(p, packet.voice);
        return;
      }
      const p = peers.get(id) || create(id);
      if (packet.relay) return relay(p, false);
      p.chain = p.chain.then(() => signal(p, packet)).catch(() => relay(p));
    };
    ws.onclose = (e) => {
      clearTimeout(timeout);
      clearTimeout(renew);
      if (closed || ws !== socket) return;
      ready = false;
      for (const id of peers.keys()) drop(id);
      if (e.code === 1008) {
        close();
        notify(-1, true);
        return;
      }
      notify(-2, false);
      retry = setTimeout(connect, Math.min(12000, 500 * 2 ** attempt++));
    };
  }
  function resume() {
    if (!closed && ctx.state !== "running") ctx.resume().catch(() => {});
  }
  function close() {
    if (closed) return;
    closed = true;
    ready = false;
    window.removeEventListener("pointerdown", resume);
    document.removeEventListener("visibilitychange", resume);
    clearInterval(timer);
    clearTimeout(retry);
    clearTimeout(timeout);
    clearTimeout(renew);
    socket?.close();
    for (const id of peers.keys()) drop(id);
    frames?.port.close();
    output.stream.getTracks().forEach((t) => t.stop());
    ctx.close().catch(() => {});
  }
  const timer = setInterval(() => {
    if (ready) send({ ping: true });
  }, 30000);
  window.addEventListener("pointerdown", resume);
  document.addEventListener("visibilitychange", resume);
  try {
    connect();
    resume();
  } catch (error) {
    close();
    throw error;
  }
  return { ctx, output, close };
}
