import React, { useEffect, useState } from "react";
import { db, doc, onSnapshot } from "./firebase/firebase.js?v=20261130-2";
const h = React.createElement;

function Timer({ session }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const end = session?.phase === "encerrado" ? session.updatedAt : now;
  const s = Math.max(0, Math.floor((end - (session?.createdAt || end)) / 1000));
  return h("time", { title: "Tempo de sessão" }, [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map(n => String(n).padStart(2, "0")).join(":"));
}

function Expressions({ selectedCard, expressions, labels, campaignId, sessionId, myExpression, changeExpression, sprites, setPanel }) {
  const [images, setImages] = useState({});
  const id = selectedCard?.id;
  useEffect(() => {
    setImages({});
    if (!id) return;
    const stops = expressions.map(key => onSnapshot(doc(db, "campaigns", campaignId, "tribunals", sessionId, "sprites", id + "--" + key),
      snap => setImages(old => ({ ...old, [key]: snap.data()?.dataUrl })), () => {}));
    return () => stops.forEach(stop => stop());
  }, [id, campaignId, sessionId, expressions]);
  const keys = expressions.filter(k => images[k] || sprites?.[k]);
  return h("div", { className: "hud-faces" },
    ...keys.map(k => h("button", { key:k, title:labels[k], "aria-pressed":myExpression === k, onClick:() => changeExpression(k) },
      h("img", { src:images[k] || sprites[k], alt:labels[k] }))),
    h("button", { className:"hud-add", title:"Configurar expressões", onClick:() => setPanel("profile") }, keys.length ? "+" : "Expressões"));
}

export function TrialHUD(props) {
  const { seats, focus, presence, session, phase, backUrl, selectedCard, panel, setPanel, isMaster, error,
    watchId, setWatchId, closeUp, setCloseUp, autoRotate, setAutoRotate, wireframe, setWireframe, reset } = props;
  const person = seats[focus], profile = presence[person?.id];
  const stat = selectedCard?.character?.stamina;
  const clues = selectedCard?.extra?.rit || [];
  const button = (label, action, cls = "") => h("button", { className:cls, onClick:action }, label);
  const choose = i => { setWatchId(seats[i].id); setCloseUp(true); };
  const activity = session?.phase === "votacao" ? "Votar" : session?.phase === "encerrado" ? "Resultado" : "Debate";
  return h(React.Fragment, null,
    h("div", { className:"hud-name" },
      h("a", { href:backUrl }, "‹ Campanha  /  " + phase),
      h("strong", null, profile?.name || person?.name || person?.player || "Tribunal"),
      h("small", null, [profile?.speaking && "● Falando", profile?.ultimate || person?.talent].filter(Boolean).join(" · ")),
      h("div", { className:"hud-seats" }, ...seats.map((p,i) => h("button", { key:p.id, title:p.name || p.player, "aria-label":p.name || p.player || "Lugar " + (i+1), "aria-pressed":i === focus, onClick:() => choose(i) }))),
      watchId && button("Seguir fala", () => setWatchId(""))),
    h("div", { className:"hud-status" },
      stat?.max > 0 && h(React.Fragment, null, h("b", null, (stat.name || "Concentração") + "  " + stat.value + "/" + stat.max),
        h("meter", { min:0, max:stat.max, value:stat.value, "aria-label":stat.name || "Concentração" })),
      h(Timer, {session}), button(closeUp && seats.length ? "Visão geral" : "Primeiro plano", () => setCloseUp(!closeUp)),
      button("Câmera", () => setPanel("camera"))),
    button("Evidências", () => setPanel("clues"), "hud-clue"),
    h("nav", { className:"hud-actions" },
      h("div", { className:"hud-dial", "aria-hidden":true }, ...Array.from({length:6}, (_,i) => h("i",{key:i,style:{"--n":i}}))),
      isMaster && button("Mestre", () => setPanel("master")),
      button(activity, () => setPanel("activity"), "hud-primary"),
      button("Minha ficha", () => setPanel("profile"))),
    h(Expressions, { ...props, key:selectedCard?.id || "none" }),
    error && !panel && h("div", {className:"hud-alert",role:"alert"},error),
    panel && button("", () => setPanel(""), "hud-shade"),
    (panel === "clues" || panel === "camera") && h("aside", {className:"hud-sheet"},
      button("×", () => setPanel(""), "hud-close"),
      h("h2", null, panel === "clues" ? "Evidências" : "Câmera"),
      panel === "clues" ? (clues.length ? clues.map((c,i) => h("article",{key:i},h("b",null,c.name),h("small",null,[c.cat,c.loc,c.rel].filter(Boolean).join(" · ")),h("p",null,c.desc))) : h("p",null,"Nenhuma evidência na ficha ativa.")) :
      h("div", {className:"hud-options"},
        button(autoRotate ? "Parar rotação" : "Girar automaticamente", () => { setCloseUp(false); setAutoRotate(!autoRotate); setPanel(""); }),
        button("Restaurar zoom", () => { reset(); setPanel(""); }),
        button(wireframe ? "Mostrar texturas" : "Mostrar wireframe", () => setWireframe(!wireframe)),
        button("Seguir fala", () => { setWatchId(""); setCloseUp(true); setPanel(""); }))));
}
