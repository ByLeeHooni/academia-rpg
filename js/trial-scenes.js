import {Preparation,sections} from "./trial-preparation.js?v=untimed3";
import React, { useEffect, useState, useRef } from "react";
const h = React.createElement;
export function Archive({kind,clues,close,person,portrait,session,setPanel,message,setMessage}) {
  const [category,filter] = useState("");
  const [index,select] = useState(0);
  const list = clues.filter(c => !category || c.cat === category);
  const item = list[index];
  const inspect=()=>{if(session.phase==="preparacao")window.DsrfSound.play("005","item")};
  useEffect(() => {
    function key(e) {
      if (e.target.matches("select,textarea,input")) return;
      if (["ArrowUp","ArrowDown"].includes(e.key)) {
        e.preventDefault();
        const next=Math.max(0,Math.min(list.length-1,index+(e.key==="ArrowUp"?-1:1)));
        if(next!==index){inspect();select(next)}
      }
    }
    window.addEventListener("keydown",key);
    return () => window.removeEventListener("keydown",key);
  },[list.length,index,session.phase]);
  const active = useRef(null);
  useEffect(()=>{ active.current?.scrollIntoView({block:"nearest"}); },[index]);
  return h("section",{className:"court-screen archive"},
    h("header",null,h("button",{onClick:close,"aria-label":"Fechar arquivo"},"×"),sections[kind],h("span",null," / Arquivo")),
    h("div",{className:"archive-body"},
      h("nav",null,h("select",{"aria-label":"Filtrar "+sections[kind],value:category,onChange:e=>{inspect();filter(e.target.value);select(0)}},
        h("option",{value:""},"Todas as categorias"),...[...new Set(clues.map(c=>c.cat).filter(Boolean))].map(c=>h("option",{key:c},c))),
        ...list.map((c,i)=>h("button",{key:i,ref:i===index?active:null,"aria-pressed":i===index,onClick:()=>{inspect();select(i)}},(i+1)+". "+c.name))),
      h("article",null,item ? h(React.Fragment,null,
        h("div",{className:"case-art"},h("b",null,String(index+1).padStart(2,"0")),h("svg",{viewBox:"0 0 100 100","aria-hidden":true},h("path",{fill:"#26171a",stroke:"#ffc564",strokeWidth:3,d:"M23 13H80V90H23Z"}),h("path",{fill:"#fff1ce",d:"M30 10H76L85 20V85H30Z"}),h("path",{stroke:"#30151c",strokeWidth:4,d:"M38 25H70M38 36H76M38 48H63M38 60H70"}),h("circle",{cx:69,cy:70,r:11,fill:"#a81520"}))),
        h("h2",null,item.name),h("small",null,[item.cat,item.type,item.cost,item.cd,item.loc,item.rel].filter(Boolean).join(" · ")),h("p",null,item.desc),item.eff&&h("p",null,item.eff)):kind==="clues"?"Nenhuma munição na ficha ativa.":kind==="talents"?"Nenhum talento na ficha ativa.":"Nenhum argumento na ficha ativa.",
        kind==="argument"&&h("div",{className:"argument-draft"},
          h("label",null,"Preparar argumento",h("textarea",{maxLength:500,value:message,onChange:e=>setMessage(e.target.value),placeholder:"Escreva um rascunho para o debate…"})),
          item?.desc&&h("button",{onClick:()=>{inspect();setMessage(item.desc.slice(0,500))}},"Usar texto da ficha"),
          h("button",{onClick:()=>setPanel(session.phase==="debate"?"chat":"")},session.phase==="debate"?"Abrir no chat":"Manter rascunho"))),
      h("div",{className:"case-witness"},person&&h("img",{src:portrait(person),alt:person.name}))),
    h("footer",null,"↑ ↓  Selecionar      Esc  Voltar"));
}

export function VoteScreen({seats,candidate:person,setChoice,counts,myVote,castVote,busy,session,close,error,spectator,selectedCard}){
  const result=session.phase==="encerrado";
  const top=Math.max(0,...seats.map(p=>counts[p.id]||0));
  const winners=seats.filter(p=>counts[p.id]===top);
  const touch=useRef(null);
  const index=seats.indexOf(person);
  const at=delta=>seats[(index-delta+seats.length)%seats.length];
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
      h("h2",null,title)),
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
          h("span",null,d<0?"‹":"›"))),
        h("article",{key:person.id,"data-dead":!!person.memorial},
          h("div",{className:"verdict-target","aria-hidden":true},h("i"),h("i"),h("i"),h("i")),
          h("div",{className:"verdict-name","aria-live":"polite"},
            h("small",null,String(index+1).padStart(2,"0")+" / "+String(seats.length).padStart(2,"0")+(person.memorial?"  •  Falecido":"")),
            h("strong",null,person.name||person.player)))),
      h("footer",null,
        error && h("small",{role:"alert"},error),
        result?h("strong",null,summary+"  ·  "+(counts[person.id]||0)+(counts[person.id]===1?" voto":" votos")):
        viewing?h("strong",null,"Modo espectador"):
        h("button",{disabled:busy||voted,onClick:()=>castVote(person.id)},voted?"✓ Voto registrado":myVote?"Alterar voto":"Confirmar voto"))));
}

