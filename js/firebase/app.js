/* Ponto de entrada: liga login → banco de dados → app (que está em js/*.js, scripts clássicos). */
import { configured } from "./firebase.js?v=20261130-2";
import { watchAuth, loginGoogle, logout, isGM } from "./auth.js?v=20261130-2";
import { ensureUser, startSync, stopSync, persist, deleteCard, deleteCampaign, createCampaignInvite, disableCampaignInvite, joinCampaign, createTribunal, openTribunal, setTribunalPhase, sendTribunalMessage, castTribunalVote } from "./database.js?v=20261212-6";

const AC = window.AC;
AC.booted = true;
const msg = e => ({
  "auth/popup-closed-by-user": "Login cancelado.",
  "auth/unauthorized-domain": "Domínio não autorizado: adicione este site em Authentication → Settings → Authorized domains.",
  "permission-denied": "Sem permissão no Firestore: confira se as regras (firestore.rules) foram publicadas."
}[e.code] || e.message || String(e));

AC.login = async () => { try { AC.err = ""; await loginGoogle(); } catch (e) { AC.error(msg(e)); } };
AC.logout = async () => { stopSync(); try { await logout(); } catch (e) { AC.error(msg(e)); } };
AC.persist = persist;
AC.createTribunal = createTribunal;
AC.openTribunal = openTribunal;
AC.setTribunalPhase = setTribunalPhase;
AC.sendTribunalMessage = sendTribunalMessage;
AC.castTribunalVote = castTribunalVote;
AC.deleteCard = deleteCard;
AC.deleteCampaign = deleteCampaign;
AC.createCampaignInvite = createCampaignInvite;
AC.disableCampaignInvite = disableCampaignInvite;
document.addEventListener("click", e => { if (e.target.closest('[data-a="login"]')) AC.login(); });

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
  if (!user) { stopSync(); AC.setUser(null); return; }
  AC.status = "loading"; AC.render();
  try {
    const gm = await isGM(user.uid);
    AC.setUser({ uid: user.uid, name: user.displayName || user.email, email: user.email, photo: user.photoURL, gm });
    await ensureUser(user);
    await startSync(user, gm);
    AC.status = "in"; AC.setHeader(); AC.render();
    await openCampaignInvite();
    if (gm) persist().catch(() => {}); /* grava a Biblioteca inicial na primeira vez */
  } catch (e) { console.error(e); AC.status = "out"; AC.error(msg(e)); }
});

