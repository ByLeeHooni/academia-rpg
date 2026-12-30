import { auth, onAuthStateChanged } from "./firebase/firebase.js?v=session2";
import { applyAsset } from "./table-library.js?v=tower1";

const $ = (id) => document.getElementById(id);
const fields = ({ card, x, y, rotation = 0, pitch = 0, size }) => ({
  card,
  x,
  y,
  rotation,
  pitch,
  size,
});
// Only the published assets, their links and board layout are shared.
function pack(state) {
  const assets = [],
    offsets = new Map();
  function file(blob) {
    if (!blob) return null;
    if (!offsets.has(blob)) {
      offsets.set(blob, assets.length);
      assets.push(blob);
    }
    return offsets.get(blob);
  }
  const piece = (p) => ({ ...p, file: file(p.file), preview: file(p.preview) });
  const info = {
    aspect: state.aspect,
    walls: state.walls,
    pieces: state.pieces.map(piece),
    grid: state.grid,
    lines: state.lines,
    hall: !!state.hall,
  };
  info.files = assets.map((f) => [f.size, f.type]);
  const header = new TextEncoder().encode(JSON.stringify(info));
  const length = new DataView(new ArrayBuffer(4));
  length.setUint32(0, header.length);
  return new Blob([length, header, ...assets]);
}
async function unpack(blob) {
  const length = new DataView(await blob.slice(0, 4).arrayBuffer()).getUint32(
    0,
  );
  if (length > 4000000) throw Error();
  let end = 4 + length;
  const info = JSON.parse(await blob.slice(4, end).text());
  const files = info.files.map(([size, mime]) => {
    if (!Number.isSafeInteger(size) || size < 1 || end + size > blob.size)
      throw Error();
    const part = blob.slice(
      end,
      end + size,
      ["image/png", "image/jpeg", "image/webp"].includes(mime)
        ? mime
        : "application/octet-stream",
    );
    end += size;
    return part;
  });
  function checkWalls(lines = []) {
    if (
      !Array.isArray(lines) ||
      !lines.every(
        (line) =>
          Array.isArray(line) &&
          line.length === 2 &&
          line.every(
            (p) =>
              Array.isArray(p) && p.length === 2 && p.every(Number.isFinite),
          ),
      )
    )
      throw Error();
    return lines;
  }
  function piece(p) {
    if (!files[p.file] || ![p.aspect].every(Number.isFinite) || p.aspect <= 0)
      throw Error();
    const { name, kind, x, y, size, pitch, rotation, aspect } = p;
    return {
      name,
      kind,
      x,
      y,
      size,
      pitch,
      rotation,
      aspect,
      assetId: typeof p.assetId === "string" ? p.assetId : undefined,
      revision: typeof p.revision === "string" ? p.revision : undefined,
      custom: p.custom === true,
      room: kind === "model" && p.room === true,
      spawn:
        Array.isArray(p.spawn) &&
        p.spawn.length === 3 &&
        p.spawn.every(Number.isFinite)
          ? p.spawn
          : undefined,
      defaultSize:
        Number.isFinite(p.defaultSize) && p.defaultSize > 0
          ? p.defaultSize
          : undefined,
      barriers:
        p.assetId === "school-1F" && !p.custom
          ? checkWalls(p.barriers)
          : undefined,
      solid: p.solid !== false,
      walls: kind === "map" ? checkWalls(p.walls) : undefined,
      file: files[p.file],
      preview: files[p.preview],
    };
  }
  const pieces = info.pieces.map(piece);
  if (
    pieces.some(
      (p) =>
        !["map", "actor", "token", "model", "object"].includes(p.kind) ||
        p.size <= 0 ||
        p.size > 2000 ||
        ![p.x, p.y, p.size, p.rotation].every(Number.isFinite),
    )
  )
    throw Error();
  if (
    !info.lines.every(
      (line) =>
        Array.isArray(line) &&
        line.every(
          (pair) =>
            Array.isArray(pair) &&
            pair.length === 2 &&
            pair.every(Number.isFinite),
        ),
    )
  )
    throw Error();
  return {
    aspect:
      Number.isFinite(info.aspect) && info.aspect > 0 ? info.aspect : undefined,
    walls: checkWalls(info.walls),
    map: info.map ? piece(info.map) : null,
    pieces,
    grid: !!info.grid,
    lines: info.lines,
    hall: !!info.hall,
  };
}
export function connectTable(
  id,
  {
    notify,
    scene,
    party,
    move,
    showScene,
    focus,
    roleChanged,
    refreshBuiltins,
    atmosphere,
    interact,
    directory,
    activity,
    spawn,
    presence,
  },
) {
  const status = $("partyStatus"),
    select = $("sheet");
  let user,
    socket,
    role,
    available = [],
    loaded = false,
    active = "",
    roster = [],
    epoch = 0,
    attempt = 0,
    revision = 0,
    published = false,
    ready = false,
    last = 0;
  const images = new Map();
  async function request(params, body) {
    const r = await fetch(
      "/api/table?campaign=" + encodeURIComponent(id) + params,
      {
        method: "POST",
        headers: { Authorization: "Bearer " + (await user.getIdToken()) },
        body,
      },
    );
    if (!r.ok) throw Error();
    return r;
  }
  async function image(card) {
    const { sprite } = await (
      await request("&card=" + encodeURIComponent(card))
    ).json();
    if (sprite && /^data:image\/(webp|png|jpeg);base64,/.test(sprite)) {
      const file = await (await fetch(sprite)).blob();
      const img = await createImageBitmap(file);
      const aspect = img.width / img.height;
      img.close();
      return { file, aspect };
    }
    const slot = Array.from(card).reduce((n, c) => n + c.charCodeAt(0), 0) % 4;
    const file = await (await fetch("assets/investigadores.png")).blob();
    return { slot, file, aspect: 0.375 };
  }
  function art(card) {
    if (!images.has(card))
      images.set(
        card,
        image(card).catch((e) => {
          images.delete(card);
          throw e;
        }),
      );
    return images.get(card);
  }
  async function loadScene() {
    const r = ++revision;
    try {
      const data = await unpack(await (await request("")).blob());
      try {
        await refreshBuiltins(data.pieces);
      } catch {
        /* The published snapshot includes a working copy of every file. */
      }
      if (r === revision && ready) {
        loaded = true;
        showScene(data);
      }
    } catch {
      notify("Não foi possível abrir o cenário publicado.");
    }
  }
  let pending = new Map();
  async function sync({ poses, cards, hasScene }) {
    published = hasScene;
    const guard = ++epoch;
    roster = cards;
    available = cards.filter((c) => c.uid === user.uid);
    const mine = poses.find((p) => available.some((c) => c.id === p.card));
    active = mine?.card || "";
    const prior = select.value;
    select.replaceChildren(
      new Option(
        available.length ? "Escolha uma ficha" : "Sem ficha nesta campanha",
        "",
      ),
    );
    for (const card of available)
      select.add(new Option(card.name || "Sem nome", card.id));
    select.value = active || prior || "";
    $("leavePiece").hidden = !active;
    if (!select.value && available.length === 1) select.value = available[0].id;
    $("take").disabled = !available.length;
    $("publishBox").hidden = role !== "master";
    $("partyOpen").hidden = false;
    status.textContent = poses.length + " em jogo";
    if (hasScene && !loaded && role !== "master") loadScene();
    pending = new Map();
    try {
      const players = await Promise.all(
        poses.map(async (p) => {
          const card = cards.find((c) => c.id === p.card);
          return {
            ...(await art(p.card)),
            ...p,
            kind: "actor",
            mine: card.uid === user.uid,
            name: card.name || "Sem nome",
          };
        }),
      );
      if (guard === epoch)
        party(players.map((p) => Object.assign(p, pending.get(p.card))));
    } catch {
      notify("Não foi possível carregar os personagens da campanha.");
    }
  }
  function send(data) {
    if (!ready || socket.readyState !== 1) {
      notify("Aguardando conexão com a mesa.");
      return;
    }
    socket.send(JSON.stringify(data));
  }
  function start() {
    const ws = (socket = new WebSocket(
      (location.protocol === "https:" ? "wss://" : "ws://") +
        location.host +
        "/api/live",
    ));
    const renew = setTimeout(
      () => {
        if (socket === ws) ws.close(1000);
      },
      27 * 60 * 1000,
    );
    ws.onopen = async () => {
      try {
        ws.send(await user.getIdToken());
      } catch {
        ws.close();
      }
    };
    ws.onmessage = (e) => {
      if (ws !== socket) return;
      const msg = JSON.parse(e.data);
      if (msg === null) {
        ws.send(JSON.stringify({ table: id, live: true }));
        return;
      }
      if (msg.online) return presence.update(msg.online, user.uid);
      if (msg.cursor !== undefined) return presence.receive(msg);
      if (msg.role) {
        ready = true;
        attempt = 0;
        role = msg.role;
        presence.start(
          (cursor) => {
            if (
              ready &&
              socket === ws &&
              ws.readyState === 1 &&
              ws.bufferedAmount < 8192
            )
              send({ cursor });
          },
          (color) => send({ color }),
          user.uid,
        );
        roleChanged(role);
      }
      if (msg.refreshArt) images.clear();
      if (msg.sync) {
        directory(
          msg.sync,
          role,
          async (card) =>
            (
              await (
                await request("&portrait&card=" + encodeURIComponent(card))
              ).json()
            ).photo,
          (roomNumber, occupant) => send({ roomNumber, occupant }),
          msg.refreshPortraits,
        );
        activity(msg.sync.activities || {}, msg.sync.serverTime);
        interact?.(msg.sync.objects);
        atmosphere(msg.sync.level ?? 0);
        sync(msg.sync);
      }
      if (msg.activity) activity(msg.activity, msg.event);
      if (msg.use) interact?.(msg.use, msg.value);
      if (msg.level !== undefined) atmosphere(msg.level);
      if (msg.pose) {
        pending.set(msg.pose.card, msg.pose);
        move(msg.pose);
      }
      if (msg.scene && role !== "master") loadScene();
      if (msg.error) notify("Você só pode movimentar sua própria ficha.");
    };
    ws.onclose = (e) => {
      clearTimeout(renew);
      if (ws !== socket) return;
      presence.stop();
      ready = false;
      epoch++;
      loaded = false;
      images.clear();
      status.textContent = "Desconectado";
      if (e.code === 1008) {
        roleChanged(null);
        directory({ cards: [] });
        party([]);
        $("partyOpen").hidden = true;
        notify("Sem acesso à mesa. Entre pela campanha.");
        return;
      }
      setTimeout(
        () => {
          if (ws === socket && user) start();
        },
        Math.min(12000, 700 * 2 ** attempt++),
      );
    };
  }
  onAuthStateChanged(auth, (u) => {
    presence.stop();
    const old = socket;
    socket = null;
    old?.close();
    ready = false;
    roleChanged(null);
    directory({ cards: [] });
    published = false;
    user = u;
    epoch++;
    images.clear();
    if (u) start();
    else {
      party([]);
      $("partyOpen").hidden = true;
    }
  });
  $("partyOpen").onclick = () => $("team").showModal();
  $("take").onclick = async () => {
    const card = select.value;
    if (!card) {
      select.focus();
      return;
    }
    if (active === card) {
      $("team").close();
      focus(card);
      return;
    }
    try {
      const { aspect } = await art(card);
      const i = roster.findIndex((c) => c.id === card);
      send({
        join: true,
        card,
        ...spawn(i),
        rotation: 0,
        pitch: 0,
        size: Math.min(30, Math.max(2, aspect * 11)),
      });
      $("team").close();
    } catch {
      notify("Não foi possível carregar a ficha.");
    }
  };
  $("leavePiece").onclick = () => {
    send({ leave: true });
    $("team").close();
  };
  $("publish").onclick = async () => {
    $("team").close();
    const data = pack(scene());
    if (data.size > 32 * 1024 * 1024) return notify("O cenário excede 32 MB.");
    $("publish").disabled = true;
    try {
      await request("&publish=1", data);
      published = true;
      notify("Cenário publicado para a campanha.");
    } catch {
      notify("Não foi possível publicar o cenário.");
    } finally {
      $("publish").disabled = false;
    }
  };
  const sendPose = (piece, final = true) => {
    if (!piece?.mine) return;
    if (!final && performance.now() - last < 95) return;
    last = performance.now();
    send({ ...fields(piece), final });
  };
  // Patch the published snapshot, never the master's other unpublished edits.
  sendPose.refresh = async (items) => {
    if (!published || role !== "master") return false;
    const saved = await unpack(await (await request("")).blob());
    let changed = false;
    for (const piece of saved.pieces)
      for (const item of items) changed = applyAsset(piece, item) || changed;
    if (!changed) return false;
    const data = pack(saved);
    if (data.size > 32 * 1024 * 1024) throw Error();
    await request("&publish=1", data);
    return true;
  };
  sendPose.interact = (use, value) => send({ use, value });
  sendPose.activity = (activity, value) => send({ activity, value });
  sendPose.level = (level) => send({ level });
  return sendPose;
}
