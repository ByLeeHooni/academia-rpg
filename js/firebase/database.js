/* Firestore: cartões e campanhas isolados por documento e protegidos por UID. */
import { db, doc, collection, query, where, orderBy, limit, getDoc, getDocs, setDoc, updateDoc, deleteDoc, onSnapshot, arrayUnion } from "./firebase.js?v=20261130-2";
import { toDoc, fromDoc, pubPlayer, cardFromPub } from "./mapper.js?v=20261130-2";

const cj = v => JSON.stringify(v, (k, x) => x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map(y => [y, x[y]])) : x);
const clean = x => JSON.parse(JSON.stringify(x));
const LAST = {}, LOADED = {}, KNOWN = new Set(), NOTES = {}, SECRETS = {};
let unsubs = [];
const A = () => window.AC;
const cardDoc = c => ({ ...toDoc(c), ownerUid: c.uid, ownerName: c.player || "", sharedWith: [...new Set(c.sharedWith || [])] });

/* Mantém o cartão antigo e o copia para a nova coleção no primeiro login. */
export async function ensureUser(user) {
  const profile = { name: user.displayName || "", email: user.email || "", photoURL: user.photoURL || "" };
  const ref = doc(db, "users", user.uid), snap = await getDoc(ref);
  const old = snap.exists() ? snap.data() : {};
  await setDoc(ref, { profile, cardsInitialized: !!old.cardsInitialized }, { merge: true });
  const own = await getDocs(query(collection(db, "cards"), where("ownerUid", "==", user.uid)));
  if (!own.empty) {
    if (old.character && A().gm) {
      const sec = await getDoc(doc(db, "users", user.uid, "private", "secrets"));
      if (sec.exists()) await setDoc(doc(db, "cards", own.docs[0].id, "private", "secrets"), { sec: sec.data().sec || {} });
    }
    await setDoc(ref, { profile, cardsInitialized: true });
    return;
  }
  if (old.cardsInitialized) return;
  let c;
  if (old.character) c = fromDoc(user.uid, old);
  else c = A().newCard(profile.name || "Novo ID Card");
  if (A().gm) {
    const sec = await getDoc(doc(db, "users", user.uid, "private", "secrets"));
    c.sec = sec.exists() ? (sec.data().sec || {}) : {};
  }
  c.id = user.uid; c.uid = user.uid; c.player = profile.name; c.sharedWith = [];
  await setDoc(doc(db, "cards", c.id), cardDoc(c));
  if (A().gm && c.sec) await setDoc(doc(db, "cards", c.id, "private", "secrets"), { sec: clean(c.sec) });
  await setDoc(doc(db, "pub", c.id), pubPlayer(c));
  await setDoc(ref, { profile, cardsInitialized: true });
}

const metaDoc = S => ({ lib: S.lib });
const gmDoc = S => ({ threats: S.threats, notes: Object.fromEntries(S.camps.filter(o => o.shield && o.notes !== undefined).map(o => [o.id, o.notes])) });
const campaignDoc = o => { const d = { ...o }; delete d.inviteToken; delete d.inviteEnabled; delete d.inviteLoaded; if (d.shield) delete d.notes; return clean(d); };
const applyNotes = () => A().S.camps.forEach(o => { if (o.shield && o.id in NOTES) o.notes = NOTES[o.id]; });
const markCard = (id, d, removed = false) => {
  const S = A().S, i = S.chars.findIndex(c => c.id === id);
  if (removed) { if (i >= 0) S.chars.splice(i, 1); return; }
  const c = fromDoc(id, d); c.uid = d.ownerUid || id; c.sharedWith = d.sharedWith || [];
  c.player = d.ownerName || c.player || "";
  c.sec = i >= 0 ? (S.chars[i].sec || {}) : (SECRETS[id] || {});
  if (i >= 0) S.chars[i] = { ...S.chars[i], ...c }; else S.chars.push(c);
  S.chars.sort((x, y) => (x.ts || 0) - (y.ts || 0)); A().markSeen(c);
};
const cardSnapshot = snap => snap.docChanges().forEach(ch => markCard(ch.doc.id, ch.doc.data(), ch.type === "removed"));
const campaignSnapshot = snap => {
  const S = A().S;
  snap.docChanges().forEach(ch => {
    const i = S.camps.findIndex(c => c.id === ch.doc.id);
    if (ch.type === "removed") { if (i >= 0) S.camps.splice(i, 1); }
    else {
      const previous = i >= 0 ? S.camps[i] : {}, o = { ...previous, id: ch.doc.id, ...ch.doc.data() };
      if (i >= 0) S.camps[i] = o; else S.camps.push(o);
      if (o.ownerUid === A().uid && A().gm && !o.inviteLoaded) {
        o.inviteLoaded = true;
        getDoc(doc(db, "campaigns", o.id, "private", "invite")).then(invite => {
          if (invite.exists()) { o.inviteToken = invite.data().token || ""; o.inviteEnabled = !!invite.data().enabled; }
          A().render();
        }).catch(err => console.error("campaign-invite", err));
      }
    }
  });
  applyNotes();
  if (snap.docChanges().length) A().render();
};
const pendSnap = snap => {
  const S = A().S;
  snap.docChanges().forEach(ch => {
    const id = ch.doc.id, i = S.pend.findIndex(x => x.id === id);
    if (ch.type === "removed") { KNOWN.delete(id); if (i >= 0) S.pend.splice(i, 1); }
    else { KNOWN.add(id); const q = ch.doc.data(); if (i >= 0) S.pend[i] = q; else S.pend.push(q); }
  });
  A().pendToasts();
};
const logSnap = snap => {
  const S = A().S;
  snap.docChanges().forEach(ch => {
    const id = ch.doc.id, i = S.log.findIndex(x => x.id === id);
    if (ch.type === "removed") { if (i >= 0) S.log.splice(i, 1); return; }
    const e = ch.doc.data(); if (i >= 0) S.log[i] = e; else S.log.push(e);
  });
  S.log.sort((x, y) => x.t0 - y.t0);
};
const on = (ref, name, fn) => new Promise(resolve => {
  let first = true; const done = () => { if (first) { first = false; resolve(); } };
  unsubs.push(onSnapshot(ref, snap => { try { A().keepTyping(() => fn(snap)); } catch (e) { console.error(name, e); } LOADED[name] = 1; done(); },
    err => { console.error(name, err); A().error("Falha ao sincronizar (" + name + "): " + (err.code || err.message)); done(); }));
});

