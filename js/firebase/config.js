/* ─────────────────────────────────────────────────────────────
   COLE AQUI as chaves do seu projeto Firebase.
   Onde encontrar: Console do Firebase → ⚙ Configurações do projeto →
   "Seus apps" → app Web → "Configuração do SDK" (opção "Config").
   Passo a passo completo: docs/FIREBASE.md
   Estas chaves são públicas por natureza; a segurança vem das regras
   do Firestore (firestore.rules).
   ───────────────────────────────────────────────────────────── */
export const firebaseConfig = {
  apiKey: "COLE_AQUI",
  authDomain: "SEU-PROJETO.firebaseapp.com",
  projectId: "SEU-PROJETO",
  storageBucket: "SEU-PROJETO.appspot.com",
  messagingSenderId: "000000000000",
  appId: "1:000000000000:web:0000000000000000"
};

/* false enquanto as chaves acima ainda forem os valores de exemplo */
export const configured = !Object.values(firebaseConfig).some(v => /COLE_AQUI|SEU-PROJETO|0000000/.test(v));
