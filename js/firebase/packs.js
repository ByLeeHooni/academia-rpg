import {testSprite} from "../test-sprites.js";
import {db,collection,doc,getDocs,onSnapshot,setDoc,deleteDoc} from "./firebase.js?v=session2";
import {runTransaction} from "../transport.js";
import {dialog} from "./profile.js?v=session2";
import {toOptimizedSprite,SPRITE_WIDTH,SPRITE_HEIGHT} from "../sprite-image.js?v=vertical1";

const poses={idle:"Parado",talking:"Falando",despair:"Desespero",happy:"Feliz",confused:"Confuso",angry:"Bravo",thinking:"Pensando",shock:"Surpreso",point:"Apontando",sad:"Triste",hurt:"Ferido",interrupt:"Interromper",dead:"Morto"};
const library=()=>collection(db,"spritePacks");
const packs=new Map(), casts=new Map();
let stop, editor, ready=false;
const AC=window.AC;
const fail=e=>AC.error("Falha nos pacotes de sprites. "+e.message);
AC.watchPacks=gm=>{
  if(!gm)return;
  stop=onSnapshot(library(),snap=>{
    packs.clear();
    for(const row of snap.docs)packs.set(row.id,row.data());
    ready=true;clearMissingPacks();
    AC.render();
  },fail);
};
AC.stopPacks=()=>{
  ready=false;stop?.();stop=null;editor?.close();packs.clear();
  casts.forEach(c=>c.off());casts.clear();
};
AC.syncCast=()=>{
  const ids=new Set(AC.S.camps.filter(c=>AC.gm&&c.ownerUid===AC.uid).map(c=>c.id));
  for(const [id,entry] of casts)if(!ids.has(id)){entry.off();casts.delete(id)}
  for(const id of ids)if(!casts.has(id)){
    const entry={};
    casts.set(id,entry);
    entry.off=onSnapshot(collection(db,"campaigns",id,"cast"),rows=>{
      entry.cards=new Map(rows.docs.map(row=>[row.id,row.data().pack]));
      if(ready)clearMissingPacks();
      AC.render();
    },fail);
  }
};
const sorted=()=>[...packs].sort((a,b)=>a[1].name.localeCompare(b[1].name,"pt-BR"));
AC.packPicker=c=>{
  const cards=casts.get(c.camp)?.cards;
  if(!cards || !AC.gm || AC.asPlayer)return "";
  const selected=cards.get(c.id);
  if(!packs.size)return '<a class="pack-link" href="#biblioteca" data-packs>+ Criar pacote de sprites</a>';
  return `<label class="pack-pick">Sprites do Tribunal<select data-assign="${esc(c.id)}" data-room-camp="${esc(c.camp)}">
    <option value="">Sem pacote</option>${sorted().map(([id,p])=>`<option value="${esc(id)}" ${selected===id?"selected":""}>${esc(p.name)}</option>`).join("")}</select></label>`;
};
document.addEventListener("change",async e=>{
  const {assign,roomCamp}=e.target.dataset;
  if(!assign || AC.asPlayer || !casts.has(roomCamp))return;
  const ref=doc(db,"campaigns",roomCamp,"cast",assign);
  try{
    if(e.target.value)await setDoc(ref,{pack:e.target.value});
    else await deleteDoc(ref);
  }catch(err){AC.render();fail(err)}
});
AC.packGallery=query=>{
  const rows=sorted().filter(([,p])=>p.name.toLowerCase().includes(query.trim().toLowerCase()));
  return `<div class="pack-tools"><button class="btn" data-pack="">+ Novo pacote</button></div>
  <div class="grid">${rows.map(([id,p])=>`<article class="card ag pack-card">
    <div class="pic">${p.thumbnail?`<img src="${esc(p.thumbnail)}" alt="">`:esc(p.name[0])}</div>
    <div class="i"><b>${esc(p.name)}</b><small>${p.slots.length} de 8 expressões</small>
    <div class="pack-actions"><button class="btn" data-pack="${esc(id)}">Editar</button>
    <button data-rename-pack="${esc(id)}">Renomear</button>
    <button class="red" data-delete-pack="${esc(id)}">Excluir</button></div></div>
  </article>`).join("")}</div>${rows.length?"":`<p class="campaign-empty">${packs.size?"Nenhum pacote encontrado.":"Crie um pacote para começar a importar as expressões."}</p>`}`;
};
document.addEventListener("click",e=>{
  if(!AC.gm || AC.asPlayer)return;
  if(e.target.closest("[data-packs]"))lt="sprites";
  const b=e.target.closest("[data-pack]");
  if(b)openPack(b.dataset.pack).catch(fail);
  const action=e.target.closest("[data-rename-pack],[data-delete-pack]")?.dataset;
  if(action)managePack(action.renamePack||action.deletePack,!!action.deletePack);
});

