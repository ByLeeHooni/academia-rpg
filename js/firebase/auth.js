import {setPersistence,browserLocalPersistence,browserSessionPersistence,indexedDBLocalPersistence} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
/* Login com Google (Firebase Authentication) e verificação do Mestre (GM). */
import { auth, provider, configured, onAuthStateChanged, signInWithPopup, signInWithRedirect, signOut, db, doc, getDoc } from "./firebase.js?v=session2";

/* chama cb(user|null) agora e a cada mudança; a sessão persiste entre visitas */
export const watchAuth = cb => (configured ? onAuthStateChanged(auth, cb) : cb(null));

export async function loginGoogle(remember=true) {
  // Firebase restores its own credentials on startup. The cookie only saves
  // the checkbox choice and never contains a user ID or an auth token.
  try{
    if(remember){
      try{await setPersistence(auth,indexedDBLocalPersistence)}
      catch{await setPersistence(auth,browserLocalPersistence)}
    }else await setPersistence(auth,browserSessionPersistence);
  }catch{throw Error("O navegador bloqueou o armazenamento da sessão. Libere os dados deste site e tente novamente.")}
  const path=new URL("./",location.href).pathname;
  try{
    document.cookie="dsr_remember="+(remember?"1":"0")+"; Path="+path+"; Max-Age=31536000; SameSite=Lax"+(location.protocol==="https:"?"; Secure":"");
  }catch{}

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

