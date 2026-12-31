import {playerSprite} from "./test-sprites.js";
import {useCourtAudio,VoicePanel,icon} from "./voice-audio.js?v=clash1";
import { VoiceControls } from "./trial-voice.js?v=clash1";
import {OpeningTitle} from "./trial-opening.js?v=motion4";
import React, { useEffect, useState } from "react";

const h = React.createElement;

import {Stage,Wheel,Archive,VoteScreen,Chat} from "./trial-scenes.js?v=side1";
import {MasterMenu,SettingsButton,sections} from "./trial-preparation.js?v=face2";
import {portraitCrop} from "./trial-portrait.js?v=aligned1";

function InterruptCut({display,activeVoice,voiceTurn,presence,interruptPortrait}){
  const [cut,setCut]=useState(null);
  const stamp=presence[activeVoice]?.interruptAt?.toMillis?.();
  const seen=React.useRef(0);
  useEffect(()=>{
    if(!activeVoice || !stamp || stamp!==voiceTurn || stamp<=seen.current)return;
    seen.current=stamp;
    const age=Math.max(0,Date.now()-stamp);
    if(age>=4600)return;
    setCut({id:activeVoice,stamp,age});
  },[activeVoice,voiceTurn,stamp]);
  useEffect(()=>{
    if(!cut)return;
    const timer=setTimeout(()=>setCut(null),4600-cut.age);
    return ()=>clearTimeout(timer);
  },[cut]);
  if(!cut)return null;
  return h("div",{className:"interrupt-cut",key:cut.stamp,role:"status",style:{"--lag":-cut.age+"ms"}},
    !display?.reduced && h("div",{className:"interrupt-impact","aria-hidden":true}),
    h("div",{className:"interrupt-band"},
      h("div",{className:"interrupt-portrait"},h("img",{alt:"",src:interruptPortrait(cut.id),onLoad:e=>{
        const img=e.currentTarget,{x,y,w,h}=portraitCrop(img);
        if(w>0&&h>0)Object.assign(img.style,{width:100/w+"%",height:100/h+"%",left:-100*x/w+"%",top:-100*y/h+"%"});
      }})),
      h("img",{className:"interrupt-letters",src:"assets/duel/counter.svg?v=burst4",alt:"Counter! Interrupção"})),
    !display?.reduced && h(Shatter));
}

// A shared, deterministic fracture pattern keeps every viewer on the same shot.
function Shatter(){
  const pieces=React.useMemo(()=>{
    const result=[];
    const vertex=(i,r)=>{
      const a=(i+.3*Math.sin(i*2.513274))*Math.PI/10+r*.003;
      const d=r*(1+.29*Math.cos(i*3.769911+r));
      return [50+Math.cos(a)*d,50+Math.sin(a)*d];
    };
    for(let i=0;i<20;i++){
      const j=(i+1)%20;
      const a=vertex(i,17),b=vertex(j,17),c=vertex(i,43),d=vertex(j,43),e=vertex(i,108),f=vertex(j,108);
      for(const tri of [[[50,50],a,b],[a,c,b],[b,c,d],[c,e,d],[d,e,f]]){
        const n=result.length;
        const x=tri.reduce((s,p)=>s+p[0],0)/3,y=tri.reduce((s,p)=>s+p[1],0)/3;
        const speed=28/Math.hypot(x-50,y-50)+.22*(n%7);
        result.push(h("polygon",{key:n,points:tri.join(" "),style:{
          transformOrigin:x+"% "+y+"%","--dx":(x-50)*speed+"%","--dy":(y-50)*speed+"%",
          "--spin":(n%2?1:-1)*(45+n%11*23)+"deg","--glint":n%5===0 ? .92 : .04+(n%4)*.045
        }}));
      }
    }
    return result;
  },[]);
  return h("div",{className:"interrupt-finale","aria-hidden":true},
    h("img",{src:"assets/duel/break.svg",alt:""}),
    h("svg",{viewBox:"0 0 100 100",preserveAspectRatio:"none"},pieces));
}

