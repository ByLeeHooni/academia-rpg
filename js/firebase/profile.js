import {db,doc,getDoc,collection,query,where,getDocs} from "./firebase.js?v=20261130-2";
import {runTransaction,serverTimestamp,getDocFromServer} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import {logout} from "./auth.js?v=20261130-2";

export const profileRef = uid => doc(db,"profiles",uid);
const handleRef = handle => doc(db,"handles",handle);
const escapeText = value => String(value??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));

const validHandle=h=>!/^(?:__.*__)$/.test(h)&&/^[a-z0-9_][a-z0-9_.]{1,30}[a-z0-9_]$/.test(h)&&!h.includes("..");
const nextChange=p=>p?.handleChangedAt?.toMillis?.()+7*86400000;
const blockedUntil=p=>"Você poderá trocar o @ em "+new Date(nextChange(p)).toLocaleString("pt-BR",{dateStyle:"short",timeStyle:"medium"})+".";
async function saveProfile(uid,profile) {
  const {handle,name}=profile;
  if(!validHandle(handle))
    throw Error("Use de 3 a 32 letras sem acentos, números, pontos ou _. Evite pontos seguidos ou nas pontas.");
  if(!name) throw Error("Informe seu nome de exibição.");
  const cards=await getDocs(query(collection(db,"cards"),where("ownerUid","==",uid)));
  await runTransaction(db,async tx=>{
    const current=(await tx.get(profileRef(uid))).data();
    if(current?.handle!==handle){
      if(nextChange(current)>Date.now())throw Error(blockedUntil(current));
      profile.handleChangedAt=serverTimestamp();
    }else if(current.handleChangedAt)profile.handleChangedAt=current.handleChangedAt;
    const claimed=(await tx.get(handleRef(handle))).data();
    if(claimed && claimed.uid!==uid) throw Error("Esse @usuário já está em uso. Escolha outro.");
    if(current?.handle && current.handle!==handle) tx.delete(handleRef(current.handle));
    if(!claimed) tx.set(handleRef(handle),{uid});
    tx.set(profileRef(uid),profile);
    tx.set(doc(db,"users",uid),{profile:{name,handle}},{merge:true});
    for(const card of cards.docs){
      if(card.data().ownerName===name)continue;
      tx.update(card.ref,{ownerName:name});
      tx.set(doc(db,"pub",card.id),{player:name,ownerUid:uid},{merge:true});
    }
  });
}

export function dialog(content){
  const box=document.createElement("dialog");
  box.className="acad-modal";
  box.innerHTML=content;
  document.body.append(box);
  box.addEventListener("close",()=>box.remove(),{once:true});
  box.showModal();
  return box;
}

