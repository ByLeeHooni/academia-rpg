import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
type Vital = { n: string; c: number; m: number };
type Card = {
  id: string;
  uid: string;
  name: string;
  player: string;
  avatar: string;
  talent: string;
  st: string;
  camp: string;
  vit: Vital[];
  attrs: { n: string; v: number; f: string }[];
  skills: Skill[];
  talentDesc: string;
};
type Campaign = { id: string; name: string; role: string; date: string };
type Props = {
  sheet?: SheetOptions;
  pg: string;
  nav: string[];
  uid: string;
  cards: Card[];
  all: Card[];
  campaigns: Campaign[];
  visible: (c: Card) => boolean;
  master: boolean;
  html: string;
  modal: string;
  search: string;
  ci: number;
  editable: boolean;
};
const app = createRoot(document.getElementById("app")!);
const nav = createRoot(document.getElementById("nav")!);
const labels: Record<string, string> = {
  agentes: "ID Cards",
  campanhas: "Campanhas",
  ameacas: "Ameaças",
  biblioteca: "Biblioteca",
};
const plain = { textDecoration: "none" };
function Cards({ cards, visible, uid }: Props) {
  return (
    <>
      <div className="top">
        <b>ID Cards: {cards.length}</b>
        <button className="btn" data-a="newcard">
          + Criar Ficha / ID Card
        </button>
      </div>
      {!cards.length && (
        <section className="empty-cards card pad">
          <h2>Seu primeiro ID Card</h2>
          <p>Crie uma ficha quando quiser começar um personagem.</p>
        </section>
      )}
      <div className="grid">
        {cards.filter(visible).map((c) => (
          <article key={c.id} className="card ag">
            <div
              className="pic"
              style={
                c.avatar ? { backgroundImage: 'url("' + c.avatar + '")' } : {}
              }
            >
              {!c.avatar && (c.name || "?")[0]}
            </div>
            <div className="i">
              <b>{c.name}</b>
              <small style={{ color: "var(--pk)" }}>
                {c.talent ? "Ultimate " + c.talent : "Talento ???"}
              </small>
              <small>{c.st || "Vivo"}</small>
              <small>{c.player && "Jogador: " + c.player}</small>
              <a className="btn" style={plain} href={"#ficha-" + c.id}>
                Acessar Ficha
              </a>
            </div>
            {uid === c.uid && (
              <button
                className="gear owner-delete"
                title="Excluir ficha"
                aria-label="Excluir ficha"
                data-a="delcard"
                data-id={c.id}
              >
                ×
              </button>
            )}
          </article>
        ))}
      </div>
    </>
  );
}
function Campaigns({ campaigns, all, master, search }: Props) {
  return (
    <>
      <div className="top">
        <b>Campanhas: {campaigns.length}</b>
        {master && (
          <a className="btn" style={plain} href="#nova-campanha">
            Nova Campanha
          </a>
        )}
      </div>
      <div className="grid">
        {campaigns
          .filter((o) => o.name.toLowerCase().includes(search.toLowerCase()))
          .map((o) => (
            <div className="card" key={o.id}>
              <div className="ban">
                <small>👥 {all.filter((c) => c.camp === o.id).length}</small>
                <div className="bt">
                  <div>
                    <b>{o.name}</b>
                    <br />
                    <small>
                      Iniciada em: {o.date} | {o.role}
                    </small>
                  </div>
                  <a className="btn" href={"#campanha-" + o.id} style={plain}>
                    Acessar
                  </a>
                </div>
              </div>
            </div>
          ))}
      </div>
    </>
  );
}
function Vitals({
  values,
  ci,
  manage,
}: {
  values: Vital[];
  ci: number;
  manage: boolean;
}) {
  return (
    <>
      {values.map((v, i) => {
        const field = "chars." + ci + ".vit." + i + ".",
          pc = v.m ? Math.min(100, Math.max(0, (v.c / v.m) * 100)) : 0;
        const button = (delta: number, label: string) => (
          <button data-a="adj" data-ci={ci} data-i={i} data-d={delta}>
            {label}
          </button>
        );
        return (
          <div className="vit" key={i}>
            <div>
              {manage ? (
                <>
                  <input
                    data-p={field + "n"}
                    defaultValue={v.n}
                    style={{
                      textAlign: "center",
                      background: "none",
                      border: 0,
                      width: 120,
                      font: "inherit",
                      textTransform: "uppercase",
                    }}
                  />
                  <button
                    className="rmv"
                    data-a="rmvit"
                    data-ci={ci}
                    data-i={i}
                    title="Remover status"
                    aria-label="Remover status"
                  >
                    ✕
                  </button>
                </>
              ) : (
                v.n.toUpperCase()
              )}
            </div>
            <div
              className="vb"
              data-bk={`v${ci}-${i}`}
              data-pc={pc}
              data-val={v.c}
            >
              <i className="gh" style={{ width: pc + "%" }} />
              <i
                className="fi"
                style={{
                  width: pc + "%",
                  background: ["#6e6e6e", "#4f4f4f", "#8c8c8c"][i % 3],
                }}
              />
              {button(-5, "«")}
              {button(-1, "‹")}
              <div className="m">
                <input
                  type="number"
                  data-p={field + "c"}
                  data-r="1"
                  defaultValue={v.c}
                />
                /
                <input
                  type="number"
                  data-p={field + "m"}
                  data-r="1"
                  defaultValue={v.m}
                />
              </div>
              {button(1, "›")}
              {button(5, "»")}
            </div>
          </div>
        );
      })}
      {manage && (
        <button className="btn" data-a="addvit" data-ci={ci}>
          + Novo status
        </button>
      )}
    </>
  );
}
function Page(p: Props) {
  return (
    <>
      {p.nav.includes(p.pg) && (
        <input
          id="q"
          placeholder="🔍 Buscar…"
          defaultValue={p.search}
          style={{ width: "100%", marginBottom: 14, padding: 10 }}
        />
      )}
      {p.pg === "ficha" ? (
        <Sheet {...p} />
      ) : p.pg === "agentes" ? (
        <Cards {...p} />
      ) : p.pg === "campanhas" ? (
        <Campaigns {...p} />
      ) : (
        <div
          style={{ display: "contents" }}
          dangerouslySetInnerHTML={{ __html: p.html }}
        />
      )}
      {p.modal && (
        <div
          style={{ display: "contents" }}
          dangerouslySetInnerHTML={{ __html: p.modal }}
        />
      )}
    </>
  );
}
let revision = 0;
function mount(p: Props) {
  const active =
    p.pg === "ficha"
      ? "agentes"
      : ["campanha", "form"].includes(p.pg)
        ? "campanhas"
        : p.pg;

  flushSync(() => {
    nav.render(
      p.nav.map((k) => (
        <a key={k} href={"#" + k} className={active === k ? "on" : ""}>
          {labels[k]}
        </a>
      )),
    );
    app.render(<Page key={++revision} {...p} />);
  });
}
Object.assign(window, { mountReverie: mount });

