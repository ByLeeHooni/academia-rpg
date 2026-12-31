import {
  db,
  doc,
  collection,
  getDoc,
  onSnapshot,
  runTransaction,
} from "../transport.js";
import { dialog, showProfile } from "./profile.js?v=session2";

const el = (tag, text, cls) => {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (cls) node.className = cls;
  return node;
};
function button(text, action, cls) {
  const b = el("button", text, cls);
  b.type = "button";
  b.onclick = action;
  return b;
}

export function startSocial(me) {
  const ac = window.AC;
  let links = new Map(),
    admin = false,
    box,
    tab = "friends",
    found = "",
    closed = false,
    busy = false;
  const profiles = new Map(),
    roles = { admins: new Map(), gms: new Map() };
  const launch = button("Amigos", () => open(), "social-launch");
  const badge = el("b");
  launch.append(badge);
  document.querySelector("#who").after(launch);
  const subscriptions = [],
    roleFeeds = [];
  function fail(err) {
    if (closed) return;
    if (box)
      notice(
        err.code === "permission-denied"
          ? "Sem permissão para esta ação."
          : err.message || "Não foi possível concluir.",
      );
    else launch.title = "Falha ao atualizar amigos. Recarregue a página.";
  }
  function notice(text) {
    if (box) box.querySelector('[role="status"]').textContent = text;
  }
  const inbound = () =>
    [...links].filter(([, v]) => !v.accepted && v.to === me);
  subscriptions.push(
    onSnapshot(
      collection(db, "friendships"),
      (snap) => {
        links = new Map(
          snap.docs.map((d) => {
            const v = d.data();
            return [v.from === me ? v.to : v.from, v];
          }),
        );
        const count = inbound().length;
        badge.textContent = count || "";
        launch.setAttribute(
          "aria-label",
          count ? "Amigos, pedidos recebidos " + count : "Amigos",
        );
        render();
      },
      fail,
    ),
  );
  subscriptions.push(
    onSnapshot(
      doc(db, "admins", me),
      (snap) => {
        admin = snap.exists();
        roleFeeds.splice(0).forEach((off) => off());
        if (!admin && tab === "roles") tab = "friends";
        for (const key of Object.keys(roles)) {
          roles[key].clear();
          if (admin)
            roleFeeds.push(
              onSnapshot(
                collection(db, key),
                (list) => {
                  roles[key] = new Map(list.docs.map((d) => [d.id, d.data()]));
                  render();
                },
                fail,
              ),
            );
        }
        render();
      },
      fail,
    ),
  );
  subscriptions.push(
    onSnapshot(
      doc(db, "gms", me),
      (snap) => {
        if (snap.exists() === ac.gm) {
          if (launch.title.startsWith("Seu cargo")) launch.title = "";
          const status = document.querySelector("#sv");
          if (status.textContent.startsWith("Cargo alterado"))
            status.textContent = "";
        } else {
          launch.title = "Seu cargo de Mestre mudou. Atualize a página.";
          document.querySelector("#sv").textContent =
            "Cargo alterado · Recarregue a página";
        }
      },
      fail,
    ),
  );

  function open() {
    if (box) return;
    found = "";
    tab = inbound().length ? "requests" : "friends";
    profiles.clear();
    box =
      dialog(`<div class="social-head"><div><small>ACADEMIA / REDE</small><h2>Amigos</h2></div><button aria-label="Fechar">×</button></div>
      <div class="social-tabs"></div>
      <form><input aria-label="Nome de usuário" placeholder="Buscar por @usuário" maxlength="33" required autocomplete="off" autocapitalize="none"><button>Buscar</button></form>
      <div role="status" aria-live="polite"></div><div class="social-result"></div><div class="social-list"></div>`);
    box.classList.add("social");
    box.setAttribute("aria-label", "Amigos e permissões");
    box.querySelector("button").onclick = () => box.close();
    box.onclose = () => {
      box = null;
    };
    const form = box.querySelector("form");
    form.onsubmit = async (e) => {
      e.preventDefault();
      if (busy) return;
      const handle = form
        .querySelector("input")
        .value.trim()
        .replace(/^@/, "")
        .toLowerCase();
      found = "";
      render();
      if (!/^[a-z0-9_][a-z0-9_.]{1,30}[a-z0-9_]$/.test(handle))
        return notice("Digite um @usuário válido.");
      await task(async () => {
        const id = (await getDoc(doc(db, "handles", handle))).data()?.uid;
        if (!id) throw Error("Usuário não encontrado.");
        if (id === me) throw Error("Esta é a sua própria conta.");
        found = id;
        profiles.delete(id);
      });
    };
    render();
  }
  async function task(fn) {
    if (busy || closed) return;
    busy = true;
    notice("Aguarde…");
    try {
      const msg = await fn();
      notice(msg || "");
    } catch (e) {
      fail(e);
    } finally {
      busy = false;
      render();
    }
  }
  function friendship(id, op) {
    const ref = doc(db, "friendships", [me, id].sort().join("~"));
    return task(async () => {
      await runTransaction(db, async (tx) => {
        const old = (await tx.get(ref)).data();
        if (op === "send" && !old)
          tx.set(ref, { from: me, to: id, accepted: false });
        else if (op === "accept" && old?.to === me && !old.accepted)
          tx.update(ref, { accepted: true });
        else if (
          old &&
          ((op === "remove" && old.accepted) ||
            (op === "decline" && !old.accepted && old.to === me) ||
            (op === "cancel" && !old.accepted && old.from === me))
        )
          tx.delete(ref);
        else throw Error("O pedido já mudou. Confira a lista.");
      });
      return {
        send: "Pedido enviado.",
        accept: "Amizade aceita.",
        remove: "Amizade removida.",
        decline: "Pedido recusado.",
        cancel: "Pedido cancelado.",
      }[op];
    });
  }
  function changeRole(id, key, grant) {
    return task(async () => {
      const ref = doc(db, key, id);
      await runTransaction(db, async (tx) => {
        if ((await tx.get(ref)).exists() === grant)
          throw Error("Este cargo já mudou.");
        if (grant) tx.set(ref, { by: me });
        else tx.delete(ref);
      });
      return "Cargo atualizado. A pessoa deve recarregar o site para atualizar o menu.";
    });
  }
  function person(id) {
    const row = el("div", "", "social-person");
    const ops = el("div", "", "social-ops");
    const identity = button("", () => {}, "social-profile");
    identity.disabled = true;
    identity.textContent = "Carregando…";
    row.append(identity, ops);
    if (!profiles.has(id))
      profiles.set(
        id,
        getDoc(doc(db, "profiles", id)).then((s) => s.data()),
      );
    profiles
      .get(id)
      .then((p) => {
        if (!row.isConnected || closed) return;
        if (!p) {
          identity.textContent = "Perfil indisponível";
          return;
        }
        const face = el("span", p.name[0], "social-face"),
          name = el("span", p.name);
        if (p.avatar?.startsWith("data:image/webp;base64,")) {
          const img = el("img");
          img.src = p.avatar;
          img.alt = "";
          face.replaceChildren(img);
        }
        name.append(el("small", "@" + p.handle));
        identity.replaceChildren(face, name);
        identity.disabled = false;
        identity.onclick = () => showProfile(p);
        function confirm(text, description, fn) {
          ops.replaceChildren(
            el("span", description),
            button("Cancelar", render),
            button(text, fn, "destructive"),
          );
        }
        if (tab === "roles") {
          if (!admin) return;
          if (roles.admins.get(id)?.owner) return ops.append(el("b", "Dono"));
          for (const [key, label] of [
            ["gms", "Mestre"],
            ["admins", "ADM"],
          ]) {
            const grant = !roles[key].has(id);
            const action = (grant ? "Dar " : "Retirar ") + label;
            ops.append(
              button(
                action,
                () =>
                  confirm(
                    action,
                    action +
                      " para @" +
                      p.handle +
                      "?" +
                      (grant && key === "admins"
                        ? " Poderá gerenciar outros ADMs e Mestres."
                        : ""),
                    () => changeRole(id, key, grant),
                  ),
                grant ? "" : "social-revoke",
              ),
            );
          }
          return;
        }
        const link = links.get(id);
        const act = (op) => () => friendship(id, op);
        if (!link) ops.append(button("Adicionar", act("send"), "confirm"));
        else if (link.accepted)
          ops.append(
            button("Remover", () =>
              confirm(
                "Remover",
                "Desfazer amizade com @" + p.handle + "?",
                act("remove"),
              ),
            ),
          );
        else if (link.from === me)
          ops.append(button("Cancelar pedido", act("cancel")));
        else
          ops.append(
            button("Aceitar", act("accept"), "confirm"),
            button("Recusar", act("decline")),
          );
      })
      .catch((e) => {
        profiles.delete(id);
        identity.textContent = "Erro ao carregar";
        fail(e);
      });
    return row;
  }
  function render() {
    if (!box || closed) return;
    const q = (s) => box.querySelector(s);
    q("h2").textContent = tab === "roles" ? "Administração" : "Amigos";
    const tabs = [
      ["friends", "Amigos"],
      ["requests", "Pedidos (" + inbound().length + ")"],
    ];
    if (admin) tabs.push(["roles", "Administração"]);
    q(".social-tabs").replaceChildren(
      ...tabs.map(([id, label]) => {
        const b = button(label, () => {
          tab = id;
          found = "";
          q("input").value = "";
          notice("");
          render();
        });
        b.setAttribute("aria-pressed", String(tab === id));
        return b;
      }),
    );
    q(".social-result").replaceChildren(...(found ? [person(found)] : []));
    const list = q(".social-list");
    list.replaceChildren();
    function group(title, ids, empty) {
      list.append(el("h3", title + " · " + ids.length));
      if (!ids.length) list.append(el("p", empty));
      for (const id of ids) if (id !== found) list.append(person(id));
    }
    if (tab === "roles") {
      group(
        "Equipe",
        [...new Set([...roles.admins.keys(), ...roles.gms.keys()])].filter(
          (id) => id !== me,
        ),
        "Busque um @usuário para atribuir cargos.",
      );
    } else if (tab === "requests") {
      group(
        "Recebidos",
        inbound().map(([id]) => id),
        "Nenhum pedido recebido.",
      );
      group(
        "Enviados",
        [...links]
          .filter(([, v]) => !v.accepted && v.from === me)
          .map(([id]) => id),
        "Nenhum pedido enviado.",
      );
    } else
      group(
        "Meus amigos",
        [...links].filter(([, v]) => v.accepted).map(([id]) => id),
        "Use a busca acima para adicionar alguém pelo @usuário.",
      );
  }
  return () => {
    closed = true;
    [...subscriptions, ...roleFeeds].forEach((off) => off());
    launch.remove();
    box?.close();
  };
}