async function openPack(id){
  const old=packs.get(id), ref=id?doc(library(),id):doc(library());
  const box=editor=dialog(`<form class="pack-form">
    <div class="row"><h2>${id?"Editar pacote":"Novo pacote"}</h2><button type="button" aria-label="Fechar" data-dismiss>×</button></div>
    <label>Nome do pacote<input required maxlength="60" placeholder="Nome do personagem" name="title" value="${esc(old?.name||"")}"></label>
    <small>Use PNG vertical de ${SPRITE_WIDTH} × ${SPRITE_HEIGHT} px (1:2), com fundo transparente. Expressões sem imagem usam o boneco de teste.</small>
    <div class="pack-slots"></div><output role="status">Carregando…</output>
    <div class="row"><button type="button" data-dismiss>Cancelar</button><button class="btn" disabled>Salvar pacote</button></div>
  </form>`);
  box.classList.add("pack-editor");
  const form=box.querySelector("form"), status=form.querySelector("output"), save=form.querySelector(".btn");
  form.onsubmit=e=>e.preventDefault();
  box.querySelectorAll("[data-dismiss]").forEach(b=>b.onclick=()=>box.close());
  const frames={},changes=new Set();
  if(id){
    try{for(const row of (await getDocs(collection(ref,"frames"))).docs)frames[row.id]=row.data().dataUrl}
    catch(err){status.textContent="Não foi possível carregar as imagens. "+err.message;return}
  }
  if(!box.open)return;
  let pending=0;
  for(const [key,title] of Object.entries(poses)){
    const cell=document.createElement("div");
    form.querySelector(".pack-slots").append(cell);
    cell.innerHTML=`<label><strong>${title}</strong><span><img alt="${title}"><b>+</b></span>
      <input type="file" aria-label="Importar ${title}" accept="image/png,image/jpeg,image/webp"><em></em></label>
      <button type="button" aria-label="Remover ${title}">×</button>`;
    const img=cell.querySelector("img"),input=cell.querySelector("input"),remove=cell.querySelector("button");
    function paint(){
      const url=frames[key];
      remove.hidden=!url;
      cell.querySelector("b").hidden=true;
      cell.querySelector("em").textContent=url?"Trocar":"Importar";
      img.dataset.testSprite=String(!url);
      img.src=url||testSprite(key==="interrupt"?"point":key);
    }
    paint();
    remove.onclick=()=>{delete frames[key];changes.add(key);paint()};
    input.onchange=async()=>{
      const file=input.files[0];if(!file)return;
      input.value="";pending++;save.disabled=input.disabled=remove.disabled=true;
      status.textContent="Preparando imagem…";
      try{
        frames[key]=await toOptimizedSprite(file);
        changes.add(key);paint();status.textContent="";
      }catch(err){status.textContent=err.message}
      finally{input.disabled=remove.disabled=false;save.disabled=--pending>0}
    };
  }
  status.textContent="";save.disabled=false;
  form.onsubmit=async e=>{
    e.preventDefault();
    const name=form.elements.title.value.trim();
    if(!name || pending || save.disabled)return;
    form.querySelectorAll("button,input").forEach(el=>el.disabled=true);
    status.textContent="Salvando…";
    try{
      const slots=Object.keys(poses).filter(key=>frames[key]);
      const thumbnail=slots.length?await toOptimizedSprite(await (await fetch(frames[slots[0]])).blob(),112,144):"";
      await runTransaction(db,async tx=>{
        const current=await tx.get(ref);
        if(current.data()?.version!==old?.version)throw Error("Este pacote mudou. Reabra para ver a nova versão.");
        tx.set(ref,{name,slots,thumbnail,version:(old?.version||0)+1});
        for(const key of changes){
          const frame=doc(ref,"frames",key);
          if(frames[key])tx.set(frame,{dataUrl:frames[key]});else tx.delete(frame);
        }
      });
      box.close();
    }catch(err){
      form.querySelectorAll("button,input").forEach(el=>el.disabled=false);
      status.textContent="Não foi possível salvar. "+err.message;
    }
  };
}

function managePack(id,remove){
  const pack=packs.get(id);
  if(!pack)return;
  const box=editor=dialog(`<form class="pack-form">
    <h2>${remove?"Excluir":"Renomear"} pacote</h2>
    ${remove?`<p>Excluir <strong>${esc(pack.name)}</strong> e todas as suas expressões? As fichas de todas as campanhas ficarão sem este pacote. As fichas serão mantidas.</p>
      <small>Esta ação não pode ser desfeita.</small>`:
      `<label>Nome do pacote<input name="title" required maxlength="60" value="${esc(pack.name)}"></label>`}
    <output role="alert"></output>
    <div class="row"><button type="button">Cancelar</button>
      <button type="submit" class="${remove?"red":"btn"}">${remove?"Excluir pacote":"Salvar nome"}</button></div>
  </form>`);
  const form=box.querySelector("form"),cancel=form.querySelector("button"),field=form.elements.title;
  cancel.onclick=()=>box.close();
  field?.select();
  form.onsubmit=async e=>{
    e.preventDefault();
    const name=field?.value.trim(),status=form.querySelector("output");
    if(!remove&&!name){status.textContent="Informe o nome do pacote.";return}
    if(cancel.disabled)return;
    form.querySelectorAll("button").forEach(el=>el.disabled=true);
    box.oncancel=event=>event.preventDefault();
    try{
      const ref=doc(library(),id);
      await runTransaction(db,async tx=>{
        const current=await tx.get(ref);
        if(current.data()?.version!==pack.version)throw Error("Este pacote mudou. Reabra para ver a nova versão.");
        if(remove){
          for(const pose of Object.keys(poses))tx.delete(doc(ref,"frames",pose));
          tx.delete(ref);
        }else tx.update(ref,{name,version:pack.version+1});
      });
      box.close();
    }catch(err){
      status.textContent=err.message;
      box.oncancel=null;
      form.querySelectorAll("button").forEach(el=>el.disabled=false);
    }
  };
}

// Only the campaign owner can clear a stale assignment. Recheck both documents
// in a transaction so a newer choice always survives a concurrent deletion.
function clearMissingPacks(){
  for(const [campaign,entry] of casts){
    if(!entry.cards)continue;
    for(const [card,pack] of entry.cards){
      if(packs.has(pack))continue;
      const ref=doc(db,"campaigns",campaign,"cast",card);
      runTransaction(db,async tx=>{
        const assignment=await tx.get(ref);
        if(assignment.data()?.pack!==pack)return;
        if(!(await tx.get(doc(library(),pack))).exists())tx.delete(ref);
      }).catch(fail);
    }
  }
}