function Affirmations({court,seats,portrait,session}){
  const [now,tick]=useState(Date.now);
  const events=court.confirmations?.events||[];
  const since=session.debateOpenedAt?.toMillis?.()||0;
  const active=events.filter(e=>e.at>=since && e.at+4500>now);
  useEffect(()=>{
    if(!active.length)return;
    const id=setTimeout(()=>tick(Date.now()),Math.max(1,active[0].at+4500-Date.now()));
    return ()=>clearTimeout(id);
  },[active[0]?.at,now]);
  return h("div",{className:"affirm-feed",role:"status","aria-live":"polite"},
    ...active.slice(-4).map(e=>{
      const actor=seats.find(p=>p.id===e.actor),target=seats.find(p=>p.id===e.target);
      if(!actor||!target)return null;
      return h("article",{key:e.actor+"-"+e.at},
        h("img",{src:actor.avatar||portrait(actor),alt:""}),
        h("div",null,h("strong",null,"✓  "+actor.name+" confirmou"),
          h("small",null,target.name+(e.gain?"  ·  +1 Concentração":"  ·  Concentração cheia"))));
    }));
}
function NpcPanel({close,session,testsEnabled,judgeUpdate,extras,seats,uid,portrait,judgeArt,npcId,controlNpc}){
  const [saving,setSaving]=useState(false);
  async function toggleTests(){
    setSaving(true);
    try{
      await judgeUpdate({testsEnabled:!testsEnabled,testSpeaker:null,testPulse:null,testReaction:null,testReactionAt:null});
    }finally{setSaving(false)}
  }
  const ballot=["votacao","encerrado"].includes(session.phase);
  const mine=seats.filter(p=>p.ownerUid===uid);
  return h("aside",{className:"hud-sheet npc-panel","aria-label":"Controle de NPCs"},
    h("button",{className:"hud-close",onClick:close,"aria-label":"Fechar"},"×"),
    h("h2",null,"Controle de NPCs"),
    h("p",null,"Escolha quem vai falar. Use o botão de fala para levar a câmera até a bancada."),
    h("button",{type:"button",className:"test-switch",role:"switch","aria-checked":testsEnabled,
      "aria-label":"Bonecos de teste",disabled:saving||ballot,onClick:toggleTests},
      h("span",null,"Bonecos de teste",h("small",null,testsEnabled
        ? extras.length ? extras.length+" na roda · visíveis para todos" : "Todas as bancadas estão ocupadas"
        : "Somente fichas da campanha")),h("i",{"aria-hidden":true})),
    ballot && h("small",null,"As bancadas ficam fixas durante a votação e o resultado."),
    h("div",{className:"npc-list"},
      h("button",{"aria-pressed":!npcId,onClick:()=>controlNpc("")},
        h("img",{src:judgeArt,alt:""}),h("span",null,"Monokuma",h("small",null,"Voz do mestre · Trono"))),
      ...mine.map(p=>h("button",{key:p.id,"aria-pressed":p.id===npcId,disabled:p.memorial,onClick:()=>controlNpc(p.id)},
        h("img",{src:portrait(p),alt:""}),h("span",null,p.name||"Sem nome",
          h("small",null,p.memorial?"Falecido · Espectador":"Bancada "+(seats.indexOf(p)+1)+" · NPC"))))),
    extras.length>0 && h("section",null,
      h("h3",null,"Bancadas de teste"),
      h("p",null,"Escolha uma bancada livre. Os bonecos podem receber votos. Eles não votam nem entram na fila."),
      h("div",{className:"test-list"},...extras.map(p=>h("button",{key:p.id,title:p.name,
        "aria-pressed":npcId===p.id,onClick:()=>controlNpc(p.id)},
        h("img",{alt:"",src:playerSprite(null,p.trialProfile.expression)}),p.name.slice(-2))))));
}
function JudgePanel({poseLocked,packs,judgeArt,judgePose,judgeFrames,judgeUpdate,session,labels,close}){
  return h("aside",{className:"hud-sheet judge-panel"},
    h("button",{className:"hud-close",onClick:close,"aria-label":"Fechar"},"×"),
    h("h2",null,"Monokuma"),
    h("label",null,"Pacote do trono",
      h("select",{disabled:poseLocked,value:session.judgePack||"",onChange:e=>judgeUpdate({judgePack:e.target.value,judgeExpression:"idle"})},
        h("option",{value:""},"PNG original"),
        ...packs.map(p=>h("option",{key:p.id,value:p.id},p.name)))),
    h("img",{className:"judge-preview",src:judgeArt,alt:"No trono"}),
    h("p",null,session.judgePack?"Em Parado, a pose Falando é automática quando disponível.":"Adicione expressões na Biblioteca de sprites e selecione o pacote aqui."),
    h("div",{className:"judge-poses"},...Object.keys(labels).filter(k=>k==="idle"||judgeFrames[k]).map(k=>
      h("button",{key:k,disabled:poseLocked,"aria-pressed":judgePose===k,onClick:()=>judgeUpdate({judgeExpression:k})},
        h("img",{src:judgeFrames[k]||"assets/monokuma-seated.png",alt:""}),labels[k]))),
    h("p",null,"Na sua vez, segure Espaço para falar e focar o trono."));
}
function Expressions({ poseLocked,selectedCard, expressions, labels, myExpression, changeExpression, sprites, favoritesOnly }) {
  const id=selectedCard?.id;
  const storageKey="trial-favorites-"+id;
  const [stars,star]=useState(()=>JSON.parse(localStorage.getItem(storageKey)||"[]"));
  const toggle=k=>{
    const next=stars.includes(k)?stars.filter(x=>x!==k):[...stars,k];
    star(next);localStorage.setItem(storageKey,JSON.stringify(next));
  };
  const keys = expressions.filter(k => selectedCard && (!favoritesOnly || !stars.length || stars.includes(k)));
  return h("div", { className: "hud-faces" },
    ...keys.map(k => h("div",{className:"face-slot",key:k}, h("button", { title:labels[k], disabled:poseLocked, "aria-pressed":myExpression === k, onClick:() => changeExpression(k) },
      h("img", { src:playerSprite(sprites,k), alt:labels[k], "data-test-sprite":!sprites?.[k] })),h("button",{className:"star",title:"Favoritar "+labels[k],"aria-pressed":stars.includes(k),onClick:()=>toggle(k)},stars.includes(k)?"★":"☆"))));
}