export function editProfile(uid,existing,required=false){
  return new Promise(resolve=>{
    const p=existing||{};
    const box=dialog(`<form>
      <div class="identity-cover"><small>Danganronpa: Shattered Reverie</small>
        <label title="Cor da capa">Cor <input type="color" name="accent" value="${escapeText(p.accent||"#654598")}"></label></div>
      <div class="identity-intro"><label class="identity-avatar" title="Alterar avatar"><input type="file" accept="image/png,image/jpeg,image/webp" hidden><img alt=""><b></b><span>Editar</span></label>
        <div><strong></strong><small></small></div></div>
      <div class="identity-fields">
        <h2>${required?"Crie seu perfil":"Meu perfil"}</h2>
        <small>Seu perfil é visível para outros jogadores. Use um apelido se preferir.</small>
        <label>Nome de usuário<div class="handle-field">@<input name="handle" required minlength="3" maxlength="32" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="seu_usuario" value="${escapeText(p.handle)}"></div></label>
        <small class="handle-status" role="status" aria-live="polite"></small>
        <label>Nome de exibição<input name="display" maxlength="40" placeholder="Como vão chamar você?" value="${escapeText(p.name)}"></label>
        <label>Sobre mim<textarea name="bio" maxlength="190" rows="3" placeholder="Conte um pouco sobre você…">${escapeText(p.bio)}</textarea></label>
        <div class="identity-links"><button type="button" data-remove>Remover foto</button><button type="button" data-copy>Copiar UID</button></div>
        <p role="alert"></p>
        <div class="identity-footer"><button type="button" data-cancel>${required?"Sair":"Cancelar"}</button><button class="confirm" type="submit">${required?"Criar perfil":"Salvar alterações"}</button></div>
      </div></form>`);
    const find=q=>box.querySelector(q),form=find("form"),fields=form.elements;
    const image=find(".identity-avatar img"), alert=find('[role="alert"]'),submit=find("[type=submit]");
    let avatar=p.avatar||"", saved=null;
    const handle=()=>fields.handle.value.trim().toLowerCase().replace(/^@/,"");
    const status=find(".handle-status");
    let checkTimer,unlockTimer,request=0;
    function report(text,state=""){
      status.textContent=text;status.dataset.state=state;
    }
    function checkHandle(){
      clearTimeout(checkTimer);clearTimeout(unlockTimer);
      const h=handle(),seq=++request;
      const remaining=nextChange(p)-Date.now();
      fields.handle.readOnly=remaining>0;
      if(remaining>0){
        report(blockedUntil(p));
        unlockTimer=setTimeout(checkHandle,remaining+10);
        return;
      }
      if(!h||h===p.handle){report("O @ é único e pode ser alterado a cada 7 dias.");return}
      if(!validHandle(h)){report("Use 3 a 32 letras sem acento, números, pontos ou _.","bad");return}
      report("Verificando @"+h+"…");
      checkTimer=setTimeout(async()=>{
        try{
          const snap=await getDocFromServer(handleRef(h));
          if(seq!==request)return;
          if(snap.exists()&&snap.data().uid!==uid)report("@"+h+" já está em uso.","bad");
          else report("@"+h+" disponível. Nova troca em 7 dias.","ok");
        }catch{if(seq===request)report("Não foi possível verificar agora. Tente salvar para conferir novamente.")}
      },350);
    }
    fields.handle.oninput=checkHandle;checkHandle();
    box.addEventListener("close",()=>{request++;clearTimeout(checkTimer);clearTimeout(unlockTimer)},{once:true});
    const name=()=>fields.display.value.trim()||handle();
    function preview(){
      box.style.setProperty("--cover",fields.accent.value);
      find(".identity-intro strong").textContent=name()||"Seu nome";
      find(".identity-intro small").textContent="@"+(handle()||"seu_usuario");
      find(".identity-avatar b").textContent=avatar?"":(name()||"?")[0].toUpperCase();
      image.hidden=!avatar;
      if(avatar)image.src=avatar;
      find("[data-remove]").hidden=!avatar;
    }
    form.oninput=()=>{alert.textContent="";preview()};preview();
    find("[data-remove]").onclick=()=>{avatar="";preview()};
    find("[data-copy]").onclick=async e=>{
      try{await navigator.clipboard.writeText(uid);find("[data-copy]").textContent="UID copiado"}catch{alert.textContent=uid}
    };
    find("[type=file]").onchange=async e=>{
      const file=e.target.files[0];if(!file)return;
      submit.disabled=true;
      try{
        const bitmap=await createImageBitmap(file);
        const size=Math.min(bitmap.width,bitmap.height);
        const canvas=document.createElement("canvas");
        canvas.width=canvas.height=192;
        canvas.getContext("2d").drawImage(bitmap,(bitmap.width-size)/2,(bitmap.height-size)/2,size,size,0,0,192,192);
        bitmap.close();avatar=canvas.toDataURL("image/webp",.84);preview();
      }catch{alert.textContent="Não foi possível abrir a foto."}
      finally{submit.disabled=false;e.target.value=""}
    };
    box.oncancel=e=>{if(required||submit.disabled)e.preventDefault()};
    find("[data-cancel]").onclick=async()=>{
      if(submit.disabled)return;
      if(required)await logout();
      box.close();
    };
    box.addEventListener("close",()=>resolve(saved),{once:true});
    form.onsubmit=async e=>{
      e.preventDefault();if(submit.disabled)return;
      submit.disabled=true;alert.textContent="";
      try{
        const profile={handle:handle(),name:name(),avatar,bio:fields.bio.value.trim(),accent:fields.accent.value};
        await saveProfile(uid,profile);saved=profile;box.close();
      }catch(err){alert.textContent=err.message;submit.disabled=false}
    };
    (fields.handle.readOnly?fields.display:fields.handle).focus();
  });
}

export async function loginProfile(user){
  const existing=await getDoc(profileRef(user.uid));
  if(existing.exists())return existing.data();
  return editProfile(user.uid,null,true);
}

export function showProfile(p,master=false){
  const box=dialog(`<div class="identity-cover"><small>Danganronpa: Shattered Reverie</small><button type="button" aria-label="Fechar">×</button></div>
    <div class="identity-intro"><div class="identity-avatar">${p.avatar?'<img src="'+escapeText(p.avatar)+'" alt="">':escapeText(p.name[0])}</div>
    <div><strong>${escapeText(p.name)}</strong><small>@${escapeText(p.handle)}</small></div></div>
    <div class="identity-fields">${master?'<span class="master-badge">Mestre da campanha</span>':""}<h2>Sobre mim</h2><div class="identity-bio">${escapeText(p.bio||"Sem biografia.")}</div></div>`);
  box.style.setProperty("--cover",p.accent);
  box.querySelector("button").onclick=()=>box.close();
}
