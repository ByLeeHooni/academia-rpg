const { chromium } = require("playwright-core"),
  assert = require("node:assert/strict"),
  path = require("path"),
  fs = require("fs");
async function checkLibrary(p, base) {
  await p.goto(base.split("?")[0]);
  await p.waitForSelector("#dice button");
  const open = async () => {
    await p.click("#openLibrary");
    await p.waitForSelector("#assetGrid button");
  };
  const replace = async (file) => {
    p.once("dialog", (d) => d.accept());
    await p.setInputFiles("#replacement", file);
    await p.waitForFunction(() =>
      document
        .querySelector("#assetStatus")
        .textContent.startsWith("Arquivo atualizado"),
    );
    await p.click("#library [data-close]");
  };
  await open();
  assert.equal(await p.locator("#assetGrid button").count(), 136);
  if (process.env.SHOT) {
    await p.waitForTimeout(450);
    await p.screenshot({ path: "../outputs/shelf.png" });
  }
  await p.fill("#assetSearch", "014");
  await p.click("#assetGrid button");
  await p.click("#assetAdd");
  await p.waitForSelector("#volume");
  await p.waitForTimeout(850);
  assert.ok(
    !(await p.locator("#result").innerText()).includes("Não foi possível"),
  );
  if (process.env.SHOT) await p.screenshot({ path: "../outputs/014.png" });
  await p.click("#flat");
  await p.click('[data-tool="map"]');
  await p.selectOption("#mapList", { index: 1 });
  await p.click("#remove");
  await open();
  await p.click('[data-shelf="models"]');
  await p.fill("#assetSearch", "monitor");
  await p.click("#assetGrid button");
  await p.click("#assetAdd");
  await p.waitForSelector("#volume");
  await p.click("#flat");
  await p.click("#duplicate");
  await p.locator("#rotation").press("PageUp");
  const styles = () =>
    p
      .locator("#pieces img")
      .evaluateAll((imgs) => imgs.map((i) => i.style.cssText));
  const geometry = await styles();
  const images = () =>
    p.locator("#pieces img").evaluateAll((imgs) => imgs.map((i) => i.src));
  const before = await images();
  await open();
  await p
    .locator("#assetGrid button")
    .filter({ hasText: "Monitor" })
    .first()
    .click();
  await replace("assets/memorial.glb");
  assert.deepEqual(await styles(), geometry);
  const after = await images();
  assert.notEqual(after[0], before[0]);
  assert.equal(after[0], after[1]);
  await p.reload();
  await p.waitForSelector("#dice button");
  assert.deepEqual(await styles(), geometry);
  await p.click("#import");
  const picker = p.waitForEvent("filechooser");
  await p.click('[data-kind="object"]');
  await (await picker).setFiles("assets/affirmation.png");
  await p.waitForSelector("#import:enabled");
  await p.click("#remove");
  await open();
  await p.click('[data-shelf="images"]');
  await p.fill("#assetSearch", "affirmation");
  await p.locator("#assetGrid button").filter({ hasText: "Objeto" }).click();
  await p.click("#assetAdd");
  await p.waitForSelector("#properties");
  assert.equal(await p.locator("#selectedName").innerText(), "affirmation");
  console.log(
    "Library, school, persisted images and linked GLB replacement OK",
  );
}
const server = require("http").createServer((req, res) => {
  const file = path.resolve(
    "dist",
    "." + new URL(req.url, "http://localhost").pathname,
  );
  if (
    !file.startsWith(path.resolve("dist") + path.sep) ||
    !fs.existsSync(file)
  ) {
    res.writeHead(404);
    res.end();
    return;
  }
  res.setHeader(
    "Content-Type",
    { ".js": "text/javascript", ".html": "text/html", ".css": "text/css" }[
      path.extname(file)
    ] || "application/octet-stream",
  );
  res.end(fs.readFileSync(file));
});
server.listen(0, "127.0.0.1", async () => {
  let browser;
  try {
    browser = await chromium.launch({
      channel: process.env.BROWSER_CHANNEL || "msedge",
      args: ["--enable-unsafe-swiftshader"],
    });
    const p = await browser.newPage({ viewport: { width: 1320, height: 780 } });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(15000);

    const base =
      "http://127.0.0.1:" + server.address().port + "/tabletop.html?campaign=";
    p.on("pageerror", (e) => console.log(e.message));
    if (process.env.ONLY_LIBRARY) {
      await checkLibrary(p, base);
      assert.deepEqual(errors, []);
      return;
    }
    async function testZoom() {
      const wheel = async (deltaY, n) =>
        p.evaluate(
          ([deltaY, n]) => {
            const view = document.querySelector("#viewport");
            for (let i = 0; i < n; i++)
              view.dispatchEvent(
                new WheelEvent("wheel", { clientX: 620, clientY: 396, deltaY }),
              );
          },
          [deltaY, n],
        );
      await wheel(-300, 6);
      await p.waitForFunction(
        () => parseFloat(document.querySelector("#scale").value) > 1500,
      );
      await wheel(300, 14);
      await p.waitForFunction(() => document.querySelector("#minus").disabled);
      assert.equal(await p.locator("#scale").textContent(), "20%");
      await p.evaluate(() => document.querySelector("#fit").click());
      assert.equal(await p.locator("#scale").textContent(), "100%");
    }
    await p.goto(base + "school&scene=corredor");
    await p.waitForSelector("#orbit");
    await p.waitForFunction(() =>
      Array.from(document.querySelectorAll("#pieces img")).every(
        (i) => i.complete,
      ),
    );
    await p.waitForTimeout(850);
    const first = await p.screenshot(
      process.env.SHOT
        ? { path: "../outputs/corredor.jpg", type: "jpeg" }
        : { type: "jpeg" },
    );
    if (process.env.ONLY_HALL) return;
    await testZoom();
    await p.keyboard.down("w");
    await p.waitForTimeout(350);
    await p.keyboard.up("w");
    assert.ok(!first.equals(await p.screenshot({ type: "jpeg" })));
    await p.click("#back");
    await p.waitForURL(base + "school");
    await p.waitForSelector("#dice button");
    if (process.env.SHOT) await p.screenshot({ path: "../outputs/mesa.png" });
    assert.equal(await p.locator("#pieces img").count(), 0);
    assert.equal(await p.locator("#grid").isVisible(), false);
    for (const kind of ["map", "object", "token"]) {
      await p.click("#import");
      const chooser = p.waitForEvent("filechooser");
      await p.click('[data-kind="' + kind + '"]');
      await (await chooser).setFiles("assets/affirmation.png");
      await p.waitForSelector("#imports", { state: "hidden" });
      await p.waitForSelector("#import:enabled");
    }
    const piece = p.locator("img.round");
    const box = await piece.boundingBox();
    await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await p.mouse.down();
    await p.mouse.move(525, 310, { steps: 6 });
    await p.mouse.up();
    await p.locator("#rotation").press("End");
    await p.locator("#size").press("ArrowRight");
    const read = () => piece.evaluate((el) => el.style.cssText);
    const before = await read();
    console.log(before);
    assert.match(before, /360deg/);
    assert.doesNotMatch(before, /left: 50%/);
    await p.reload();
    await piece.waitFor();
    assert.equal(await read(), before);
    await piece.click();
    await testZoom();
    await p.click("#tilt");
    await p.waitForSelector("#tilt[aria-pressed=true]");
    await p.waitForSelector("#volume");
    if (process.env.SHOT) await p.screenshot({ path: "../outputs/mesa25.png" });
    await p.locator("#pitch").press("End");
    assert.equal(await p.locator("#pitchValue").textContent(), "360°");
    await testZoom();
    await p.click("#lines");
    await p.click("#roll");
    assert.ok(await p.locator("#result b").isVisible());
    await p.click('[data-tool="pen"]');
    await p.mouse.move(440, 310);
    await p.mouse.down();
    await p.mouse.move(550, 450, { steps: 12 });
    await p.mouse.up();
    assert.equal(await p.locator("polyline").count(), 1);
    await p.click("#undo");
    assert.equal(await p.locator("polyline").count(), 0);
    await p.click("#space");
    await p.waitForSelector("#orbit");
    await p.click("#import");
    const modelFile = p.waitForEvent("filechooser");
    await p.click('[data-kind="model"]');
    await (await modelFile).setFiles("assets/memorial.glb");
    await p.waitForSelector("#import:enabled");
    assert.equal(await p.locator("#selectedName").textContent(), "memorial");
    await testZoom();
    await p.click("#left");
    assert.equal(await p.locator("#explore,#walkbar,#firstPerson").count(), 0);
    await p.keyboard.press("h");
    assert.ok(!(await p.locator("#tools").isVisible()));
    await p.click("#hud");
    assert.ok(await p.locator("#tools").isVisible());
    await p.click("#hall");
    await p.waitForSelector("#hall[aria-pressed=true]");
    await p.click("#hall");
    await p.keyboard.press("Escape");
    await p.waitForSelector("#orbit");
    await p.mouse.move(660, 420);
    await p.mouse.down({ button: "right" });
    await p.mouse.move(760, 450, { steps: 4 });
    await p.mouse.up({ button: "right" });
    if (process.env.SHOT) await p.screenshot({ path: "../outputs/mesa3.png" });
    await p.click("#flat");
    await p.waitForSelector("#board");
    assert.equal(await p.locator("#pieces img:not(.map)").count(), 3);
    assert.equal(await p.locator("#pieces img.map").count(), 1);
    await p.reload();
    await p.waitForSelector("#pieces img:nth-child(3)");
    await p.click("#space");
    await p.waitForSelector("#orbit");
    await p.goto(base + "other");
    await p.waitForSelector("#dice button");
    assert.equal(await p.locator("#pieces img").count(), 0);
    await p.click("#import");
    const actorFile = p.waitForEvent("filechooser");
    await p.click('[data-kind="actor"]');
    await (await actorFile).setFiles("assets/investigadores.png");
    await p.waitForSelector("#import:enabled");
    // The middle of this atlas is the transparent gap between investigators.
    for (const mode of ["flat", "tilt", "space"]) {
      await p.click("#" + mode);
      await p.waitForSelector("#" + mode + "[aria-pressed=true]");
      await p.click("#dismiss");
      await p.mouse.click(mode === "space" ? 300 : 530, 405);
      assert.equal(await p.locator("#properties").isVisible(), false, mode);
      await p.mouse.click(660, 405);
      assert.equal(await p.locator("#properties").isVisible(), true, mode);
    }
    await p.click("#dismiss");
    // The first frame must already be at eye level, before any movement key.
    await p.mouse.click(660, 286);
    assert.ok(await p.locator("#properties").isVisible());
    await p.click("#dismiss");
    await p.keyboard.down("w");
    await p.waitForTimeout(150);
    await p.keyboard.up("w");
    assert.ok(await p.locator("#tools").isVisible());
    await p.click("#fit");
    const pose = await p.locator("#pieces img").getAttribute("style");
    await p.click("#orbit [data-aim]");
    await p.waitForSelector("#reticle");
    assert.equal(
      await p.evaluate(() => document.pointerLockElement?.id),
      "viewport",
    );
    await p.mouse.down();
    await p.mouse.up();
    await p.waitForSelector("#properties");
    const front = await p.screenshot();
    await p.mouse.move(710, 431);
    await p.waitForTimeout(200);
    assert.ok(!front.equals(await p.screenshot()));
    await p.keyboard.press("Escape");
    await p.waitForSelector("#reticle", { state: "hidden" });
    assert.equal(await p.locator("#pieces img").getAttribute("style"), pose);
    await p.click("#fit");
    await p.mouse.move(660, 286);
    await p.mouse.down();
    await p.mouse.move(690, 286, { steps: 4 });
    await p.mouse.up();
    const [left, top] = await p
      .locator("#pieces img")
      .evaluate((img) => [
        parseFloat(img.style.left),
        parseFloat(img.style.top),
      ]);
    assert.ok(
      left > 50 && left < 52 && Math.abs(top - 50) < 0.1,
      "drag at eye level",
    );
    await p.keyboard.press("l");
    assert.equal(await p.evaluate(() => document.pointerLockElement), null);
    await p.keyboard.press("F1");
    await p.waitForSelector("#reticle");
    await p.keyboard.press("F1");
    await p.waitForSelector("#reticle", { state: "hidden" });
    await p.keyboard.press("Escape");
    await p.mouse.click(660, 286);
    assert.ok(await p.locator("#properties").isVisible());
    await p.click("#tilt");
    await p.waitForSelector("#tilt[aria-pressed=true]");
    assert.ok(!(await p.locator("#orbit").isVisible()));
    assert.ok(!(await p.locator("#pad").isVisible()));
    assert.deepEqual(errors, []);
    await p.goto(base + "world");
    await p.waitForSelector("#dice button");
    async function drag(x, y, tx, ty) {
      await p.mouse.move(x, y);
      await p.mouse.down();
      await p.mouse.move(tx, ty);
      await p.mouse.up();
    }
    async function put(kind, files) {
      await p.click("#import");
      const choose = p.waitForEvent("filechooser");
      await p.click('[data-kind="' + kind + '"]');
      await (await choose).setFiles(files);
      await p.waitForSelector("#import:enabled");
    }
    await put("map", ["assets/affirmation.png", "assets/investigadores.png"]);
    assert.equal(await p.locator("img.map").count(), 2);
    await p.click("#dismiss");
    await p.click('[data-tool="wall"]');
    await drag(780, 320, 780, 520);
    const wall = p.locator(".wall-line");
    await p.waitForSelector(".wall-line", { state: "attached" });
    await p.click('[data-tool="map"]');
    await drag(660, 424, 720, 424);
    if (process.env.SHOT)
      await p.screenshot({ path: "../outputs/map-wall.png" });
    assert.ok(Math.abs((await wall.boundingBox()).x - 840) < 4);
    await put("token", "assets/affirmation.png");
    await drag(660, 424, 990, 424);
    const moved = await p.locator(".round").boundingBox();
    assert.ok(
      moved.x > 720 && moved.x + moved.width / 2 < 840,
      "fast drag stops at wall",
    );
    await p.click('[data-tool="erase"]');
    await p.mouse.click(840, 420);
    assert.equal(await wall.count(), 0);
    await p.click("#undo");
    assert.equal(await wall.count(), 1);
    await p.click('[data-tool="hand"]');
    for (let n = 0; n < 3; n++) await drag(1050, 420, 180, 420);
    await put("map", "assets/affirmation.png");
    const distant = p.locator("img.map").last();
    assert.ok(await distant.evaluate((el) => parseFloat(el.style.left) > 200));
    await p.click("#tilt");
    await p.waitForSelector("#tilt[aria-pressed=true]");
    await p.click("#dismiss");
    await p.mouse.click(660, 424);
    assert.ok(await p.locator("#properties").isVisible());
    await p.click("#space");
    await p.waitForSelector("#orbit");
    await p.click("#flat");
    await p.waitForSelector("#board");
    const box3 = await distant.boundingBox();
    assert.ok(Math.abs(box3.x + box3.width / 2 - 660) < 3);
    await p.reload();
    await p.waitForSelector("#dice button");
    assert.equal(await p.locator("img.map").count(), 3);
    await p.click('[data-tool="map"]');
    await p.selectOption("#mapList", { index: 3 });
    assert.ok(
      Math.abs(
        (await distant.boundingBox()).x +
          (await distant.boundingBox()).width / 2 -
          660,
      ) < 3,
    );
    await p.click('[data-tool="wall"]');
    assert.equal(await wall.count(), 1);
    assert.deepEqual(errors, []);
    await checkLibrary(p, base);
    assert.deepEqual(errors, []);
    console.log("Tabletop OK");
  } catch (e) {
    console.error(e);
    process.exitCode = 1;
  } finally {
    await browser?.close();
    server.close();
  }
});