function DisplayPanel({display,close,voice,audio,session,canSpeak}){
  const [tab,pick]=useState(voice?"voice":"video");
  const drawer=React.useRef(null);
  useEffect(()=>{
    const prev=document.activeElement?.matches(':focus-visible')?document.activeElement:null;
    drawer.current.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
    return ()=>prev?.focus?.({preventScroll:true});
  },[]);
  const tabs=[["video","Imagem"],["voice","Voz"]];
  if(audio.isMaster)tabs.push(["effects","Efeitos"]);
  const trap=e=>{
    if(e.key!=="Tab")return;
    const items=[...drawer.current.querySelectorAll("button:enabled,input:enabled,select:enabled")];
    if(e.target===(e.shiftKey?items[0]:items.at(-1))){
      e.preventDefault();(e.shiftKey?items.at(-1):items[0])?.focus();
    }
  };
  return h("aside",{ref:drawer,role:"dialog","aria-modal":true,onKeyDown:trap,className:"hud-sheet display-panel sound-settings","aria-label":"Configurações"},
    h("header",null,icon("settings"),h("h2",null,"Configurações"),
      h("button",{className:"hud-close",onClick:close,"aria-label":"Fechar ajustes"},icon("close"))),
    h("div",{className:"audio-tabs",role:"group","aria-label":"Seção"},...tabs.map(([id,label])=>
      h("button",{key:id,"aria-pressed":tab===id,onClick:()=>pick(id)},icon(id),label))),
    h(SoundLevel),
    tab==="video"?h("div",{className:"mix-body video-body"},h(DisplayOptions,{display})):
      h(VoicePanel,{audio,session,canSpeak,effects:tab==="effects"}));
}
function SoundLevel(){
  const sound=window.DsrfSound;
  const volume=React.useSyncExternalStore(sound.subscribe,sound.volume);
  return h("label",{className:"sfx-level"},"Efeitos sonoros",
    h("input",{type:"range",min:0,max:100,value:volume,"aria-label":"Efeitos sonoros",
      onChange:e=>sound.set(e.target.value)}),
    h("span",null,volume?volume+"%":"Mudo"));
}
function DisplayOptions({display}){
  return h(React.Fragment,null,
    h("p",null,display.saved?"Preferências deste navegador":"Ajustes temporários desta sessão"),
    h("div",{className:"hud-options"},
      h("button",{"aria-pressed":!display.light,onClick:()=>display.change({light:false})},"Qualidade",
        h("small",null,"Full HD · MSAA até 4× · reflexos no piso")),
      h("button",{"aria-pressed":display.light,onClick:()=>display.change({light:true})},"Leve",
        h("small",null,"Resolução reduzida · sem brilho ou reflexos dinâmicos"))),
    h("section",{className:"motion-preference"},
      h("h3",{id:"motion-title"},"Reduzir movimento"),
      h("div",{className:"motion-options",role:"group","aria-labelledby":"motion-title","aria-describedby":"motion-summary"},
        ...[false,true].map(reduced=>h("button",{type:"button",key:String(reduced),
          "aria-pressed":display.reduced===reduced,onClick:()=>display.change({reduced})},
          reduced?"Ativado":"Desativado"))),
      h("p",{id:"motion-summary",role:"status"},display.reduced
        ?"A abertura será pulada e os movimentos da câmera e dos personagens serão reduzidos para você."
        :"Você verá a abertura e todas as animações da câmera e dos personagens.")));

}

