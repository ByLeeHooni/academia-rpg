/* Ponte entre o app (scripts clássicos) e os módulos do Firebase (js/firebase/*.js). */
window.AC = {
  profiles:Object.create(null),handle:"",
  uid: "", name: "", email: "", photo: "", gm: false, asPlayer: false, status: "loading", err: "", booted: false,
  get S() { return S; },
  render: () => renderKeep(),
  markSeen: c => { SN[c.id] = snapC(c); },
  newCard: n => NC(n),
  libSeed: () => LIB_SEED(),
  pendToasts: () => pendToasts(),
  keepTyping(fn) { /* aplica dados remotos sem perder o que a pessoa está digitando */
    const a = document.activeElement, p = a && a.dataset && a.dataset.p, v = p ? a.value : (a && /^(INPUT|TEXTAREA)$/.test(a.tagName) ? a.value : null), id = a && !p && a.id, start = a && !p && a.selectionStart, end = a && !p && a.selectionEnd, num = a && a.type === "number";
    fn(); if (p && v !== null) try { setP(p, num ? +v : v); } catch (e) {} else if (id && v !== null) { const n = document.getElementById(id); if (n) { n.value = v; n.focus(); try { n.setSelectionRange(start, end); } catch (_) {} } }
    renderKeep();
  },
  login() {}, logout() {}, persist: async () => {},
  error(m) { this.err = m; if (this.status === "in") toast("Erro", m, null, 0, null, "!", ""); else renderKeep(); },
  setUser(u) {
    if (!u) {
      Object.assign(this, { uid: "", name: "", email: "", photo: "", gm: false, asPlayer: false, status: "out" });
      this.profiles=Object.create(null);this.handle="";
      S.chars = []; S.pub = {}; S.pend = []; S.log = []; S.camps = []; S.threats = []; S.tribunals = []; S.tribunalVotes = {}; S.tribunalMyVotes = {}; S.activeTribunal = null; S.lib = { powers: [], rit: [], inv: [], ult: [] };
      snapAll(); this.setHeader(); renderKeep();
    } else Object.assign(this, u);
  },
  setHeader() {
    const w = $("#who"), on = this.status === "in";
    w.innerHTML = on ? `${this.photo ? `<img src="${esc(this.photo)}" alt="" referrerpolicy="no-referrer">` : `<b class="who-initial">${esc(this.name[0])}</b>`}<span>${esc(this.name)}</span>${this.gm ? `<em>MESTRE</em>` : ""}` : "";
    w.title = on ? "Meu perfil · @"+this.handle : "";
    $("#out").hidden = !on; $("#asp").hidden = !(on && this.gm);
    $("#asp").textContent = this.asPlayer ? "👁 Voltar ao Mestre" : "👁 Ver como jogador";
  }
};
function renderKeep() {
  const a = document.activeElement, p = a && a.dataset && a.dataset.p, id = a && !p && a.id, v = a && !p && /^(INPUT|TEXTAREA)$/.test(a.tagName) ? a.value : null, s = a && a.selectionStart, e = a && a.selectionEnd;
  render();
  if (p) { const n = document.querySelector(`[data-p="${p}"]`); if (n) { n.focus(); try { n.setSelectionRange(s, e); } catch (_) {} } } else if (id && v !== null) { const n=document.getElementById(id); if(n){n.value=v;n.focus();try{n.setSelectionRange(s,e)}catch(_){}} }
}
function rememberLogin(){
  try{return !document.cookie.split(";").some(item=>item.trim()==="dsr_remember=0")}
  catch{return true}
}
function gateHtml() {
  const s = AC.status, box = t => `<div class="gate"><div class="card pad">${t}</div></div>`;
  if (s === "loading") return box(`<h2>Carregando…</h2><p class="mu">Conectando ao Firebase.</p>`);
  if (s === "sync-error") return box(`<h2>Não foi possível carregar os dados</h2><p class="err">${esc(AC.err)}</p><button class="btn" data-retry>Tentar novamente</button> <button data-signout>Sair</button>`);
  if (s === "setup") return box(`<h2>Configure o Firebase</h2><p>Abra <code>js/firebase/config.js</code>, cole as chaves do seu projeto e publique de novo. O passo a passo está em <code>docs/FIREBASE.md</code>.</p>`);
  return box(`<h2>Entrar</h2><p class="mu">Use sua conta Google para acessar suas fichas.</p><label class="remember-login"><input id="remember-login" type="checkbox" ${rememberLogin()?"checked":""}> Manter conectado neste dispositivo</label><button class="btn" data-a="login">Entrar com Google</button>${AC.err ? `<p class="err">${esc(AC.err)}</p>` : ""}`);
}
$("#out").onclick = () => AC.logout();
$("#asp").onclick = () => { AC.asPlayer = !AC.asPlayer; AC.setHeader(); renderKeep(); };
$("#who").onclick=()=>{if(AC.status==="in")AC.editProfile()};
addEventListener("pagehide", () => { try { AC.persist(); } catch (e) {} }); /* grava o que faltar ao fechar a aba */
setTimeout(() => { if (AC.status === "loading" && !AC.booted) { AC.status = "out"; AC.err = "Não foi possível carregar o Firebase (conexão bloqueada?)."; renderKeep(); } }, 12000);
