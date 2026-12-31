import {startSocial} from "./social.js?v=network1";
let stopSocial;
import "./packs.js?v=cut1";
import {dialog,loginProfile,editProfile,showProfile} from "./profile.js?v=session2";
/* Ponto de entrada: liga login → banco de dados → app (que está em js/*.js, scripts clássicos). */
import { configured } from "./firebase.js?v=session2";
import { watchAuth, loginGoogle, logout, isGM } from "./auth.js?v=session2";
import { ensureUser, startSync, stopSync, persist, deleteCard, deleteCampaign, createCampaignInvite, disableCampaignInvite, joinCampaign, createTribunal, renameTribunal, deleteTribunal, openTribunal, setTribunalPhase, sendTribunalMessage, castTribunalVote } from "./database.js?v=session2";

const AC = window.AC;
AC.booted = true;
AC.dialog=dialog;
const msg = e => ({
  "auth/popup-closed-by-user": "Login cancelado.",
  "auth/unauthorized-domain": "Domínio não autorizado: adicione este site em Authentication → Settings → Authorized domains.",
  "permission-denied": "Sua conta não tem permissão para acessar esses dados."
}[e.code] || e.message || String(e));

AC.login = async () => { try { AC.err = ""; await loginGoogle(document.getElementById("remember-login")?.checked??true); } catch (e) { AC.error(msg(e)); } };
AC.logout = async () => { try { await logout(); } catch (e) { AC.error(msg(e)); } };
AC.persist = persist;
AC.createTribunal = createTribunal;
AC.renameTribunal=renameTribunal;
AC.deleteTribunal=deleteTribunal;
AC.editProfile=()=>editProfile(AC.uid,AC.profiles[AC.uid]);
AC.showProfile=(uid,campaignId)=>{
  if(!campaignId && uid===AC.uid)return AC.editProfile();
  const master=AC.S.camps.some(c=>c.id===campaignId && c.ownerUid===uid);
  if(AC.profiles[uid])showProfile(AC.profiles[uid],master);
};
AC.openTribunal = openTribunal;
AC.setTribunalPhase = setTribunalPhase;
AC.sendTribunalMessage = sendTribunalMessage;
AC.castTribunalVote = castTribunalVote;
AC.deleteCard = deleteCard;
AC.deleteCampaign = deleteCampaign;
AC.createCampaignInvite = createCampaignInvite;
AC.disableCampaignInvite = disableCampaignInvite;
document.addEventListener("click", e => { if (e.target.closest('[data-a="login"]')) AC.login(); if(e.target.closest("[data-retry]"))location.reload();if(e.target.closest("[data-signout]"))AC.logout(); });

let joiningToken = "";
async function openCampaignInvite() {
  if (AC.status !== "in" || !location.hash.startsWith("#campanha-")) return;
  const token = location.hash.slice("#campanha-".length);
  if (!token || AC.S.camps.some(c => c.id === token) || joiningToken === token) return;
  joiningToken = token;
  try {
    const campaign = await joinCampaign(token);
    const i = AC.S.camps.findIndex(c => c.id === campaign.id);
    if (i >= 0) AC.S.camps[i] = campaign; else AC.S.camps.push(campaign);
    location.hash = "campanha-" + campaign.id;
    AC.render();
  } catch (e) {
    console.error("campaign-invite", e);
    AC.error(e.message || "Não foi possível entrar nesta campanha.");
  } finally { joiningToken = ""; }
}
addEventListener("hashchange", openCampaignInvite);

if (!configured) { AC.status = "setup"; AC.render(); }
else watchAuth(async user => {
  stopSocial?.();stopSocial=null;
  if (!user) { stopSync(); AC.setUser(null); return; }
  AC.status = "loading"; AC.render();
  try {
    const gm = await isGM(user.uid);
    const profile=await loginProfile(user);
    if(!profile)return;
    AC.profiles[user.uid]=profile;
    AC.setUser({ uid:user.uid,name:profile.name,handle:profile.handle,photo:profile.avatar,gm });
    await ensureUser(user);
    await startSync(user, gm);
    AC.status = "in"; AC.setHeader(); AC.render();
    stopSocial=startSocial(user.uid);
    const trial=new URLSearchParams(location.search).get("trial");
    if(trial){
      const destination=new URL("./tribunal.html",location.href);
      destination.search=trial;
      location.replace(destination.href);
      return;
    }
    await openCampaignInvite();
    if (gm) persist().catch(() => {}); /* grava a Biblioteca inicial na primeira vez */
  } catch (e) { console.error(e); AC.status = "sync-error"; AC.error(msg(e)); }
});

