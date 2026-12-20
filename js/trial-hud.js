import { VoiceControls } from "./trial-voice.js";
import {OpeningTitle} from "./trial-opening.js";
import React, { useEffect, useState } from "react";

const h = React.createElement;

import {Stage,Wheel,Clock,Archive,VoteScreen,Chat} from "./trial-scenes.js?v=open1";
import {MasterMenu,SettingsButton,sections} from "./trial-preparation.js";
function Expressions({ isMaster,selectedCard, expressions, labels, campaignId, sessionId, myExpression, changeExpression, sprites, setPanel, favoritesOnly }) {
  const id=selectedCard?.id;
  const storageKey="trial-favorites-"+id;
  const [stars,star]=useState(()=>JSON.parse(localStorage.getItem(storageKey)||"[]"));
  const toggle=k=>{
    const next=stars.includes(k)?stars.filter(x=>x!==k):[...stars,k];
    star(next);localStorage.setItem(storageKey,JSON.stringify(next));
  };
  const keys = expressions.filter(k => sprites?.[k] && (!favoritesOnly || !stars.length || stars.includes(k)));
  return h("div", { className: "hud-faces" },
    ...keys.map(k => h("div",{className:"face-slot",key:k}, h("button", { title:labels[k], "aria-pressed":myExpression === k, onClick:() => changeExpression(k) },
      h("img", { src:sprites[k], alt:labels[k] })),h("button",{className:"star",title:"Favoritar "+labels[k],"aria-pressed":stars.includes(k),onClick:()=>toggle(k)},stars.includes(k)?"★":"☆"))),
    isMaster && h("button", { className:"hud-add", title:"Configurar expressões", onClick:() => setPanel("profile") }, keys.length ? "+" : "Expressões"));
}

export function TrialHUD(props) {
  const { seats, focus, presence, session, phase, backUrl, selectedCard, panel, setPanel, isMaster, error,
    watchId, setWatchId, closeUp, setCloseUp, autoRotate, setAutoRotate, wireframe, setWireframe, reset } = props;
  const person = seats[focus], profile = presence[person?.id];
  const stat = selectedCard?.character?.stamina;
  const extra=selectedCard?.extra||{};
  const archive=Object.hasOwn(sections,panel);
  const clues=panel==="talents"?extra.powers||[]:panel==="argument"?extra.trial||[]:extra.rit||[];
  const button = (label, action, cls = "") => h("button", { className:cls, onClick:action }, label);
  const choose = i => { setWatchId(seats[i].id); setCloseUp(true); };
  const clock=h(Clock,{court:props.court,session});
  const close=()=>setPanel("");
  const [fullscreen,setFullscreen]=useState(!!document.fullscreenElement);
  useEffect(()=>{
    const sync=()=>setFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange",sync);
    return ()=>document.removeEventListener("fullscreenchange",sync);
  },[]);
  const toggleScreen=()=> (document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>{});
  const faces=h(Expressions,{...props,key:selectedCard?.id||"none"});
  useEffect(()=>{
    const key=e=>{
      if(props.opening || panel || e.target.matches("input,textarea,select,button") || e.ctrlKey || e.altKey || e.metaKey)return;
      if(e.key==="Enter" && session?.phase==="debate"){e.preventDefault();setPanel("chat")}
      if(e.key.toLowerCase()==="e" && !props.court.duel)setPanel("clues");
    };
    window.addEventListener("keydown",key);
    return ()=>window.removeEventListener("keydown",key);
  },[panel,session?.phase,props.court.duel,props.opening]);
  if(props.opening && !matchMedia("(prefers-reduced-motion: reduce)").matches)return h(OpeningTitle,{opening:props.opening,key:props.opening.start});
  return h(React.Fragment, null,
    session?.phase==="debate" && !props.court.duel && selectedCard && h(VoiceControls,{key:selectedCard.id,publish:props.publishVoice,locked:!!panel}),
    !props.court.duel && session?.phase!=="preparacao" && panel!=="vote" && !archive && h(React.Fragment,null,
    h("div", { className:"hud-name","data-focus":person?.id },
      h("a", { href:backUrl }, "‹ Campanha  /  " + phase),
      h("strong", null, profile?.name || person?.name || person?.player || "Tribunal"),
      h("small", null, [props.activeVoice && props.activeVoice===person?.id && "● Falando", profile?.ultimate || person?.talent].filter(Boolean).join(" · ")),
      h("div", { className:"hud-seats" }, ...seats.map((p,i) => h("button", { key:p.id, title:p.name || p.player, "aria-label":p.name || p.player || "Lugar " + (i+1), "aria-pressed":i === focus, onClick:() => choose(i) }))),
      watchId && button("Seguir fala", () => setWatchId(""))),
    h("div", { className:"hud-status" },
      stat?.max > 0 && h(React.Fragment, null, h("b", null, (stat.name || "Concentração") + "  " + stat.value + "/" + stat.max),
        h("meter", { min:0, max:stat.max, value:stat.value, "aria-label":stat.name || "Concentração" })),
      clock, h("div",{className:"court-tools"},document.fullscreenEnabled && h("button",{title:fullscreen?"Sair de tela cheia":"Tela cheia",onClick:toggleScreen,"aria-label":"Tela cheia","aria-pressed":fullscreen},fullscreen?"↙":"⛶"))),
    h("div",{className:"court-tabs"},...Object.entries(sections).map(([id,label])=>h("button",{key:id,onClick:()=>setPanel(id)},label))),
    session && h(Wheel,{...props,person,key:session.phase}),
    faces),
    session && h(Stage,{...props,clock,faces}),
    isMaster && !panel && h(SettingsButton,{open:()=>setPanel("settings")}),
    panel==="chat" && h(Chat,{...props,close}),
    archive && h(Archive,{key:panel,kind:panel,clues,close,person,portrait:props.portrait,session,setPanel,message:props.message,setMessage:props.setMessage}),
    panel==="vote" && h(VoteScreen,{...props,clock,close}),
    error && !["profile","master","activity","vote"].includes(panel) && h("div",{className:"hud-alert",role:"alert"},error),
    panel && !archive && !["vote","chat"].includes(panel) && button("", () => setPanel(""), "hud-shade"),
    isMaster && panel==="settings" && h(MasterMenu,{session,saveArt:props.saveArt,close,setPanel}),
    isMaster && panel==="camera" && h("aside", {className:"hud-sheet"},
      button("×", close, "hud-close"),h("h2",null,"Câmera"),
      h("div", {className:"hud-options"},
        button(closeUp?"Visão geral":"Primeiro plano",()=>{setCloseUp(!closeUp);close()}),button(autoRotate ? "Parar rotação" : "Girar automaticamente", () => { setCloseUp(false); setAutoRotate(!autoRotate); setPanel(""); }),
        document.fullscreenEnabled && button(fullscreen?"Sair de tela cheia":"Tela cheia",toggleScreen),button("Restaurar zoom", () => { reset(); setPanel(""); }),
        button(wireframe ? "Mostrar texturas" : "Mostrar wireframe", () => setWireframe(!wireframe)),
        button("Seguir fala", () => { setWatchId(""); setCloseUp(true); setPanel(""); }))));
}
