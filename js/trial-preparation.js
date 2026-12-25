import React, { useState, useEffect, useRef } from "react";
const h = React.createElement;
export const sections = {
  talents: "Talentos",
  clues: "Munições",
  argument: "Argumento",
};

function Countdown({ stage }) {
  const [time, tick] = useState(Date.now);
  const start = stage?.start?.toMillis?.();
  useEffect(() => {
    if (!start) return;
    const t = setInterval(() => tick(Date.now()), 250);
    return () => clearInterval(t);
  }, [start]);
  if (!start || !stage.duration) return null;
  const left = Math.max(0, Math.ceil(stage.duration - (time - start) / 1000));
  return h(
    "time",
    {
      className: "ready-count",
      "aria-label": left + " segundos",
      style: { "--remaining": (left / stage.duration) * 360 + "deg" },
    },
    left,
  );
}
export function Preparation({
  court,
  session,
  isMaster,
  uid,
  busy,
  backUrl,
  setPanel,
  panel,
}) {
  const [hot, setHot] = useState("clues");
  const menu = useRef(null);
  const ids = Object.keys(sections);
  const ready = court.choice === "ready";
  const total = court.roster.length;
  const toggle = () => {
    if (court.inRoster && !busy) court.participate(ready ? "wait" : "ready");
  };
  useEffect(() => {
    const key = (e) => {
      if (
        panel ||
        e.altKey ||
        e.metaKey ||
        e.ctrlKey ||
        e.target.closest("input,textarea,select,[contenteditable]")
      )
        return;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        menu.current.children[
          (ids.indexOf(hot) + (e.key === "ArrowDown" ? 1 : -1) + ids.length) %
            ids.length
        ].focus();
      } else if (
        e.key === "Enter" &&
        !e.repeat &&
        !e.target.closest("button,a")
      ) {
        e.preventDefault();
        toggle();
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  return h(
    "section",
    { className: "court-screen preparation lobby" },
    h(
      "div",
      { className: "lobby-art", "aria-hidden": true },
      session.preparationArt &&
        h("img", { src: session.preparationArt, alt: "" }),
      h("div", { className: "lobby-sight" }),
      h("div", { className: "lobby-frame" }),
    ),
    h(
      "header",
      null,
      h("h1", null, "Preparação do Tribunal"),
      h(Countdown, { stage: court.stage }),
    ),
    h(
      "p",
      null,
      h("a", { href: backUrl }, "‹ Campanha"),
      h("span", null, session.title),
    ),
    h(
      "nav",
      { ref: menu, "aria-label": "Preparação do Tribunal" },
      ...ids.map((id) =>
        h(
          "button",
          {
            key: id,
            "data-active": hot === id,
            onMouseEnter: () => setHot(id),
            onFocus: () => setHot(id),
            onClick: () => setPanel(id),
          },
          sections[id],
        ),
      ),
    ),
    isMaster && h("section",{className:"waiting-list","aria-label":"Lista de espera"},
      h("h2",null,"Lista de espera",h("small",null,court.readyCount+" / "+total)),
      h("ul",null,...court.roster.map(p=>
        h("li",{key:p.ownerUid,"data-ready":p.ready},
          h("b",null,p.avatar?h("img",{src:p.avatar,alt:""}):(p.name||"?")[0]),
          h("div",null,h("strong",null,p.name||p.player||"Sem nome"),
            h("small",null,[p.player,p.master?"Mestre":"",p.ownerUid===uid?"Você":""].filter(Boolean).join(" · "))),
          h("span",null,p.ready?"✓ Pronto":"Aguardando")))),
      h("p",{role:"status"},!total?"Nenhum jogador na roda":court.canStart?
        "Todos prontos. Inicie o debate." :
        (total-court.readyCount===1?"Falta 1 confirmação":"Faltam "+(total-court.readyCount)+" confirmações")),
      h("button",{className:"start-trial",disabled:busy||!court.canStart,onClick:()=>court.phase("debate")},"Iniciar debate")
    ),
    h(
      "footer",
      null,
      court.spectator && h("span",{className:"ready-key"},"Modo espectador"),
      court.inRoster && h(
        "span",
        { className: "ready-key" },
        h("kbd", null, "Enter"),
        ready ? "Cancelar" : "Confirmar presença",
      ),
      h("strong", null, "Jogadores", h("br"), "prontos"),
      h(
        "output",
        { key: court.readyCount },
        h("b", null, court.readyCount),
        "/",
        total,
      ),
      court.inRoster && h(
        "button",
        {
          disabled: busy,
          onClick: toggle,
          "aria-pressed": ready,
          title: ready ? "Cancelar confirmação" : "Confirmar presença",
        },
        ready ? "Pronto ✓" : "Estou pronto",
      ),
    ),
  );
}

export function MasterMenu({ session, court, saveArt, close, setPanel }) {
  const [note, setNote] = useState(""),
    [busy, setBusy] = useState(false);
  const save = async (file) => {
    setBusy(true);
    setNote("");
    try {
      await saveArt(file);
      setNote(file ? "Fundo atualizado para todos." : "Fundo removido.");
    } catch (e) {
      setNote(e.message);
    } finally {
      setBusy(false);
    }
  };
  return h(
    "aside",
    {
      className: "hud-sheet master-settings",
      "aria-label": "Configurações do mestre",
    },
    h(
      "button",
      { className: "hud-close", onClick: close, "aria-label": "Fechar" },
      "×",
    ),
    h("div",{className:"master-banner"},h("small",null,"TRIBUNAL  /  MESTRE  ·  [M]"),h("h2",null,session.title||"Painel do mestre"),
      h("div",{className:"control-summary"},h("span",null,({preparacao:"Preparação",debate:"Debate",votacao:"Votação",encerrado:"Veredito"})[session.phase]),
        h("span",null,court.readyCount+" / "+court.roster.length+" prontos"))),
    h(
      "div",
      { className: "hud-options" },
      ...[
        ["master", "Controlar Tribunal"],
        ["npcs", "Controle de NPCs"],
        ["judge", "Monokuma"],
        ["profile", "Ficha e expressões"],
        ["camera", "Câmera"],
        ["voice", "Voz e efeitos"],
      ].map(([key, label]) =>
        h("button", { key, "aria-label":label,"data-tool":key, onClick: () => setPanel(key) }, label),
      ),
    ),
    h("h3", null, "Fundo da preparação"),
    session.preparationArt &&
      h("img", { src: session.preparationArt, alt: "Fundo atual" }),
    h(
      "label",
      { className: "backdrop-upload" },
      busy
        ? "Salvando…"
        : session.preparationArt
          ? "Trocar imagem"
          : "Escolher imagem",
      h("input", {
        type: "file",
        disabled: busy,
        accept: "image/jpeg,image/png,image/webp",
        onChange: (e) => {
          const file = e.target.files[0];
          e.target.value = "";
          if (file) save(file);
        },
      }),
    ),
    h("small", null, "PNG, JPEG ou WebP · 1920 × 1080 recomendado"),
    session.preparationArt &&
      h(
        "button",
        { disabled: busy, onClick: () => save(null) },
        "Remover fundo",
      ),
    h("p", { role: "status" }, note),
  );
}
export function SettingsButton({ open }) {
  return h(
    "button",
    {
      className: "trial-gear",
      title: "Configurações do mestre (M)",
      "aria-keyshortcuts":"M",
      "aria-label": "Configurações do mestre",
      onClick: open,
    },
    h(
      "svg",
      {
        viewBox: "0 0 24 24",
        fill: "none",
        stroke: "currentColor",
        strokeWidth: 2,
        strokeLinejoin: "round",
        "aria-hidden": true,
      },
      h("path", {
        d: "M10 2h4l.6 2.6 2 .9 2.4-1.2 2.1 3.5-2.1 1.9.2 2.3 2.1 1.7-1.7 3.7-2.7-.6-1.8 1.4-.3 3.2H10l-.6-2.9-2-.9-2.5 1.1-2.1-3.5 2.1-2-.2-2.3-2.1-1.7 1.8-3.7 2.6.6 2-1.3Z",
      }),
      h("circle", { cx: 12, cy: 12, r: 3.45 }),
    ),
  );
}
