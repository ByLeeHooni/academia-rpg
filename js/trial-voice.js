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
import {microphone,disposeMic} from "./voice-audio.js?v=call3";
export function VoiceControls({ publish, locked, configuring, line, audio, settings }) {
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
    if(value && blocked.current)return;
    manual.current = value;
    const job=handle.current;
    if(job){
      job.manual=value;
      job.updateGate?.();
    }
    sync();
  }
  function stop() {
    const job=handle.current;
    handle.current=null;
    disposeMic(job);
    manual.current=false;
    detected.current=false;
    sync();
    setMic("off");
  }
  async function toggle(){
    note("");
    if(handle.current)return stop();
    if(!audio.link)return settings();
    const job=handle.current={master:audio.isMaster,link:audio.link,stop};
    setMic("pending");
    try{
      await microphone(job,audio.options,audio.fx,false,active=>{
        detected.current=audio.options.mode==="auto" && active;
        sync();
      });
      if(job===handle.current)setMic("on");
    }catch{
      if(job!==handle.current)return;
      stop();note("Confira o microfone e a permissão de áudio.");
    }
  }
  useEffect(()=>{
    if(locked)hold(false);
    if(configuring || (handle.current && handle.current.link!==audio.link))stop();
  },[locked,configuring,audio.link]);
  useEffect(() => {
    const down = (e) => {
      if (
        e.code !== "Space" ||
        blocked.current ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.defaultPrevented ||
        e.target.closest("input,textarea,select,a,[contenteditable]") ||
        (e.target.closest("button") &&
          !e.target.closest(".speech-line[aria-pressed=true],.face-slot,.hud-actions,.hud-name"))
      )
        return;
      e.preventDefault();
      if(!e.repeat)hold(true);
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
      ? audio.link?"Ligar microfone e transmitir à sala":"Entrar no áudio da sala"
      : "Desligar microfone";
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
        title: mic==="on"&&audio.link?"Segure para transmitir · Espaço":"Indicar fala sem transmitir · Espaço",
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
      speaking ? (mic==="on"?"Falando":"Indicando fala") : mic==="on"&&audio.link?"Falar":"Indicar fala",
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
        onClick: e=>{e.currentTarget.blur();toggle()},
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
      mic === "pending" ? "Cancelar" : mic === "on" ? (audio.link?(audio.options.mode==="ptt"?"Por tecla":"Ao vivo"):"Detecção") : (audio.link?"Ligar mic":"Entrar no áudio"),
    ),
    h("button",{className:"voice-settings",onClick:settings,title:"Configurar voz","aria-label":"Configurar voz"},audio.link?(audio.status.startsWith("Reconectando")?"Reconectando…":"Áudio ✓"):"Voz"),
    line && h("button",{type:"button",className:"speech-line",onClick:e=>{e.currentTarget.blur();line.toggle()},"aria-pressed":line.queued},line.label),
    speaking && mic==="off" && !notice && h("small",{role:"status"},
      audio.link?"Microfone desligado. Clique em Ligar mic para transmitir.":"Sem transmissão. Entre no áudio e ligue o microfone."),
    notice && h("small", { role: "status", onClick: () => note("") }, notice),
  );
}
