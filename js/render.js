/* Renderização, animações das barras e roteamento por hash. */
function render(){const key=location.hash+rt+ct+lt+(mod?mod.k+mod.cat:""),op=key===lk?[...document.querySelectorAll("#app details")].map(d=>d.open):[],sy=scrollY;lk=key;const pv={};document.querySelectorAll("#app .vb[data-bk]").forEach(e=>pv[e.dataset.bk]={pc:+e.dataset.pc,v:+e.dataset.val});render0();enhanceOwnerActions();document.querySelectorAll("#app details").forEach((d,i)=>{if(op[i])d.open=true});scrollTo(0,sy);fx(pv);enh($("#app"));pendToasts()}
function enhanceOwnerActions(){
 const card=S.chars.find(c=>c.id===cur());
 const share=$("#shareUid");
 if(share){
  if(share.tagName==="INPUT"){const select=document.createElement("select");select.id="shareUid";share.replaceWith(select)}
  const select=$("#shareUid"),selected=select.value,shared=new Set(card?.sharedWith||[]),seen=new Set();
  const sharePanel=select.closest(".card");sharePanel?.classList.add("share-panel");select.parentElement?.classList.add("share-controls");
  sharePanel?.querySelector('[data-a="unshareall"]')?.classList.add("btn","share-revoke-all");
  select.innerHTML="<option value=''>Selecione um jogador da campanha…</option>";
  S.camps.filter(o=>o.ownerUid===AC.uid||(o.members||[]).includes(AC.uid)).forEach(o=>{
   const people=[o.ownerUid,...(o.members||[])].filter(uid=>uid&&uid!==AC.uid&&!shared.has(uid)&&!seen.has(uid));
   if(!people.length)return;
   const group=document.createElement("optgroup");group.label=o.name||"Campanha";
   people.forEach(uid=>{seen.add(uid);const p=Object.values(S.pub||{}).find(x=>x.uid===uid),opt=document.createElement("option");opt.value=uid;opt.textContent=(p&&(p.player||p.name))||("Jogador · "+uid.slice(0,6));group.append(opt)});
   select.append(group);
  });
  if([...select.options].some(opt=>opt.value===selected))select.value=selected;
  const box=select.closest(".card"),description=box&&box.querySelector("p");if(description)description.textContent="Escolha um jogador de uma das suas campanhas. Ele poderá visualizar a ficha, sem poder editá-la.";
  box?.querySelectorAll('[data-a="unsharecard"]').forEach(button=>{const uid=card?.sharedWith?.[+button.dataset.j],p=Object.values(S.pub||{}).find(x=>x.uid===uid),label=button.previousElementSibling;button.parentElement?.classList.add("share-grant");if(label&&uid)label.textContent=(p&&(p.player||p.name))||("Jogador · "+uid.slice(0,6))});
 }
 const fichaDelete=document.querySelector('.ficha [data-a="delcard"]');
 if(fichaDelete)fichaDelete.classList.add("btn","owner-delete-full");
 if(location.hash===""||location.hash==="#agentes"){
  document.querySelectorAll('#app a[href^="#ficha-"]').forEach(a=>{const id=a.getAttribute("href").slice(7),c=S.chars.find(x=>x.id===id),box=a.closest(".card.ag");if(!box||!can(c)||box.querySelector('[data-a="delcard"]'))return;const b=document.createElement("button");b.type="button";b.className="gear owner-delete";b.dataset.a="delcard";b.dataset.id=id;b.title="Excluir ficha";b.setAttribute("aria-label","Excluir ficha");b.textContent="×";box.append(b)});
 }
 if(location.hash==="#campanhas"){
  document.querySelectorAll('#app a[href^="#campanha-"]').forEach(a=>{const id=a.getAttribute("href").slice(10),o=S.camps.find(x=>x.id===id),box=a.closest(".card"),banner=box?.querySelector(".ban");if(!banner||!o||o.ownerUid!==AC.uid||banner.querySelector('[data-a="delcamp"]'))return;const b=document.createElement("button");b.type="button";b.className="gear owner-delete";b.dataset.a="delcamp";b.dataset.i=S.camps.indexOf(o);b.title="Excluir campanha";b.setAttribute("aria-label","Excluir campanha");b.textContent="×";banner.append(b)});
 }
 const invite=document.querySelector('[data-a="invite"]'),i=cidx(),o=S.camps[i];
 if(invite&&o&&o.ownerUid===AC.uid){invite.parentElement?.classList.add("campaign-tools");invite.classList.add("campaign-link-action");invite.textContent=o.inviteToken&&o.inviteEnabled?"Copiar link de convite":"Gerar link de convite";if(o.inviteToken&&o.inviteEnabled&&!invite.parentElement.querySelector('[data-a="disableinvite"]')){const b=document.createElement("button");b.type="button";b.className="btn owner-link-revoke";b.dataset.a="disableinvite";b.dataset.i=i;b.textContent="Desativar link";invite.after(b)}}
 document.querySelectorAll('[data-a="rmmember"]').forEach(button=>{const campaign=S.camps[+button.dataset.i],uid=campaign?.members?.[+button.dataset.j],p=Object.values(S.pub||{}).find(x=>x.uid===uid),label=button.parentElement?.querySelector("small");if(label&&uid)label.textContent=(p&&(p.player||p.name))||("Jogador · "+uid.slice(0,6))});
}
function fx(pv){
 document.querySelectorAll("#app .vb[data-bk]").forEach(e=>{const o=pv[e.dataset.bk];if(!o)return;const pc=+e.dataset.pc,v=+e.dataset.val;if(o.pc===pc&&o.v===v)return;
  const bs=[...e.children].filter(x=>x.tagName==="I");e.classList.add("nt");bs.forEach(b=>b.style.width=o.pc+"%");void e.offsetWidth;e.classList.remove("nt");bs.forEach(b=>b.style.width=pc+"%");
  if(v!==o.v)e.classList.add(v<o.v?"hit":"heal");
  const i=e.querySelector(".m input");if(i){const t0=performance.now(),f=t=>{const k=Math.min(1,(t-t0)/450);i.value=Math.round(o.v+(v-o.v)*k);if(k<1)requestAnimationFrame(f)};requestAnimationFrame(f)}});
 if(fresh){const l=[...document.querySelectorAll("#app details.acc")].pop();if(l)l.classList.add("new");fresh=0}
 if(rolled){const l=document.querySelector("#app .log div");if(l)l.classList.add("flash");rolled=0}
 if(tabanim){document.querySelectorAll("#app .tabs ~ *").forEach(e=>e.style.animation="in .3s");tabanim=0}
 if(pulse){const h=document.querySelector(pulse);if(h)h.classList.add("pop");pulse=""}}
