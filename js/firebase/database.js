/* Cloud Firestore: cria o usuário, sincroniza em tempo real e salva automaticamente.
   Coleções:  users/{uid} (+ private/secrets) · pub/{uid} · shared/meta · gm/data · pend/{id} · log/{id} · gms/{uid} */
import { db, doc, collection, collectionGroup, query, where, orderBy, limit, getDoc, setDoc, updateDoc, deleteDoc, onSnapshot } from "./firebase.js";
import { toDoc, fromDoc, pubPlayer, pubFull, cardFromPub } from "./mapper.js";

const cj = v => JSON.stringify(v, (k, x) => x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map(y => [y, x[y]])) : x);
const clean = x => JSON.parse(JSON.stringify(x));
const LAST = {}, LOADED = {}, KNOWN = new Set(), SECRETS = {}, NOTES = {};
let unsubs = [];
const A = () => window.AC;

/* ---------- primeiro acesso ---------- */
export async function ensureUser(user) {
  const ref = doc(db, "users", user.uid), snap = await getDoc(ref);
  const profile = { name: user.displayName || "", email: user.email || "", photoURL: user.photoURL || "" };
  if (!snap.exists()) {
    const c = A().newCard(profile.name || "Novo ID Card");
    await setDoc(ref, { profile, ...toDoc(c) });
    await setDoc(doc(db, "pub", user.uid), pubPlayer(c), { merge: true });
  } else await setDoc(ref, { profile }, { merge: true });
}

/* ---------- aplicar dados recebidos ---------- */
const applyNotes = () => A().S.camps.forEach(o => { if (o.shield && o.id in NOTES) o.notes = NOTES[o.id]; });
const metaDoc = S => ({ camps: S.camps.map(o => { const x = { ...o }; if (o.shield) delete x.notes; return x; }), lib: S.lib });
const gmDoc = S => ({ threats: S.threats, notes: Object.fromEntries(S.camps.filter(o => o.shield && o.notes !== undefined).map(o => [o.id, o.notes])) });

function applyUser(id, d, pending) {
  const a = A(), S = a.S;
  if (a.uid !== id && !a.gm) return;
  const c = fromDoc(id, d), old = S.chars.find(x => x.id === id), k = "u:" + id, j = cj(toDoc(c));
  if (LAST[k] === j || (pending && LOADED[k])) return; /* eco do que acabamos de salvar */
  c.sec = old ? old.sec : JSON.parse(JSON.stringify(SECRETS[id] || {}));
  LAST[k] = j; LOADED[k] = 1;
  if (old) S.chars[S.chars.indexOf(old)] = c; else S.chars.push(c);
  S.chars.sort((x, y) => (x.ts || 0) - (y.ts || 0));
  a.markSeen(c);
}
function applySecret(id, d) {
  SECRETS[id] = d.sec || {}; LAST["s:" + id] = cj(SECRETS[id]);
  const c = A().S.chars.find(x => x.id === id); if (c) c.sec = JSON.parse(JSON.stringify(SECRETS[id]));
}
const pendSnap = snap => {
  const S = A().S;
  snap.docChanges().forEach(ch => {
    const id = ch.doc.id;
    if (ch.type === "removed") { KNOWN.delete(id); S.pend = S.pend.filter(q => q.id !== id); }
    else { KNOWN.add(id); const q = ch.doc.data(), i = S.pend.findIndex(x => x.id === id); if (i >= 0) S.pend[i] = q; else S.pend.push(q); }
  });
  A().pendToasts();
};
const logSnap = snap => {
  const S = A().S;
  snap.docChanges().forEach(ch => {
    const id = ch.doc.id, e = ch.doc.data(), i = S.log.findIndex(x => x.id === id);
    if (ch.type === "removed") { if (i >= 0) S.log.splice(i, 1); return; }
    LAST["l:" + id] = cj(e);
    if (i >= 0) { if (S.log[i].uid !== A().uid || (S.log[i].t1 || 0) < e.t1) S.log[i] = e; } else S.log.push(e);
  });
  S.log.sort((x, y) => x.t0 - y.t0);
};

