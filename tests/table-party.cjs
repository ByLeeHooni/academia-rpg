const assert = require("node:assert/strict");
const { chromium } = require("playwright-core");
const start = require("./edge.cjs");
const base = "http://127.0.0.1:18787/";
async function run() {
  const worker = await start();
  let browser;
  const errors = [];
  try {
    for (const [path, data] of Object.entries({
      "campaigns/a": { ownerUid: "master", members: ["player"] },
      "cards/hero": {
        ownerUid: "player",
        character: { camp: "a", name: "Lia" },
      },
      "cards/npc": {
        ownerUid: "master",
        character: { camp: "a", name: "Léo" },
      },
      "cards/unrelated": {
        ownerUid: "player",
        character: { camp: "b", name: "Other" },
      },
    })) {
      const r = await fetch(base + "api/seed", {
        method: "POST",
        body: JSON.stringify({ path, data }),
      });
      assert.ok(r.ok);
    }
    browser = await chromium.launch({
      channel: process.env.BROWSER_CHANNEL || "msedge",
      headless: true,
      args: ["--enable-unsafe-swiftshader"],
    });
    async function tab(uid) {
      const p = await browser.newPage({
        viewport: { width: 1360, height: 780 },
      });
      p.setDefaultTimeout(15000);
      p.on("pageerror", (e) => {
        errors.push(e.message);
        console.error(e.message);
      });
      p.on("console", (m) => {
        if (m.type() === "error") console.log(m.text());
      });
      await p.route("**/js/firebase/firebase.js*", (route) =>
        route.fulfill({
          contentType: "text/javascript",
          body:
            'export const auth={currentUser:{uid:"' +
            uid +
            '",getIdToken:async()=>"' +
            uid +
            '"}};export function onAuthStateChanged(a,cb){cb(a.currentUser)}',
        }),
      );
      // Use a known viewpoint overlooking both arcade screens.
      if (uid === "master")
        await p.route("**/assets/school/1F.json*", async (route) => {
          const response = await route.fetch();
          const floor = await response.json();
          floor.spawn = [10.72, -3.18, Math.atan2(-23, 27)];
          await route.fulfill({ response, json: floor });
        });
      await p.goto(base + "tabletop.html?campaign=a");
      await p.waitForSelector("#partyOpen");
      return p;
    }
    const m = await tab("master"),
      p = await tab("player");
    await m.waitForFunction(
      () => document.querySelector("#onlineCount").textContent === "2 online",
    );
    const color = (page) =>
      page.locator("#myColor").evaluate((el) => el.style.color);
    assert.notEqual(await color(m), await color(p));
    await p.click("#partyOpen");
    await p.locator("#cursorColor").fill("#38ed72");
    assert.equal(await p.inputValue("#mapMotion"), "on");
    await p.click("#team [data-close]");
    await m.waitForFunction(
      () =>
        document.querySelector("#onlineList").lastChild.style.color ===
          "rgb(56, 237, 114)" ||
        [...document.querySelectorAll("#onlineList span")].some(
          (el) => el.style.color === "rgb(56, 237, 114)",
        ),
    );
    await p.mouse.move(550, 370);
    await m.waitForSelector(".tablePointer");
    assert.equal(
      await m.locator(".tablePointer").evaluate((el) => el.style.color),
      await color(p),
    );
    await m.click("#partyOpen");
    await m.check("#hideOthers");
    await m.click("#team [data-close]");
    await p.mouse.move(490, 340);
    await m.mouse.move(470, 310);
    await p.waitForSelector(".tablePointer");
    assert.equal(await m.locator(".tablePointer").count(), 0);
    await m.click("#partyOpen");
    await m.uncheck("#hideOthers");
    await m.click("#team [data-close]");
    await p.mouse.move(20, 10);
    await m.waitForSelector(".tablePointer", { state: "detached" });
    console.log("Live pointers in both directions OK");
    assert.equal(await m.locator("#dorms select").count(), 14);
    assert.equal(await p.locator("#dorms select").count(), 0);
    const linked = m.waitForResponse((r) =>
      r.url().includes("&portrait&card=hero"),
    );
    await m
      .locator("#dorms select")
      .first()
      .evaluate((s) => {
        s.value = "hero";
        s.dispatchEvent(new Event("change"));
      });
    assert.ok((await linked).ok());
    const rejected = await p.evaluate(
      () =>
        new Promise((resolve, reject) => {
          const ws = new WebSocket("ws://127.0.0.1:18787/api/live");
          const timeout = setTimeout(() => reject(Error("timeout")), 3000);
          ws.onopen = () => ws.send("player");
          ws.onmessage = (e) => {
            const m = JSON.parse(e.data);
            if (!m) return ws.send(JSON.stringify({ table: "a" }));
            if (m.role)
              return ws.send(
                JSON.stringify({
                  card: "npc",
                  join: true,
                  x: 450,
                  y: 450,
                  pitch: 0,
                  rotation: 0,
                  size: 10,
                }),
              );
            clearTimeout(timeout);
            ws.close();
            resolve(m.error);
          };
        }),
    );
    assert.equal(rejected, true);
    await p.click("#partyOpen");
    assert.equal(await p.locator("#sheet option").count(), 2);
    await p.selectOption("#sheet", "hero");
    await p.click("#take");
    await m.waitForSelector('[data-card="hero"]');
    await m.click('[data-card="hero"]');
    assert.equal(await m.locator("#properties").isVisible(), false);
    const hero = p.locator('[data-card="hero"]');
    const corner = { position: { x: 2, y: 2 } };
    await hero.hover(corner);
    await p.waitForSelector("#pieces img.hovered");
    await hero.click(corner);
    await p.mouse.move(200, 180);
    assert.ok(await hero.evaluate((el) => el.classList.contains("active")));
    if (process.env.SHOT)
      await p.screenshot({
        path: "../outputs/outline2.png",
        clip: { x: 540, y: 300, width: 270, height: 260 },
      });
    await p.locator("#rotation").press("End");
    await m.waitForFunction(
      () =>
        document
          .querySelector('[data-card="hero"]')
          .style.getPropertyValue("--angle") === "360deg",
    );
    await p.click("#space");
    await p.waitForSelector("#orbit");
    if (process.env.SHOT) {
      await p.waitForTimeout(600);
      await p.screenshot({
        path: "../outputs/outline3.png",
        clip: { x: 540, y: 300, width: 270, height: 260 },
      });
    }
    await m.click("#space");
    await m.waitForSelector("#orbit");
    await p.mouse.move(540, 545);
    await m.waitForSelector(".tablePointer:visible");
    await m.click("#flat");
    console.log("3D pointer projection OK");
    await p.locator("#pitch").press("PageUp");
    const angle = await p.locator("#pitch").inputValue();
    assert.notEqual(angle, "0");
    await p.reload();
    await p.click('[data-card="hero"]');
    await p.waitForFunction(
      () =>
        document.querySelector("#cursorColor").value === "#38ed72" &&
        document.querySelector("#mapMotion").value === "on",
    );
    await p.click("#space");
    await p.waitForSelector("#orbit");
    assert.equal(await p.locator("#pitch").inputValue(), angle);
    await m.click("#import");
    const chooser = m.waitForEvent("filechooser");
    await m.click('[data-kind="object"]');
    await (await chooser).setFiles("assets/affirmation.png");
    await m.waitForSelector("#import:enabled");
    await m.uncheck("#solid");
    await m.click("#import");
    const map = m.waitForEvent("filechooser");
    await m.click('[data-kind="map"]');
    await (await map).setFiles("assets/affirmation.png");
    await m.waitForSelector("#import:enabled");
    await m.click('[data-tool="wall"]');
    await m.mouse.move(820, 300);
    await m.mouse.down();
    await m.mouse.move(820, 555);
    await m.mouse.up();
    await p.waitForFunction(
      () => document.querySelectorAll("#pieces img").length === 3,
    );
    await p.waitForSelector("body.shared", { state: "attached" });
    assert.equal(await p.locator("#pieces img").count(), 3);
    await p.click("#flat");
    await p.waitForSelector("#board");
    assert.ok(!(await p.locator('[data-tool="wall"]').isVisible()));
    await p.click('[data-tool="ping"]');
    await p.mouse.click(430, 380);
    await m.waitForSelector(".ping");
    await p.click('[data-tool="pen"]');
    await p.mouse.move(410, 340);
    await p.mouse.down();
    await p.mouse.move(485, 390, { steps: 5 });
    await p.mouse.up();
    await m.waitForSelector("#ink .annotation", { state: "attached" });
    await p.click('[data-tool="select"]');
    console.log("Campaign pings and player strokes OK");
    const heroX = () => hero.evaluate((el) => parseFloat(el.style.left));
    await p.mouse.move(680, 424);
    await p.mouse.down();
    await p.mouse.move(980, 424);
    await p.mouse.up();
    assert.ok((await heroX()) > 55 && (await heroX()) < 61);
    // Zoom out before dragging the character beyond the original left edge.
    for (let i = 0; i < 6; i++) await p.click("#minus");
    await p.waitForTimeout(650);
    const current = await hero.boundingBox();
    await p.mouse.move(
      current.x + current.width / 2,
      current.y + current.height / 2,
    );
    await p.mouse.down();
    await p.mouse.move(225, 424);
    await p.mouse.up();
    await m.waitForFunction(
      () =>
        parseFloat(document.querySelector('[data-card="hero"]').style.left) < 0,
    );
    await p.reload();
    await p.waitForSelector("body.shared");
    await hero.waitFor({ state: "attached" });
    await p.waitForSelector("#ink .annotation", { state: "attached" });
    assert.ok((await heroX()) < 0);
    await p.click("#partyOpen");
    await p.click("#take");
    const centered = await hero.boundingBox();
    assert.ok(Math.abs(centered.x + centered.width / 2 - 680) < 2);
    assert.ok(!(await p.locator("#openLibrary").isVisible()));
    await m.click("#openLibrary");
    await m.click('[data-shelf="models"]');
    await m.fill("#assetSearch", "monitor");
    await m.click("#assetGrid button");
    await m.click("#assetAdd");
    await m.waitForSelector("#volume");
    await m.click("#flat");
    const monitor = p.locator('#pieces img[alt="Monitor"]');
    await monitor.waitFor({ state: "attached" });
    const old = await monitor.getAttribute("src");
    const before = await monitor.evaluate((el) => el.style.left);
    await m.locator('#pieces img[alt="Monitor"]').evaluate((el) => {
      const r = el.getBoundingClientRect();
      window.monitorPoint = [r.left + r.width / 2, r.top + r.height / 2];
    });
    const [mx, my] = await m.evaluate(() => window.monitorPoint);
    await m.mouse.move(mx, my);
    await m.mouse.down();
    await m.mouse.move(mx + 90, my + 15, { steps: 4 });
    await m.mouse.up();
    await p.waitForFunction(
      (x) =>
        document.querySelector('#pieces img[alt="Monitor"]').style.left !== x,
      before,
    );
    console.log("Campaign model position synchronized");
    const layout = m.waitForResponse(
      (r) => r.url().includes("&layout=") && r.status() === 200,
    );
    await m.click("#duplicate");
    await layout;
    await p.waitForFunction(
      () =>
        document.querySelectorAll('#pieces img[alt="Monitor"]').length === 2,
    );
    await m.click("#remove");
    await p.waitForFunction(
      () =>
        document.querySelectorAll('#pieces img[alt="Monitor"]').length === 1,
    );
    await m.click("#undo");
    await p.waitForFunction(
      () =>
        document.querySelectorAll('#pieces img[alt="Monitor"]').length === 2,
    );
    console.log("Duplication, removal and undo synchronized automatically");
    await m.click("#openLibrary");
    await m.fill("#assetSearch", "monitor");
    await m.click("#assetGrid button");
    m.once("dialog", (d) => d.accept());
    await m.setInputFiles("#replacement", "assets/memorial.glb");
    await m.waitForFunction(() =>
      document
        .querySelector("#assetStatus")
        .textContent.includes("na campanha"),
    );
    await p.waitForFunction(
      (src) =>
        document.querySelector('#pieces img[alt="Monitor"]')?.src !== src,
      old,
    );
    assert.equal(await monitor.count(), 2);
    assert.equal(await m.locator('#pieces img[alt="Monitor"]').count(), 2);
    await m.click("#library [data-close]");
    const master2 = await tab("master");
    await master2.waitForFunction(
      () =>
        document.querySelectorAll('#pieces img[alt="Monitor"]').length === 2,
    );
    await master2.close();
    console.log("Master loads current campaign from a clean browser");
    console.log(
      "Master library updates linked models live on the campaign map",
    );
    for (const [uid, query] of [
      ["visitor", ""],
      ["player", "&publish=1"],
    ]) {
      const res = await fetch(base + "api/table?campaign=a" + query, {
        method: "POST",
        headers: { Authorization: "Bearer " + uid },
        body: "x",
      });
      assert.equal(res.status, 403);
    }
    await p.click("#partyOpen");
    await p.click("#leavePiece");
    await m.waitForSelector('[data-card="hero"]', { state: "detached" });
    await m.click("#openLibrary");
    await m.click('[data-shelf="rooms"]');
    // Allow software WebGL to compile the full school scene.
    m.setDefaultTimeout(60000);
    p.setDefaultTimeout(60000);
    await m.fill("#assetSearch", "residencial");
    await m.click("#assetGrid button");
    await m.click("#assetAdd");
    await m.waitForSelector("#director");
    await p.emulateMedia({ reducedMotion: "reduce" });
    // Observe the real map shader clock, even when the player isn't moving.
    await p.evaluate(() => {
      const gl = WebGL2RenderingContext.prototype;
      const locate = gl.getUniformLocation,
        set = gl.uniform1f;
      const clocks = new WeakSet();
      window.mapTicks = new Set();
      gl.getUniformLocation = function (program, name) {
        const location = locate.call(this, program, name);
        if (location && name === "tick") clocks.add(location);
        return location;
      };
      gl.uniform1f = function (location, value) {
        if (clocks.has(location)) window.mapTicks.add(value);
        return set.call(this, location, value);
      };
    });
    // No manual publication needed.
    await p.waitForSelector("#volume");
    await p.waitForFunction(() => window.mapTicks.size >= 4);
    const capture = () =>
      p.screenshot({ clip: { x: 320, y: 180, width: 720, height: 400 } });
    await p.waitForTimeout(1200);
    const first = await capture();
    await p.waitForTimeout(650);
    const second = await capture();
    if (process.env.SHOT) {
      require("fs").writeFileSync("../outputs/player-a.png", first);
      require("fs").writeFileSync("../outputs/player-b.png", second);
    }
    assert.ok(!first.equals(second), "idle player sees changing screen pixels");
    console.log("Player screen changes with idle camera");
    assert.equal(await p.isVisible("#director"), false);
    await m.click("#director");
    await m.click('#stages button[value="75"]');
    const active = '#stages button[value="75"][aria-pressed="true"]';
    await p.waitForSelector(active, { state: "attached" });
    await p.reload();
    await p.waitForSelector("body.shared");
    await p.waitForSelector(active, { state: "attached" });
    // A forged change from a player's socket must be rejected, even following a reconnect.
    const blocked = await p.evaluate(
      () =>
        new Promise((resolve, reject) => {
          const ws = new WebSocket("ws://127.0.0.1:18787/api/live");
          ws.onopen = () => ws.send("player");
          ws.onmessage = (e) => {
            const msg = JSON.parse(e.data);
            if (!msg) return ws.send(JSON.stringify({ table: "a" }));
            if (msg.role) return ws.send(JSON.stringify({ level: 100 }));
            ws.close();
            resolve(!!msg.error);
          };
          setTimeout(() => reject(Error("No level response")), 4000);
        }),
    );
    assert.ok(blocked);
    assert.equal(await m.locator(active).count(), 1);
    await m.click('#stages button[value="0"]');
    await p.waitForSelector('#stages button[value="0"][aria-pressed="true"]', {
      state: "attached",
    });
    console.log(
      "Master controls the simulation, players follow live and after reload",
    );
    await p.close();
    await m.waitForFunction(
      () => document.querySelector("#onlineCount").textContent === "1 online",
    );
    assert.deepEqual(errors, []);
    console.log(
      "Campaign access, own character, live rotation, persistence and scene sharing OK",
    );
  } finally {
    await browser?.close();
    await worker.dispose();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
