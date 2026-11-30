/* Ponto de entrada: liga login → banco de dados → app (que está em js/*.js, scripts clássicos). */
import { configured } from "./firebase.js";
import { watchAuth, loginGoogle, logout, isGM } from "./auth.js";
import { ensureUser, startSync, stopSync, persist, deleteCard, deleteCampaign } from "./database.js";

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
AC.deleteCard = deleteCard;
AC.deleteCampaign = deleteCampaign;
document.addEventListener("click", e => { if (e.target.closest('[data-a="login"]')) AC.login(); });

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
    if (gm) persist().catch(() => {}); /* grava a Biblioteca inicial na primeira vez */
  } catch (e) { console.error(e); AC.status = "out"; AC.error(msg(e)); }
});
