// Requires an isolated PostgreSQL test database and local Firebase Auth emulator.
const fs = require("node:fs"),
  assert = require("node:assert/strict"),
  { spawn } = require("node:child_process");
const { Client } = require(process.env.PGMODULE || "pg"),
  { chromium } = require(process.env.PW_MODULE || "playwright-core");
const base = "http://127.0.0.1:18787/";
const env = process.env;
const edge = env.EDGE_TEST === "1";
let local,
  identities = ["master", "player", "visitor"];
const url = new URL(edge ? "postgres://127.0.0.1" : env.DATABASE_URL);
assert.equal(url.hostname, "127.0.0.1");
url.pathname = "/reverie_qa";
const schema = "test_" + Date.now();
const client = new Client({ connectionString: url.href });
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let server, browser, objectStore;
async function account() {
  if (edge) {
    const uid = identities.shift();
    return { uid, idToken: uid };
  }
  const r = await fetch(
    "http://127.0.0.1:19099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-only",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: '{"returnSecureToken":true}',
    },
  );
  const { idToken, localId } = await r.json();
  assert(idToken && localId);
  return { uid: localId, idToken };
}
async function api(user, path, data, status = 200) {
  const r = await fetch(base + "api/" + path, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + user.idToken,
    },
    body: JSON.stringify(data),
  });
  const text = await r.text();
  assert.equal(r.status, status, path + " " + text.slice(0, 120));
  if (status === 200) return JSON.parse(text);
}
async function main() {
  const objects = new Map();
  if (edge) {
    local = await require("./edge.cjs")();
  } else {
    await client.connect();
    await client.query("CREATE SCHEMA " + schema);
    await client.query("SET search_path TO " + schema);
    url.searchParams.set("options", "-csearch_path=" + schema);

    objectStore = require("node:http").createServer(async (req, res) => {
      if (!req.headers.authorization?.startsWith("AWS4-HMAC-SHA256")) {
        res.writeHead(403);
        res.end();
        return;
      }
      if (req.method === "PUT") {
        const body = [];
        for await (const chunk of req) body.push(chunk);
        objects.set(req.url, Buffer.concat(body));
        res.end();
      } else if (req.method === "GET" && objects.has(req.url))
        res.end(objects.get(req.url));
      else {
        res.writeHead(404);
        res.end();
      }
    });
    await new Promise((resolve) =>
      objectStore.listen(19789, "127.0.0.1", resolve),
    );
    server = spawn("server/target/debug/reverie", [], {
      stdio: "inherit",
      env: {
        ...env,
        DATABASE_URL: url.href,
        BIND: "127.0.0.1:18787",
        LOCAL_AUTH_EMULATOR: "yes",
        FIREBASE_API_KEY: "demo-only",
        LOCAL_SPRITES: undefined,
        R2_ENDPOINT: "http://127.0.0.1:19789",
        R2_BUCKET: "test",
        R2_ACCESS_KEY_ID: "local",
        R2_SECRET_ACCESS_KEY: "test-only",
      },
    });
    for (let i = 0; i < 50; i++) {
      if ((await fetch(base + "api/health").catch(() => null))?.ok) break;
      await delay(150);
    }
  }
  const master = await account(),
    player = await account(),
    visitor = await account();
  const room = "campaigns/school/tribunals/room";
  const hero = {
    ownerUid: player.uid,
    ownerName: "Alice",
    sharedWith: [],
    character: {
      camp: "school",
      name: "Alice",
      avatar: "",
      ultimate: { name: "Arte" },
      stamina: { value: 30, max: 30, name: "Concentração" },
    },
    inventory: [],
    skills: [],
    extra: { rit: [], powers: [{name:"Pista especial"}], rewards: [], bonds: [] },
  };
  for (const [path, data] of Object.entries({
    ["profiles/" + master.uid]: { name: "Mestre", handle: "mestre" },
    ["gms/" + master.uid]: {},
    ["profiles/" + player.uid]: { name: "Alice", handle: "alice" },
    "campaigns/school": {
      id: "school",
      ownerUid: master.uid,
      name: "Escola",
      members: [player.uid],
      tribunalEnabled: true,
    },
    [room]: {
      campaignId: "school",
      ownerUid: master.uid,
      title: "Sala",
      phase: "preparacao",
      messages: [],
      createdAt: 1,
      updatedAt: 1,
    },
    "cards/hero": hero,
    "pub/target": { ownerUid: master.uid, camp: "school", name: "Mestre" },
    "pub/hero": {
      ownerUid: player.uid,
      camp: "school",
      player: "Alice",
      avatar: "",
      name: "Alice",
    },
  }))
    if (edge) {
      assert(
        (
          await fetch(base + "api/seed", {
            method: "POST",
            body: JSON.stringify({ path, data }),
          })
        ).ok,
      );
    } else
      await client.query(
        "INSERT INTO documents(path,parent,data) VALUES($1,$2,$3)",
        [path, path.slice(0, path.lastIndexOf("/")), data],
      );
  await api(visitor, "read", { path: "cards/hero", list: false }, 403);
  await api(
    visitor,
    "commit",
    {
      checks: {},
      writes: [
        { op: "update", path: "cards/hero", data: { "character.name": "X" } },
      ],
    },
    403,
  );
  await api(
    player,
    "commit",
    {
      checks: { "cards/hero": 0 },
      writes: [
        { op: "update", path: "cards/hero", data: { "character.name": "X" } },
      ],
    },
    409,
  );
  const mutate = (u, writes, status = 200) =>
    api(u, "commit", { checks: {}, writes }, status);
  const set = (path, data) => ({ path, data, op: "set" });
  const update = (path, data) => ({ path, data, op: "update" });
  const target = { ...hero, ownerUid: master.uid };
  await mutate(master, [
    set("cards/target", target),
    update(room, { phase: "debate" }),
    set(room + "/live/state", {
      kind: "phase",
      round: "start",
      start: { $now: true },
      duration: 90,
    }),
  ]);
  const reaction = (kind, balance) => [
    update("cards/hero", { "character.stamina.value": balance }),
    {
      op: "merge",
      path: room + "/live/state",
      data: { kind, actor: "hero", target: "target", at: { $now: true } },
    },
  ];
  for(const st of ["Morto","Executado"]){
    await mutate(master,[update("cards/hero",{"extra.st":st})]);
    await mutate(player,reaction("agree",27),403);
    await mutate(player,[set(room+"/presence/hero",{
      uid:player.uid,characterId:"hero",name:"Alice",ultimate:"Arte",speaking:true,queueAt:{$now:true}
    })],403);
    await mutate(player,[update(room,{messages:[{uid:player.uid,text:"Oi"}]})],403);
  }
  await mutate(master,[update("cards/hero",{"extra.st":"Vivo"})]);
  await mutate(player, reaction("agree", 29), 403);
  await mutate(player, reaction("agree", 27));
  await mutate(player, reaction("duel", 21));
  await mutate(player, reaction("duel", 15), 403);
  await mutate(master, [update(room, { phase: "votacao" })]);
  const vote = room + "/votes/" + player.uid;
  const dummyVote=slot=>[set(vote,{uid:player.uid,characterId:"hero",suspectId:"test-seat-"+slot,createdAt:122})];
  await mutate(player,dummyVote(1));
  for(const slot of [0,8,16,"01"])await mutate(player,dummyVote(slot),403);
  await mutate(master,[update(room,{testsEnabled:false})]);
  await mutate(player,dummyVote(1),403);
  await mutate(master,[update(room,{testsEnabled:true})]);
  await mutate(player, [
    set(vote, { uid: player.uid, suspectId: "hero", createdAt: 123 }),
  ]);
  await mutate(master,[update("cards/hero",{"extra.st":"Executado"})]);
  await mutate(player,[set(vote,{uid:player.uid,suspectId:"target",createdAt:124})],403);
  await mutate(master,[set(room+"/votes/"+master.uid,{uid:master.uid,characterId:"target",suspectId:"hero",createdAt:125})]);
  await mutate(master,[update("cards/hero",{"extra.st":"Vivo"})]);
  await api(visitor, "read", { path: vote, list: false }, 403);
  await mutate(master, [
    update(room, { phase: "preparacao" }),
    set(room + "/live/state", {
      kind: "phase",
      round: "new",
      start: { $now: true },
    }),
  ]);
  const handle = "handles/visitante";
  await mutate(visitor, [
    set(handle, { uid: visitor.uid }),
    set("profiles/" + visitor.uid, {
      handle: "visitante",
      handleChangedAt: { $now: true },
      name: "Visitante",
      bio: "",
    }),
  ]);
  await mutate(player, [set(handle, { uid: player.uid })], 403);
  console.log(
    "Permissions, conflicts, handles, voting, 3/6 stamina and immediate duel OK",
  );
  browser = await chromium.launch({
    channel: env.BROWSER_CHANNEL || "msedge",
    headless: true,
    args: ["--enable-unsafe-swiftshader","--mute-audio"],
  });
  const errors = [];
  async function page(user) {
    const p = await browser.newPage({ viewport: { width: 1050, height: 780 } });
    await p.addInitScript(()=>performance.setResourceTimingBufferSize(5000));
    p.setDefaultTimeout(12000);
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("response", (r) => {
      if (!r.ok() && r.url().includes("/api/"))
        console.log("API", r.status(), r.request().postDataJSON()?.path);
    });
    await p.route(base + "js/firebase/firebase.js*", (route) =>
      route.fulfill({
        contentType: "text/javascript",
        body: fs
          .readFileSync("dist/js/firebase/firebase.js", "utf8")
          .replace(
            "app && getAuth(app)",
            '{currentUser:{uid:"' +
              user.uid +
              '",getIdToken:async()=>"' +
              user.idToken +
              '"}}',
          )
          .replace(
            "export { configured, onAuthStateChanged,",
            "const watch=(_,fn)=>{fn(auth.currentUser);return ()=>{}};export { configured, watch as onAuthStateChanged,",
          ),
      }),
    );
    return p;
  }
  const p = await page(master),
    second = await page(player);
  try {
    await second.goto(base + "#agentes");
    await second.locator('[data-a="newcard"]').waitFor();
    await second.evaluate(()=>{
      const start=AudioBufferSourceNode.prototype.start;
      window.plays=0;
      AudioBufferSourceNode.prototype.start=function(...args){
        window.plays++;
        return start.apply(this,args);
      };
    });
    await second.locator("#snd").click();
    const cards = second.locator(".card.ag");
    const count = await cards.count();
    await second.locator('[data-a="newcard"]').click();
    await cards.nth(count).waitFor();
    const fresh = cards.filter({hasNot:second.locator('[href="#ficha-hero"]')}).last();
    const name = await fresh.locator(".i b").innerText();
    assert.ok(!name.includes("Novo ID Card"));
    await fresh.locator('[data-a="delcard"]').click();
    const warning = second.locator("dialog.card-removal");
    assert.equal(await warning.locator("strong").innerText(),name);
    await second.keyboard.press("Escape");
    await warning.waitFor({state:"detached"});
    await fresh.locator('[data-a="delcard"]').click();
    await warning.locator('[value="delete"]').click();
    await cards.nth(count).waitFor({state:"detached"});
    console.log("Card naming, cancel and confirm removal OK");
    await second.getByText("Acessar Ficha").click();
    await second.waitForSelector("#vitals input");
    assert.equal(await second.evaluate(()=>window.plays),0);
    await second.locator('[data-a="rt"][data-k="combate"]').click();
    const die=second.locator('[data-a="roll"][data-d="20"]');
    await die.click();
    await second.waitForFunction(()=>window.plays===1);
    await second.locator("#snd").click();
    await die.click();
    assert.equal(await second.evaluate(()=>window.plays),1);
    console.log("Only dice rolls play audio and mute works");
    await second.locator('[data-k="desc"] + [data-k="tribunal"]').waitFor();
    await p.goto(base + "#biblioteca");
    await p.locator('[data-k="sprites"]').first().click();
    await p.getByText("+ Novo pacote").click();
    await p.locator('[name="title"]').fill("Aventura");
    await p
      .locator(".pack-slots input")
      .first()
      .setInputFiles({
        name: "image.png",
        mimeType: "image/png",
        buffer: await p.locator("header").screenshot(),
      });
    await p.waitForSelector(".pack-slots img[data-test-sprite=false]:visible");
    const frameSize=await p.locator(".pack-slots img[data-test-sprite=false]:visible").first().evaluate(async image=>{
      await image.decode();
      return [image.naturalWidth,image.naturalHeight];
    });
    assert.deepEqual(frameSize,[1920,3840]);
    await p.locator('[aria-label="Importar Falando"]').setInputFiles({
      name:"talk.png",mimeType:"image/png",buffer:await p.locator("header").screenshot()
    });
    await p.waitForSelector('.pack-slots img[data-test-sprite=false][alt="Falando"]:visible');
    await p.locator('[aria-label="Importar Morto"]').setInputFiles({
      name:"portrait.png",mimeType:"image/png",buffer:await p.locator("header").screenshot()
    });
    await p.waitForSelector('.pack-slots img[data-test-sprite=false][alt="Morto"]:visible');
    await p.getByText("Salvar pacote").click();
    await p.waitForSelector("dialog", { state: "hidden" });
    await p.goto(base + "#campanha-school");
    await p.locator('[data-a="tabletop"]').click();
    await p.waitForURL(/tabletop(?:\.html)?\?campaign=school/);
    await p.waitForSelector("#dice button");
    await p.locator("#back").click();
    await p.waitForURL(base + "#campanha-school");
    await p.locator(".pack-pick:has([data-assign=hero]) .dd-b").click();
    await p
      .getByText("Aventura", { exact: true })
      .filter({ visible: true })
      .click();
    await p.waitForTimeout(400);
    await p.goto(base + "#ficha-hero");
    await p.locator('.ficha-meta input[data-p$=".name"]').fill("Ana");
    await second.waitForFunction(
      () => document.querySelector('[data-p="chars.0.name"]')?.value === "Ana",
    );
    console.log("React, WebSocket, database and master edits OK");
    await p.reload();
    await p.waitForSelector(".pack-pick");
    assert((await p.locator(".pack-pick").innerText()).includes("Aventura"));
    await second.emulateMedia({reducedMotion:"reduce"});
    await second.addInitScript(()=>{
      // Check the actual camera matrix submitted to WebGL, not just the HUD.
      const proto=WebGL2RenderingContext.prototype,locations=new WeakSet();
      const locate=proto.getUniformLocation,upload=proto.uniformMatrix4fv;
      window.cameraViews=new Set();
      proto.getUniformLocation=function(program,name){
        const loc=locate.call(this,program,name);
        if(loc&&name==="viewMatrix")locations.add(loc);
        return loc;
      };
      proto.uniformMatrix4fv=function(loc,transpose,data){
        if(window.captureViews&&locations.has(loc))
          window.cameraViews.add(Array.from(data).map(v=>v.toFixed(3)).join(","));
        return upload.apply(this,arguments);
      }
    });
    await second.goto(
      base + "tribunal.html?campaign=school&session=room&card=hero",
    );
    await second.waitForSelector(".trial-expression.has-sprite", {
      state: "attached",
    });
    assert.equal(
      await second.locator(".trial-card-select select").inputValue(),
      "hero",
    );
    if (!edge) assert.equal(objects.size, 3);
    await second.setViewportSize({ width: 1920, height: 1080 });
    await second.waitForFunction(() => {
      const canvas = document.querySelector(".trial-arena canvas");
      return canvas?.width === 1920 && canvas.height === 1080;
    });
    await second.waitForFunction(() => performance.getEntriesByType("resource").some(r => new URL(r.name).pathname.endsWith("/assets/court-reverie.glb") && r.decodedBodySize > 0));
    await second.waitForFunction(() => performance.getEntriesByType("resource").some(r => new URL(r.name).pathname.endsWith("/assets/monokuma-seated.png") && r.decodedBodySize > 0));
    await second.locator(".trial-loading").waitFor({ state: "detached" });
    await second.locator(".display-button").click();
    const graphics=second.locator(".display-panel");
    const motion=graphics.getByRole("group",{name:"Reduzir movimento"});
    const enabled=motion.getByRole("button",{name:"Ativado",exact:true});
    const disabled=motion.getByRole("button",{name:"Desativado",exact:true});
    await enabled.click();
    await second.waitForSelector('.tribunal-app[data-still="true"]');
    await second.reload();
    await second.locator(".display-button").click();
    assert.equal(await enabled.getAttribute("aria-pressed"),"true");
    await disabled.click();
    await second.waitForSelector('.tribunal-app[data-still="false"]');
    assert.equal(await second.evaluate(()=>JSON.parse(localStorage.getItem("dsrf.display")).reduced),false);
    await second.reload();
    await second.locator(".display-button").click();
    assert.equal(await disabled.getAttribute("aria-pressed"),"true");
    assert.equal(await second.locator(".tribunal-app").getAttribute("data-still"),"false");
    await graphics.screenshot({path:"../outputs/tribunal-movimento.png"});
    console.log("Player disabled reduced motion and retained full animation after reload");
    await second.evaluate(()=>{
      const play=window.DsrfSound.play;
      window.cues=[];
      window.DsrfSound.play=(name,...args)=>{window.cues.push(name);return play(name,...args)};
    });
    await graphics.getByText("Leve",{exact:false}).first().click();
    await second.waitForFunction(()=>document.querySelector(".trial-arena canvas")?.width===1280);
    await graphics.getByText("Qualidade",{exact:false}).first().click();
    await second.waitForFunction(()=>document.querySelector(".trial-arena canvas")?.width===1920);
    await second.keyboard.press("Escape");
    console.log("Personal display settings, 720p and Full HD OK");
    assert.equal(await second.locator(".trial-gear").count(), 0);
    assert.deepEqual(
      await second.locator(".lobby nav button").allTextContents(),
      ["Talentos", "Munições", "Argumento"],
    );
    await second
      .getByRole("button", { name: "Argumento", exact: true })
      .click();
    await second.locator(".argument-draft textarea").fill("Minha hipótese");
    await second.getByText("Manter rascunho").click();
    await second.locator(".lobby nav button").first().click();
    await second
      .locator(".archive header")
      .filter({ hasText: "Talentos" })
      .waitFor();
    await second.locator(".archive nav button").first().click();
    await second.keyboard.press("Escape");
    await second.waitForFunction(()=>window.cues.at(-1)==="004");
    assert.deepEqual(await second.evaluate(()=>window.cues),["001","004","001","005","004"]);
    await p.goto(
      base + "tribunal.html?campaign=school&session=room&card=target",
    );
    await p.evaluate(()=>{
      window.cues=[];
      const play=window.DsrfSound.play;
      window.DsrfSound.play=(name,...args)=>{window.cues.push(name);return play(name,...args)};
    });
    const start = p.locator(".start-trial");
    const readyButton = page => page.locator(".lobby footer button");
    await start.waitFor();
    assert.equal(await second.locator(".waiting-list").count(),0);
    assert.equal(await second.locator(".start-trial").count(),0);
    assert.equal(await p.locator(".waiting-list li").count(),2);
    if(edge){
      await mutate(master,[update("cards/hero",{"extra.st":"Morto"})]);
      await second.getByText("Modo espectador").waitFor();
      await p.waitForFunction(()=>document.querySelectorAll(".waiting-list li").length===1);
      assert.equal(await readyButton(second).count(),0);
      await readyButton(p).click();
      await p.locator(".start-trial:enabled").waitFor();
      await readyButton(p).click();
      await mutate(master,[update("cards/hero",{"extra.st":"Vivo"})]);
      await readyButton(second).waitFor();
    }
    assert.ok(await start.isDisabled());
    await readyButton(second).click();
    await p.locator('.waiting-list li[data-ready=true]').first().waitFor();
    assert.ok(await start.isDisabled());
    await readyButton(p).click();
    await p.locator(".start-trial:enabled").waitFor();
    await readyButton(second).click();
    await p.locator(".start-trial:disabled").waitFor();
    await readyButton(second).click();
    await p.locator(".start-trial:enabled").waitFor();
    await second.waitForFunction(()=>window.cues.slice(-3).join()==="001,004,001");
    console.log("Waiting list, cancellation and master-only start OK");
    await p.locator(".trial-gear").click();
    await p.locator(".backdrop-upload input").setInputFiles({
      name: "backdrop.png",
      mimeType: "image/png",
      buffer: await p.locator(".lobby header").screenshot(),
    });
    await second.locator(".lobby-art img").waitFor();
    await p.getByText("Remover fundo").click();
    await second.locator(".lobby-art img").waitFor({ state: "detached" });
    await p.getByRole("button", { name: "Câmera", exact: true }).click();
    assert.equal(await p.getByText("Restaurar zoom").count(),0);
    await p.keyboard.press("Escape");
    console.log("Master gear, background sync and preparation tabs OK");
    await second.locator(".preparation nav button").nth(1).click();
    await second.locator(".archive").waitFor();
    await second.keyboard.press("Escape");
    await second.locator(".archive").waitFor({ state: "detached" });
    await p.keyboard.press("m");
    await p.getByText("Controlar Tribunal").click();
    assert.equal(await p.locator(".trial-turn-field select").count(),1);
    assert.equal(await p.locator(".ready-count,.lobby time").count(),0);
    const speaker = p.locator(".trial-turn-field select").first();
    await speaker.selectOption("hero");
    await p.waitForFunction(
      () => document.querySelector(".trial-turn-field select").value === "hero",
    );
    assert.ok(await p.getByText("Abrir debate", { exact: true }).isEnabled());
    await p.keyboard.press("Escape");
    await second.evaluate(()=>{window.captureViews=true;window.cameraViews.clear();window.realNow=Date.now;Date.now=()=>window.realNow()+60000});
    await start.click();
    const starts = await Promise.all(
      [p, second].map(async (page) => {
        const opening = page.locator(".debate-opening");
        await opening.waitFor({ timeout: 4500 });
        return opening.getAttribute("data-opening");
      }),
    );
    assert.ok(Number(starts[0]) > 0);
    assert.equal(starts[0], starts[1]);
    await second.evaluate(()=>{Date.now=window.realNow});
    await second.waitForFunction(()=>window.cameraViews.size>6,null,{timeout:9000});
    await second.evaluate(()=>{window.captureViews=false});
    for (const page of [p, second]) {
      await page.locator(".debate-opening").waitFor({ state: "detached" });
      await page
        .locator(".hud-name strong")
        .filter({ hasText: "Ana" })
        .waitFor();
    }
    console.log("Synchronized court opening and speaker focus OK");
    const focused = async (page, id) =>
      page.locator('.hud-name[data-focus="' + id + '"]').waitFor();
    if(edge){
      for(const st of ["Morto","Vivo","Executado","Assassino","Vivo"]){
        await mutate(master,[update("cards/hero",{"extra.st":st})]);
        const dead=["Morto","Executado"].includes(st);
        for(const tab of [p,second])
          await tab.locator('.hud-seats button:first-child[data-memorial="'+dead+'"]').waitFor();
      }
      await second.waitForFunction(()=>performance.getEntriesByType("resource").some(r=>r.name.includes("memorial.glb") && r.decodedBodySize>0));
    }
    if(edge){
      await mutate(master,[update("cards/hero",{"extra.st":"Executado"})]);
      await second.locator(".watch-trial").waitFor();
      assert.equal(await second.locator(".speech-line,.hold-voice,.hud-actions").count(),0);
      await second.locator(".watch-trial").click();
      await second.locator(".court-chat").waitFor();
      assert.equal(await second.locator(".court-chat form").count(),0);
      await p.locator(".trial-gear").click();
      await p.getByText("Controlar Tribunal").click();
      await p.getByText("Abrir votação",{exact:true}).click();
      await second.locator(".verdict footer strong").waitFor();
      assert.equal(await second.locator(".verdict footer button").count(),0);
      for(const tab of [p,second])assert.equal(await tab.locator(".verdict img,.verdict time,.hud-status time").count(),0);
      await p.locator('.verdict article[data-dead=true]').waitFor();
      await p.keyboard.press("ArrowRight");
      await p.locator('.verdict article[data-dead=false]').waitFor();
      await p.locator(".verdict-name strong").filter({hasText:"Boneco teste"}).waitFor();
      await p.locator(".verdict footer button").click();
      await p.getByText("Voto registrado",{exact:false}).first().waitFor();
      await p.keyboard.press("ArrowLeft");
      await p.locator(".verdict footer button").click();
      await p.getByText("Voto registrado",{exact:false}).first().waitFor();
      await p.keyboard.press("ArrowRight");
      await p.locator(".verdict footer button").click();
      await p.getByText("Voto registrado",{exact:false}).first().waitFor();
      await mutate(master,[update(room,{phase:"encerrado"})]);
      await second.locator(".verdict-name strong").filter({hasText:"Boneco teste"}).waitFor();
      await second.locator(".verdict footer strong").filter({hasText:"Mais votado  ·  1 voto"}).waitFor();
      console.log("Dummy vote, change and final verdict OK");
      await mutate(master,[update("cards/hero",{"extra.st":"Vivo"}),update(room,{phase:"debate"})]);
      await second.locator(".speech-line").waitFor();
      console.log("Read-only spectator, readiness and voting for deceased characters OK");
    }
    await p.locator(".trial-gear").click();
    await p.getByRole("button",{name:"Monokuma",exact:true}).click();
    await p.locator(".judge-panel select").selectOption({label:"Aventura"});
    await p.locator(".judge-poses button").filter({hasText:"Falando"}).click();
    await second.locator('.hud-name[data-pose="talking"]').waitFor();
    await p.locator(".judge-panel select").selectOption("");
    await second.locator('.hud-name[data-pose="idle"]').waitFor();
    await p.keyboard.press("Escape");
    console.log("Portrait changes and synchronized throne expressions OK");
    const line = page => page.locator(".speech-line");
    assert.equal(await second.locator(".npc-switch").count(),0);
    await p.locator(".npc-switch").click();
    assert.equal(await p.locator(".npc-list button").count(),2);
    assert.equal(await p.locator(".test-list button").count(),14);
    await p.locator(".test-list button").first().click();
    assert.equal(await line(p).count(),0);
    const happy=p.locator('.face-slot button[title="Feliz"]');
    const silentReaction=second.locator('.hud-name[data-focus="test-seat-1"][data-expression="happy"]').waitFor({timeout:6500});
    await happy.click();
    await silentReaction;
    console.log("Silent puppet reaction reached player before voice");
    assert.ok(await happy.isDisabled());
    await p.locator('.face-slot button[title="Feliz"][aria-pressed=true]:enabled').waitFor();
    await p.locator(".hold-voice").hover();
    await p.mouse.down();
    await second.locator('.hud-name[data-focus="test-seat-1"][data-expression="happy"]').waitFor();
    await p.mouse.up();
    await second.locator('.hud-name:not([data-focus="test-seat-1"])').waitFor();
    await p.locator(".npc-switch").click();
    const toggle=p.getByRole("switch",{name:"Bonecos de teste"});
    const dots=second.locator(".hud-seats button");
    assert.equal(await dots.count(),16);
    await dots.nth(3).click();
    await second.locator('.hud-name[data-focus="test-seat-3"]').waitFor();
    await toggle.click();
    await second.locator('.hud-seats button[data-test=true]').first().waitFor({state:"detached"});
    assert.equal(await dots.count(),2);
    await second.locator('.hud-name:not([data-focus^="test-seat-"])').waitFor();
    await p.locator('.test-switch[aria-checked=false]').waitFor();
    assert.equal(await p.locator(".test-list button").count(),0);
    await toggle.click();
    await dots.nth(15).waitFor();
    await p.locator('.test-switch[aria-checked=true]').waitFor();
    console.log("Synced dummy toggle and selectable camera dots OK");
    await p.locator(".npc-list button").last().click();
    await p.locator('.face-slot button[title="Feliz"]').click();
    await line(p).click();
    await second.locator('.hud-name[data-focus="target"][data-judge=false]').waitFor();
    await p.locator(".npc-switch").click();
    await p.locator(".npc-list button").first().click();
    await line(p).filter({hasText:"Entrar na fila"}).waitFor();
    await line(p).click();
    await second.locator('.hud-name[data-judge=true]').waitFor();
    await line(p).click();
    await line(p).filter({hasText:"Entrar na fila"}).waitFor();
    console.log("Master-only NPC selection, queue handoff and throne return OK");
    assert.equal(await p.locator(".hud-add").count(),0);
    await line(p).click();
    await focused(second,"target");
    await line(second).click();
    await second.locator(".speech-line").filter({hasText:"Sair da fila"}).waitFor();
    await line(p).click();
    await focused(p,"hero");
    await second.locator('.face-slot button[title="Falando"]').click();
    await second.waitForFunction(()=>window.cues.includes("026"));
    await p.waitForFunction(()=>window.cues.includes("026"));
    await p.waitForFunction(()=>performance.getEntriesByType("resource").some(e=>e.name.endsWith("/sons/026.wav")));
    await p.locator(".hud-actions button").last().click();
    await p.locator(".hud-primary").filter({hasText:"Afirmar"}).click();
    await second.locator(".affirm-feed article").filter({hasText:"+1 Concentração"}).waitFor();
    await p.locator(".hud-primary:enabled").waitFor();
    await p.locator(".hud-status meter[value='29']").waitFor();
    await second.locator(".hud-status meter[value='22']").waitFor();
    assert.equal(await second.evaluate(()=>window.cues.filter(x=>x==="021").length),1);
    assert.ok(await p.evaluate(()=>performance.getEntriesByType("resource").some(e=>e.name.endsWith("/sons/018.wav"))));
    console.log("Shared confirmation and atomic concentration transfer OK");
    await p.locator(".hud-actions button").first().click();
    await p.locator(".hud-actions button").first().click();
    await p.locator(".hud-primary").filter({hasText:"Interromper"}).click();
    await focused(second,"target");
    assert.equal(await second.locator(".live-split").count(),0);
    await line(p).click();
    await focused(p,"hero");
    await line(second).click();
    await p.locator(".speech-line").filter({hasText:"Entrar na fila"}).waitFor();
    console.log("Shared queue, turn handoff and interruption without duel OK");
    await line(second).blur();
    const hold = p.locator(".hold-voice");
    await hold.hover();
    await p.mouse.down();
    await focused(second, "target");
    await second.locator('.hud-name[data-judge=true] strong').filter({hasText:"Monokuma"}).waitFor();
    await second.keyboard.down("Space");
    await focused(p, "hero");
    await second.keyboard.up("Space");
    await focused(p, "target");
    await p.mouse.up();
    await second.locator('.hud-name[data-judge=false]').waitFor();
    await p.locator(".court-voice[data-speaking=false]").waitFor();
    await focused(second,"target");
    assert.equal(await second.locator('.face-slot img[data-test-sprite=true]').count(),9);
    assert.equal(await second.locator('.face-slot img[data-test-sprite=false]').count(),2);
    const poseCount=await second.evaluate(()=>window.cues.filter(x=>["024","026"].includes(x)).length);
    await second.locator('.face-slot button[title="Feliz"]').click();
    await second.locator('.face-slot button[title="Feliz"][aria-pressed=true]').waitFor();
    await second.locator('.face-slot button[title="Falando"]').click();
    await second.locator('.face-slot button[title="Falando"][aria-pressed=true]').waitFor();
    await p.waitForTimeout(450);
    assert.equal(await p.locator(".hud-name").getAttribute("data-focus"),"target");
    await second.locator('.face-slot button[title="Falando"]').blur();
    assert.equal(await second.evaluate(()=>window.cues.filter(x=>["024","026"].includes(x)).length),poseCount);
    console.log("Talking expression keeps the speaker unchanged and background changes are silent");
    // Synthetic, silent input. The test never requests access to a real microphone.
    for(const participant of [p,second])await participant.evaluate(() => {
      navigator.mediaDevices.getUserMedia = async () => {
        const ctx = new AudioContext(),
          tone = ctx.createOscillator(),
          dest = ctx.createMediaStreamDestination();
        tone.connect(dest);
        tone.start();
        await ctx.resume();
        window.testMic = ctx;
        return dest.stream;
      };
    });
    if(edge){
      for(const tab of [p,second]){
        await tab.evaluate(()=>{
          window.rtc=[];
          window.RTCPeerConnection=class extends RTCPeerConnection{
            constructor(options){super({...options,iceServers:[]});window.rtc.push(this)}
          };
        });
        await tab.locator(".voice-settings").click();
        const drawer=tab.locator(".sound-settings");
        if(tab===p){
          const checkFit=async()=>{
            await drawer.evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished)));
            assert.ok(await drawer.evaluate(el=>el.scrollWidth<=el.clientWidth && el.querySelector(".monitor-strip").getBoundingClientRect().bottom<=innerHeight+1));
          };
          await checkFit();
          if(env.UI_SHOTS)await drawer.screenshot({path:"../outputs/voz-desktop.png",animations:"disabled"});
          await tab.setViewportSize({width:375,height:720});
          await checkFit();
          if(env.UI_SHOTS)await drawer.screenshot({path:"../outputs/voz-celular.png",animations:"disabled"});
          await tab.setViewportSize({width:1050,height:780});
        }
        const effects=tab.getByRole("button",{name:"Efeitos",exact:true});
        assert.equal(await effects.count(),tab===p?1:0);
        if(tab===p){
          await effects.click();
          if(env.UI_SHOTS)await drawer.screenshot({path:"../outputs/efeitos.png",animations:"disabled"});
          const selector=tab.locator(".voice-fx select");
          await selector.last().selectOption("Mascote");
          await selector.first().selectOption("target");
          assert.equal(await selector.last().inputValue(),"Natural");
          await selector.first().selectOption("judge");
          assert.equal(await selector.last().inputValue(),"Mascote");
          await tab.locator(".monitor-voice").click();
          await tab.waitForFunction(()=>document.querySelector(".monitor-strip meter").value>-30);
          await tab.locator(".monitor-voice").click();
          await tab.evaluate(()=>window.testMic.close());
          await tab.locator(".audio-tabs").getByText("Voz",{exact:true}).click();
        }
        await tab.locator(".join-audio").click();
        await tab.locator(".voice-join small").filter({hasText:"conectado"}).waitFor();
        await tab.keyboard.press("Escape");
      }
      await second.waitForFunction(()=>window.rtc.some(peer=>peer.connectionState==="connected"));
      console.log("Private monitor, host-only presets and room voice connection OK");
    }
    await p.locator(".mic-toggle").click();
    await p.locator(".court-voice[data-speaking=true]").waitFor();
    if(edge)await second.waitForFunction(async()=>{
      const stats=await window.rtc[0].getStats();
      return [...stats.values()].some(s=>s.type==="inbound-rtp" && s.totalAudioEnergy>0);
    });
    await focused(second, "target");
    await p.locator(".mic-toggle").click();
    await p.evaluate(() => window.testMic.close());
    await p.locator(".court-voice[data-speaking=false]").waitFor();
    if(edge){
      await p.locator(".voice-settings").click();
      await p.locator(".audio-field select").nth(1).selectOption("ptt");
      await p.keyboard.press("Escape");
      await p.locator(".mic-toggle").click();
      await p.locator('.mic-toggle[aria-pressed=true]').waitFor();
      await p.waitForTimeout(400);
      assert.equal(await p.locator(".court-voice").getAttribute("data-speaking"),"false");
      await p.keyboard.down("Space");
      await p.locator(".court-voice[data-speaking=true]").waitFor();
      await p.keyboard.up("Space");
      await p.locator(".court-voice[data-speaking=false]").waitFor();
      await p.locator(".mic-toggle").click();
      await p.evaluate(()=>window.testMic.close());
      console.log("Push to talk with synthetic microphone OK");
      await second.locator(".voice-settings").click();
      await second.locator(".audio-field select").nth(1).selectOption("ptt");
      await second.keyboard.press("Escape");
      await second.locator(".mic-toggle").click();
      await second.locator('.mic-toggle[aria-pressed=true]').waitFor();
      await line(second).click();
      await line(second).filter({hasText:"Encerrar fala"}).waitFor();
      await line(p).click();
      await line(p).filter({hasText:"Sair da fila"}).waitFor();
      const incoming=async()=>p.evaluate(async()=>{
        const stats=await window.rtc[0].getStats();
        return [...stats.values()].find(s=>s.type==="inbound-rtp")?.totalAudioEnergy||0;
      });
      const before=await incoming();
      await second.keyboard.down("Space");
      await second.locator(".court-voice[data-speaking=true]").waitFor({timeout:3000});
      await p.waitForFunction(async baseline=>{
        const stats=await window.rtc[0].getStats();
        return [...stats.values()].some(s=>s.type==="inbound-rtp" && s.totalAudioEnergy>baseline);
      },before);
      await line(second).filter({hasText:"Encerrar fala"}).waitFor();
      await second.keyboard.up("Space");
      await line(p).filter({hasText:"Encerrar fala"}).waitFor();
      await focused(second,"target");
      await p.waitForTimeout(500);
      const after=await incoming();
      await p.waitForTimeout(400);
      assert.ok((await incoming())-after<0.00001);
      await line(p).click();
      await line(second).filter({hasText:"Entrar na fila"}).waitFor();
      await second.locator(".mic-toggle").click();
      await second.evaluate(()=>window.testMic.close());
      console.log("Queued player Space transmits to peer, silences and passes turn OK");
    }
    await second.keyboard.down("Space");
    await focused(p, "hero");
    await second.keyboard.up("Space");
    console.log(
      "Voice detection, manual indication and overlapping speakers OK",
    );
    await p.goto(base + "#agentes");
    await second.locator(".hud-name").waitFor();
    await second.locator(".court-tabs").getByText("Argumento").click();
    assert.equal(
      await second.locator(".argument-draft textarea").inputValue(),
      "Minha hipótese",
    );
    await second.keyboard.press("Escape");
    await mutate(player, reaction("duel", 16));
    await second.locator(".live-split").waitFor();
    assert.equal(await second.locator(".live-split time,.hud-status time").count(),0);
    await second.waitForFunction(
      () =>
        !!document
          .querySelector(".trial-arena")
          .style.getPropertyValue("--duel-x"),
    );
    await mutate(master, [
      set(room + "/live/state", {
        kind: "resume",
        round: "return",
        start: { $now: true },
        duration: 90,
      }),
    ]);
    await second.locator(".hud-name").waitFor();
    console.log("Full HD, archive, live duel, debate and sprites OK");
    await p.goto(base + "#biblioteca");
    await p.locator('[data-k="sprites"]').first().click();
    await p.locator("[data-rename-pack]").first().click();
    await p.locator("dialog input").fill("Renomeado");
    await p.getByText("Salvar nome").click();
    await p.waitForSelector("dialog", { state: "hidden" });
    await p.locator("[data-delete-pack]").first().click();
    await p.locator("dialog [type=submit]").click();
    await second.waitForSelector(".trial-expression.has-sprite", {
      state: "detached",
    });
    assert.deepEqual(errors, []);
    console.log("Rename, delete and live updates OK");
    if(edge){
      const testRoom="campaigns/confirm/tribunals/a",turn=Date.now();
      const sheet=(u,n)=>({...hero,ownerUid:u.uid,character:{...hero.character,camp:"confirm",stamina:{value:n,max:30}}});
      for(const [path,data] of Object.entries({
        "campaigns/confirm":{ownerUid:master.uid,members:[player.uid,visitor.uid],tribunalEnabled:true},
        [testRoom]:{phase:"debate"},
        "cards/maria":sheet(master,20),"cards/pedro":sheet(player,10),"cards/ana":sheet(visitor,2),
        [testRoom+"/presence/maria"]:{uid:master.uid,characterId:"maria",speaking:true,speechAt:{$ms:turn},voicePulse:{$ms:turn}}
      })) assert.ok((await fetch(base+"api/seed",{method:"POST",body:JSON.stringify({path,data})})).ok);
      const affirm=(user,actor,status=200)=>mutate(user,[set(testRoom+"/live/affirmations",{actor,target:"maria",turn})],status);
      await Promise.all([affirm(player,"pedro"),affirm(visitor,"ana")]);
      await affirm(player,"pedro");
      await affirm(visitor,"ana");
      await affirm(visitor,"ana",403);
      await affirm(visitor,"pedro",403);
      await affirm(master,"maria",403);
      for(const [id,value] of [["maria",24],["pedro",8],["ana",0]]){
        const row=(await api(master,"read",{path:"cards/"+id,list:false}))[0].data;
        assert.equal(row.character.stamina.value,value);
        assert.ok(row.inventory);
      }
      console.log("Concurrent affirmations, balances and zero balance protection OK");
      const oldTurn={$ms:Date.now()-3600000};
      assert.ok((await fetch(base+"api/seed",{method:"POST",body:JSON.stringify({
        path:testRoom+"/live/state",data:{kind:"duel",actor:"maria",target:"pedro",at:oldTurn,duration:90}
      })})).ok);
      await mutate(visitor,[set(testRoom+"/participation/"+visitor.uid,{characterId:"ana",key:oldTurn,choice:"left"})]);
      console.log("Support still accepted after an hour in a legacy duel");
    }
  } catch (e) {
    console.error(
      errors,
      (await p.locator("body").innerText()).slice(-260),
      (await second.locator("body").innerText()).slice(-260),
    );
    throw e;
  }
}
main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (browser) await browser.close();
    server?.kill();
    objectStore?.close();
    if (local) await local.dispose();
    else if (!edge) await client.end();
  });
