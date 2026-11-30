/* Converte entre a ficha usada pelo app e os documentos do Firestore (funções puras).
   Estrutura em users/{uid}: profile · character · inventory · skills · extra
   e, só para o Mestre, users/{uid}/private/secrets. */
export const VK = ["life", "stamina", "sanity"];
export const AK = ["creativity", "manipulation", "composure", "perception", "intellect", "presence"];
const clean = x => JSON.parse(JSON.stringify(x)); /* o Firestore não aceita undefined */

export function toDoc(c) {
  const { id, uid, ts, name, talent, talentDesc, talentId, avatar, camp, vit, attrs, inv, skills, sec, player, ...extra } = c;
  const ch = { name: name || "", ultimate: { name: talent || "", desc: talentDesc || "", id: talentId || "" }, avatar: avatar || "", camp: camp || "", ts: ts || 0 };
  const xv = [], meta = {};
  (vit || []).forEach(v => { if (VK.includes(v.key) && !ch[v.key]) ch[v.key] = { name: v.n, value: v.c, max: v.m, k: v.k || "" }; else xv.push(v); });
  (attrs || []).forEach((a, i) => { const k = a.key || AK[i]; if (k) { ch[k] = a.v; meta[k] = { n: a.n, f: a.f || "" }; } });
  return clean({ character: ch, inventory: inv || [], skills: skills || [], extra: { ...extra, vit: xv, attrMeta: meta } });
}

export function fromDoc(uid, d) {
  const ch = d.character || {}, ex = d.extra || {}, meta = ex.attrMeta || {}, vit = [];
  VK.forEach(k => { const v = ch[k]; if (v) vit.push({ n: v.name, c: v.value, m: v.max, k: v.k || "#ffffff", key: k }); });
  (ex.vit || []).forEach(v => vit.push(v));
  const attrs = AK.filter(k => k in ch || meta[k]).map(k => ({ key: k, n: (meta[k] || {}).n || k.slice(0, 3).toUpperCase(), f: (meta[k] || {}).f || "", v: ch[k] ?? 1 }));
  const { attrMeta, vit: _v, ...rest } = ex, u = ch.ultimate || {};
  return { ...rest, id: uid, uid, ts: ch.ts || 0, name: ch.name || "", talent: u.name || "", talentDesc: u.desc || "", talentId: u.id || "",
    avatar: ch.avatar || "", camp: ch.camp || "", vit, attrs, inv: d.inventory || [], skills: d.skills || [], player: (d.profile || {}).name || "", sec: {} };
}

/* pub/{uid}: dados mínimos que qualquer jogador logado pode ver (lista de amigos e campanha) */
export const pubPlayer = c => clean({ name: c.name || "", player: c.player || "", avatar: c.avatar || "", camp: c.camp || "", ownerUid: c.uid || "" });
export const pubFull = c => clean({ ...pubPlayer(c), talent: c.talent || "", rewards: c.rewards || [] });
export const cardFromPub = (id, p) => ({ id, uid: p.ownerUid || "", player: p.player || "", name: p.name || "", avatar: p.avatar || "", camp: p.camp || "", talent: p.talent || "", rewards: p.rewards || [], _pub: true });
