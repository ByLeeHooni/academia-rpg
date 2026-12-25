import {framePhoto} from "./trial-portrait.js";
import {Preparation,sections} from "./trial-preparation.js?v=gallery1";
import React, { useEffect, useState, useRef } from "react";
const h = React.createElement;
export function Archive({kind,clues,close,person,portrait,session,setPanel,message,setMessage}) {
  const [category,filter] = useState("");
  const [index,select] = useState(0);
  const list = clues.filter(c => !category || c.cat === category);
  const item = list[index];
  useEffect(() => {
    function key(e) {
      if (e.target.matches("select,textarea,input")) return;
      if (["ArrowUp","ArrowDown"].includes(e.key)) {
        e.preventDefault();
        select(i => Math.max(0,Math.min(list.length-1,i+(e.key==="ArrowUp"?-1:1))));
      }
    }
    window.addEventListener("keydown",key);
    return () => window.removeEventListener("keydown",key);
  },[list.length]);
  const active = useRef(null);
  useEffect(()=>{ active.current?.scrollIntoView({block:"nearest"}); },[index]);
  return h("section",{className:"court-screen archive"},
    h("header",null,h("button",{onClick:close,"aria-label":"Fechar arquivo"},"×"),sections[kind],h("span",null," / Arquivo")),
    h("div",{className:"archive-body"},
      h("nav",null,h("select",{"aria-label":"Filtrar "+sections[kind],value:category,onChange:e=>{filter(e.target.value);select(0)}},
        h("option",{value:""},"Todas as categorias"),...[...new Set(clues.map(c=>c.cat).filter(Boolean))].map(c=>h("option",{key:c},c))),
        ...list.map((c,i)=>h("button",{key:i,ref:i===index?active:null,"aria-pressed":i===index,onClick:()=>select(i)},(i+1)+". "+c.name))),
      h("article",null,item ? h(React.Fragment,null,
        h("div",{className:"case-art"},h("b",null,String(index+1).padStart(2,"0")),h("svg",{viewBox:"0 0 100 100","aria-hidden":true},h("path",{fill:"#26171a",stroke:"#ffc564",strokeWidth:3,d:"M23 13H80V90H23Z"}),h("path",{fill:"#fff1ce",d:"M30 10H76L85 20V85H30Z"}),h("path",{stroke:"#30151c",strokeWidth:4,d:"M38 25H70M38 36H76M38 48H63M38 60H70"}),h("circle",{cx:69,cy:70,r:11,fill:"#a81520"}))),
        h("h2",null,item.name),h("small",null,[item.cat,item.type,item.cost,item.cd,item.loc,item.rel].filter(Boolean).join(" · ")),h("p",null,item.desc),item.eff&&h("p",null,item.eff)):kind==="clues"?"Nenhuma munição na ficha ativa.":kind==="talents"?"Nenhum talento na ficha ativa.":"Nenhum argumento na ficha ativa.",
        kind==="argument"&&h("div",{className:"argument-draft"},
          h("label",null,"Preparar argumento",h("textarea",{maxLength:500,value:message,onChange:e=>setMessage(e.target.value),placeholder:"Escreva um rascunho para o debate…"})),
          item?.desc&&h("button",{onClick:()=>setMessage(item.desc.slice(0,500))},"Usar texto da ficha"),
          h("button",{onClick:()=>setPanel(session.phase==="debate"?"chat":"")},session.phase==="debate"?"Abrir no chat":"Manter rascunho"))),
      h("div",{className:"case-witness"},person&&h("img",{src:portrait(person),alt:person.name}))),
    h("footer",null,"↑ ↓  Selecionar      Esc  Voltar"));
}

function Candidate({p,portrait}){
  return h("div",{className:"verdict-photo","data-dead":!!p.memorial},
    h("img",{src:portrait(p),alt:"",onLoad:framePhoto}),
    p.memorial && h("i",{"aria-hidden":true}));
}

