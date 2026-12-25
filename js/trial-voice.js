import React, { useEffect, useRef, useState } from "react";
const h = React.createElement;
const millis = (t) => t?.toMillis?.() || 0;
export function speakerFor(seats, presence, session, now) {
  const turn = session.currentSpeakerId ?? session.currentSpeakerUid;
  const manual = Math.max(millis(session.debateOpenedAt), millis(session.speakerSetAt));
  let latest = { at: manual, id: turn }, interrupt = null;
  const msg = session.messages?.at(-1);
  if (msg?.createdAt > latest.at)
    latest = { at: msg.createdAt, id: msg.characterId || msg.uid };
  const queue = [], live = [];
  for (const {id} of seats) {
    const p = presence[id];
    if (p?.characterId !== id) continue;
    const at = millis(p.speechAt), cut = millis(p.interruptAt);
    const request = millis(p.queueAt);
    if (cut && cut >= manual && (!interrupt || cut > interrupt.at))
      interrupt = {id, at:cut};
    if (request && request >= manual && now - millis(p.queuePulse) < 24000)
      queue.push({id, at:request});
    if (!at || at < manual) continue;
    const last = Math.max(at, millis(p.speechEndedAt));
    if (last > latest.at) latest = {id, at:last, started:at};
    if (p.speaking && now - millis(p.voicePulse || p.speechAt) < 24000)
      live.push({id, at});
  }
  // Stable seat order resolves requests received in the same millisecond.
  queue.sort((a,b)=>a.at-b.at);
  live.sort((a,b)=>b.at-a.at);
  const cutoff = interrupt?.at || 0;
  const priority = queue.find(q=>q.id===interrupt?.id && q.at===cutoff);
  const active = live.find(v=>v.at>=cutoff && (!queue.length || v.at<queue[0].at));
  const owner = priority || active || queue[0];
  const waiting = queue.filter(q=>q!==priority && q.id!==owner?.id).map(q=>q.id);
  return {
    id: owner?.id || (cutoff>(latest.started??latest.at)?interrupt.id:latest.id),
    active: owner?.id, turn:owner?.at, waiting,
    requests:queue.map(q=>q.id)
  };
}
// Nothing is connected to an audio output or encoder. Only state edges reach the room.
export function VoiceControls({ publish, locked, line }) {
  const [mic, setMic] = useState("off"),
    [speaking, show] = useState(false),
    [notice, note] = useState("");
  const send = useRef(publish),
    manual = useRef(false),
    detected = useRef(false),
    active = useRef(false);
  const handle = useRef(null),
    pulse = useRef(null),
    blocked = useRef(locked);
  send.current = publish;
  blocked.current = locked;
  function sync() {
    const value = manual.current || detected.current;
    if (value === active.current) return;
    active.current = value;
    show(value);
    send.current(value);
    clearInterval(pulse.current);
    if (value)
      pulse.current = setInterval(() => send.current(true, true), 12000);
  }
  function hold(value) {
    manual.current = value;
    sync();
  }
  function stop() {
    const job = handle.current;
    handle.current = null;
    if (job) {
      clearInterval(job.timer);
      job.stream?.getTracks().forEach((t) => t.stop());
      job.ctx?.close().catch(() => {});
    }
    detected.current = false;
    sync();
    setMic("off");
  }
  async function toggle() {
    note("");
    if (handle.current) {
      stop();
      return;
    }
    const job = (handle.current = {});
    setMic("pending");
    try {
      job.ctx = new AudioContext();
      await job.ctx.resume();
      if (handle.current !== job) return;
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
        video: false,
      });
      if (handle.current !== job) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      job.stream = stream;
      stream.getAudioTracks()[0].onended = () => {
        if (handle.current === job) stop();
      };
      const analyser = job.ctx.createAnalyser();
      analyser.fftSize = 2048;
      job.source = job.ctx.createMediaStreamSource(stream);
      job.source.connect(analyser);
      const buffer = new Float32Array(analyser.fftSize);
      let lastVoice = 0,
        hits = 0,
        floor = 0.003;
      job.timer = setInterval(() => {
        analyser.getFloatTimeDomainData(buffer);
        let energy = 0;
        for (const sample of buffer) energy += sample * sample;
        const rms = Math.sqrt(energy / buffer.length),
          now = performance.now();
        const high = Math.max(0.021, floor * 3.5);
        if (rms > (detected.current ? high * 0.55 : high)) {
          lastVoice = now;
          if (++hits >= 3) {
            detected.current = true;
            sync();
          }
        } else {
          hits = 0;
          if (!detected.current)
            floor = 0.97 * floor + 0.03 * Math.min(rms, 0.014);
          if (now - lastVoice > 680) {
            detected.current = false;
            sync();
          }
        }
      }, 45);
      setMic("on");
    } catch {
      if (handle.current !== job) return;
      stop();
      note("Microfone indisponível. Segure Falar ou a barra de espaço.");
    }
  }
  useEffect(() => {
    const down = (e) => {
      if (
        e.code !== "Space" ||
        e.repeat ||
        blocked.current ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.target.closest("input,textarea,select,button,a,[contenteditable]")
      )
        return;
      e.preventDefault();
      hold(true);
    };
    const up = (e) => {
      if (e.code === "Space") hold(false);
    };
    const release = () => hold(false);
    const hide = () => {
      if (document.hidden) {
        release();
        stop();
      }
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", release);
    document.addEventListener("visibilitychange", hide);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", release);
      document.removeEventListener("visibilitychange", hide);
      manual.current = false;
      stop();
      clearInterval(pulse.current);
    };
  }, []);
  const title =
    mic === "off"
      ? "Detectar fala neste dispositivo. O áudio não é enviado à sala."
      : "Desligar detecção de voz";
  return h(
    "div",
    { className: "court-voice", "data-speaking": speaking },
    h(
      "button",
      {
        type: "button",
        className: "hold-voice",
        "aria-pressed": speaking,
        "aria-keyshortcuts": "Space",
        title: "Segure para indicar fala · Espaço",
        onPointerDown: (e) => {
          if (e.button !== 0) return;
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          hold(true);
        },
        onLostPointerCapture: () => hold(false),
        onPointerUp: () => hold(false),
        onPointerCancel: () => hold(false),
        onBlur: () => hold(false),
        onKeyDown: (e) => {
          if ([" ", "Enter"].includes(e.key)) {
            e.preventDefault();
            hold(true);
          }
        },
        onKeyUp: (e) => {
          if ([" ", "Enter"].includes(e.key)) hold(false);
        },
      },
      h(
        "span",
        { "aria-hidden": true },
        ...[0, 1, 2, 3, 4].map((i) => h("i", { key: i })),
      ),
      speaking ? "Falando" : "Falar",
      h("kbd", null, "Espaço"),
    ),
    h(
      "button",
      {
        type: "button",
        className: "mic-toggle",
        title,
        "aria-label": title,
        "aria-pressed": mic === "on",
        onClick: toggle,
      },
      h(
        "svg",
        {
          width: 19,
          height: 19,
          viewBox: "0 0 24 24",
          fill: "none",
          stroke: "currentColor",
          strokeWidth: 2,
          strokeLinecap: "round",
          "aria-hidden": true,
        },
        h("rect", { x: 9, y: 2, width: 6, height: 13, rx: 3 }),
        h("path", { d: "M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M9 22h6" }),
        mic === "off" && h("path", { d: "M2 2l20 20" }),
      ),
      mic === "pending" ? "Cancelar" : mic === "on" ? "Auto ligado" : "Auto",
    ),
    line && h("button",{type:"button",className:"speech-line",onClick:line.toggle,"aria-pressed":line.queued},line.label),
    notice && h("small", { role: "status", onClick: () => note("") }, notice),
  );
}
