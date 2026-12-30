// Campaign tabletop. Never accept a player identity or sheet contents from a client.
const valid = (id) => typeof id === "string" && /^[\w-]{1,128}$/.test(id);
const read = (sql, path) =>
  JSON.parse(
    [...sql.exec("SELECT data FROM docs WHERE path=?", path)][0]?.data ||
      "null",
  );
function access(sql, id, uid) {
  if (!valid(id)) return;
  const c = read(sql, "campaigns/" + id);
  if (!c) return;
  if (c.ownerUid === uid) return "master";
  if (Array.isArray(c.members) && c.members.includes(uid)) return "player";
}
function init(sql) {
  sql.exec(
    "CREATE TABLE IF NOT EXISTS table_marks(camp TEXT,id TEXT,uid TEXT,points TEXT,PRIMARY KEY(camp,id));CREATE TABLE IF NOT EXISTS table_versions(camp TEXT PRIMARY KEY,rev TEXT,assets TEXT);CREATE TABLE IF NOT EXISTS table_activities(camp TEXT,control TEXT,event TEXT NOT NULL,PRIMARY KEY(camp,control));CREATE TABLE IF NOT EXISTS table_dorms(camp TEXT,room INTEGER,card TEXT,PRIMARY KEY(camp,room),UNIQUE(camp,card));CREATE TABLE IF NOT EXISTS table_controls(camp TEXT,control TEXT,value INTEGER NOT NULL,PRIMARY KEY(camp,control));CREATE TABLE IF NOT EXISTS table_atmosphere(camp TEXT PRIMARY KEY,level INTEGER NOT NULL);CREATE TABLE IF NOT EXISTS table_players(camp TEXT,uid TEXT,pose TEXT,PRIMARY KEY(camp,uid));CREATE TABLE IF NOT EXISTS table_assets(camp TEXT,part INTEGER,data BLOB,PRIMARY KEY(camp,part))",
  );
}
function roster(sql, id) {
  const rows = sql.exec(
    "SELECT substr(path,7) id,json_extract(data,'$.ownerUid') uid,json_extract(data,'$.character.name') name FROM docs WHERE parent='cards' AND json_extract(data,'$.character.camp')=? ORDER BY path",
    id,
  );
  return Array.from(rows).filter((r) => valid(r.id));
}
function snapshot(sql, table) {
  const cards = roster(sql, table);
  const poses = [];
  for (const row of sql.exec(
    "SELECT uid,pose FROM table_players WHERE camp=?",
    table,
  )) {
    const pose = JSON.parse(row.pose);
    if (
      cards.some((c) => c.uid === row.uid && c.id === pose.card) &&
      access(sql, table, row.uid)
    )
      poses.push(pose);
  }
  return {
    rooms: Object.fromEntries(
      Array.from(
        sql.exec("SELECT room,card FROM table_dorms WHERE camp=?", table),
        ({ room, card }) => [room, card],
      ).filter(([, id]) => cards.some((c) => c.id === id)),
    ),
    serverTime: Date.now(),
    activities: Object.fromEntries(
      Array.from(
        sql.exec(
          "SELECT control,event FROM table_activities WHERE camp=?",
          table,
        ),
        (r) => [r.control, JSON.parse(r.event)],
      ),
    ),
    objects: Object.fromEntries(
      Array.from(
        sql.exec(
          "SELECT control,value FROM table_controls WHERE camp=?",
          table,
        ),
        (row) => [row.control, !!row.value],
      ),
    ),
    level:
      [...sql.exec("SELECT level FROM table_atmosphere WHERE camp=?", table)][0]
        ?.level ?? 0,
    poses,
    cards,
    marks: Array.from(
      sql.exec("SELECT id,uid,points FROM table_marks WHERE camp=?", table),
      (m) => ({ ...m, points: JSON.parse(m.points) }),
    ),
    mapRevision:
      [...sql.exec("SELECT rev FROM table_versions WHERE camp=?", table)][0]
        ?.rev || "",
    hasScene: !![
      ...sql.exec("SELECT 1 FROM table_assets WHERE camp=? LIMIT 1", table),
    ].length,
  };
}
function publish(game, table, packet, except) {
  const data = JSON.stringify(packet);
  for (const peer of game.ctx.getWebSockets()) {
    const meta = peer.deserializeAttachment();
    if (meta?.table !== table || peer === except) continue;
    try {
      if (meta.expires < Date.now()) peer.close(1000);
      else if (!access(game.sql, table, meta.uid)) peer.close(1008);
      else peer.send(data);
    } catch {}
  }
}
// Presence is transient and separate from characters placed on the map.
function online(game, table, except) {
  const peers = [];
  const c = read(game.sql, "campaigns/" + table);
  for (const peer of game.ctx.getWebSockets()) {
    if (peer === except || peer.readyState !== 1) continue;
    const m = peer.deserializeAttachment();
    if (!m?.live || m.table !== table) continue;
    if (
      m.expires < Date.now() ||
      !(c?.ownerUid === m.uid || c?.members?.includes(m.uid))
    ) {
      peer.close(1008);
      continue;
    }
    peers.push({
      peer,
      uid: m.uid,
      slot: m.slot,
      color: m.color,
      master: c.ownerUid === m.uid,
    });
  }
  return peers;
}
export function tablePresence(game, table, except) {
  const peers = online(game, table, except);
  const users = new Map();
  for (const { uid, master, slot, color } of peers) {
    if (users.has(uid)) continue;
    const profile = read(game.sql, "profiles/" + uid);
    const name = String(
      profile?.name || profile?.handle || (master ? "Mestre" : "Jogador"),
    )
      .trim()
      .slice(0, 36);
    users.set(uid, { uid, name, master, slot, color });
  }
  const msg = JSON.stringify({ online: [...users.values()] });
  for (const { peer } of peers)
    try {
      peer.send(msg);
    } catch {}
}
export function refreshTables(game, roots) {
  const tables = new Set(
    game.ctx
      .getWebSockets()
      .map((ws) => ws.deserializeAttachment()?.table)
      .filter(Boolean),
  );
  for (const table of tables) {
    init(game.sql);
    tablePresence(game, table);
    publish(game, table, {
      sync: snapshot(game.sql, table),
      refreshPortraits: roots.includes("cards"),
      refreshArt: roots.includes("cast") || roots.includes("frames"),
    });
  }
}
export function tableMessage(game, ws, state, packet) {
  const sql = game.sql,
    table = state.table || packet?.table,
    uid = state.uid;
  const role = access(sql, table, uid);
  if (!role || state.room) return ws.close(1008);
  const send = (data) => ws.send(JSON.stringify(data));
  if (!state.table) {
    init(sql);
    const live = packet.live === true;
    let slot = 0;
    if (live) {
      const others = online(game, table, ws);
      slot = others.find((p) => p.uid === uid)?.slot ?? 0;
      while (others.some((p) => p.uid !== uid && p.slot === slot)) slot++;
    }
    ws.serializeAttachment({ ...state, table, live, slot });
    send({ role, sync: snapshot(sql, table) });
    if (live) tablePresence(game, table);
    return;
  }
  if (packet?.ping) return;
  const coord = (n) => Number.isFinite(n) && Math.abs(n) < 1e9;
  if (packet?.signal !== undefined) {
    const { signal } = packet;
    if (
      !Array.isArray(signal) ||
      signal.length !== 3 ||
      !signal.every(coord) ||
      Date.now() - (state.signalAt || 0) < 450
    )
      return;
    ws.serializeAttachment({ ...state, signalAt: Date.now() });
    return publish(game, table, { signal }, ws);
  }
  if (packet?.mark !== undefined) {
    const points = packet.mark;
    if (
      !Array.isArray(points) ||
      points.length < 2 ||
      points.length > 256 ||
      !points.every((p) => Array.isArray(p) && p.length === 2 && p.every(coord))
    )
      return;
    if (
      [...sql.exec("SELECT count(*) n FROM table_marks WHERE camp=?", table)][0]
        .n >= 128
    )
      return send({ markLimit: true });
    const id = crypto.randomUUID();
    sql.exec(
      "INSERT INTO table_marks VALUES(?,?,?,?)",
      table,
      id,
      uid,
      JSON.stringify(points),
    );
    return publish(game, table, { mark: { id, uid, points } });
  }
  if (packet?.eraseMark !== undefined) {
    const id = packet.eraseMark;
    if (id === "all" && role === "master")
      sql.exec("DELETE FROM table_marks WHERE camp=?", table);
    else if (valid(id)) {
      const row = [
        ...sql.exec(
          "SELECT uid FROM table_marks WHERE camp=? AND id=?",
          table,
          id,
        ),
      ][0];
      if (!row || (role !== "master" && row.uid !== uid)) return;
      sql.exec("DELETE FROM table_marks WHERE camp=? AND id=?", table, id);
    } else return;
    return publish(game, table, { eraseMark: id });
  }
  if (
    state.live &&
    typeof packet?.color === "string" &&
    /^#[a-f0-9]{6}$/i.test(packet.color)
  ) {
    for (const { peer, uid: other } of online(game, table)) {
      if (other === uid)
        peer.serializeAttachment({
          ...peer.deserializeAttachment(),
          color: packet.color,
        });
    }
    tablePresence(game, table);
    return;
  }
  if (packet?.cursor !== undefined) {
    const { cursor } = packet,
      now = Date.now();
    if (
      !state.live ||
      (cursor !== null &&
        (!Array.isArray(cursor) ||
          cursor.length !== 3 ||
          !cursor.every((n) => Number.isFinite(n) && Math.abs(n) < 1e9)))
    )
      return;
    if (cursor !== null && now - (state.lastCursor || 0) < 65) return;
    if (cursor === null && !state.pointing) return;
    ws.serializeAttachment({
      ...state,
      lastCursor: now,
      pointing: cursor !== null,
    });
    const data = JSON.stringify({ uid, cursor });
    for (const dest of online(game, table, ws))
      if (dest.uid !== uid)
        try {
          dest.peer.send(data);
        } catch {}
    return;
  }
  if (packet?.roomNumber !== undefined) {
    const { roomNumber, occupant } = packet;
    if (
      role !== "master" ||
      !Number.isInteger(roomNumber) ||
      roomNumber < 1 ||
      roomNumber > 14 ||
      (occupant !== "" && !roster(sql, table).some((c) => c.id === occupant))
    )
      return send({ error: true });
    init(sql);
    if (occupant)
      sql.exec(
        "INSERT OR REPLACE INTO table_dorms VALUES(?,?,?)",
        table,
        roomNumber,
        occupant,
      );
    else
      sql.exec(
        "DELETE FROM table_dorms WHERE camp=? AND room=?",
        table,
        roomNumber,
      );
    return publish(game, table, { sync: snapshot(sql, table) });
  }
  if (packet?.activity !== undefined) {
    const { activity, value } = packet;
    const radio =
      typeof activity === "string" && /^radio(0[1-9]|1[0-4])$/.test(activity);
    const arcade = activity === "arcade1" || activity === "arcade2";
    if (
      !Number.isFinite(value) ||
      !(radio
        ? Number.isInteger(value) && value >= 0 && value <= 3
        : arcade
          ? Math.abs(value) <= 1
          : activity === "pool" && (Math.abs(value) <= 1 || value === 2))
    )
      return send({ error: true });
    const old = [
      ...sql.exec(
        "SELECT event FROM table_activities WHERE camp=? AND control=?",
        table,
        activity,
      ),
    ][0];
    const prior = old && JSON.parse(old.event);
    const at = Date.now();
    if (prior && at - prior.at < (arcade ? 650 : 100)) return;
    const event = { at, value };
    if (arcade)
      event.score = Math.abs(value) < 0.18 ? ((prior?.score || 0) % 5) + 1 : 0;
    sql.exec(
      "INSERT OR REPLACE INTO table_activities VALUES(?,?,?)",
      table,
      activity,
      JSON.stringify(event),
    );
    return publish(game, table, { activity, event });
  }
  if (packet?.use !== undefined) {
    const { use, value } = packet;
    if (
      typeof use !== "string" ||
      (use === "door32" && role !== "master") ||
      !/^(?:door(?:[012]\d|3[0-9]|[45]\d|6[0-2])|staff(?:TV|Lamp|Shade)|aula(?:Luz|TV)[01]|cortina[0-5]|lamp|north|west|kitchen|tv(?:[1-9]|1\d|2[0-5])|wash[1-4]|shower[1-6]|tap(?:[1-9]|1[01])|(?:bell|lamp)(?:0[1-9]|1[0-4]))$/.test(
        use,
      ) ||
      typeof value !== "boolean"
    )
      return send({ error: true });
    const now = Date.now();
    if (use.startsWith("bell")) {
      if (now - (state.lastBell || 0) < 1000) return;
      ws.serializeAttachment({ ...state, lastBell: now });
    } else {
      init(sql);
      sql.exec(
        "INSERT OR REPLACE INTO table_controls VALUES(?,?,?)",
        table,
        use,
        Number(value),
      );
    }
    return publish(game, table, { use, value });
  }
  if (packet?.level !== undefined) {
    if (role !== "master" || ![0, 15, 30, 50, 75, 100].includes(packet.level))
      return send({ error: true });
    init(sql);
    sql.exec(
      "INSERT OR REPLACE INTO table_atmosphere VALUES(?,?)",
      table,
      packet.level,
    );
    return publish(game, table, { level: packet.level });
  }
  if (packet?.leave) {
    sql.exec("DELETE FROM table_players WHERE camp=? AND uid=?", table, uid);
    return publish(game, table, { sync: snapshot(sql, table) });
  }
  const { card, x, y, rotation, pitch, size } = packet || {};
  if (!valid(card)) return send({ error: true });
  const owns = [
    ...sql.exec(
      "SELECT 1 FROM docs WHERE path=? AND json_extract(data,'$.ownerUid')=? AND json_extract(data,'$.character.camp')=?",
      "cards/" + card,
      uid,
      table,
    ),
  ].length;
  if (!owns) return send({ error: true });
  const previous = JSON.parse(
    [
      ...sql.exec(
        "SELECT pose FROM table_players WHERE camp=? AND uid=?",
        table,
        uid,
      ),
    ][0]?.pose || "null",
  );
  const joining = packet.join === true;
  if (!joining && previous?.card !== card) return send({ error: true });
  if (
    ![x, y, rotation, pitch, size].every(Number.isFinite) ||
    Math.abs(x) > 1e8 ||
    Math.abs(y) > 1e8 ||
    rotation < 0 ||
    rotation > 360 ||
    pitch < 0 ||
    pitch > 360 ||
    size < 2 ||
    size > 100
  )
    return send({ error: true });
  const pose = { card, x, y, rotation, pitch, size };
  if (joining || packet.final)
    sql.exec(
      "INSERT OR REPLACE INTO table_players VALUES(?,?,?)",
      table,
      uid,
      JSON.stringify(pose),
    );
  if (joining) return publish(game, table, { sync: snapshot(sql, table) });
  publish(game, table, { pose }, ws);
}
export async function tableFile(game, uid, req) {
  const sql = game.sql,
    params = new URL(req.url).searchParams,
    table = params.get("campaign"),
    card = params.get("card");
  const denied = () => new Response(null, { status: 403 });
  const role = access(sql, table, uid);
  if (!role) return denied();
  init(sql);
  if (card !== null) {
    if (!valid(card) || !roster(sql, table).some((c) => c.id === card))
      return denied();
    if (params.has("portrait")) {
      if (
        ![
          ...sql.exec(
            "SELECT 1 FROM table_dorms WHERE camp=? AND card=?",
            table,
            card,
          ),
        ].length
      )
        return denied();
      const photo = read(sql, "cards/" + card)?.character?.avatar;
      return Response.json({
        photo:
          typeof photo === "string" &&
          /^data:image\/(?:png|jpeg|webp);base64,/.test(photo)
            ? photo
            : null,
      });
    }
    const pack = read(sql, "campaigns/" + table + "/cast/" + card)?.pack;
    const frame = valid(pack)
      ? read(sql, "spritePacks/" + pack + "/frames/idle")
      : null;
    return Response.json({ sprite: frame?.dataUrl || null });
  }
  const version = () =>
    [
      ...sql.exec("SELECT rev,assets FROM table_versions WHERE camp=?", table),
    ][0] || { rev: "", assets: "" };
  if (params.has("publish")) {
    if (role !== "master") return denied();
    const bytes = await req.arrayBuffer();
    if (bytes.byteLength < 4 || bytes.byteLength > 32 * 1024 * 1024)
      return new Response(null, { status: 413 });
    if (access(sql, table, uid) !== "master") return denied();
    const current = version();
    const patch = params.has("layout");
    if (
      (params.has("base") && params.get("base") !== current.rev) ||
      (patch && (!current.assets || params.get("layout") !== current.assets))
    )
      return new Response(null, { status: 409 });
    const start = new DataView(bytes).getUint32(0) + 4;
    if (
      start > bytes.byteLength ||
      start > 4000004 ||
      (patch && bytes.byteLength !== start)
    )
      return new Response(null, { status: 400 });
    const rev = crypto.randomUUID(),
      assets = patch ? current.assets : rev;
    game.ctx.storage.transactionSync(() => {
      if (!patch) sql.exec("DELETE FROM table_assets WHERE camp=?", table);
      else sql.exec("DELETE FROM table_assets WHERE camp=? AND part<0", table);
      // Negative part numbers keep the layout before the unchanged asset bytes.
      function store(from, to, part) {
        for (let i = from; i < to; i += 1000000)
          sql.exec(
            "INSERT INTO table_assets VALUES(?,?,?)",
            table,
            part++,
            bytes.slice(i, Math.min(to, i + 1000000)),
          );
      }
      store(0, start, -10);
      if (!patch) store(start, bytes.byteLength, 0);
      sql.exec(
        "INSERT OR REPLACE INTO table_versions VALUES(?,?,?)",
        table,
        rev,
        assets,
      );
    });
    const source = params.get("source");
    publish(game, table, {
      scene: true,
      rev,
      source: valid(source) ? source : null,
    });
    return Response.json({ rev, assets });
  }
  const { rev, assets } = version();
  const layout = !!assets && assets === params.get("cached");
  const rows = sql.exec(
    "SELECT data FROM table_assets WHERE camp=? " +
      (layout ? "AND part<0 " : "") +
      "ORDER BY part",
    table,
  );
  return new Response(
    new Blob(
      Array.from(rows, (r) => r.data),
      { type: "application/octet-stream" },
    ),
    {
      headers: {
        "Cache-Control": "no-store",
        "X-Scene": rev,
        "X-Assets": assets,
        "X-Layout": layout ? "1" : "0",
      },
    },
  );
}