export function VoteScreen({seats,portrait,counts,myVote,castVote,busy,session,close,clock,error,spectator,selectedCard}){
  const result=session.phase==="encerrado";
  const top=Math.max(0,...seats.map(p=>counts[p.id]||0));
  const winners=seats.filter(p=>counts[p.id]===top);
  const [choice,setChoice]=useState(null);
  const touch=useRef(null);
  useEffect(()=>setChoice(null),[session.phase]);
  const person=seats.find(p=>p.id===choice) || (result?winners[0]:seats.find(p=>p.id===myVote?.suspectId)) || seats[0];
  const index=seats.indexOf(person);
  const at=delta=>seats[(index+delta+seats.length)%seats.length];
  const step=delta=>{if(seats.length>1)setChoice(at(delta).id)};
  useEffect(()=>{
    const key=e=>{
      if(e.altKey||e.metaKey||e.ctrlKey)return;
      if(e.key==="ArrowLeft"||e.key==="ArrowRight"){
        e.preventDefault();step(e.key==="ArrowLeft"?-1:1);
      }
    };
    window.addEventListener("keydown",key);
    return ()=>window.removeEventListener("keydown",key);
  },[index,seats]);
  const viewing=spectator||!selectedCard;
  const voted=person && myVote?.suspectId===person.id;
  const title=result?"Veredito":viewing?"Acompanhando votação":"Escolha um suspeito";
  const summary=!top?"Sem votos":winners.includes(person)?winners.length>1?"Empate":"Mais votado":"Resultado";
  return h("section",{className:"verdict","aria-label":title},
    h("header",null,h("button",{onClick:close,"aria-label":"Fechar votação"},"×"),
      h("h2",null,title),h("div",null,clock)),
    !person?h("p",null,"Nenhuma ficha na roda."):h(React.Fragment,null,
      h("div",{className:"verdict-track",
        onTouchStart:e=>{touch.current=e.touches[0].clientX},
        onTouchEnd:e=>{
          const dx=e.changedTouches[0].clientX-touch.current;
          if(touch.current!==null && Math.abs(dx)>48)step(dx<0?1:-1);
          touch.current=null;
        }},
        seats.length>1 && [-1,1].map(d=>h("button",{key:d,className:"verdict-side",onClick:()=>step(d),
          "aria-label":d<0?"Suspeito anterior":"Próximo suspeito"},
          h(Candidate,{p:at(d),portrait}),h("span",null,d<0?"‹":"›"))),
        h("article",{key:person.id},
          h(Candidate,{p:person,portrait}),
          h("div",{className:"verdict-target","aria-hidden":true},h("i"),h("i"),h("i"),h("i")),
          h("div",{className:"verdict-name","aria-live":"polite"},
            h("small",null,String(index+1).padStart(2,"0")+" / "+String(seats.length).padStart(2,"0")+(person.memorial?"  •  Falecido":"")),
            h("strong",null,person.name||person.player)))),
      h("nav",{"aria-label":"Suspeitos"},...seats.map(p=>
        h("button",{key:p.id,title:p.name,"aria-label":p.name,"aria-pressed":person===p,onClick:()=>setChoice(p.id)},
          h(Candidate,{p,portrait}),result?h("b",null,counts[p.id]||0):myVote?.suspectId===p.id && h("b",null,"✓")))),
      h("footer",null,
        error && h("small",{role:"alert"},error),
        result?h("strong",null,summary+"  ·  "+(counts[person.id]||0)+(counts[person.id]===1?" voto":" votos")):
        viewing?h("strong",null,"Modo espectador"):
        h("button",{disabled:busy||voted,onClick:()=>castVote(person.id)},voted?"✓ Voto registrado":myVote?"Alterar voto":"Confirmar voto"))));
}

export function Chat({spectator,seats,session,send,message,setMessage,busy,close}){
  const end=useRef(null);
  useEffect(()=>{ end.current?.scrollIntoView({block:"nearest"}); },[session.messages.length]);
  return h("div",{className:"court-chat"},
    h("button",{onClick:close,"aria-label":"Fechar conversa"},"×"),
    h("div",null,...session.messages.slice(-60).map((m,i)=>h("p",{key:i},
      h("b",null,(seats.find(p=>m.characterId?p.id===m.characterId:p.ownerUid===m.uid)?.name||"Participante")+" › "),m.text)),
      h("span",{ref:end})),
    !spectator && h("form",{onSubmit:send},h("input",{autoFocus:true,value:message,onChange:e=>setMessage(e.target.value),maxLength:500,placeholder:"Escreva um argumento…"}),h("button",{disabled:busy||!message.trim()},"Enviar")));
}

export function Clock({court,session}){
  const {stage,duel}=court;
  const [now,tick]=useState(Date.now);
  useEffect(()=>{
    const t=setInterval(()=>tick(Date.now()),50);
    return ()=>clearInterval(t);
  },[]);
  const start=duel?stage.at.toMillis():stage?.start?.toMillis();
  const limit=duel?90:stage?.duration;
  const ms=start?Math.min(limit*1000,Math.max(0,start+limit*1000+(duel?0:stage.introMs||0)-now)):Math.max(0,now-(session?.updatedAt||now));
  const digits=[Math.floor(ms/60000),Math.floor(ms/1000)%60,Math.floor(ms/10)%100].map(n=>String(n).padStart(2,"0")).join(":");
  if(!start||!limit)return null;
  return h("time",{className:ms<=10000?"urgent":""},ms<=10000?"⚠ ":"",digits);
}

