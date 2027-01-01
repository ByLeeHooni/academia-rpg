/* Interface da campanha: avisos do Mestre, log agrupado e abas da campanha. */
function pendToasts(){let box=$("#toasts");if(!box){box=document.createElement("div");box.id="toasts";document.body.append(box)}
 box.querySelectorAll(".toast[data-pid]").forEach(el=>{if(!isM()||!S.pend.some(q=>q.id===el.dataset.pid))el.remove()});if(!isM())return;
 S.pend.slice().forEach(q=>{if(box.querySelector(`[data-pid="${q.id}"]`))return;const c=card(q.cid),f=card(q.fid),rs=f?(f.rewards||[]).filter(x=>+x.hearts===+q.lv):[];if(!c||!f||!rs.length||!campaignAccess(c)||c.camp!==f.camp||!(c.bonds||[]).some(b=>b.id===q.fid&&b.hearts>=q.lv))return;
  const el=document.createElement("div");el.className="toast pend";el.dataset.pid=q.id;
  el.innerHTML=`<div class="hx"><span>♥</span></div><div class="tb"><div class="tt">${esc(c.player||c.name)}<em>${q.lv} ♥</em></div><div class="ts">${esc(c.name)} atingiu ${q.lv} corações com ${esc(f.name)}. ${rs.length>1?"Opções (escolhe uma): ":"Habilidade: "}${rs.map(r=>"“"+esc(r.name||"sem nome")+"”").join(" ou ")}.</div><div class="row" style="margin-top:8px;flex-wrap:nowrap"><button class="btn" data-a="pok" data-pid="${q.id}">Liberar habilidade</button><button data-a="pno" data-pid="${q.id}">Recusar</button></div></div>`;box.append(el)})}
