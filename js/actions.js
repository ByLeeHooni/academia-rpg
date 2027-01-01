function confirmCardRemoval(c){
  const dialog=document.createElement("dialog");
  dialog.className="card-removal";
  dialog.setAttribute("aria-labelledby","remove-title");
  dialog.setAttribute("aria-describedby","remove-info");
  dialog.innerHTML='<form method="dialog"><header> ID CARD &nbsp; / &nbsp; EXCLUSÃO </header><h2 id="remove-title">Excluir esta ficha?</h2><strong></strong><p id="remove-info">A ficha será removida da sua conta e deixará de aparecer para quem tem acesso a ela. Esta ação não pode ser desfeita.</p><footer><button class="btn" autofocus>Cancelar</button><button class="btn" value="delete">Excluir ficha</button></footer></form>';
  dialog.querySelector("strong").textContent=c.name||"Ficha sem nome";
  document.body.append(dialog);
  dialog.addEventListener("close",async()=>{
    dialog.remove();
    if(dialog.returnValue!=="delete"||!ownsCard(c))return;
    try{
      await flushCardChanges();
      await AC.deleteCard(c.id);
      S.chars=S.chars.filter(x=>x.id!==c.id);
      location.hash="agentes";render();
    }catch(err){alert(err.message)}
  },{once:true});
  dialog.showModal();
}
/* Ações (botões), eventos globais, versões e som. */
function rollAttribute(ci, index, skillTest=false){
  const card=S.chars[ci];
  const skill=skillTest ? card?.skills?.[index] : null;
  const attr=card?.attrs?.[skillTest ? skill?.a : index];
  if(!attr)return toast("Atributo indisponível","Verifique o atributo vinculado à ficha.");
  const value=Number(attr.v);
  if(!Number.isSafeInteger(value) || value>50)
    return toast("Atributo inválido","Use um valor inteiro de até 50 dados.");
  const lower=value<=0;
  const rolls=Array.from({length:lower ? 2 : value},()=>1+Math.floor(Math.random()*20));
  const base=lower ? Math.min(...rolls) : Math.max(...rolls);
  const bonus=skill ? tot(card,skill) : 0;
  const result=base+bonus;
  const title=skill ? skill.n : attr.f||attr.n;
  toast(title,card.name,rolls,bonus,result,rolls.length+"D20",lower?"MENOR":base===20?"20 NATURAL":"");
  lg(+ci,"dado",skill?"sk:"+skill.n:"at:"+attr.n,`rolou ${title}: ${result}`,`rolou ${title}`,result);
}
const ACT={
rolla:e=>rollAttribute(e.ci,e.i),
lf:e=>{lf=e.k;render()},
askbond:e=>{
  const c=S.chars[e.ci],b=c?.bonds?.[e.bi],f=b&&card(b.id),lv=Number(e.lv);
  if(!b||!f||!ownsCard(c)||!c.camp||c.camp!==f.camp||b.hearts<lv||
    !f.rewards?.some(r=>+r.hearts===lv)||b.lv?.[lv]==="ok"||
    S.pend.some(q=>q.cid===c.id&&q.fid===f.id&&+q.lv===lv))return;
  b.lv=b.lv||{};
  b.lv[lv]="pending";
  S.pend.push({id:uid(),cid:c.id,uid:AC.uid,fid:f.id,lv});
  render();
},
hstep:e=>{const c=S.chars[e.ci],b=c.bonds[e.bi];b.hearts=Math.max(0,Math.min(HM,b.hearts+ +e.d));hchk(c,b);pendToasts();render()},
pok:e=>{const q=S.pend.find(x=>x.id===e.pid);if(!q)return;S.pend=S.pend.filter(x=>x!==q);const c=card(q.cid),b=(c.bonds||[]).find(x=>x.id===q.fid),f=card(q.fid);if(b){b.lv=b.lv||{};b.lv[q.lv]="ok"}lg(S.chars.indexOf(c),"amizade","ok:"+q.lv,`liberou as habilidades de ${q.lv} ♥ (vínculo com ${f.name})`,"liberou habilidades de amizade",q.lv+" ♥");pendToasts();render()},
pno:e=>{const q=S.pend.find(x=>x.id===e.pid);if(!q)return;S.pend=S.pend.filter(x=>x!==q);const c=card(q.cid),b=(c.bonds||[]).find(x=>x.id===q.fid),f=card(q.fid);if(b){b.lv=b.lv||{};b.lv[q.lv]="no"}lg(S.chars.indexOf(c),"amizade","no:"+q.lv,`recusou as habilidades de ${q.lv} ♥ (vínculo com ${f.name})`,"recusou habilidades de amizade",q.lv+" ♥");pendToasts();render()},
rel:e=>{const c=S.chars[e.ci],b=c.bonds[e.bi];b.lv=b.lv||{};b.lv[e.lv]="ok";S.pend=S.pend.filter(q=>!(q.cid===c.id&&q.fid===b.id&&+q.lv===+e.lv));pendToasts();render()},
fxadd:e=>{let a=getP(e.p);if(!a){setP(e.p,[]);a=getP(e.p)}a.push({k:"vit",t:"",v:1,d:""});render()},
fxdel:e=>{getP(e.p).splice(+e.j,1);render()},
addbond:e=>{const id=$("#fr")?.value;if(!id)return;const c=S.chars[e.ci],f=card(id);if(!c.camp||!f||f.camp!==c.camp)return;(c.bonds=c.bonds||[]).push({id,hearts:0,claimed:[]});render()},
heart:e=>{const c=S.chars[e.ci],b=c.bonds[e.bi],n=+e.n;b.hearts=b.hearts===n?n-1:n;if(b.hearts===n)pulse=`[data-a=heart][data-ci="${e.ci}"][data-bi="${e.bi}"][data-n="${n}"]`;hchk(c,b);pendToasts();render()},
rmbond:e=>{const b=S.chars[e.ci].bonds;if(isM()||!b[e.bi].hearts){b.splice(e.bi,1);render()}},
claim:e=>{const c=S.chars[e.ci],b=c.bonds[e.bi],f=card(b.id),r=(f.rewards||[]).find(x=>x.id===e.rid);if(!can(c)||!r)return;b.claimed=b.claimed||[];if((f.rewards||[]).some(x=>+x.hearts===+r.hearts&&b.claimed.includes(x.id))||b.hearts<r.hearts||(b.lv||{})[r.hearts]!=="ok")return;b.claimed.push(r.id);const src="rw:"+f.id+":"+r.id;(c.powers??=[]).push({id:uid(),name:r.name,cat:"Amizade",desc:`${r.desc||""}\n(Vínculo com ${f.name}, ${r.hearts} ♥)`,src});fxApply(c,src,r.effs);toast(r.name,"Habilidade escolhida"+(fxT(r.effs)?" · "+fxT(r.effs):""),null,0,null,"♥","NOVA");render()},
aed:()=>{aed=!aed;render()},trn:e=>{S.chars[e.ci].skills[e.i].t=+e.v;pulse=`[data-a=trn][data-ci="${e.ci}"][data-i="${e.i}"][data-v="${e.v}"]`;render()},
lt:e=>{lt=e.k;render()},open:e=>{if(e.k==="ult"&&!isM())return;mod={k:e.k,ci:e.ci,cat:"",q:""};render()},close:()=>{mod=null;render()},mcat:e=>{mod.cat=e.v;render()},
mtake:e=>{const o=S.lib[mod.k].find(x=>x.id===e.id);if(o&&mod.k==="ult"){if(!isM())return;const c=S.chars[mod.ci];fxRevoke(c,"ult");c.talent=o.name;c.talentDesc=o.desc||"";c.talentId=o.id;fxApply(c,"ult",o.effs);mod=null}else if(o)arr(mod.ci,mod.k).push({...o,id:uid()});render()},
clrult:e=>{if(!isM())return;const c=S.chars[e.ci];fxRevoke(c,"ult");c.talent="";c.talentDesc="";c.talentId="";render()},

rollx:()=>{const c=S.chars[cur()],t=$("#ex").value,r=rx(t);if(!r)return toast("Formato inválido","Use o formato 2d6+3");const k=t.replace(/\s/g,"");toast(k.toUpperCase(),c?.name,r.r,r.k,r.tot,(r.r.length>1?r.r.length:"")+"D"+r.d);lg(cur(),"dado","x:"+k,`rolou ${k}: ${r.tot}`,`rolou ${k}`,r.tot)},
rollatk:e=>{const c=S.chars[e.ci],a=arr(e.ci,"atk")[e.i],t=Math.ceil(Math.random()*20),b=+a.bonus||0,dm=rx(a.dmg||"");toast(a.name||"Ataque",`${c.name} · Dano ${dm?dm.txt:a.dmg||"-"}`,[t],b,t+b,"D20",t>=(+a.crit||20)?"CRÍTICO":"");lg(+e.ci,"dado","atk:"+(a.name||""),`atacou com ${a.name||"ataque"}: ${t+b}${dm?" (dano "+dm.tot+")":""}`,`atacou com ${a.name||"ataque"}`,t+b)},
ct:e=>{tabanim=1;ct=e.k;render()},fmt:e=>document.execCommand(e.c),
tribunaltoggle:e=>{const o=S.camps[+e.i];if(!o||!isM()||o.ownerUid!==AC.uid)return;o.tribunalEnabled=!o.tribunalEnabled;save();render()},
shield:e=>{fsh=e.v==="1";$("#sh0").style.opacity=fsh?.4:1;$("#sh1").style.opacity=fsh?1:.4},
savecamp:e=>{const n=$("#fn").value.trim();if(!n)return;const d=clean($("#fd").innerHTML),i=+e.i;if(i>=0&&S.camps[i]?.ownerUid!==AC.uid)return;if(i>=0)Object.assign(S.camps[i],{name:n,desc:d,shield:fsh});else S.camps.push({id:uid(),name:n,desc:d,shield:fsh,date:new Date().toLocaleDateString("pt-BR"),role:"Mestre",ownerUid:AC.uid,members:[],players:[],combats:[],notes:""});location.hash="campanhas"},
delcamp:e=>{const o=S.camps[+e.i];if(!o||o.ownerUid!==AC.uid)return;if(confirm("Excluir esta campanha e remover o acesso dos convidados?")){AC.deleteCampaign(o.id).then(()=>{S.chars.filter(c=>ownsCard(c)&&c.camp===o.id).forEach(c=>c.camp="");S.camps=S.camps.filter(c=>c.id!==o.id);location.hash="campanhas";save();render()}).catch(err=>alert(err.message))}},
cover:e=>{if(S.camps[e.i]?.ownerUid!==AC.uid)return;const f=document.createElement("input");f.type="file";f.accept="image/*";f.onchange=()=>{const r=new FileReader();r.onload=()=>{const im=new Image();im.onload=()=>{const c=document.createElement("canvas"),k=Math.min(1,600/im.width);c.width=im.width*k;c.height=im.height*k;c.getContext("2d").drawImage(im,0,0,c.width,c.height);S.camps[e.i].cover=c.toDataURL("image/jpeg",.8);save();render()};im.src=r.result};r.readAsDataURL(f.files[0])};f.click()},
invite:async e=>{const o=S.camps[e.i];if(!o||o.ownerUid!==AC.uid)return;try{const token=await AC.createCampaignInvite(o.id),link=location.origin+location.pathname+"#campanha-"+token;try{await navigator.clipboard.writeText(link);toast("Link copiado","Envie este link para os jogadores entrarem na campanha.",null,0,null,"↗","")}catch(_){prompt("Copie e envie este link aos jogadores:",link)}render()}catch(err){alert(err.message)}},
disableinvite:async e=>{const o=S.camps[e.i];if(!o||o.ownerUid!==AC.uid||!confirm("Desativar este link? Quem ainda não entrou perderá o acesso pelo convite."))return;try{await AC.disableCampaignInvite(o.id);render()}catch(err){alert(err.message)}},
newcmb:e=>{const o=S.camps[e.i];if(!o||o.ownerUid!==AC.uid)return;const n=prompt("Nome do combate:");if(n){o.combats=o.combats||[];o.combats.push({name:n,date:new Date().toLocaleDateString("pt-BR"),parts:[]});ct="cmb";save();render()}},
newtribunal:e=>window.manageTribunal(S.camps[+e.i]?.id,"new"),
openTribunal:e=>{AC.openTribunal(e.campaignId,e.id);render()},
tribunalphase:async e=>{if(e.phase==="debate"){location.href="./tribunal.html?campaign="+encodeURIComponent(e.campaignId)+"&session="+encodeURIComponent(e.id);return}try{await AC.setTribunalPhase(e.campaignId,e.id,e.phase)}catch(err){alert(err.message)}},
tribunalsend:async e=>{const input=$("#tribunalMessage"),text=input?.value.trim();if(!text)return;input.value="";try{await AC.sendTribunalMessage(e.campaignId,e.id,text)}catch(err){const current=$("#tribunalMessage");if(current)current.value=text;alert(err.message)}},
tribunalvote:async e=>{try{await AC.castTribunalVote(e.campaignId,e.id,e.suspectId);render()}catch(err){alert(err.message)}},
addpart:e=>{const o=S.camps[e.i];if(o?.ownerUid!==AC.uid)return;o.combats[e.k].parts.push({n:"Novo",c:50,ini:0});save();render()},
rmcmb:e=>{const o=S.camps[e.i];if(o?.ownerUid!==AC.uid)return;o.combats.splice(+e.k,1);save();render()},rmp:e=>{S.camps[e.i].players.splice(+e.j,1);render()},
addcamp:e=>{const select=$("#addc"),o=S.camps[e.i],c=S.chars.find(x=>x.id===select?.value);
 if(!o||!c||!ownsCard(c)||select.dataset.campaign!==o.id||c.camp===o.id||!(o.ownerUid===AC.uid||(o.members||[]).includes(AC.uid)))return;
 if(c.camp&&!confirm("Mover esta ficha da campanha anterior para "+o.name+"?"))return;
 cardChoice.delete(o.id);c.camp=o.id;save();render()},
rmcamp:e=>{const c=S.chars.find(x=>x.id===e.id);if(c&&ownsCard(c)){c.camp="";save();render()}},
rt:e=>{tabanim=1;rt=e.k;render()},

newcamp:()=>{const n=prompt("Nome da campanha:");if(n){S.camps.push({id:uid(),name:n,date:new Date().toLocaleDateString("pt-BR"),role:"Mestre",ownerUid:AC.uid,members:[]});save();render()}},
rmmember:e=>{const o=S.camps[e.i];if(!o||!isM()||o.ownerUid!==AC.uid||!e.uid||e.uid===o.ownerUid)return;
 if(!confirm("Remover "+(AC.profiles[e.uid]?.name||"este jogador")+" da campanha?"))return;
 o.members=o.members.filter(uid=>uid!==e.uid);save();render()},
newcard:()=>{const c=NC(AC.name||"Sem nome");c.uid=AC.uid;c.player=AC.name;c.sharedWith=[];S.chars.push(c);location.hash="agentes";save();render()},
sharecard:e=>{const c=S.chars[e.ci],target=$("#shareUid")?.value.trim();if(!ownsCard(c)||!target)return;if(target===AC.uid||c.sharedWith?.includes(target))return alert("Escolha um jogador válido que ainda não tenha acesso.");if(!confirm("Tem certeza que quer compartilhar a ficha com este jogador? Ele poderá ver o conteúdo completo da ficha."))return;c.sharedWith=c.sharedWith||[];c.sharedWith.push(target);$("#shareUid").value="";save();render()},
unsharecard:e=>{const c=S.chars[e.ci];if(!ownsCard(c))return;const id=c.sharedWith?.[+e.j];if(id&&confirm("Revogar o acesso de "+id+" a esta ficha?")){c.sharedWith.splice(+e.j,1);save();render()}},
unshareall:e=>{const c=S.chars[e.ci];if(!ownsCard(c)||!c.sharedWith?.length)return;if(confirm("Revogar o acesso de todos os jogadores a esta ficha?")){c.sharedWith=[];save();render()}},
openshare:e=>{const c=S.chars[+e.ci];if(!c||!canView(c))return;mod={k:"share",ci:+e.ci};render()},
delcard:e=>{const c=e.id?S.chars.find(x=>x.id===e.id):S.chars[e.ci];if(c&&ownsCard(c))confirmCardRemoval(c)},
add:e=>{fresh=1;arr(e.ci,e.k).push(e.ci==="lib"?{id:uid()}:e.k==="rewards"?{id:uid(),hearts:1}:{});render()},del:e=>{(e.ci!==undefined?arr(e.ci,e.k):S[e.k]).splice(+e.i,1);render()},
fav:e=>{const o=arr(e.ci,e.k)[e.i];o.fav=!o.fav;render()},
addsk:e=>{if(!isM())return;S.chars[e.ci].skills.push({n:"Nova perícia",a:0,t:0,o:0});render()},
rmvit:e=>{if(!isM())return;S.chars[e.ci].vit.splice(+e.i,1);render()},
addvit:e=>{if(!isM())return;S.chars[e.ci].vit.push({n:"Corrupção",c:0,m:10,k:"#f2f2f2"});render()},
adj:e=>{const v=S.chars[e.ci].vit[e.i];v.c=Math.max(0,Math.min(v.m,v.c+ +e.d));render()},
addth:()=>{S.threats.push({name:"Nova ameaça"});render()},
addc:()=>{S.combat.push({n:"Novo",c:50,m:50,ini:0});render()},next:()=>{S.turn++;render()},
addcloud:()=>{const n=$("#cn").value.trim();if(n){S.home.push({t:$("#ct").value,n,d:$("#cd").value});render()}},
take:e=>{const o=S.home[e.i],c=S.chars[cur()>=0?cur():0];if(o.t==="Poder")c.powers.push({name:o.n,desc:o.d});else if(o.t==="Item")c.inv.push({name:o.n,desc:o.d,qty:1});else if(o.t==="Perícia")c.skills.push({n:o.n,a:0,t:0,o:0});else c.cls=o.n;alert("Adicionado a "+c.name)},
roll:e=>{const d=+e.d;if(!d||d<2)return;const r=Math.ceil(Math.random()*d),c=S.chars[cur()];toast("D"+d,c?.name,[r],0,r,"D"+d,r===d?"MÁXIMO":"");lg(cur(),"dado","d"+d,`rolou D${d}: ${r}`,`rolou D${d}`,r)},
rollsk:e=>rollAttribute(e.ci,e.i,true),
av:e=>{const f=document.createElement("input");f.type="file";f.accept="image/*";f.onchange=()=>{const r=new FileReader();r.onload=()=>{const im=new Image();im.onload=()=>{const c=document.createElement("canvas"),k=Math.min(1,400/im.width);c.width=im.width*k;c.height=im.height*k;c.getContext("2d").drawImage(im,0,0,c.width,c.height);S.chars[e.ci].avatar=c.toDataURL("image/jpeg",.8);save();render()};im.src=r.result};r.readAsDataURL(f.files[0])};f.click()}};
document.addEventListener("click",ev=>{const b=ev.target.closest("[data-a]");if(!b)return;if(b.dataset.a==="tabletop"){location.href="tabletop.html?campaign="+encodeURIComponent(b.dataset.campaign);return}const ci=b.dataset.ci;if(ci!==undefined&&S.chars[+ci]&&!can(S.chars[+ci])&&!["rolla","rollsk","rollatk","openshare"].includes(b.dataset.a))return;if(/^(fav|rollatk)$/.test(b.dataset.a))ev.preventDefault();ACT[b.dataset.a]?.(b.dataset);if(!["rt","ct","newtribunal","delcard","delcamp","invite","disableinvite","openshare","close"].includes(b.dataset.a))save()});
document.addEventListener("input",ev=>{const t=ev.target,p=t.dataset.p;if(!p)return;const m=p.match(/^chars\.(\d+)\./),cm=p.match(/^camps\.(\d+)\./);if(m&&!can(S.chars[+m[1]]))return;if(cm&&S.camps[+cm[1]]?.ownerUid!==AC.uid)return;setP(p,t.type==="number"||t.dataset.num?+t.value:t.value);save()});
document.addEventListener("change",ev=>{const t=ev.target;const p=t.dataset?.p,m=p&&p.match(/^chars\.(\d+)\./),cm=p&&p.match(/^camps\.(\d+)\./);if(m&&!can(S.chars[+m[1]]))return;if(cm&&S.camps[+cm[1]]?.ownerUid!==AC.uid)return;if(t.dataset&&t.dataset.fxk){const b=t.dataset.p.replace(/\.k$/,"");setP(b+".t","");setP(b+".d","")}if(t.dataset.r||t.dataset.p?.startsWith("chars")&&t.tagName==="SELECT")render()});
window.onhashchange=()=>{mod=null;render();scrollTo(0,0);const a=$("#app");a.classList.add("pg");setTimeout(()=>a.classList.remove("pg"),400)};
function updateSoundButton(){
  const enabled=DsrfSound.volume()>0,b=$("#snd");
  b.textContent=enabled?"🔊":"🔇";
  b.title=enabled?"Silenciar som dos dados":"Ativar som dos dados";
  b.setAttribute("aria-label",b.title);
  b.setAttribute("aria-pressed",String(enabled));
}
DsrfSound.subscribe(updateSoundButton);
updateSoundButton();
$("#snd").onclick=()=>{
  DsrfSound.set(DsrfSound.volume()?0:55);
};