export function Stage({panel,duelView,court,session,seats,portrait,isMaster,uid,busy,setPanel,clock,selectedCard,faces,backUrl}){
  const {stage,duel,count,choice,participate}=court;
  const actor=seats.find(p=>p.id===stage?.actor), target=seats.find(p=>p.id===stage?.target);
  const [all,showAll]=useState(false);
  const [now,tick]=useState(Date.now);
  useEffect(()=>{if(!stage)return;const timer=setInterval(()=>tick(Date.now()),250);return ()=>clearInterval(timer)},[stage]);
  const at=stage?.at?.toMillis()||stage?.start?.toMillis();
  const recent=at && Math.abs(now-at)<2100;
  const controls=h("div",{className:"stage-tools"},h("button",{onClick:()=>setPanel("chat")},"Chat"),h("a",{href:backUrl},"‹ Campanha"));
  if(session?.phase==="preparacao")return h(Preparation,{isMaster,uid,court,session,seats,selectedCard,busy,backUrl,setPanel,panel});
  if(duel){
    const left=count("left"),right=count("right"),done=now-at>=90000;
    const playing=[actor,target].some(p=>p && (p.ownerUid||p.id)===uid);
    const split=50+25*(left-right)/Math.max(1,left+right);
    return h("section",{className:"court-screen versus"+(duelView?" live-split":""),style:{"--split":split+"%"}},
      ...[actor,target].map((p,i)=>h("article",{key:i,className:i?"blue":"red"},
        h("header",null,h("strong",null,i?right:left),p?.name||"Participante"),
        p&&!duelView&&h("img",{src:portrait(p),alt:p.name}))),
      h("div",{className:"seam"}),h("div",{className:"duel-time"},clock,
        done&&h("b",null,left===right?"Empate":(left>right?actor:target)?.name),
        isMaster&&h("button",{disabled:busy,onClick:court.finish},"Finalizar")),
      controls,
      court.spectator?null:playing?h("footer",null,React.cloneElement(faces,{favoritesOnly:!all}),h("button",{onClick:()=>showAll(!all)},all?"Favoritas":"Todas as expressões")):
        h("footer",null,...["left","right"].map((side,i)=>h("button",{key:side,disabled:done||busy,"aria-pressed":choice===side,onClick:()=>participate(side)},choice===side?"Apoiado ✓":"Apoiar "+([actor,target][i]?.name||"")))),
      recent && h("div",{className:"impact",key:at},"Objeção!"));
  }
  if(!recent || (session.phase==="debate" && stage.kind==="phase" && session.debateOpenedAt))return null;
  return h("div",{className:"impact",key:at},stage.kind==="agree"?"Concordo!":stage.kind==="resume"?"Debate retomado":session.phase==="debate"?"Tribunal aberto!":session.phase==="votacao"?"Hora do voto":"Veredito",
    actor&&h("small",null,actor.name+"  ›  "+(target?.name||"")));
}

export function Wheel({session,interrupt,court,setPanel,person,propose,busy}){
  const [index,pick]=useState(0);
  const debate=session?.phase==="debate";
  const items=debate?[["Debate",()=>setPanel("chat")],["Pedir votação",propose],["Concordar",()=>court.react("agree",person?.id),3],["Desafiar",()=>court.react("duel",person?.id),6],["Interromper",interrupt]]:
    [[session?.phase==="encerrado"?"Resultado":"Votar",()=>setPanel("vote")],["Munições",()=>setPanel("clues")],["Talentos",()=>setPanel("talents")]];
  const shift=d=>pick(n=>n+d);
  const lastScroll=useRef(-Infinity);
  return h("nav",{className:"hud-actions","aria-label":"Ações do tribunal",
    onKeyDown:e=>{
      if(!["ArrowUp","ArrowDown"].includes(e.key))return;
      e.preventDefault();shift(e.key==="ArrowUp"?-1:1);
    },
    onWheel:e=>{
      e.stopPropagation();
      if(!e.deltaY || e.timeStamp-lastScroll.current<130)return;
      lastScroll.current=e.timeStamp;shift(Math.sign(e.deltaY));
    }},
    h("div",{className:"hud-dial",style:{"--turn":index*60+"deg"},"aria-hidden":true},h("i")),
    ...[-1,0,1].map(d=>{
      const [name,act,cost]=items[(index%items.length+d+items.length)%items.length];
      return h("button",{key:d,className:d?"":"hud-primary",disabled:!d&&busy,onClick:d?()=>shift(d):act,
        title:d?"Selecionar "+name:cost?"Gastar "+cost+" de Concentração em "+(person?.name||""):""},
        d?name:h("span",{key:index},name,cost&&h("small",null,"−"+cost+" Concentração")));
    }));
}