function NoticeLog({notices,seen,setSeen,clearNotices,placement=""}){
  const [open,setOpen]=useState(false);
  const root=React.useRef(null), trigger=React.useRef(null);
  const newest=notices[0]?.id||0;
  const unread=notices.filter(row=>row.id>seen).length;
  useEffect(()=>{if(open)setSeen(newest)},[open,newest,setSeen]);
  useEffect(()=>{
    if(!open)return;
    const outside=e=>{if(!root.current?.contains(e.target))setOpen(false)};
    const escape=e=>{if(e.key==="Escape"){setOpen(false);trigger.current?.focus()}};
    document.addEventListener("pointerdown",outside);
    document.addEventListener("focusin",outside);
    document.addEventListener("keydown",escape);
    return ()=>{
      document.removeEventListener("pointerdown",outside);
      document.removeEventListener("focusin",outside);
      document.removeEventListener("keydown",escape);
    };
  },[open]);
  return h("div",{ref:root,className:"trial-log "+placement},
    h("button",{ref:trigger,className:"log-toggle",title:"Avisos do tribunal","aria-label":"Avisos do tribunal"+(unread?", "+unread+" pendentes":""),"aria-expanded":open,onClick:()=>setOpen(!open)},
      h("svg",{viewBox:"0 0 24 24",width:18,height:18,fill:"none",stroke:"currentColor",strokeWidth:2,"aria-hidden":true},
        h("path",{d:"M3 4h18v16H3z M6 9l3 3-3 3 M12 15h6"})),
      !!unread && h("b",null,unread)),
    h("span",{className:"log-reader",role:"status"},unread?notices[0].text+" ×"+notices[0].count:""),
    open && h("section",{"aria-label":"Histórico de avisos"},
      h("header",null,"Avisos do tribunal",h("button",{"aria-label":"Fechar avisos",onClick:()=>{setOpen(false);trigger.current.focus()}},"×")),
      notices.length?h("ol",{tabIndex:0},notices.map(row=>h("li",{key:row.id},
        h("time",null,new Date(row.time).toLocaleTimeString("pt-BR")),row.count>1 && h("em",null,"×"+row.count),
        h("p",null,row.text)))):h("p",null,"Nenhum aviso nesta sessão."),
      notices.length>0 && h("button",{className:"log-clear",onClick:()=>{clearNotices();trigger.current.focus()}},"Limpar histórico")));
}