export function Chat({spectator,dummy,seats,session,send,message,setMessage,chatBusy,chatError,close,uid,selectedCard}){
  const rows=session.messages||[];
  const stream=useRef(null),follow=useRef(true),input=useRef(null);
  const [pending,setPending]=useState(0);
  const previous=useRef(rows.length);
  const writable=!spectator && !dummy && session.phase==="debate";
  const jump=()=>{
    const el=stream.current;
    el.scrollTop=el.scrollHeight;
    follow.current=true;
    setPending(0);
  };
  React.useLayoutEffect(()=>{
    if(follow.current || rows.at(-1)?.uid===uid)jump();
    else {const delta=Math.max(0,rows.length-previous.current);setPending(n=>n+delta)}
    previous.current=rows.length;
  },[rows.length]);
  const submit=e=>{
    e.preventDefault();
    if(writable && !chatBusy && message.trim())send(e);
    input.current?.focus();
  };
  return h("aside",{className:"court-chat","aria-label":"Chat do tribunal",onWheel:e=>e.stopPropagation()},
    h("header",null,h("div",null,h("small",null,session.title||"Debate"),h("h2",null,"Chat do tribunal")),
      h("button",{onClick:close,"aria-label":"Fechar chat",title:"Fechar · Esc"},"×")),
    h("div",{className:"chat-stream",role:"log","aria-label":"Mensagens",ref:stream,tabIndex:0,onScroll:e=>{
      const el=e.currentTarget;
      follow.current=el.scrollHeight-el.scrollTop-el.clientHeight<32;
      if(follow.current)setPending(0);
    }},
      !rows.length && h("div",{className:"chat-empty"},"Ainda não há mensagens nesta sala."),
      ...rows.map((m,i)=>{
        const actor=seats.find(p=>m.characterId?p.id===m.characterId:p.ownerUid===m.uid);
        const host=m.uid===session.ownerUid;
        const name=actor?.name||actor?.player||(host?"Mestre":"Participante");
        const mine=m.uid===uid;
        const date=new Date(m.createdAt);
        const prev=rows[i-1];
        const grouped=prev && prev.uid===m.uid && prev.characterId===m.characterId && Math.abs(m.createdAt-prev.createdAt)<60000;
        return h("article",{key:i,"data-mine":mine,"data-group":!!grouped},
          !grouped && h(React.Fragment,null,
            h("div",{className:"chat-avatar"},actor?.avatar?h("img",{src:actor.avatar,alt:"",loading:"lazy"}):name[0]),
            h("div",{className:"chat-author"},h("strong",null,name),
              host && actor && h("small",null,"Mestre"),
              mine && h("small",null,"Você"),
              h("time",{title:date.toLocaleString("pt-BR")},date.toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"})))),
          h("p",null,m.text));
      })),
    pending>0 && h("button",{className:"chat-jump",onClick:jump},"↓ Ver novas mensagens ("+pending+")"),
    writable?h("form",{onSubmit:submit},
      h("label",{htmlFor:"chat-text"},"Enviar como ",h("strong",null,selectedCard?.character?.name||"Mestre")),
      h("div",null,h("textarea",{id:"chat-text",ref:input,autoFocus:true,rows:2,value:message,maxLength:500,
        placeholder:"Escreva para a sala…",onChange:e=>setMessage(e.target.value),
        onKeyDown:e=>{if(e.key==="Enter" && !e.shiftKey && !e.nativeEvent.isComposing)submit(e)}}),
      h("button",{disabled:chatBusy||!message.trim(),"aria-label":"Enviar mensagem",title:"Enviar · Enter"},
        h("svg",{width:22,height:22,viewBox:"0 0 24 24",fill:"currentColor","aria-hidden":true},h("path",{d:"M2 2 23 12 2 22 5 13 16 12 5 11Z"})))),
      h("footer",null,h("span",{role:"status"},chatError || (chatBusy?"Aguarde 1 s":"Enter envia · Shift + Enter quebra a linha")),message.length+"/500")):
      h("div",{className:"chat-readonly"},dummy?"Volte à sua ficha para escrever.":"Somente leitura"));
}

export function Stage({unread,panel,duelView,court,session,seats,portrait,isMaster,uid,busy,setPanel,selectedCard,faces,backUrl}){
  const {stage,duel,count,choice,participate}=court;
  const actor=seats.find(p=>p.id===stage?.actor), target=seats.find(p=>p.id===stage?.target);
  const [all,showAll]=useState(false);
  const [now,tick]=useState(Date.now);
  useEffect(()=>{if(!stage)return;const timer=setInterval(()=>tick(Date.now()),250);return ()=>clearInterval(timer)},[stage]);
  const at=stage?.at?.toMillis()||stage?.start?.toMillis();
  const recent=at && Math.abs(now-at)<2100;
  const controls=h("div",{className:"stage-tools"},h("button",{onClick:()=>setPanel("chat")},unread?"Chat · "+unread:"Chat"),h("a",{href:backUrl},"‹ Campanha"));
  if(session?.phase==="preparacao")return h(Preparation,{isMaster,uid,court,session,seats,selectedCard,busy,backUrl,setPanel,panel});
  if(duel){
    const left=count("left"),right=count("right");
    const playing=[actor,target].some(p=>p && (p.ownerUid||p.id)===uid);
    const split=50+25*(left-right)/Math.max(1,left+right);
    return h("section",{className:"court-screen versus"+(duelView?" live-split":""),style:{"--split":split+"%"}},
      ...[actor,target].map((p,i)=>h("article",{key:i,className:i?"blue":"red"},
        h("header",null,h("strong",null,i?right:left),p?.name||"Participante"),
        p&&!duelView&&h("img",{src:portrait(p),alt:p.name}))),
      h("div",{className:"seam"}),isMaster&&h("div",{className:"duel-controls"},
        h("button",{disabled:busy,onClick:court.finish},"Finalizar")),
      controls,
      court.spectator?null:playing?h("footer",null,React.cloneElement(faces,{favoritesOnly:!all}),h("button",{onClick:()=>showAll(!all)},all?"Favoritas":"Todas as expressões")):
        h("footer",null,...["left","right"].map((side,i)=>h("button",{key:side,disabled:busy,"aria-pressed":choice===side,onClick:()=>participate(side)},choice===side?"Apoiado ✓":"Apoiar "+([actor,target][i]?.name||"")))),
      recent && h("div",{className:"impact",key:at},"Objeção!"));
  }
  if(!recent || (session.phase==="debate" && stage.kind==="phase" && session.debateOpenedAt))return null;
  return h("div",{className:"impact",key:at},stage.kind==="agree"?"Concordo!":stage.kind==="resume"?"Debate retomado":session.phase==="debate"?"Tribunal aberto!":session.phase==="votacao"?"Hora do voto":"Veredito",
    actor&&h("small",null,actor.name+"  ›  "+(target?.name||"")));
}

export function Wheel({interrupt,court,setPanel,person,busy,seats,uid,activeVoice,voiceTurn,selectedCard}){
  const [index,pick]=useState(0);
  const speaker=seats.find(p=>p.id===activeVoice && !p.memorial);
  const depleted=!(selectedCard?.character?.stamina?.value>=1);
  const items=[["Debate",()=>setPanel("chat")],["Afirmar",()=>court.affirm(speaker,voiceTurn),1],
    ["Desafiar",()=>court.react("duel",person?.id),6],["Interromper",interrupt]];
  const shift=d=>{window.DsrfSound.play("018","wheel");pick(n=>n+d)};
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
    h("div",{className:"hud-dial",style:{"--turn":index*60+"deg"},"aria-hidden":true},
      h("div",{className:"dial-frame"},
        h("i",{className:"dial-rotor"}), h("i",{className:"dial-glass"}),
        h("b"), h("i",{className:"dial-hub"}), h("i",{className:"dial-orbit"}), h("i",{className:"dial-lock",key:index}))),
    ...[-1,0,1].map(d=>{
      const [name,act,cost]=items[(index%items.length+d+items.length)%items.length];
      const affirm=name==="Afirmar";
      const hint=!speaker?"Aguarde uma fala":speaker.ownerUid===uid?"Sua fala":depleted?"Sem Concentração":"−1 · "+speaker.name;
      return h("button",{key:d,className:d?"":"hud-primary","data-affirm":affirm,disabled:!d&&(busy || (affirm && (!speaker || speaker.ownerUid===uid || depleted))),onClick:d?()=>shift(d):act,
        title:d?"Selecionar "+name:affirm?hint:cost?"Gastar "+cost+" de Concentração em "+(person?.name||""):""},
        d?name:h("span",{key:index},name,cost&&h("small",null,affirm?hint:"−"+cost+" Concentração")));
    }));
}
