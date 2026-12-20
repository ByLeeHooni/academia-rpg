/* The campaign owns the list. Each room opens in its own page. */
(() => {
  function sessionRows(campaignId, manage=false, cardId=""){
    const rooms=S.tribunals.filter(t=>t.campaignId===campaignId && (manage||!t.deleting)).sort((a,b)=>b.createdAt-a.createdAt);
    return rooms.map(room=>{
      const url="./tribunal.html?campaign="+encodeURIComponent(campaignId)+"&session="+encodeURIComponent(room.id)+(cardId?"&card="+encodeURIComponent(cardId):"");
      const title=esc(room.title);
      return `<div class="room-row" data-room="${esc(room.id)}" data-camp="${esc(campaignId)}">
        <a class="tribunal-session-row tribunal-page-link" ${room.deleting?"":'href="'+url+'" target="'+(rememberLogin()?"_blank":"_self")+'" rel="noopener"'}><b>${title}</b><span>${room.deleting?"Exclusão pendente":esc(TRIBUNAL_PHASE_LABEL[room.phase]||room.phase)+" ↗"}</span></a>
        ${manage?`<div>${room.deleting?"":'<button data-room-action="rename">Renomear</button>'}<button class="room-danger" data-room-action="delete">${room.deleting?"Concluir exclusão":"Excluir"}</button></div>`:""}
      </div>`;
    }).join("")||'<p class="tribunal-empty">Nenhum tribunal criado nesta campanha.</p>';
  }
  window.tribunalAdmin = function(campaign,index){
    if(!isM()||campaign.ownerUid!==AC.uid)return "";
    return `<section class="card pad tribunal-admin">
      <div class="row" style="justify-content:space-between"><h2>Tribunais</h2>
        <button class="btn" data-a="newtribunal" data-i="${index}">+ Novo tribunal</button></div>
      <div class="room-access"><span class="tribunal-state ${campaign.tribunalEnabled?"is-open":""}">${campaign.tribunalEnabled?"Liberado aos jogadores":"Só o Mestre"}</span>
        <button data-a="tribunaltoggle" data-i="${index}">${campaign.tribunalEnabled?"Ocultar dos jogadores":"Liberar para jogadores"}</button></div>
      <div class="tribunal-sessions">${sessionRows(campaign.id,true)}</div></section>`;
  };
  window.tribunalPlayerRoom = function(character){
    const campaign=S.camps.find(c=>c.id===character.camp);
    if(!campaign?.tribunalEnabled)return '<section class="card pad tribunal-room">O Mestre ainda não liberou o Tribunal.</section>';
    return `<section class="card pad tribunal-room"><small>${esc(campaign.name)}</small><h2>Tribunais</h2><div class="tribunal-sessions">${sessionRows(campaign.id,false,character.uid===AC.uid?character.id:"")}</div></section>`;
  };
  window.manageTribunal=function(campaignId,action,id){
    if(!isM()||!S.camps.some(c=>c.id===campaignId&&c.ownerUid===AC.uid))return;
    const rooms=S.tribunals.filter(t=>t.campaignId===campaignId);
    const room=rooms.find(t=>t.id===id);
    if(action!=="new"&&!room)return;
    const remove=action==="delete";
    const label=remove?"Excluir tribunal":room?"Renomear tribunal":"Criar tribunal";
    let n=1;
    while(rooms.some(t=>t.title==="Tribunal "+n))n++;
    const box=AC.dialog(`<form class="identity-fields"><h2>${label}</h2>
      ${remove?`<p>Excluir <b>${esc(room.title)}</b> e todos os debates, votos e sprites desta sala? As fichas serão mantidas. Esta ação é permanente.</p>`:
        `<label>Nome do tribunal<input name="title" maxlength="80" required value="${esc(room?.title||"Tribunal "+n)}"></label>`}
      <p role="alert"></p><div class="identity-footer"><button type="button">Cancelar</button>
      <button type="submit" class="confirm ${remove?"destructive":""}">${label}</button></div></form>`);
    const form=box.querySelector("form"),submit=form.querySelector("[type=submit]");
    form.querySelector("[type=button]").onclick=()=>box.close();
    form.querySelector("input")?.select();
    box.oncancel=e=>{if(submit.disabled)e.preventDefault()};
    form.onsubmit=async e=>{
      e.preventDefault();if(submit.disabled)return;
      const title=form.querySelector("input")?.value.trim();
      const warn=form.querySelector("[role=alert]");
      if(!remove&&!title){warn.textContent="Informe o nome do tribunal.";return}
      submit.disabled=true;form.querySelector("[type=button]").disabled=true;
      submit.textContent=remove?"Excluindo…":"Salvando…";
      try{
        if(remove)await AC.deleteTribunal(campaignId,id);
        else if(room)await AC.renameTribunal(campaignId,id,title);
        else await AC.createTribunal(campaignId,title);
        box.close();ct="tribunal";AC.render();
      }catch(err){
        warn.textContent=err.message;submit.disabled=false;form.querySelector("[type=button]").disabled=false;submit.textContent=label;
      }
    };
  };
  document.addEventListener("click",e=>{
    const member=e.target.closest("[data-member]");
    if(member)AC.showProfile(member.dataset.member,member.dataset.campaign);
    const button=e.target.closest("[data-room-action]");
    if(!button)return;
    const {camp,room}=button.closest("[data-room]").dataset;
    window.manageTribunal(camp,button.dataset.roomAction,room);
  });
})();