export function TrialHUD(props) {
  const { seats, focus, presence, session, phase, backUrl, selectedCard, panel, setPanel, isMaster,
    watchId, setWatchId, closeUp, setCloseUp, autoRotate, setAutoRotate, wireframe, setWireframe, reset } = props;
  const audio=useCourtAudio(props);
  const messages=(session?.messages||[]).filter(m=>!m.duel);
  const [read,setRead]=useState(messages.length);
  const unread=messages.slice(read).filter(m=>m.uid!==props.uid).length;
  useEffect(()=>{
    if(panel==="chat" || read>messages.length)setRead(messages.length);
  },[panel,messages.length,read]);
  const person = props.focusedDummy || seats[focus], profile = props.focusedDummy?.trialProfile || presence[person?.id];
  const stat = selectedCard?.character?.stamina;
  const extra=selectedCard?.extra||{};
  const archive=Object.hasOwn(sections,panel);
  const inArchive=React.useRef(false);
  useEffect(()=>{
    const preparing=session?.phase==="preparacao";
    if(preparing && archive!==inArchive.current)window.DsrfSound.play(archive?"001":"004");
    inArchive.current=preparing && archive;
  },[archive,session?.phase]);
  const clues=panel==="talents"?extra.powers||[]:panel==="argument"?extra.trial||[]:extra.rit||[];
  const button = (label, action, cls = "") => h("button", { className:cls, onClick:action }, label);
  const choose = id => { setWatchId(id); setCloseUp(true); };
  const close=()=>setPanel("");
  const [fullscreen,setFullscreen]=useState(!!document.fullscreenElement);
  useEffect(()=>{
    const sync=()=>setFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange",sync);
    return ()=>document.removeEventListener("fullscreenchange",sync);
  },[]);
  const toggleScreen=()=> (document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>{});
  const graphics=h("button",{className:"display-button"+(session?.phase==="preparacao"?" display-lobby":""),title:"Imagem e voz","aria-label":"Imagem e voz",onClick:()=>setPanel("display")},
    h("svg",{viewBox:"0 0 24 24",width:18,height:18,fill:"none",stroke:"currentColor",strokeWidth:2,"aria-hidden":true},
      h("rect",{x:2,y:3,width:20,height:14,rx:2}),h("path",{d:"M12 17v4M7 21h10"})));
  const puppet=props.court.duel?null:props.dummy;
  const faces=(!props.spectator || puppet) && h(Expressions,{...props,
    ...(puppet?{selectedCard:puppet,sprites:{},myExpression:puppet.trialProfile.expression}:{}),
    key:puppet?.id||selectedCard?.id||"none"});
  useEffect(()=>{
    const key=e=>{
      if(isMaster && !props.opening && e.code==="KeyM" && !e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey &&
        !e.target.matches("input,textarea,select,[contenteditable]") && (!panel || panel==="settings")){
        e.preventDefault();setPanel(panel?"":"settings");return;
      }
      if(props.opening || panel || e.target.matches("input,textarea,select,button") || e.ctrlKey || e.altKey || e.metaKey)return;
      if(e.key==="Enter" && session?.phase==="debate"){e.preventDefault();const field=props.court.duel && document.querySelector(".clash-dock input");if(field)field.focus();else setPanel("chat")}
      if(e.key.toLowerCase()==="e" && !props.court.duel)setPanel("clues");
    };
    window.addEventListener("keydown",key);
    return ()=>window.removeEventListener("keydown",key);
  },[panel,session?.phase,props.court.duel,props.opening,puppet?.id,isMaster]);
  if(props.opening && !props.display?.reduced)return h(OpeningTitle,{opening:props.opening,key:props.opening.start});
  return h(React.Fragment, null,
    session?.phase==="debate" && !props.court.duel && (!props.spectator || puppet) && (selectedCard||isMaster) && h(VoiceControls,{audio,allowed:props.canTransmit,settings:()=>setPanel("voice"),key:puppet?.id||(props.npcId?"npc-":"host-")+(selectedCard?.id||"judge"),line:selectedCard&&!puppet?props.line:null,publish:props.publishVoice,locked:!!panel}),
    !props.court.duel && session?.phase!=="preparacao" && panel!=="vote" && !archive && h(React.Fragment,null,
    h("div", { className:"hud-name","data-focus":person?.id,"data-expression":profile?.expression,"data-judge":!!props.judgeActive,"data-pose":props.judgePose },
      h("a", { href:backUrl }, "‹ Campanha  /  " + phase),
      h("strong", null, props.judgeActive?"Monokuma":profile?.name || person?.name || person?.player || "Tribunal"),
      h("small", null, props.judgeActive?"Mestre · Falando":[props.activeVoice && props.activeVoice===person?.id && "● Falando", profile?.ultimate || person?.talent].filter(Boolean).join(" · ")),
      h("div", { className:"hud-seats" }, ...props.ring.map((p,i) => h("button", { key:p.id, "data-test":props.extras.includes(p), "data-memorial":!!p.memorial,title:p.name || p.player, "aria-label":p.name || p.player || "Lugar " + (i+1), "aria-pressed":!props.judgeActive && p === person, onClick:() => choose(p.id) }))),
      watchId && button("Seguir fala", () => setWatchId(""))),
    h("div", { className:"hud-status" },
      stat?.max > 0 && h(React.Fragment, null, h("b", null, (stat.name || "Concentração") + "  " + stat.value + "/" + stat.max),
        h("meter", { min:0, max:stat.max, value:stat.value, "aria-label":stat.name || "Concentração" })),
      h("div",{className:"court-tools"},isMaster && h("button",{className:"npc-switch",title:"Controle de NPCs",onClick:()=>setPanel("npcs")},puppet?.name || (props.npcId?"NPC · "+selectedCard?.character.name:"NPCs")),
      !panel && session?.phase==="debate" && h("button",{className:"chat-open",onClick:()=>setPanel("chat"),title:"Chat do tribunal · Enter","aria-label":"Chat do tribunal"+(unread?", "+unread+" novas mensagens":"")},
        h("svg",{viewBox:"0 0 24 24",width:18,height:18,fill:"none",stroke:"currentColor",strokeWidth:2,"aria-hidden":true},
          h("path",{d:"M3 4h18v13H10l-5 4v-4H3z M7 9h10 M7 13h6"})),
        unread>0 && h("span",null,unread>99?"99+":unread)),
      !panel && h(NoticeLog,props),graphics,document.fullscreenEnabled && h("button",{title:fullscreen?"Sair de tela cheia":"Tela cheia",onClick:toggleScreen,"aria-label":"Tela cheia","aria-pressed":fullscreen},fullscreen?"↙":"⛶"))),
    h("div",{className:"court-tabs"},...Object.entries(sections).map(([id,label])=>h("button",{key:id,"data-section":id,onClick:()=>setPanel(id)},h("span",null,label)))),
    props.spectator ? h("button",{className:"watch-trial",onClick:()=>setPanel(session.phase==="debate"?"chat":"vote")},
      "Espectador · "+(session.phase==="debate"?"Ver conversa":session.phase==="encerrado"?"Resultado":"Ver votação")) :
      session?.phase==="debate" && !puppet && !props.focusedDummy && h(Wheel,{...props,person,key:session.phase}),
    faces),
    session?.phase==="debate" && h(Affirmations,props),
    session?.phase==="debate" && !props.court.duel && h(InterruptCut,props),
    session && h(Stage,{...props,faces,unread,audio}),
    session?.phase==="preparacao" && !panel && graphics,
    ["display","voice"].includes(panel) && h(DisplayPanel,{display:props.display,close,voice:panel==="voice",audio,session,canSpeak:!props.spectator||puppet}),
    !panel && !props.spectator && ["votacao","encerrado"].includes(session?.phase) &&
      h("button",{className:"watch-trial",onClick:()=>setPanel("vote")},session.phase==="votacao"?"Abrir votação":"Ver resultado"),
    isMaster && !panel && h(SettingsButton,{open:()=>setPanel("settings")}),
    panel==="chat" && h(Chat,{...props,close}),
    archive && h(Archive,{key:panel,kind:panel,clues,close,person,portrait:props.portrait,session,setPanel,message:props.message,setMessage:props.setMessage}),
    panel==="vote" && h(VoteScreen,{...props,seats:props.ring,close}),
    !panel && (session?.phase==="preparacao" || props.court.duel) && h(NoticeLog,{...props,placement:props.court.duel?"log-duel":"log-lobby"}),
    panel && !archive && !["vote","chat"].includes(panel) && button("", () => setPanel(""), "hud-shade"),
    isMaster && panel==="settings" && h(MasterMenu,{session,court:props.court,saveArt:props.saveArt,close,setPanel}),
    isMaster && panel==="npcs" && h(NpcPanel,{...props,close}),
    isMaster && panel==="judge" && h(JudgePanel,{...props,close}),
    isMaster && panel==="camera" && h("aside", {className:"hud-sheet"},
      button("×", close, "hud-close"),h("h2",null,"Câmera"),
      h("div", {className:"hud-options"},
        button(closeUp?"Visão geral":"Primeiro plano",()=>{setCloseUp(!closeUp);close()}),button(autoRotate ? "Parar rotação" : "Girar automaticamente", () => { setCloseUp(false); setAutoRotate(!autoRotate); setPanel(""); }),
        document.fullscreenEnabled && button(fullscreen?"Sair de tela cheia":"Tela cheia",toggleScreen),
        button(wireframe ? "Mostrar texturas" : "Mostrar wireframe", () => setWireframe(!wireframe)),
        button("Seguir fala", () => { setWatchId(""); setCloseUp(true); setPanel(""); }))));
}
