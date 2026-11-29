/* ─────────────────────────────────────────────────────────────
   COLE AQUI as chaves do seu projeto Firebase.
   Onde encontrar: Console do Firebase → ⚙ Configurações do projeto →
   "Seus apps" → app Web → "Configuração do SDK" (opção "Config").
   Passo a passo completo: docs/FIREBASE.md
   Estas chaves são públicas por natureza; a segurança vem das regras
   do Firestore (firestore.rules).
   ───────────────────────────────────────────────────────────── */
export const firebaseConfig = {
  apiKey: "AIzaSyChGr2zH9N-Zt0LiOX8hu75uAc2cStaJjE",
  authDomain: "academia-rpg.firebaseapp.com",
  projectId: "academia-rpg",
  storageBucket: "academia-rpg.firebasestorage.app",
  messagingSenderId: "1022743039105",
  appId: "1:1022743039105:web:707a3323d9595fd5439180",
  measurementId: "G-MMN6VWK0HK"
};

/* false enquanto as chaves acima ainda forem os valores de exemplo */
export const configured = !Object.values(firebaseConfig).some(v => /COLE_AQUI|SEU-PROJETO|0000000/.test(v));
