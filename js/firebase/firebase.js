import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signInWithRedirect, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {connectIdentity} from "../transport.js";
export * from "../transport.js";
import { firebaseConfig, configured } from "./config.js?v=20261130-2";

export const app = configured ? initializeApp(firebaseConfig) : null;
export const auth = app && getAuth(app);
connectIdentity(auth);
export const provider = new GoogleAuthProvider();
export { configured, onAuthStateChanged, signInWithPopup, signInWithRedirect, signOut };