/* ---------- tempo real ---------- */
export function startSync(user, gm) {
  stopSync();
  const a = A(), S = a.S, uid = user.uid, ps = [];
  const on = (ref, name, fn) => ps.push(new Promise(res => {
    let first = true; const done = () => { if (first) { first = false; res(); } };
    unsubs.push(onSnapshot(ref, snap => { try { a.keepTyping(() => fn(snap)); } catch (e) { console.error(name, e); } LOADED[name] = 1; done(); },
      err => { console.error(name, err); a.error("Falha ao sincronizar (" + name + "): " + (err.code || err.message)); done(); }));
  }));

  on(doc(db, "shared", "meta"), "meta", snap => {
    if (!snap.exists()) { if (gm && !S.camps.length) S.lib = a.libSeed(); return; }
    const d = snap.data(), j = cj(d); if (LAST.meta === j) return; LAST.meta = j;
    S.camps = d.camps || []; S.lib = Object.assign({ powers: [], rit: [], inv: [], ult: [] }, d.lib || {}); applyNotes();
  });
  on(collection(db, "pub"), "pub", snap => snap.docChanges().forEach(ch => {
    if (ch.type === "removed") delete S.pub[ch.doc.id]; else S.pub[ch.doc.id] = cardFromPub(ch.doc.id, ch.doc.data());
  }));
  if (gm) {
    on(collection(db, "users"), "users", snap => snap.docChanges().forEach(ch => {
      if (ch.type === "removed") S.chars = S.chars.filter(x => x.id !== ch.doc.id);
      else applyUser(ch.doc.id, ch.doc.data(), ch.doc.metadata.hasPendingWrites);
    }));
    on(collectionGroup(db, "private"), "secrets", snap => snap.docChanges().forEach(ch => {
      if (ch.doc.id === "secrets" && ch.type !== "removed") applySecret(ch.doc.ref.parent.parent.id, ch.doc.data());
    }));
    on(doc(db, "gm", "data"), "gmd", snap => {
      if (!snap.exists()) return;
      const d = snap.data(); S.threats = d.threats || []; Object.assign(NOTES, d.notes || {}); applyNotes(); LAST.gmd = cj(gmDoc(S));
    });
    on(collection(db, "pend"), "pend", pendSnap);
    on(query(collection(db, "log"), orderBy("t1", "desc"), limit(600)), "log", logSnap);
  } else {
    on(doc(db, "users", uid), "users", snap => { if (snap.exists()) applyUser(uid, snap.data(), snap.metadata.hasPendingWrites); });
    on(query(collection(db, "pend"), where("cid", "==", uid)), "pend", pendSnap);
  }
  return Promise.race([Promise.all(ps), new Promise(r => setTimeout(r, 10000))]);
}
export function stopSync() {
  unsubs.forEach(u => u()); unsubs = [];
  [LAST, LOADED, SECRETS, NOTES].forEach(o => Object.keys(o).forEach(k => delete o[k])); KNOWN.clear();
}

/* ---------- salvamento automático (só o que mudou) ---------- */
export async function persist() {
  const a = A(), S = a.S, gm = a.gm, uid = a.uid, jobs = [];
  if (!uid) return;
  const put = (k, data, fn) => { const j = cj(data); if (LAST[k] !== j) jobs.push(fn().then(() => { LAST[k] = j; })); };
  for (const c of S.chars) {
    if (!gm && c.uid !== uid) continue;
    const id = c.id, d = toDoc(c), p = gm ? pubFull(c) : pubPlayer(c);
    put("u:" + id, d, () => updateDoc(doc(db, "users", id), d));
    put("p:" + id, p, () => setDoc(doc(db, "pub", id), p, { merge: !gm }));
    if (gm && LOADED.secrets) put("s:" + id, c.sec || {}, () => setDoc(doc(db, "users", id, "private", "secrets"), { sec: clean(c.sec || {}) }));
  }
  if (gm && LOADED.meta) { const d = clean(metaDoc(S)); put("meta", d, () => setDoc(doc(db, "shared", "meta"), d)); }
  if (gm && LOADED.gmd) { const d = clean(gmDoc(S)); put("gmd", d, () => setDoc(doc(db, "gm", "data"), d)); }
  S.pend.forEach(q => { if (!KNOWN.has(q.id)) { KNOWN.add(q.id); jobs.push(setDoc(doc(db, "pend", q.id), clean(q))); } });
  [...KNOWN].forEach(id => { if (!S.pend.some(q => q.id === id)) { KNOWN.delete(id); jobs.push(deleteDoc(doc(db, "pend", id))); } });
  (S.log || []).forEach(e => { if (e.uid === uid) put("l:" + e.id, e, () => setDoc(doc(db, "log", e.id), clean(e))); });
  await Promise.all(jobs);
}