function render0(){if(AC.status!=="in"){$("#nav").innerHTML="";$("#app").innerHTML=gateHtml();return}const h=location.hash.slice(1)||"agentes",pg=h.startsWith("ficha")?"ficha":h.startsWith("campanha-")?"campanha":h.startsWith("editar-")||h==="nova-campanha"?"form":h;if(/^(ameacas|biblioteca)$/.test(pg)&&!isM()){location.hash="agentes";return}const PG=["agentes","campanhas",...(isM()?["ameacas","biblioteca"]:[])];
 $("#nav").innerHTML=PG.map(k=>`<a href="#${k}" class="${k===pg||(pg==="ficha"&&k==="agentes")||(/^(campanha|form)$/.test(pg)&&k==="campanhas")?"on":""}">${{agentes:"ID Cards",ameacas:"Ameaças",biblioteca:"Biblioteca"}[k]||k[0].toUpperCase()+k.slice(1)}</a>`).join("");
 $("#app").innerHTML=(PG.includes(pg)?`<input id="q" placeholder="🔍 Buscar…" value="${esc(q)}" style="width:100%;margin-bottom:14px;padding:10px">`:"")+(P[pg]||P.agentes)()+(mod?modal():"");const mq=$("#mq");if(mq)mq.oninput=()=>{mod.q=mq.value;const p=mq.selectionStart;render();const n=$("#mq");n.focus();n.setSelectionRange(p,p)};
 const qi=$("#q");if(qi){qi.oninput=()=>{q=qi.value;const p=qi.selectionStart;render();const n=$("#q");n.focus();n.setSelectionRange(p,p)}}}

