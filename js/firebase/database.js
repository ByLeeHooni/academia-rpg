import {profileRef} from "./profile.js?v=session2";
import {writeBatch,getDocsFromServer} from "../transport.js";
/* PostgreSQL: cartões e campanhas isolados por documento e protegidos por UID. */
import { db, doc, collection, query, where, orderBy, limit, getDoc, getDocs, setDoc, updateDoc, deleteDoc, onSnapshot, arrayUnion } from "./firebase.js?v=session2";
import { toDoc, fromDoc, pubPlayer, cardFromPub } from "./mapper.js?v=20261130-2";

const cj = v => JSON.stringify(v, (k, x) => x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map(y => [y, x[y]])) : x);
const clean = x => JSON.parse(JSON.stringify(x));
const LAST = {}, LOADED = {}, KNOWN = new Set(), NOTES = {}, SECRETS = {};
let unsubs = [];
const tribunalCampaignUnsubs = new Map();
const LEGACY_TRIBUNAL_MIGRATED = new Set();
let activeTribunalVotesUnsub = null;
const A = () => window.AC;
const cardDoc = c => ({ ...toDoc(c), ownerUid: c.uid, ownerName: c.player || "", sharedWith: [...new Set(c.sharedWith || [])] });

/* Mantém o cartão antigo e o copia para a nova coleção no primeiro login. */
export async function ensureUser(user) {
  const profile = {name:A().name,handle:A().handle};
  const ref=doc(db,"users",user.uid), old=(await getDoc(ref)).data()||{};
  if(old.cardsInitialized)return;
  if(!old.character){
    await setDoc(ref,{profile,cardsInitialized:true},{merge:true});
    return;
  }
  const own = await getDocs(query(collection(db, "cards"), where("ownerUid", "==", user.uid)));
  if (!own.empty) {
    if (old.character && A().gm) {
      const sec = await getDoc(doc(db, "users", user.uid, "private", "secrets"));
      if (sec.exists()) await setDoc(doc(db, "cards", own.docs[0].id, "private", "secrets"), { sec: sec.data().sec || {} });
    }
    await setDoc(ref, { profile, cardsInitialized: true },{merge:true});
    return;
  }
  const c=fromDoc(user.uid,old);
  if (A().gm) {
    const sec = await getDoc(doc(db, "users", user.uid, "private", "secrets"));
    c.sec = sec.exists() ? (sec.data().sec || {}) : {};
  }
  c.id = user.uid; c.uid = user.uid; c.player = profile.name; c.sharedWith = [];
  await setDoc(doc(db, "cards", c.id), cardDoc(c));
  if (A().gm && c.sec) await setDoc(doc(db, "cards", c.id, "private", "secrets"), { sec: clean(c.sec) });
  await setDoc(doc(db, "pub", c.id), pubPlayer(c));
  await setDoc(ref, { profile, cardsInitialized: true },{merge:true});
}

