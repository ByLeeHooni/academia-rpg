import React, { useEffect, useRef, useState } from "react";
const h = React.createElement;
const millis = (t) => t?.toMillis?.() || 0;
export function speakerFor(seats, presence, session, now) {
  const turn = session.currentSpeakerId ?? session.currentSpeakerUid;
  const manual = Math.max(millis(session.debateOpenedAt), millis(session.speakerSetAt));
  let latest = { at: manual, id: turn }, interrupt = null;
  const msg = session.messages?.findLast(m=>m.channel!=="chat");
  if (msg?.createdAt > latest.at)
    latest = { at: msg.createdAt, id: msg.characterId || msg.uid };
  const queue = [];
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

  }
  // Stable character ID order resolves requests received in the same millisecond.
  queue.sort((a,b)=>a.at-b.at || (a.id<b.id?-1:1));

  const cutoff = interrupt?.at || 0;
  const priority = queue.find(q=>q.id===interrupt?.id && q.at===cutoff);
  const owner = priority || queue[0];
  const waiting = queue.filter(q=>q!==priority && q.id!==owner?.id).map(q=>q.id);
  return {
    id: owner?.id || (cutoff>(latest.started??latest.at)?interrupt.id:latest.id),
    active: owner?.id, turn:owner?.at, waiting,
    requests:queue.map(q=>q.id)
  };
}
import {microphone,disposeMic} from "./voice-audio.js?v=floor1";
export function VoiceControls({ publish, locked, allowed, line, audio, settings }) {
  const [mic,setMic]=useState("off"),[notice,note]=useState("");
  const job=useRef(null), latest=useRef(), blocked=useRef(false),timer=useRef();
  latest.current={allowed,audio,publish};
  blocked.current=locked;
  const speaking=mic==="on";
  function message(text){
    clearTimeout(timer.current);note(text);
    timer.current=setTimeout(()=>note(""),3200);
  }
  function stop(){
    const j=job.current;
    if(!j)return;
    job.current=null;
    clearInterval(j.pulse);
    j.manual=false;
    disposeMic(j);
    if(j.sent)latest.current.publish(false);
    setMic("off");
  }
  async function hold(value){
    if(!value)return stop();
    if(job.current||blocked.current||document.hidden)return;
    const {allowed,audio}=latest.current;
    if(!allowed)return message("Aguarde sua vez na fila para falar.");
    if(!audio.link)return message("Entre novamente pelo menu Voz.");
    if(!audio.link.ready)return message("Aguarde a conexão com o áudio da sala.");
    note("");
    const j=job.current={master:audio.isMaster,link:audio.link,stop,manual:false};
    setMic("pending");
    try{
      await microphone(j,audio.options,audio.fx,false,()=>{});
      if(job.current!==j)return;
      if(!latest.current.allowed||!j.link.ready||blocked.current||document.hidden)return stop();
      j.manual=true;
      j.updateGate();
      j.sent=true;
      setMic("on");
      latest.current.publish(true);
      j.pulse=setInterval(()=>latest.current.publish(true,true),12000);
    }catch{
      if(job.current!==j)return;
      stop();message("Confira o microfone e permita o acesso no navegador.");
    }
  }
  React.useLayoutEffect(()=>{
    if(!allowed||locked||!audio.link?.ready||job.current&&job.current.link!==audio.link)stop();
  },[allowed,locked,audio.link,audio.status]);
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
      clearTimeout(timer.current);
      stop();

    };
  }, []);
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
        title:allowed?"Segure para transmitir · Espaço":"Aguarde sua vez",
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
      speaking?"Falando":mic==="pending"?"Preparando…":allowed?"Sua vez · Falar":"Aguardando",
      h("kbd", null, "Espaço"),
    ),
    h("button",{className:"voice-settings",onClick:settings,title:"Configurar voz","aria-label":"Configurar voz"},audio.link?(audio.status.startsWith("Reconectando")?"Reconectando…":"Áudio ✓"):"Voz"),
    line && h("button",{type:"button",className:"speech-line",onClick:e=>{e.currentTarget.blur();line.toggle()},"aria-pressed":line.queued},line.label),
    notice && h("small", { role: "status", onClick: () => note("") }, notice),
  );
}
