// The catalog holds stable asset IDs. A piece keeps its own pose and a cached
// copy of the file so existing scenes still open if the catalog is offline.
const $ = (id) => document.getElementById(id);
const base = "assets/school/";
const fold = (s) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
const types = {
  map: "Mapa",
  actor: "Corpo inteiro",
  token: "Personagem",
  object: "Objeto",
  model: "Modelo 3D",
};
function request(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
export function applyAsset(p, asset) {
  if (p.assetId !== asset.assetId || p.revision === asset.revision)
    return false;
  for (const field of [
    "file",
    "preview",
    "aspect",
    "revision",
    "spawn",
    "custom",
    "barriers",
    "defaultSize",
  ])
    p[field] = asset[field];
  return true;
}
export function createLibrary({ canEdit, decode, add, update, notify }) {
  const dialog = $("library"),
    grid = $("assetGrid"),
    status = $("assetStatus");
  let shelf = "rooms",
    current,
    busy = false,
    db,
    catalog = [],
    urls = [];
  const local = new Map();
  const channel =
    typeof BroadcastChannel === "function"
      ? new BroadcastChannel("dsrf-library-v1")
      : null;
  const store = () => db.transaction("assets").objectStore("assets");
  const ready = (async () => {
    const req = indexedDB.open("dsrf-assets", 1);
    req.onupgradeneeded = () =>
      req.result.createObjectStore("assets", { keyPath: "assetId" });
    db = await request(req);
    const records = await request(store().getAll());
    for (const record of records) local.set(record.assetId, record);
  })().catch(() => notify("Biblioteca temporária neste navegador."));
  async function persist(item) {
    await ready;
    if (db)
      await new Promise((resolve, reject) => {
        const tx = db.transaction("assets", "readwrite");
        tx.oncomplete = resolve;
        tx.onabort = () => reject(tx.error);
        tx.objectStore("assets").put(item);
      });
    local.set(item.assetId, item);
    channel?.postMessage(item.assetId);
  }
  if (channel)
    channel.onmessage = async ({ data }) => {
      await ready;
      if (!db) return;
      const item = await request(store().get(data));
      if (!item) return;
      local.set(data, item);
      if (canEdit()) await update([item]);
      if (dialog.open) render();
    };
  async function remember(p) {
    await ready;
    const bytes = await crypto.subtle.digest(
      "SHA-256",
      await p.file.arrayBuffer(),
    );
    const id =
      p.kind +
      "-" +
      Array.from(new Uint8Array(bytes), (x) =>
        x.toString(16).padStart(2, "0"),
      ).join("");
    if (local.has(id) && local.get(id).revision === id) return local.get(id);
    const { name, file, aspect, preview, kind } = p;
    const item = {
      name,
      file,
      aspect,
      preview,
      kind,
      assetId: local.has(id) ? crypto.randomUUID() : id,
      revision: id,
    };
    await persist(item);
    return item;
  }
  async function loadCatalog() {
    const response = await fetch(base + "catalog.json", { cache: "no-cache" });
    if (!response.ok) throw Error();
    const models = await response.json();
    try {
      const floor = await fetch(base + "1F.json", { cache: "no-cache" });
      if (floor.ok) models.unshift(await floor.json());
    } catch {
      /* The other rooms still work independently. */
    }
    catalog = models.map(
      ({ id, room, rev, name, dimensions, spawn, barriers }) => ({
        barriers,
        assetId: "school-" + id,
        name: room ? name + " · " + id : name,
        kind: "model",
        room,
        revision: rev,
        path: base + id,
        spawn,
        aspect: 1,
        defaultSize:
          Math.max(dimensions[0], dimensions[2], dimensions[1] * 0.65) / 0.16,
      }),
    );
  }
  async function materialize(item) {
    if (item.file) return item;
    const get = async (extension) => {
      const res = await fetch(item.path + extension + "?v=" + item.revision);
      if (!res.ok) throw Error();
      return res.blob();
    };
    const [file, preview] = await Promise.all([get(".glb"), get(".webp")]);
    if ((await file.slice(0, 4).text()) !== "glTF") throw Error();
    const { path, ...fields } = item;
    return { ...fields, file, preview };
  }
  async function sync(pieces, shared = false) {
    await ready;
    let changed = false;
    const loaded = new Map();
    for (const p of pieces) {
      if (!p.assetId && !shared && p.file) {
        const item = await remember(p);
        p.assetId = item.assetId;
        p.revision = item.revision;
        changed = true;
      }
      let item = !shared && local.get(p.assetId);
      if (!item && p.assetId?.startsWith("school-") && !p.custom) {
        if (!catalog.length) await loadCatalog();
        item = catalog.find((a) => a.assetId === p.assetId);
      }
      if (item && item.revision !== p.revision) {
        if (!loaded.has(item.assetId))
          loaded.set(item.assetId, await materialize(item));
        changed = applyAsset(p, loaded.get(item.assetId)) || changed;
      }
    }
    return changed;
  }
  function clear() {
    grid.replaceChildren();
    for (const url of urls) URL.revokeObjectURL(url);
    urls = [];
  }
  function select(item, card) {
    current = item;
    grid
      .querySelector("[aria-pressed=true]")
      ?.setAttribute("aria-pressed", false);
    card?.setAttribute("aria-pressed", true);
    $("assetAdd").disabled = !item || busy;
    $("assetReplace").disabled = !item || busy || !!item.barriers;
    status.textContent = item
      ? item.name + " · " + (item.room ? "Ambiente 3D" : types[item.kind])
      : "Selecione um item para adicionar à mesa.";
  }
  function render() {
    clear();
    const term = fold($("assetSearch").value.trim());
    for (const b of dialog.querySelectorAll("[data-shelf]"))
      b.setAttribute("aria-pressed", b.dataset.shelf === shelf);
    const combined = new Map(catalog.map((i) => [i.assetId, i]));
    for (const [key, item] of local) combined.set(key, item);
    const items = [...combined.values()].filter(
      (i) =>
        (i.room ? "rooms" : i.kind === "model" ? "models" : "images") ===
          shelf &&
        fold(i.name + " " + i.assetId + " " + types[i.kind]).includes(term),
    );
    select(null);
    for (const item of items) {
      const card = document.createElement("button"),
        img = new Image(),
        label = document.createElement("strong"),
        meta = document.createElement("small");
      img.loading = "lazy";
      img.alt = "";
      if (item.file) {
        img.src = URL.createObjectURL(item.preview || item.file);
        urls.push(img.src);
      } else img.src = item.path + ".webp?v=" + item.revision;
      label.textContent = item.name;
      meta.textContent =
        (item.room ? "Ambiente 3D" : types[item.kind]) +
        " · " +
        (item.file ? "Neste navegador" : "Escola");
      card.append(img, label, meta);
      card.title = item.name;
      card.onclick = () => {
        if (!busy) select(item, card);
      };
      card.ondblclick = () => $("assetAdd").click();
      grid.append(card);
    }
    if (!items.length) {
      const p = document.createElement("p");
      p.textContent = term
        ? "Nenhum resultado."
        : "Os arquivos importados nesta mesa ficam disponíveis aqui.";
      grid.append(p);
    }
    status.textContent =
      items.length + " itens · Selecione para adicionar à mesa.";
    grid.scrollTop = 0;
  }
  async function work(fn) {
    if (busy || !canEdit()) return;
    busy = true;
    for (const b of dialog.querySelectorAll("button:not([data-close]),input"))
      b.disabled = true;
    status.textContent = "Carregando…";
    try {
      await fn();
    } catch {
      status.textContent =
        "Não foi possível carregar o arquivo. Confira o formato e tente novamente.";
    } finally {
      busy = false;
      for (const b of dialog.querySelectorAll("button,input"))
        b.disabled = false;
      $("assetAdd").disabled = !current;
      $("assetReplace").disabled = !current || !!current.barriers;
    }
  }
  $("openLibrary").onclick = async () => {
    if (!canEdit() || busy) return;
    dialog.showModal();
    $("assetSearch").value = "";
    await work(async () => {
      await ready;
      try {
        await loadCatalog();
      } catch {
        notify("Catálogo da escola indisponível.");
      }
      if (dialog.open) render();
    });
  };
  for (const b of dialog.querySelectorAll("[data-shelf]"))
    b.onclick = () => {
      shelf = b.dataset.shelf;
      $("assetSearch").value = "";
      render();
    };
  $("assetSearch").oninput = render;
  $("assetImport").onclick = () => {
    dialog.close();
    $("import").click();
  };
  $("assetAdd").onclick = () =>
    work(async () => {
      const item = await materialize(current);
      if (!dialog.open || !canEdit()) return;
      await add(item.kind, [item]);
      dialog.close();
    });
  $("assetReplace").onclick = () => {
    if (!current) return;
    $("replacement").accept =
      current.kind === "model" ? ".glb" : "image/png,image/webp,image/jpeg";
    $("replacement").click();
  };
  $("replacement").onchange = async (e) => {
    const file = e.target.files[0],
      previous = current;
    e.target.value = "";
    if (!file || !previous) return;
    if (
      !confirm(
        "Atualizar “" +
          previous.name +
          "” em todas as cópias vinculadas? A posição, a rotação e o tamanho serão mantidos. O cenário publicado desta campanha também será atualizado.",
      )
    )
      return;
    await work(async () => {
      const item = {
        ...previous,
        ...(await decode(file, previous.kind)),
        name: previous.name,
        custom: true,
        revision: crypto.randomUUID(),
      };
      if (!canEdit()) return;
      await persist(item);
      const message = await update([item], true);
      render();
      status.textContent = message;
    });
  };
  dialog.onclose = clear;
  return {
    sync,
    remember,
    async previewFloor() {
      await loadCatalog();
      return materialize(catalog.find((item) => item.assetId === "school-1F"));
    },
  };
}
