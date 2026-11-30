/* Inicialização do Firebase (App, Authentication e Cloud Firestore).
   É o único arquivo que importa o SDK: para trocar a versão, altere as 3 URLs abaixo. */
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, GoogleAuthProvider, setPersistence, browserLocalPersistence, onAuthStateChanged, signInWithPopup, signInWithRedirect, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, doc, collection, collectionGroup, query, where, orderBy, limit, getDoc, getDocs, setDoc, updateDoc, deleteDoc, onSnapshot, arrayUnion } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { firebaseConfig, configured } from "./config.js?v=20261130-2";

export const app = configured ? initializeApp(firebaseConfig) : null;
export const auth = app && getAuth(app);
/* cache local do Firestore: o site abre rápido e continua funcionando offline */
export const db = app && initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
export const provider = new GoogleAuthProvider();
provider.setCustomParameters({ prompt: "select_account" });
/* mantém o login entre visitas (padrão do Firebase na web, declarado explicitamente) */
if (auth) setPersistence(auth, browserLocalPersistence).catch(() => {});

export { configured, onAuthStateChanged, signInWithPopup, signInWithRedirect, signOut,
  doc, collection, collectionGroup, query, where, orderBy, limit, getDoc, getDocs, setDoc, updateDoc, deleteDoc, onSnapshot, arrayUnion };