type Skill = { n: string; a: number; t: number; o: number };
type SheetOptions = {
  tabs: [string, string][];
  selected: string;
  content: string;
  packPicker: string;
  editAttributes: boolean;
  colors: string[];
};
const point = (i: number) => {
  const a = ((-90 + i * 60) * Math.PI) / 180;
  return [150 + 108 * Math.cos(a), 150 + 108 * Math.sin(a)];
};
function Sheet({
  all,
  ci,
  editable,
  master,
  uid,
  campaigns,
  sheet,
  search,
}: Props) {
  const c = all[ci],
    o = campaigns.find((x) => x.id === c?.camp);
  if (!sheet || !c)
    return (
      <section style={{ textAlign: "center", marginTop: "20vh" }}>
        <h1>Ficha indisponível</h1>
        <a className="btn" href="#agentes">
          Voltar
        </a>
      </section>
    );
  const prefix = "chars." + ci + ".",
    manage = editable && master,
    edit = sheet.editAttributes && editable;
  const points = c.attrs.map((_, i) => point(i));
  return (
    <div className={editable ? "ficha" : "ficha read-only"}>
      <div className="card pad fl ficha-meta" style={{ marginBottom: 16 }}>
        <button
          id="shareSettingsToggle"
          type="button"
          className="ficha-settings-toggle"
          data-a="openshare"
          data-ci={ci}
          aria-haspopup="dialog"
          aria-label="Abrir Compartilhamento"
          title="Compartilhamento"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z" />
            <path d="m19.4 15 .1.1a1.7 1.7 0 0 1-2.4 2.4l-.1-.1a1.7 1.7 0 0 0-2.9 1.2v.2a1.7 1.7 0 0 1-3.4 0v-.2a1.7 1.7 0 0 0-2.9-1.2l-.1.1a1.7 1.7 0 0 1-2.4-2.4l.1-.1a1.7 1.7 0 0 0-1.2-2.9H4a1.7 1.7 0 0 1 0-3.4h.2a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a1.7 1.7 0 0 1 2.4-2.4l.1.1a1.7 1.7 0 0 0 2.9-1.2V2a1.7 1.7 0 0 1 3.4 0v.2a1.7 1.7 0 0 0 2.9 1.2l.1-.1a1.7 1.7 0 0 1 2.4 2.4l-.1.1a1.7 1.7 0 0 0 1.2 2.9h.2a1.7 1.7 0 0 1 0 3.4h-.2a1.7 1.7 0 0 0-1.2 2.9Z" />
          </svg>
        </button>
        <div
          className="av"
          data-a="av"
          data-ci={ci}
          style={c.avatar ? { backgroundImage: 'url("' + c.avatar + '")' } : {}}
        >
          {!c.avatar && (
            <>
              ENVIAR
              <br />
              FOTO
            </>
          )}
        </div>
        <label>
          Personagem
          <input data-p={prefix + "name"} defaultValue={c.name} />
        </label>
        <label>
          Jogador<span className="tv">{c.player}</span>
        </label>
        <label>
          Status de Vida
          <select data-p={prefix + "st"} defaultValue={c.st || "Vivo"}>
            {["Vivo", "Morto", "Executado", "Assassino"].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <label>
          Talento Supremo
          <div
            className="row"
            style={{ flexWrap: "nowrap", gap: 8, marginTop: 2 }}
          >
            <span className="tv">
              {c.talent ? "Ultimate " + c.talent : "—"}
            </span>
            {manage && (
              <button
                className="btn"
                type="button"
                data-a="open"
                data-k="ult"
                data-ci={ci}
              >
                {c.talent ? "Trocar" : "Escolher da Biblioteca"}
              </button>
            )}
            {c.talent && manage && (
              <button
                className="red"
                type="button"
                data-a="clrult"
                data-ci={ci}
                title="Remover"
              >
                ✕
              </button>
            )}
          </div>
        </label>
        <label>
          Campanha
          {uid === c.uid ? (
            <select data-p={prefix + "camp"} defaultValue={c.camp}>
              <option value="">—</option>
              {campaigns.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
          ) : (
            <span className="tv">{o?.name || "—"}</span>
          )}
        </label>
        {sheet.packPicker && (
          <div
            style={{ display: "contents" }}
            dangerouslySetInnerHTML={{ __html: sheet.packPicker }}
          />
        )}
      </div>
      <div className="sheet">
        <div className="card pad" style={{ position: "relative" }}>
          <button
            className={edit ? "pen on" : "pen"}
            data-a="aed"
            title="Editar atributos"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 20h9" />
              <path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z" />
            </svg>
          </button>
          <div className="tal" title={c.talentDesc}>
            {c.talent
              ? "ULTIMATE " + c.talent.toUpperCase()
              : "TALENTO SUPREMO ???"}
          </div>
          <div className="pent">
            <svg className="sp" viewBox="0 0 300 300">
              {points.map(([x, y], i) => (
                <line key={i} x1="150" y1="150" x2={x} y2={y} />
              ))}
              <polygon points={points.map((p) => p.join(",")).join(" ")} />
            </svg>
            {c.attrs.map((a, i) => (
              <div
                key={i}
                className={edit ? "a" : "a rl"}
                title={(a.f || "") + (edit ? "" : " · clique para rolar")}
                data-a={edit ? undefined : "rolla"}
                data-ci={ci}
                data-i={i}
                style={
                  {
                    left: points[i][0],
                    top: points[i][1],
                    "--ac": sheet.colors[i % sheet.colors.length],
                  } as React.CSSProperties
                }
              >
                {edit ? (
                  <>
                    <input
                      data-p={prefix + "attrs." + i + ".v"}
                      data-r="1"
                      type="number"
                      defaultValue={a.v}
                    />
                    <input
                      className="n"
                      data-p={prefix + "attrs." + i + ".n"}
                      data-r="1"
                      defaultValue={a.n}
                    />
                  </>
                ) : (
                  <>
                    <b className="nv">{a.v}</b>
                    <span className="n">{a.n}</span>
                  </>
                )}
              </div>
            ))}
            <div className="c">ATRIBUTOS</div>
          </div>
          <div id="vitals" style={{ display: "contents" }}>
            <Vitals values={c.vit} ci={ci} manage={manage} />
          </div>
        </div>
        <div className="card pad">
          <h2>Perícias</h2>
          <table>
            <thead>
              <tr>
                {["", "Perícia", "Atrib.", "Treino", "Outros", "Total"].map(
                  (k) => (
                    <th key={k}>{k}</th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {c.skills.map((s, i) => {
                const k = prefix + "skills." + i + ".";
                if (search && !s.n.toLowerCase().includes(search.toLowerCase()))
                  return null;
                return (
                  <tr key={i}>
                    <td>
                      <button
                        className="dice"
                        data-a="rollsk"
                        data-ci={ci}
                        data-i={i}
                      >
                        🎲
                      </button>
                    </td>
                    <td>
                      <input data-p={k + "n"} defaultValue={s.n} />
                    </td>
                    <td>
                      {manage ? (
                        <select
                          data-p={k + "a"}
                          data-num="1"
                          data-r="1"
                          defaultValue={s.a}
                        >
                          {c.attrs.map((a, j) => (
                            <option key={j} value={j}>
                              {a.n}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="at">{c.attrs[s.a]?.n || "—"}</span>
                      )}
                    </td>
                    <td>
                      <div className="seg">
                        {[0, 5, 10, 15].map((v) => (
                          <button
                            key={v}
                            data-a="trn"
                            data-ci={ci}
                            data-i={i}
                            data-v={v}
                            className={
                              v === Number(s.t)
                                ? "on" + (v ? " l" + v : "")
                                : ""
                            }
                          >
                            {v}
                          </button>
                        ))}
                      </div>
                    </td>
                    <td>
                      <input
                        type="number"
                        data-p={k + "o"}
                        data-r="1"
                        defaultValue={s.o}
                      />
                    </td>
                    <td className="tr">+{(+s.t || 0) + (+s.o || 0)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {manage && (
            <div className="row" style={{ marginTop: 8 }}>
              <button className="btn" data-a="addsk" data-ci={ci}>
                + Perícia
              </button>
            </div>
          )}
        </div>
        <div className="card pad">
          <div style={{ marginBottom: 8, color: "var(--mu)" }}>
            Campanha: <b style={{ color: "#fff" }}>{o?.name || "—"}</b>
          </div>
          <div className="tabs">
            {sheet.tabs.map(([k, l]) => (
              <button
                key={k}
                className={k === sheet.selected ? "on" : ""}
                data-a="rt"
                data-k={k}
              >
                {l}
              </button>
            ))}
          </div>
          <div
            style={{ display: "contents" }}
            dangerouslySetInnerHTML={{ __html: sheet.content }}
          />
        </div>
      </div>
    </div>
  );
}
