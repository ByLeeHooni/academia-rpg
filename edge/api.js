import { DurableObject } from "cloudflare:workers";
import { tablePresence, tableFile, tableMessage, refreshTables } from "./table.js";
import wasm from "./target/wasm32-unknown-unknown/release/reverie_edge.wasm";
const encoder = new TextEncoder(),
  decoder = new TextDecoder();
const fail = (status) =>
  new Response(
    {
      400: "Dados inválidos.",
      401: "Sessão expirada.",
      403: "Acesso negado.",
      409: "Os dados mudaram.",
      413: "Dados muito grandes.",
    }[status] || "Serviço indisponível.",
    { status },
  );
function evaluate(input) {
  const { memory, alloc, process } = new WebAssembly.Instance(wasm).exports;
  const bytes = encoder.encode(JSON.stringify(input));
  if (bytes.length > 12 * 1024 * 1024) return { Err: 413 };
  const ptr = alloc(bytes.length);
  new Uint8Array(memory.buffer, ptr, bytes.length).set(bytes);
  const output = process(ptr, bytes.length);
  return JSON.parse(
    decoder.decode(
      new Uint8Array(
        memory.buffer,
        Number(output >> 32n),
        Number(output & 0xffffffffn),
      ),
    ),
  );
}
export class Reverie extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(
      "CREATE TABLE IF NOT EXISTS docs(path TEXT PRIMARY KEY,parent TEXT NOT NULL,data TEXT NOT NULL,version INTEGER NOT NULL);CREATE INDEX IF NOT EXISTS parents ON docs(parent);CREATE TABLE IF NOT EXISTS clock(id INTEGER PRIMARY KEY,rev INTEGER NOT NULL);INSERT OR IGNORE INTO clock VALUES(1,0)",
    );
    this.tokens = new Map();
    this.bindOwner();
  }
  bindOwner() {
    // Snapshot the existing handle once. Never transfer ownership on a rename.
    if (this.sql.exec("SELECT rev FROM clock").one().rev > 0 &&
        !this.sql.exec("SELECT 1 FROM docs WHERE path='system/owner-v1'").toArray().length) {
      const owner = this.sql.exec(`SELECT json_extract(h.data,'$.uid') uid FROM docs h
        JOIN docs p ON p.path='profiles/'||json_extract(h.data,'$.uid')
        WHERE h.path='handles/leehoon' AND json_extract(p.data,'$.handle')='leehoon'`).toArray()[0];
      if (owner) this.put("admins/"+owner.uid,{owner:true},1);
      this.put("system/owner-v1",{bound:!!owner},1);
    }
  }
  async identify(token) {
    if (!token || token.length > 8192) return;
    const cached = this.tokens.get(token);
    if (cached?.expires > Date.now()) return cached.uid;
    const response = await fetch(
      "https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=" +
        this.env.FIREBASE_API_KEY,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken: token }),
      },
    );
    if (!response.ok) return;
    const user = (await response.json()).users?.[0];
    if (!user?.localId || user.disabled) return;
    const payload = JSON.parse(
      atob(token.split(".")[1].replaceAll("-", "+").replaceAll("_", "/")),
    );
    if (
      payload.aud !== "academia-rpg" ||
      payload.iss !== "https://securetoken.google.com/academia-rpg" ||
      payload.sub !== user.localId ||
      !(payload.exp * 1000 > Date.now())
    )
      return;
    if (this.tokens.size >= 256) this.tokens.clear();
    this.tokens.set(token, {
      uid: user.localId,
      expires: Math.min(Date.now() + 90000, payload.exp * 1000),
    });
    return user.localId;
  }
  voiceAccess(uid,room) {
    const match=/^campaigns\/([^/]+)\/tribunals\/([^/]+)$/.exec(room);
    if(!match)return false;
    const camp="campaigns/"+match[1];
    const read=path=>JSON.parse([...this.sql.exec("SELECT data FROM docs WHERE path=?",path)][0]?.data||"null");
    const c=read(camp), trial=read(room);
    return !!(c && trial && !trial.deleting && trial.phase==="debate" &&
      ((c.ownerUid===uid && read("gms/"+uid)) || (c.tribunalEnabled && c.members?.includes(uid))));
  }
  voicePeers(ws,state,fn) {
    for(const peer of this.ctx.getWebSockets()){
      if(peer===ws)continue;
      const other=peer.deserializeAttachment();
      if(!other?.room || !other.floor || other.room!==state.room || other.uid===state.uid)continue;
      try{
        if(other.expires<Date.now() || !this.voiceAccess(other.uid,other.room))peer.close(1008);
        else fn(peer,other);
      }catch{}
    }
  }
  // Authorize speech from committed room state, never a client-supplied turn.
  voiceFloor(room, now) {
    if(this.floor?.room===room && now<this.floor.until)return this.floor;
    const read=path=>JSON.parse([...this.sql.exec("SELECT data FROM docs WHERE path=?",path)][0]?.data||"null");
    const trial=read(room), camp=room.split("/")[1];
    if(trial?.phase!=="debate")return;
    const stage=read(room+"/live/state");
    if(stage?.kind==="duel"){
      const duel=stage.at?.$ms;
      if(!Number.isSafeInteger(duel))return;
      const owners=[stage.actor,stage.target].map(id=>{
        if(typeof id!=="string" || id.includes("/"))return;
        const card=read("cards/"+id);
        if(card?.character?.camp!==camp || ["Morto","Executado"].includes(card.extra?.st))return;
        return card.ownerUid;
      });
      if(!owners.every(Boolean) || owners[0]===owners[1])return;
      return this.floor={room,duel,owners,until:now+2000};
    }
    const start=Math.max(trial.debateOpenedAt?.$ms||0,trial.speakerSetAt?.$ms||0);
    let until=now+2000,cut=0;
    const queue=[],cards=new Map();
    for(const row of this.sql.exec("SELECT path,data FROM docs WHERE parent='pub' AND json_extract(data,'$.camp')=? ORDER BY path LIMIT 16",camp)){
      const card=JSON.parse(row.data);
      if(!card.memorial)cards.set(row.path.slice(4),card.ownerUid);
    }
    for(const row of this.sql.exec("SELECT path,data FROM docs WHERE parent=? ORDER BY path",room+"/presence")){
      const p=JSON.parse(row.data),id=p.characterId;
      if(!cards.has(id)||row.path!==room+"/presence/"+id||cards.get(id)!==p.uid)continue;
      const q=p.queueAt?.$ms,expires=(p.queuePulse?.$ms||0)+24000,i=p.interruptAt?.$ms||0;
      if(i>=start)cut=Math.max(cut,i);
      if(q && q>=start && expires>now){
        queue.push({q,id,i});
        until=Math.min(until,expires);
      }
    }
    queue.sort((a,b)=>a.q-b.q);
    const first=queue.find(x=>x.i===cut && x.q===cut)||queue[0];
    const id=first?.id || trial.currentSpeakerId || trial.currentSpeakerUid;
    // The host may voice the judge or a stand-in only on an empty floor.
    const hostPulse=Math.max(trial.judgePulse?.$ms||0,trial.testsEnabled!==false&&trial.testSpeaker?trial.testPulse?.$ms||0:0);
    const uid=cards.get(id) || (!id && hostPulse>=start && hostPulse>now-24000 && read("campaigns/"+camp)?.ownerUid);
    if(!id)until=Math.min(until,hostPulse+24000);
    return this.floor={room,owners:[uid],until};
  }
  signal(ws,state,msg) {
    if(msg.length>16000)return ws.close(1009);
    let packet;
    try{packet=JSON.parse(msg)}catch{return ws.close(1008)}
    if(state.table || packet?.table)return tableMessage(this,ws,state,packet);
    if(!state.room && packet?.floor===true && typeof packet.join==="string" && this.voiceAccess(state.uid,packet.join)){
      state.room=packet.join;
      state.peer=crypto.randomUUID();
      state.floor=true;
      ws.serializeAttachment(state);
      ws.send(JSON.stringify({joined:true}));
      this.voicePeers(ws,state,(peer,other)=>{
        ws.send(JSON.stringify({peer:other.peer}));
        peer.send(JSON.stringify({peer:state.peer}));
      });
      return;
    }
    if(!state.floor || !state.room || !this.voiceAccess(state.uid,state.room))return ws.close(1008);
    if(packet?.ping)return;
    if(typeof packet?.voice!=="string"||!/^[a-zA-Z0-9+/]{3414}==$/.test(packet.voice))return;
    const now=Date.now();
    if(!state.windowAt||now-state.windowAt>=1000){state.windowAt=now;state.n=0}
    if(++state.n>20)return;
    ws.serializeAttachment(state);
    const floor=this.voiceFloor(state.room,now);
    if(!floor || floor.duel!==packet.duel || !floor.owners.includes(state.uid))return;
    const frame=JSON.stringify({from:state.peer,voice:packet.voice});
    this.voicePeers(ws,state,peer=>peer.send(frame));
  }
  async webSocketMessage(ws, msg) {
    const state = ws.deserializeAttachment();
    if (typeof msg !== "string" || Date.now() > state.expires)
      return ws.close(1008);
    if(state?.room && msg.startsWith("renew ") && msg.length<=16000){
      const uid=await this.identify(msg.slice(6)).catch(()=>null);
      if(uid!==state.uid || !this.voiceAccess(uid,state.room))return ws.close(1008);
      ws.serializeAttachment({...ws.deserializeAttachment(),expires:Date.now()+1800000});
      ws.send(JSON.stringify({renewed:true}));
      return;
    }
    if(state?.ready)return this.signal(ws,state,msg);
    const uid = await this.identify(msg).catch(() => null);
    if (!uid) return ws.close(1008);
    ws.serializeAttachment({ ready: true, uid, expires: Date.now() + 1800000 });
    ws.send("null");
  }
  webSocketClose(ws, code, reason) {
    const s=ws.deserializeAttachment();
    if(s?.live)tablePresence(this,s.table,ws);
    if(s?.room)this.voicePeers(ws,s,peer=>peer.send(JSON.stringify({left:s.peer})));
    ws.close(code, reason);
  }
  webSocketError(ws) {
    const s=ws.deserializeAttachment();if(s?.live)tablePresence(this,s.table,ws);
    if(s?.room)this.voicePeers(ws,s,peer=>peer.send(JSON.stringify({left:s.peer})));
    ws.close(1011);
  }
  broadcast(roots) {
    this.floor=null;
    if(roots.some(r=>["cards","campaigns","cast","frames"].includes(r)))refreshTables(this,roots);
    for (const ws of this.ctx.getWebSockets()) {
      try {
        const state = ws.deserializeAttachment();
        if (state.expires < Date.now()) ws.close(1000);
        else if(state.table)continue;
        else if(state.room){
          if((roots.includes("campaigns")||roots.includes("tribunals")) && !this.voiceAccess(state.uid,state.room))ws.close(1008);
        }
        else if (state.ready) ws.send(JSON.stringify(roots));
      } catch {
        ws.close(1011);
      }
    }
  }
  put(path, data, version) {
    this.floor=null;
    const body = JSON.stringify(data);
    if (encoder.encode(body).length > 1700000) throw new RangeError();
    this.sql.exec(
      "INSERT INTO docs VALUES(?,?,?,?) ON CONFLICT(path) DO UPDATE SET data=excluded.data,version=excluded.version",
      path,
      path.slice(0, path.lastIndexOf("/")),
      body,
      version,
    );
  }
  run(uid, kind, payload) {
    const docs = Object.create(null),
      versions = Object.create(null);
    const load = (rows, full = true) => {
      for (const r of rows) {
        docs[r.path] = JSON.parse(r.data);
        if (full) versions[r.path] = r.version;
      }
    };
    const loadKeys = (keys, full) =>
      load(
        this.sql.exec(
          "SELECT * FROM docs WHERE path IN (SELECT value FROM json_each(?))",
          JSON.stringify(keys),
        ),
        full,
      );
    const input = { uid, docs, versions, ms: Date.now() };
    if (kind === "read") {
      const { path, list } = payload;
      if (typeof path !== "string" || typeof list !== "boolean")
        return fail(400);
      const [base, id, sub, room] = path.split("/");
      const keys = ["gms/" + uid, "admins/" + uid];
      if (base === "campaigns")
        keys.push("campaigns/" + id, "campaigns/" + id + "/tribunals/" + room);
      if (base === "cards" && sub) keys.push("cards/" + id);
      loadKeys(keys, false);
      if (base === "cards" || base === "bondRewards")
        load(
          this.sql.exec(
            "SELECT path,json_remove(data,'$.cover') data FROM docs WHERE parent='campaigns'",
          ),
          false,
        );
      // Project only friendship rewards. Never load a full card for the public directory.
      if (path === "bondRewards" && list) {
        load(this.sql.exec(`SELECT 'bondRewards/' || substr(path,7) AS path, version,
          json_object('camp',json_extract(data,'$.character.camp'),
                      'rewards',json_extract(data,'$.extra.rewards')) AS data
          FROM docs WHERE parent='cards' AND json_type(data,'$.extra.rewards')='array'
          AND json_array_length(data,'$.extra.rewards')>0`));
      } else load(
        this.sql.exec(
          list
            ? "SELECT * FROM docs WHERE parent=?"
            : "SELECT * FROM docs WHERE path=?",
          path,
        ),
      );
      input.query = payload;
    } else {
      const { writes, checks } = payload;
      if (
        !Array.isArray(writes) ||
        writes.length > 500 ||
        !checks ||
        Object.keys(checks).length > 500 ||
        writes.some((w) => typeof w?.path !== "string")
      )
        return fail(400);
      load(
        this.sql.exec(`SELECT path, CASE parent
    WHEN 'cards' THEN json_set(json_remove(data,'$.character.avatar','$.inventory','$.extra','$.skills'), '$.extra.st', json_extract(data,'$.extra.st'))
    WHEN 'campaigns' THEN json_remove(data,'$.cover')
    WHEN 'spritePacks' THEN '{}'
    ELSE json_remove(data,'$.messages') END data FROM docs
    WHERE parent IN ('campaigns','cards','admins','gms','spritePacks','campaignInvites','campaignJoinClaims','handles')
    OR parent GLOB 'campaigns/*/tribunals' OR parent GLOB 'campaigns/*/live'`),
        false,
      );
      loadKeys(
        [
          ...Object.keys(checks),
          ...writes.map((w) => w.path),
          ...writes
            .filter((w) => w.path.startsWith("pub/"))
            .map((w) => "cards/" + w.path.slice(4)),
        ],
        true,
      );
      if(writes.length===1 && writes[0].path.endsWith("/live/affirmations") && writes[0].op==="set"){
        const {path,data}=writes[0];
        loadKeys([data?.actor,data?.target].filter(id=>typeof id==="string").map(id=>"cards/"+id),true);
        load(this.sql.exec("SELECT * FROM docs WHERE parent=?",path.slice(0,-"/live/affirmations".length)+"/presence"),false);
      }
      input.batch = payload;
    }
    const result = evaluate(input);
    if (result.Err) return fail(result.Err);
    if (kind === "read") {
      // Only campaign participants get a portrait flag. Never return the role or sheet.
      if (payload.path === "pub" && payload.list && result.Ok.length) {
        const ids = result.Ok.map(row => row.path.slice(4));
        const dead = new Set();
        for (const row of this.sql.exec(
          `SELECT substr(c.path,7) id FROM docs c
           JOIN docs g ON g.path='campaigns/' || json_extract(c.data,'$.character.camp')
           WHERE c.path IN (SELECT 'cards/' || value FROM json_each(?))
           AND json_extract(c.data,'$.extra.st') IN ('Morto','Executado')
           AND (json_extract(g.data,'$.ownerUid')=? OR EXISTS
             (SELECT 1 FROM json_each(g.data,'$.members') WHERE value=?))`,
          JSON.stringify(ids), uid, uid
        )) dead.add(row.id);
        for (const row of result.Ok) row.data.memorial = dead.has(row.path.slice(4));
      }
      return Response.json(result.Ok);
    }
    const changes = result.Ok;
    if (changes.length) {
      for (const { root, data } of changes) {
        if (["frames", "sprites"].includes(root) && data?.dataUrl != null) {
          const s = data.dataUrl;
          if (
            typeof s !== "string" ||
            s.length > 680023 ||
            !s.startsWith("data:image/webp;base64,UklGR")
          )
            return fail(400);
          let head;
          try {
            head = atob(s.slice(23, 39));
          } catch {
            return fail(400);
          }
          if (head.slice(8, 12) !== "WEBP") return fail(400);
        }
      }
      this.ctx.storage.transactionSync(() => {
        const { rev } = this.sql
          .exec("UPDATE clock SET rev=rev+1 WHERE id=1 RETURNING rev")
          .one();
        for (const { path, data, root } of changes) {
          if (root !== "cards" || docs[path]?.extra?.st === data?.extra?.st) continue;
          this.sql.exec("UPDATE docs SET version=? WHERE path=?", rev, "pub/" + path.slice(6));
        }
        for (const { path, data } of changes)
          if (data === null)
            this.sql.exec("DELETE FROM docs WHERE path=?", path);
          else this.put(path, data, rev);
      });
      const roots = new Set(changes.map((c) => c.root));
      if (changes.some(c => c.root === "cards" && docs[c.path]?.extra?.st !== c.data?.extra?.st))
        roots.add("pub");
      if (roots.has("cards") || roots.has("campaigns")) roots.add("bondRewards");
      this.broadcast([...roots]);
    }
    return Response.json([]);
  }
  async fetch(req) {
    const path = new URL(req.url).pathname;
    if (this.sql.exec("SELECT rev FROM clock").one().rev === 0)
      return fail(503);
    if (path === "/api/health") {
      const ready=this.sql.exec("SELECT 1 FROM docs WHERE parent='admins' AND json_extract(data,'$.owner')=1 LIMIT 1").toArray().length;
      return new Response("ok",{headers:{"X-Admin-Ready":ready?"1":"0"}});
    }
    if (
      path === "/api/live" &&
      req.headers.get("Upgrade")?.toLowerCase() === "websocket"
    ) {
      const [client, ws] = Object.values(new WebSocketPair());
      this.ctx.acceptWebSocket(ws);
      ws.serializeAttachment({ expires: Date.now() + 20000 });
      return new Response(null, { status: 101, webSocket: client });
    }
    if (req.method !== "POST" || !["/api/read", "/api/commit", "/api/table"].includes(path))
      return new Response(null, { status: 404 });
    if (+req.headers.get("Content-Length") > (path==="/api/table"?33554432:10485760)) return fail(413);
    const auth = req.headers.get("Authorization");
    if (!auth?.startsWith("Bearer ")) return fail(403);
    const uid = await this.identify(auth.slice(7)).catch(() => null);
    if (!uid) return fail(401);
    if(path==="/api/table")return tableFile(this,uid,req);
    const payload = await req.json().catch(() => null);
    if (!payload || typeof payload !== "object") return fail(400);
    try {
      return this.run(uid, path.slice(5), payload);
    } catch (e) {
      if (e instanceof RangeError) return fail(413);
      throw e;
    }
  }
}
export default {
  fetch() {
    return new Response(null, { status: 404 });
  },
};