export async function startSync(user, gm) {
  stopSync();
  const a = A(), S = a.S, uid = user.uid, ps = [];
  ps.push(on(query(collection(db, "cards"), where("ownerUid", "==", uid)), "cards-own", cardSnapshot));
  ps.push(on(query(collection(db, "cards"), where("sharedWith", "array-contains", uid)), "cards-shared", cardSnapshot));
  ps.push(on(query(collection(db, "campaigns"), where("ownerUid", "==", uid)), "campaigns-own", campaignSnapshot));
  ps.push(on(query(collection(db, "campaigns"), where("members", "array-contains", uid)), "campaigns-member", campaignSnapshot));
  ps.push(on(doc(db, "shared", "meta"), "meta", snap => {
    if (!snap.exists()) { if (gm && !Object.keys(S.lib).length) S.lib = a.libSeed(); return; }
    const d = snap.data(); S.lib = Object.assign({ powers: [], rit: [], inv: [], ult: [] }, d.lib || {});
  }));
  ps.push(on(collection(db, "pub"), "pub", snap => snap.docChanges().forEach(ch => {
    if (ch.type === "removed") delete S.pub[ch.doc.id]; else S.pub[ch.doc.id] = cardFromPub(ch.doc.id, ch.doc.data());
  })));
  if (gm) ps.push(on(doc(db, "gm", "data"), "gmd", snap => {
    if (!snap.exists()) return;
    const d = snap.data(); S.threats = d.threats || []; Object.assign(NOTES, d.notes || {}); applyNotes();
  }));
  ps.push(on(gm ? collection(db, "pend") : query(collection(db, "pend"), where("uid", "==", uid)), "pend", pendSnap));
  if (gm) ps.push(on(query(collection(db, "log"), orderBy("t1", "desc"), limit(600)), "log", logSnap));
  await Promise.race([Promise.all(ps), new Promise(r => setTimeout(r, 10000))]);
  /* Migrate old campaign records once; subsequent sessions use per-campaign documents. */
  if (gm) {
    const old = await getDoc(doc(db, "shared", "meta"));
    const camps = old.exists() ? (old.data().camps || []) : [];
    if (camps.length) {
      const notes = {};
      await Promise.all(camps.map(o => {
        const d = { ...o, ownerUid: uid, members: o.members || [] };
        if (d.shield) { notes[d.id] = d.notes || ""; delete d.notes; }
        return setDoc(doc(db, "campaigns", o.id), d, { merge: true });
      }));
      if (Object.keys(notes).length) {
        const g = await getDoc(doc(db, "gm", "data")), data = g.exists() ? g.data() : {};
        await setDoc(doc(db, "gm", "data"), { ...data, notes: { ...(data.notes || {}), ...notes } }, { merge: true });
      }
      await updateDoc(doc(db, "shared", "meta"), { camps: [] });
    }
  }
}
export function stopSync() {
  unsubs.forEach(u => u()); unsubs = [];
  Object.keys(LAST).forEach(k => delete LAST[k]); Object.keys(LOADED).forEach(k => delete LOADED[k]); Object.keys(NOTES).forEach(k => delete NOTES[k]); Object.keys(SECRETS).forEach(k => delete SECRETS[k]); KNOWN.clear();
}
export async function deleteCard(id) {
  const a = A(), c = a.S.chars.find(x => x.id === id);
  if (!c || c.uid !== a.uid) throw new Error("Só o criador pode excluir esta ficha.");
  await deleteDoc(doc(db, "cards", id, "private", "secrets"));
  await deleteDoc(doc(db, "pub", id));
  await deleteDoc(doc(db, "cards", id));
  await setDoc(doc(db, "users", a.uid), { profile: { name: a.name, email: a.email, photoURL: a.photo }, cardsInitialized: true }, { merge: true });
}
export async function deleteCampaign(id) {
  const a = A(), o = a.S.camps.find(c => c.id === id);
  if (!o || o.ownerUid !== a.uid || !a.gm) throw new Error("Só o mestre criador pode excluir esta campanha.");
  const privateRef = doc(db, "campaigns", id, "private", "invite"), invite = await getDoc(privateRef);
  if (invite.exists() && invite.data().token) await deleteDoc(doc(db, "campaignInvites", invite.data().token));
  await deleteDoc(privateRef);
  await deleteDoc(doc(db, "campaigns", id));
}
export async function createCampaignInvite(id) {
  const a = A(), o = a.S.camps.find(c => c.id === id);
  if (!o || o.ownerUid !== a.uid || !a.gm) throw new Error("Só o mestre criador pode gerar o convite.");
  const privateRef = doc(db, "campaigns", id, "private", "invite"), old = await getDoc(privateRef);
  if (old.exists() && old.data().enabled && old.data().token) {
    o.inviteToken = old.data().token; o.inviteEnabled = true; o.inviteLoaded = true;
    return o.inviteToken;
  }
  const token = crypto.randomUUID().replace(/-/g, "");
  await setDoc(doc(db, "campaignInvites", token), { token, campaignId: id, ownerUid: a.uid });
  await setDoc(privateRef, { token, enabled: true });
  o.inviteToken = token; o.inviteEnabled = true; o.inviteLoaded = true;
  return token;
}
export async function disableCampaignInvite(id) {
  const a = A(), o = a.S.camps.find(c => c.id === id);
  if (!o || o.ownerUid !== a.uid || !a.gm) throw new Error("Só o mestre criador pode desativar o convite.");
  const privateRef = doc(db, "campaigns", id, "private", "invite"), invite = await getDoc(privateRef);
  if (invite.exists() && invite.data().token) await deleteDoc(doc(db, "campaignInvites", invite.data().token));
  await setDoc(privateRef, { token: "", enabled: false });
  o.inviteToken = ""; o.inviteEnabled = false; o.inviteLoaded = true;
}
export async function joinCampaign(token) {
  const a = A();
  if (!a.uid || !token) throw new Error("Entre na sua conta para usar o convite.");
  const invite = await getDoc(doc(db, "campaignInvites", token));
  if (!invite.exists()) throw new Error("Este link de convite é inválido ou foi desativado.");
  const data = invite.data(), id = data.campaignId;
  if (typeof id !== "string" || !id) throw new Error("Convite inválido.");
  const claimRef = doc(db, "campaignJoinClaims", a.uid);
  await setDoc(claimRef, { uid: a.uid, token, campaignId: id });
  await updateDoc(doc(db, "campaigns", id), { members: arrayUnion(a.uid) });
  const campaign = await getDoc(doc(db, "campaigns", id));
  await deleteDoc(claimRef).catch(() => {});
  if (!campaign.exists()) throw new Error("A campanha não existe mais.");
  return { id, ...campaign.data() };
}
export async function persist() {
  const a = A(), S = a.S, uid = a.uid, jobs = [];
  if (!uid) return;
  for (const c of S.chars) if (c.uid === uid) {
    const d = cardDoc(c), p = pubPlayer(c);
    jobs.push(setDoc(doc(db, "cards", c.id), d));
    jobs.push(setDoc(doc(db, "pub", c.id), { ...p, ownerUid: uid }));
    if (a.gm) jobs.push(setDoc(doc(db, "cards", c.id, "private", "secrets"), { sec: clean(c.sec || {}) }));
  }
  if (a.gm && LOADED.meta) jobs.push(setDoc(doc(db, "shared", "meta"), clean(metaDoc(S)), { merge: true }));
  if (a.gm && LOADED.gmd) jobs.push(setDoc(doc(db, "gm", "data"), clean(gmDoc(S))));
  for (const o of S.camps) if (o.ownerUid === uid) jobs.push(setDoc(doc(db, "campaigns", o.id), campaignDoc(o)));
  S.pend.forEach(q => { if (!KNOWN.has(q.id)) { KNOWN.add(q.id); jobs.push(setDoc(doc(db, "pend", q.id), clean(q))); } });
  [...KNOWN].forEach(id => { if (!S.pend.some(q => q.id === id)) { KNOWN.delete(id); jobs.push(deleteDoc(doc(db, "pend", id))); } });
  (S.log || []).forEach(e => { if (e.uid === uid) jobs.push(setDoc(doc(db, "log", e.id), clean(e))); });
  await Promise.all(jobs);
}