const metaDoc = S => ({ lib: S.lib });
const gmDoc = S => ({ threats: S.threats, notes: Object.fromEntries(S.camps.filter(o => o.shield && o.notes !== undefined).map(o => [o.id, o.notes])) });
const campaignDoc = o => { const d = { ...o }; delete d.inviteToken; delete d.inviteEnabled; delete d.inviteLoaded; if (d.shield) delete d.notes; return clean(d); };
const applyNotes = () => A().S.camps.forEach(o => { if (o.shield && o.id in NOTES) o.notes = NOTES[o.id]; });
const snapshots=new Map(), privateFeeds=new Map();
const mayManage=c=>A().gm && A().S.camps.some(o=>o.ownerUid===A().uid && o.id===c.camp);
function syncPrivate(c){
  const id=c.id;
  if(!A().gm || !(c.uid===A().uid || mayManage(c))){
    privateFeeds.get(id)?.();privateFeeds.delete(id);delete SECRETS[id];c.sec={};return;
  }
  if(privateFeeds.has(id))return;
  privateFeeds.set(id,onSnapshot(doc(db,"cards",id,"private","secrets"),snap=>{
    const card=A().S.chars.find(item=>item.id===id);
    if(!card || !privateFeeds.has(id))return;
    A().keepTyping(()=>{
      SECRETS[id]=snap.data()?.sec||{};
      card.sec=clean(SECRETS[id]);
    });
  },err=>{if(err.code!=="permission-denied")A().error(err.message)}));
}
const markCard = (id, d, removed = false) => {
  const S = A().S, i = S.chars.findIndex(c => c.id === id);
  if (removed) { snapshots.delete(id);privateFeeds.get(id)?.();privateFeeds.delete(id);delete SECRETS[id];if (i >= 0) S.chars.splice(i, 1); return; }
  const c = fromDoc(id, d); c.uid = d.ownerUid || id; c.sharedWith = d.sharedWith || [];
  c.player = A().profiles[c.uid]?.name || d.ownerName || c.player || "";
  c.sec = i >= 0 ? (S.chars[i].sec || {}) : (SECRETS[id] || {});
  snapshots.set(id,cardDoc(c));
  syncPrivate(c);
  if (i >= 0) S.chars[i] = c; else S.chars.push(c);
  S.chars.sort((x, y) => (x.ts || 0) - (y.ts || 0)); A().markSeen(c);
};
// The same card may arrive from both the sharing and campaign queries.
const masterFeeds=new Map(), sharedIds=new Set();
function dropUnlinked(id){
  if(sharedIds.has(id) || [...masterFeeds.values()].some(feed=>feed.ids.has(id)))return;
  const c=A().S.chars.find(c=>c.id===id);
  if(c && c.uid!==A().uid)markCard(id,null,true);
}
function syncForeignCards(snap,ids){
  for(const ch of snap.docChanges()){
    const id=ch.doc.id, data=ch.doc.data();
    if(data.ownerUid===A().uid)continue;
    if(ch.type==="removed"){ids.delete(id);dropUnlinked(id)}
    else {ids.add(id);markCard(id,data)}
  }
}
function closeFeed(id){
  const feed=masterFeeds.get(id);
  if(!feed)return;
  masterFeeds.delete(id);feed.off();
  feed.ids.forEach(dropUnlinked);
}
function syncMasterFeeds(){
  const a=A(), owned=new Set(a.S.camps.filter(o=>o.ownerUid===a.uid).map(o=>o.id));
  for(const id of masterFeeds.keys())if(!owned.has(id))closeFeed(id);
  for(const id of owned){
    if(masterFeeds.has(id))continue;
    const feed={ids:new Set(),off:()=>{}};
    masterFeeds.set(id,feed);
    feed.off=onSnapshot(query(collection(db,"cards"),where("character.camp","==",id)),snap=>{
      if(masterFeeds.get(id)===feed)a.keepTyping(()=>syncForeignCards(snap,feed.ids));
    },err=>{
      if(masterFeeds.get(id)!==feed)return;
      closeFeed(id);a.render();
      if(err.code!=="permission-denied" || a.S.camps.some(o=>o.id===id))a.error("Falha ao carregar as fichas da campanha. "+err.message);
    });
  }
}
const campaignSnapshot = snap => {
  const S = A().S;
  snap.docChanges().forEach(ch => {
    const i = S.camps.findIndex(c => c.id === ch.doc.id);
    if (ch.type === "removed") { if (i >= 0) S.camps.splice(i, 1); }
    else {
      const previous = i >= 0 ? S.camps[i] : {}, o = { ...previous, id: ch.doc.id, ...ch.doc.data() };
      const legacyTribunals=o.tribualSessions||[];if(o.tribunalEnabled===undefined&&o.tribualEnabled!==undefined)o.tribunalEnabled=!!o.tribualEnabled;delete o.tribualEnabled;delete o.tribualSessions;if(legacyTribunals.length&&o.ownerUid===A().uid&&!LEGACY_TRIBUNAL_MIGRATED.has(o.id)){LEGACY_TRIBUNAL_MIGRATED.add(o.id);Promise.all(legacyTribunals.map((t,j)=>{const id=String(t.id||randomTribunalId()),now=Date.now();return setDoc(tribunalRef(o.id,id),{campaignId:o.id,ownerUid:o.ownerUid,title:String(t.name||("Tribunal "+(j+1))).slice(0,80),phase:"preparacao",createdAt:+t.createdAt||now,updatedAt:now,messages:[]},{merge:true})})).then(()=>A().persist()).catch(e=>console.error("tribunal-migration",e))}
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
  syncMasterFeeds();
  S.chars.forEach(syncPrivate);
  A().syncCast();
  syncTribunalCampaignListeners();
  syncMemberProfiles();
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
  A().secretsReady=id=>Object.hasOwn(SECRETS,id);
  A().watchPacks(gm);
  const a = A(), S = a.S, uid = user.uid, ps = [];
  syncMemberProfiles();
  ps.push(on(query(collection(db, "cards"), where("ownerUid", "==", uid)), "cards-own", snap=>snap.docChanges().forEach(ch=>markCard(ch.doc.id,ch.doc.data(),ch.type==="removed"))));
  ps.push(on(query(collection(db, "cards"), where("sharedWith", "array-contains", uid)), "cards-shared", snap=>syncForeignCards(snap,sharedIds)));
  ps.push(on(query(collection(db, "campaigns"), where("ownerUid", "==", uid)), "campaigns-own", campaignSnapshot));
  ps.push(on(query(collection(db, "campaigns"), where("members", "array-contains", uid)), "campaigns-member", campaignSnapshot));
  ps.push(on(doc(db, "shared", "meta"), "meta", snap => {
    if (!snap.exists()) { if (gm && !Object.keys(S.lib).length) S.lib = a.libSeed(); return; }
    const d = snap.data(); S.lib = Object.assign({ powers: [], rit: [], inv: [], ult: [] }, d.lib || {});
  }));
  // The directory and the campaign-only projection can arrive in either order.
  const rewards=new Map();
  function linkRewards(id){
    const entry=S.pub[id],source=rewards.get(id);
    if(entry)entry.rewards=source && source.camp===entry.camp ? source.rewards : [];
  }
  ps.push(on(collection(db,"bondRewards"),"bondRewards",snap=>{
    for(const change of snap.docChanges()){
      const id=change.doc.id;
      if(change.type==="removed")rewards.delete(id);
      else rewards.set(id,change.doc.data());
      linkRewards(id);
    }
  }));
  ps.push(on(collection(db, "pub"), "pub", snap => snap.docChanges().forEach(ch => {
    if (ch.type === "removed") delete S.pub[ch.doc.id]; else { S.pub[ch.doc.id] = cardFromPub(ch.doc.id, ch.doc.data()); linkRewards(ch.doc.id); }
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
const memberProfiles=new Map();
function syncMemberProfiles(){
  const a=A(), ids=new Set(a.S.camps.flatMap(o=>[o.ownerUid,...(o.members||[])])).add(a.uid);
  for(const [id,off] of memberProfiles)if(!ids.has(id)){off();memberProfiles.delete(id);delete a.profiles[id]}
  for(const id of ids){
    if(!id||memberProfiles.has(id))continue;
    memberProfiles.set(id,onSnapshot(profileRef(id),snap=>{
      if(!snap.exists())return;
      const p=snap.data();a.profiles[id]=p;
      if(id===a.uid){
        a.name=p.name;a.handle=p.handle;a.photo=p.avatar;a.setHeader();
        a.S.chars.filter(c=>c.uid===id).forEach(c=>c.player=p.name);
      }
      a.render();
    },err=>console.warn("profile",err.code)));
  }
}
export function stopSync() {
  A().stopPacks();
  privateFeeds.forEach(off=>off());privateFeeds.clear();snapshots.clear();
  sharedIds.clear();for(const id of masterFeeds.keys())closeFeed(id);
  memberProfiles.forEach(off=>off());memberProfiles.clear();
  unsubs.forEach(u => u()); unsubs = [];
  tribunalCampaignUnsubs.forEach(u => u()); tribunalCampaignUnsubs.clear();
  if (activeTribunalVotesUnsub) activeTribunalVotesUnsub(); activeTribunalVotesUnsub = null;
  LEGACY_TRIBUNAL_MIGRATED.clear();
  A().S.tribunals = []; A().S.tribunalVotes = {}; A().S.tribunalMyVotes = {}; A().S.activeTribunal = null;
  Object.keys(LAST).forEach(k => delete LAST[k]); Object.keys(LOADED).forEach(k => delete LOADED[k]); Object.keys(NOTES).forEach(k => delete NOTES[k]); Object.keys(SECRETS).forEach(k => delete SECRETS[k]); KNOWN.clear();
}
export async function deleteCard(id) {
  const a = A(), c = a.S.chars.find(x => x.id === id);
  if (!c || c.uid !== a.uid) throw new Error("Só o criador pode excluir esta ficha.");
  await deleteDoc(doc(db, "cards", id, "private", "secrets"));
  await deleteDoc(doc(db, "pub", id));
  await deleteDoc(doc(db, "cards", id));
  await setDoc(doc(db, "users", a.uid), { cardsInitialized: true }, { merge: true });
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

const tribunalRef=(campaignId,id)=>doc(db,"campaigns",campaignId,"tribunals",id);
const tribunalVoteRef=(campaignId,id,uid)=>doc(db,"campaigns",campaignId,"tribunals",id,"votes",uid);
const randomTribunalId=()=>crypto.randomUUID().replace(/-/g,"");
function syncTribunalCampaignListeners(){
 const a=A(),S=a.S,allowed=S.camps.filter(o=>o.ownerUid===a.uid||(o.tribunalEnabled&&(o.members||[]).includes(a.uid))),ids=new Set(allowed.map(o=>o.id));
 for(const [id,off] of tribunalCampaignUnsubs){if(!ids.has(id)){off();tribunalCampaignUnsubs.delete(id);S.tribunals=S.tribunals.filter(t=>t.campaignId!==id);if(S.activeTribunal?.campaignId===id){if(activeTribunalVotesUnsub)activeTribunalVotesUnsub();activeTribunalVotesUnsub=null;S.activeTribunal=null}}}
 for(const o of allowed){if(tribunalCampaignUnsubs.has(o.id))continue;const off=onSnapshot(collection(db,"campaigns",o.id,"tribunals"),snap=>{const rows=snap.docs.map(x=>({id:x.id,campaignId:o.id,...x.data()}));S.tribunals=[...S.tribunals.filter(t=>t.campaignId!==o.id),...rows];if(S.activeTribunal?.campaignId===o.id){const active=rows.find(t=>t.id===S.activeTribunal.id);if(active)refreshTribunalVoteListener(active);else{if(activeTribunalVotesUnsub)activeTribunalVotesUnsub();activeTribunalVotesUnsub=null;S.activeTribunal=null}}A().render()},err=>{console.error("tribunals",err);A().error("Falha ao sincronizar Tribunal: "+(err.code||err.message))});tribunalCampaignUnsubs.set(o.id,off)}
}
function refreshTribunalVoteListener(session){
 const a=A(),owner=session.ownerUid===a.uid&&a.gm,canList=owner||session.phase==="encerrado";
 if(activeTribunalVotesUnsub){activeTribunalVotesUnsub();activeTribunalVotesUnsub=null}
 if(!canList){a.S.tribunalVotes[session.id]=[];if(session.phase==="votacao"){getDoc(tribunalVoteRef(session.campaignId,session.id,a.uid)).then(s=>{a.S.tribunalMyVotes[session.id]=s.exists()?s.data():null;a.render()}).catch(()=>{})}else a.S.tribunalMyVotes[session.id]=null;return}
 activeTribunalVotesUnsub=onSnapshot(collection(db,"campaigns",session.campaignId,"tribunals",session.id,"votes"),snap=>{a.S.tribunalVotes[session.id]=snap.docs.map(x=>x.data());a.render()},err=>console.error("tribunal-votes",err));
}
export async function createTribunal(campaignId,title){
 const a=A(),campaign=a.S.camps.find(o=>o.id===campaignId);if(!a.gm||!campaign||campaign.ownerUid!==a.uid)throw new Error("Só o Mestre criador pode abrir um Tribunal.");
 const id=randomTribunalId(),now=Date.now(),session={campaignId,ownerUid:a.uid,title:String(title).trim().slice(0,80),phase:"preparacao",createdAt:now,updatedAt:now,messages:[]};
 await setDoc(tribunalRef(campaignId,id),session);a.S.tribunals=[...a.S.tribunals.filter(t=>t.id!==id),{...session,id}];return id;
}
export function openTribunal(campaignId,id){
 const a=A(),S=a.S,session=S.tribunals.find(t=>t.id===id&&t.campaignId===campaignId),campaign=S.camps.find(o=>o.id===campaignId);
 if(!session||!campaign||!(campaign.ownerUid===a.uid||(campaign.tribunalEnabled&&(campaign.members||[]).includes(a.uid))))return;
 if(activeTribunalVotesUnsub)activeTribunalVotesUnsub();activeTribunalVotesUnsub=null;
 S.activeTribunal={campaignId,id};refreshTribunalVoteListener(session);a.render();
}
export async function setTribunalPhase(campaignId,id,phase){
 const a=A(),o=a.S.camps.find(x=>x.id===campaignId);if(!a.gm||!o||o.ownerUid!==a.uid)throw new Error("Só o Mestre criador pode controlar o Tribunal.");
 if(!["debate","votacao","encerrado"].includes(phase))throw new Error("Fase inválida.");
 await updateDoc(tribunalRef(campaignId,id),{phase,updatedAt:Date.now()});
}
export async function sendTribunalMessage(campaignId,id,text){
 const a=A(),o=a.S.camps.find(x=>x.id===campaignId),t=a.S.tribunals.find(x=>x.id===id&&x.campaignId===campaignId),body=String(text||"").trim();
 if(!a.uid||!o||!(o.ownerUid===a.uid||(o.tribunalEnabled&&(o.members||[]).includes(a.uid)))||!t||t.phase!=="debate")throw new Error("O debate não está aberto para esta campanha.");
 if(!body||body.length>500)throw new Error("A mensagem deve ter de 1 a 500 caracteres.");
 if((t.messages||[]).length>=300)throw new Error("Esta sala atingiu o limite de 300 mensagens.");
 await updateDoc(tribunalRef(campaignId,id),{messages:arrayUnion({uid:a.uid,text:body,createdAt:Date.now()})});
}
export async function castTribunalVote(campaignId,id,suspectId){
 const a=A(),o=a.S.camps.find(x=>x.id===campaignId),t=a.S.tribunals.find(x=>x.id===id&&x.campaignId===campaignId);
 if(!a.uid||!o||!(o.ownerUid===a.uid||(o.tribunalEnabled&&(o.members||[]).includes(a.uid)))||!t||t.phase!=="votacao")throw new Error("A votação não está aberta.");
 if(!allCards().some(x=>x.id===suspectId&&x.camp===campaignId))throw new Error("Escolha uma ficha da campanha.");
 const vote={uid:a.uid,suspectId,createdAt:Date.now()};await setDoc(tribunalVoteRef(campaignId,id,a.uid),vote);a.S.tribunalMyVotes[id]=vote;a.render();
}
export async function persist() {
  const a = A(), S = a.S, uid = a.uid, jobs = [];
  if (!uid) return;
  for (const c of S.chars) {
    const own=c.uid===uid;
    if(!own && (a.asPlayer || !mayManage(c)))continue;
    const before=snapshots.get(c.id), d=cardDoc(c), ref=doc(db,"cards",c.id);
    if(!before && own){
      const batch=writeBatch(db);
      batch.set(ref,d);batch.set(doc(db,"pub",c.id),pubPlayer(c));
      jobs.push(batch.commit());
    } else if(before){
      // Only write edited fields, keeping concurrent edits and ownership intact.
      const patch={};
      for(const key of ["inventory","skills",...(own?["sharedWith"]:[])])
        if(cj(d[key])!==cj(before[key]))patch[key]=d[key];
      for(const key of ["character","extra"]){
        for(const field of Object.keys(d[key])){
          if(cj(d[key][field])!==cj(before[key][field]))patch[key+"."+field]=d[key][field];
        }
      }
      if(Object.keys(patch).length){
        const batch=writeBatch(db);
        batch.update(ref,patch);
        if(["name","avatar","camp"].some(k=>"character."+k in patch)){
          const pub=doc(db,"pub",c.id);
          if(own)batch.set(pub,pubPlayer(c),{merge:true});
          else batch.update(pub,{name:d.character.name,avatar:d.character.avatar});
        }
        jobs.push(batch.commit());
      }
    }
    if(a.gm && Object.hasOwn(SECRETS,c.id) && cj(c.sec)!==cj(SECRETS[c.id]))
      jobs.push(setDoc(doc(ref,"private","secrets"),{sec:clean(c.sec||{})}));
  }
  if (a.gm && LOADED.meta) jobs.push(setDoc(doc(db, "shared", "meta"), clean(metaDoc(S)), { merge: true }));
  if (a.gm && LOADED.gmd) jobs.push(setDoc(doc(db, "gm", "data"), clean(gmDoc(S))));
  for (const o of S.camps) if (o.ownerUid === uid) jobs.push(setDoc(doc(db, "campaigns", o.id), campaignDoc(o)));
  S.pend.forEach(q => { if (!KNOWN.has(q.id)) { KNOWN.add(q.id); jobs.push(setDoc(doc(db, "pend", q.id), clean(q))); } });
  [...KNOWN].forEach(id => { if (!S.pend.some(q => q.id === id)) { KNOWN.delete(id); jobs.push(deleteDoc(doc(db, "pend", id))); } });
  (S.log || []).forEach(e => { if (e.uid === uid) jobs.push(setDoc(doc(db, "log", e.id), clean(e))); });
  await Promise.all(jobs);
}


function managedRoom(campaignId,id){
  const a=A(),o=a.S.camps.find(c=>c.id===campaignId);
  if(!a.gm || a.asPlayer || o?.ownerUid!==a.uid)throw Error("Só o Mestre da campanha pode gerenciar tribunais.");
  return tribunalRef(campaignId,id);
}
export async function renameTribunal(campaignId,id,title){
  title=title.trim();
  if(!title || title.length>80)throw Error("Informe um nome de até 80 caracteres.");
  await updateDoc(managedRoom(campaignId,id),{title,updatedAt:Date.now()});
}
export async function deleteTribunal(campaignId,id){
  const room=managedRoom(campaignId,id);
  await updateDoc(room,{deleting:true});
  // Lock first so a connected participant can't repopulate a cleared collection.
  for(const name of ["sprites","presence","votes","participation"]){
    const rows=query(collection(room,name),limit(10));
    while(true){
      const page=await getDocsFromServer(rows);
      if(page.empty)break;
      const batch=writeBatch(db);
      page.forEach(item=>batch.delete(item.ref));
      await batch.commit();
    }
  }
  const batch=writeBatch(db);
  batch.delete(doc(room,"live","state"));
  batch.delete(doc(room,"live","affirmations"));
  batch.delete(room);
  await batch.commit();
}