const logRow=e=>{const f=t=>new Date(t).toLocaleString("pt-BR",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"}),g=e.n>1,num=e.vals.every(v=>typeof v==="number"),sum=e.vals.reduce((a,b)=>num?a+b:0,0),dl=e.type==="vida"||e.type==="dano";
 return `<details class="lr ${e.type}"><summary><span class="lt">${LN[e.type]||"LOG"}</span><span class="lx"><b>${esc(e.who)}</b> ${esc(g?e.grp:e.text)}${g?` <em>×${e.n}</em>${num&&dl?esc(` · total ${sum>0?"+":""}${sum}`):""}`:""}</span><small>${g&&e.t0!==e.t1?f(e.t0)+" – "+new Date(e.t1).toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"}):f(e.t1)}</small></summary>${g?`<div class="lv">${e.vals.slice(-80).map(v=>`<span>${esc(num&&dl&&v>0?"+"+v:v)}</span>`).join("")}</div>`:""}</details>`};
const logTab=o=>{const l=S.log.filter(e=>e.camp===o.id&&(lf==="todos"||e.type===lf)).slice().reverse();
 return `<div class="tabs lf">${LT.map(([k,t])=>`<button class="${k===lf?"on":""}" data-a="lf" data-k="${k}">${t}</button>`).join("")}</div>`+(l.length?l.map(logRow).join(""):`<p style="color:var(--mu)">Nenhum registro${lf==="todos"?"":" neste filtro"} ainda. Só entram fichas que estão nesta campanha.</p>`)};
function playerGallery(campaign,index,manage){
 const ids=[...new Set([campaign.ownerUid,...(campaign.members||[])])].filter(Boolean);
 if(!ids.length)return '<p class="campaign-empty">Ainda não há jogadores convidados nesta campanha.</p>';
 return `<div class="players-grid">${ids.map(id=>{
   const master=id===campaign.ownerUid;
   const p=AC.profiles[id], fallback=Object.values(S.pub).find(x=>x.uid===id);
   const name=p?.name||fallback?.player||"Jogador";
   const accent=/^#[a-f0-9]{6}$/i.test(p?.accent)?p.accent:"#454552";
   return `<article class="card player-preview${master?" is-master":""}" style="--accent:${accent}">
    <div class="player-cover">${master?'<span class="master-badge">Mestre da campanha</span>':""}</div>
    <div class="player-body">
     <div class="player-photo">${p?.avatar?`<img src="${esc(p.avatar)}" alt="">`:esc(Array.from(name)[0])}</div>
     <h3>${esc(name)}</h3><small>${p?"@"+esc(p.handle):"Perfil pendente"}</small>
     <p>${esc(p?.bio||"Sem biografia.")}</p>
     <div class="player-actions">
      ${manage&&!master?`<button class="red" data-a="rmmember" data-i="${index}" data-uid="${esc(id)}">Remover</button>`:""}
      ${p?`<button class="btn" data-member="${esc(id)}" data-campaign="${esc(campaign.id)}">Ver perfil</button>`:""}
     </div>
    </div></article>`;
 }).join("")}</div>`;
}

const cardChoice=new Map();
document.addEventListener("change",event=>{
 const select=event.target;
 if(select.id==="addc")cardChoice.set(select.dataset.campaign,select.value);
});
function campaignCards(o,i,mine){
 const cards=allCards().filter(c=>c.camp===o.id);
 const choices=mine.map(c=>{
   const name=c.name?.trim()||"ID Card";
   const duplicate=mine.some(x=>x.id!==c.id && x.name===c.name);
   return `<option value="${esc(c.id)}" ${cardChoice.get(o.id)===c.id?"selected":""}>${esc(name)}${duplicate?" · "+esc(c.id.slice(-6)):""}</option>`;
 }).join("");
 const add=choices?`<div class="row campaign-add"><select id="addc" data-campaign="${esc(o.id)}" aria-label="ID Card para adicionar">${choices}</select><button class="btn" data-a="addcamp" data-i="${i}">Adicionar ID Card</button></div>`:"";
 return add+(cards.length?`<div class="grid">${cards.map(c=>`<div class="card ag">
   <div class="pic">${c.avatar?`<img class="card-portrait" src="${esc(c.avatar)}" alt="">`:esc((c.name||"?")[0])}</div>
   <div class="i"><b>${esc(c.name||"ID Card")}</b>
   <small>${c.talent?"Ultimate "+esc(c.talent):"Talento ???"}</small>
   ${!c._pub?`<small>${esc(c.st||"Vivo")}</small>`:""}
   <small>Jogador: ${esc(AC.profiles[c.uid]?.name||c.player||"Jogador")}</small>
   ${campaignAccess(c)?AC.packPicker(c):""}
   ${!c._pub&&canView(c)?`<a class="btn" href="#ficha-${esc(c.id)}" style="text-decoration:none">Acessar Ficha</a>`:""}</div>
   ${!c._pub&&ownsCard(c)?`<button class="gear" data-a="rmcamp" data-id="${esc(c.id)}" title="Remover da campanha">✕</button>`:""}
 </div>`).join("")}</div>`:'<p class="campaign-empty">Ainda não há ID Cards nesta campanha.</p>');
}
const ctab=(o,i,mine,M)=>{const B=`camps.${i}.`,E="<p style='text-align:center'><b>";
 if(ct==="tribunal")return tribunalAdmin(o,i);
 if(ct==="log")return logTab(o);
 if(ct==="jog")return playerGallery(o,i,M);
 if(ct==="cmb")return o.combats.map((cb,k)=>`<details class="acc"><summary>${esc(cb.name)} <small style="color:var(--mu)">${cb.date}</small></summary><div class="b">`+cb.parts.map((p,j)=>`<div class="row"><input data-p="${B}combats.${k}.parts.${j}.n" value="${esc(p.n)}" style="flex:2"><input type="number" data-p="${B}combats.${k}.parts.${j}.c" value="${p.c}" style="width:60px" title="HP"><input type="number" data-p="${B}combats.${k}.parts.${j}.ini" value="${p.ini||0}" style="width:60px" title="Iniciativa"></div>`).join("")+`<div class="row"><button class="btn" data-a="addpart" data-i="${i}" data-k="${k}">+ Participante</button>${M?`<button class="red" data-a="rmcmb" data-i="${i}" data-k="${k}">Remover combate</button>`:""}</div></div></details>`).join("")||E+"Nenhum combate criado.</b></p>";
 if(ct==="esc")return M?fld(B+"notes","Escudo do Mestre: notas, regras e segredos",o.notes||"","a"):`<div class="card pad">${esc(o.notes||"Sem notas.").replace(/\n/g,"<br>")}</div>`;
 return campaignCards(o,i,mine);
};

const TRIBUNAL_PHASE_LABEL={preparacao:"Preparação",debate:"Debate aberto",votacao:"Votação aberta",encerrado:"Encerrado"};
const tribunalMessagesHtml=id=>(S.tribunals.find(t=>t.id===id)?.messages||[]).filter(m=>!m.duel).map(m=>{const p=Object.values(S.pub||{}).find(x=>x.uid===m.uid),who=p&&(p.player||p.name)||("Jogador "+String(m.uid||"").slice(0,6));return `<div class="tribunal-message"><b>${esc(who)}</b><p>${esc(m.text)}</p><small>${new Date(m.createdAt||Date.now()).toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"})}</small></div>`}).join("")||`<p class="tribunal-empty">As mensagens do debate aparecerão aqui em tempo real.</p>`;
const tribunalVotesHtml=id=>{const v=S.tribunalVotes[id]||[],counts={};v.forEach(x=>counts[x.suspectId]=(counts[x.suspectId]||0)+1);const cards=allCards().filter(x=>x.camp===S.activeTribunal?.campaignId);return Object.entries(counts).sort((a,b)=>b[1]-a[1]).map(([cid,n])=>{const x=cards.find(c=>c.id===cid);return `<div class="tribunal-vote-result"><b>${esc(x?.name||"ID Card")}</b><span>${n} voto(s)</span></div>`}).join("")||`<p class="tribunal-empty">Nenhum voto registrado.</p>`};
function tribunalAdmin(o,i){const sessions=S.tribunals.filter(t=>t.campaignId===o.id).slice().sort((a,b)=>b.createdAt-a.createdAt),active=S.activeTribunal?.campaignId===o.id?sessions.find(t=>t.id===S.activeTribunal.id):null;return `<section class="card pad tribunal-admin"><div class="row" style="justify-content:space-between;align-items:center"><div><small style="color:var(--mu);letter-spacing:.12em">ADMINISTRAÇÃO DA CAMPANHA</small><h2 style="margin:6px 0">Tribunal</h2></div><span class="tribunal-state ${o.tribunalEnabled?"is-open":""}">${o.tribunalEnabled?"LIBERADO AOS JOGADORES":"OCULTO"}</span></div><p style="color:var(--mu)">A aba dos jogadores fica disponível quando liberada. As mensagens e os votos são sincronizados em tempo real.</p><button class="btn" data-a="tribunaltoggle" data-i="${i}">${o.tribunalEnabled?"Ocultar Tribunal dos jogadores":"Permitir Tribunal para os jogadores"}</button><div class="tribunal-sessions">${sessions.map(s=>`<button class="tribunal-session-row ${active?.id===s.id?"on":""}" data-a="openTribunal" data-campaign-id="${esc(o.id)}" data-id="${esc(s.id)}"><b>${esc(s.title)}</b><span>${TRIBUNAL_PHASE_LABEL[s.phase]||s.phase}</span></button>`).join("")||`<p class="tribunal-empty">Clique em “Criar Tribunal” para abrir a primeira sala.</p>`}</div>${active?`<div class="tribunal-live"><div class="row" style="justify-content:space-between"><h3>${esc(active.title)}</h3><span class="tribunal-state">${TRIBUNAL_PHASE_LABEL[active.phase]||active.phase}</span></div><div class="tribunal-controls"><button class="btn" data-a="tribunalphase" data-campaign-id="${esc(o.id)}" data-id="${esc(active.id)}" data-phase="debate">Abrir debate</button><button class="btn" data-a="tribunalphase" data-campaign-id="${esc(o.id)}" data-id="${esc(active.id)}" data-phase="votacao">Abrir votação</button><button class="btn" data-a="tribunalphase" data-campaign-id="${esc(o.id)}" data-id="${esc(active.id)}" data-phase="encerrado">Encerrar Tribunal</button></div><h3>Debate</h3><div class="tribunal-messages">${tribunalMessagesHtml(active.id)}</div><h3>Resultado da votação</h3><div>${tribunalVotesHtml(active.id)}</div></div>`:""}</section>`;}
function tribunalPlayerRoom(c){const camp=S.camps.find(o=>o.id===c.camp),sessions=S.tribunals.filter(t=>t.campaignId===c.camp).slice().sort((a,b)=>b.createdAt-a.createdAt),active=S.activeTribunal?.campaignId===c.camp?sessions.find(t=>t.id===S.activeTribunal.id):null;if(!camp?.tribunalEnabled)return `<section class="card pad tribunal-room"><h2>Tribunal</h2><p>O Mestre ainda não liberou o Tribunal nesta campanha.</p></section>`;return `<section class="card pad tribunal-room"><small style="color:var(--mu);letter-spacing:.12em">${esc(camp.name||"CAMPANHA")}</small><h2 style="margin:8px 0">Tribunal</h2><div class="tribunal-sessions">${sessions.map(s=>`<button class="tribunal-session-row ${active?.id===s.id?"on":""}" data-a="openTribunal" data-campaign-id="${esc(camp.id)}" data-id="${esc(s.id)}"><b>${esc(s.title)}</b><span>${TRIBUNAL_PHASE_LABEL[s.phase]||s.phase}</span></button>`).join("")||`<p class="tribunal-empty">O Mestre ainda não criou uma sala.</p>`}</div>${active?`<div class="tribunal-live"><div class="row" style="justify-content:space-between"><h3>${esc(active.title)}</h3><span class="tribunal-state">${TRIBUNAL_PHASE_LABEL[active.phase]||active.phase}</span></div><div class="tribunal-messages">${tribunalMessagesHtml(active.id)}</div>${active.phase==="debate"?`<div class="tribunal-compose"><textarea id="tribunalMessage" maxlength="500" placeholder="Escreva seu argumento (até 500 caracteres)…"></textarea><button class="btn" data-a="tribunalsend" data-campaign-id="${esc(camp.id)}" data-id="${esc(active.id)}">Enviar argumento</button></div>`:""}${active.phase==="votacao"?`<h3>Escolha quem considera culpado</h3><div class="tribunal-candidates">${allCards().filter(x=>x.camp===camp.id).map(x=>`<button class="tribunal-candidate" data-a="tribunalvote" data-campaign-id="${esc(camp.id)}" data-id="${esc(active.id)}" data-suspect-id="${esc(x.id)}"><b>${esc(x.name)}</b><span>${S.tribunalMyVotes[active.id]?.suspectId===x.id?"Seu voto atual":"Votar nesta pessoa"}</span></button>`).join("")||`<p class="tribunal-empty">Não há fichas na campanha para votar.</p>`}</div>`:""}${active.phase==="encerrado"?`<h3>Resultado da votação</h3><div>${tribunalVotesHtml(active.id)}</div>`:""}</div>`:`<div class="tribunal-wait"><span aria-hidden="true">✦</span><b>${sessions.length?"Selecione uma sala para participar.":"Aguardando a abertura do Tribunal pelo Mestre."}</b></div>`}</section>`;}
