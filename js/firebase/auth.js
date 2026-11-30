/* Login com Google (Firebase Authentication) e verificação do Mestre (GM). */
import { auth, provider, configured, onAuthStateChanged, signInWithPopup, signInWithRedirect, signOut, db, doc, getDoc } from "./firebase.js?v=20261130-2";

/* chama cb(user|null) agora e a cada mudança; a sessão persiste entre visitas */
export const watchAuth = cb => (configured ? onAuthStateChanged(auth, cb) : cb(null));

export async function loginGoogle() {
  try { return await signInWithPopup(auth, provider); }
  catch (e) {
    /* celulares e navegadores que bloqueiam pop-up: usa redirecionamento */
    if (["auth/popup-blocked", "auth/operation-not-supported-in-this-environment"].includes(e.code)) return signInWithRedirect(auth, provider);
    throw e;
  }
}
export const logout = () => signOut(auth);

/* o Mestre é quem tem o documento gms/{uid} (criado só pelo Console do Firebase) */
export async function isGM(uid) {
  try { return (await getDoc(doc(db, "gms", uid))).exists(); } catch (e) { return false; }
}

