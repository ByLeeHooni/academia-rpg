const { chromium } = require("playwright-core"),
  fs = require("fs"),
  path = require("path"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({
    channel: "msedge",
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const p = await b.newPage({ viewport: { width: 1152, height: 648 } });
    const errors = [];
    p.on("console", (e) => {
      if (e.type() === "error") errors.push(e.text());
      console.log(e.text().slice(0, 550));
    });
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.log(e.message);
    });
    await p.route("**/*", (route) => {
      const file = path.resolve(
        "dist",
        "." + new URL(route.request().url()).pathname,
      );
      if (
        !file.startsWith(path.resolve("dist") + path.sep) ||
        !fs.existsSync(file)
      )
        return route.abort();
      return route.fulfill({ path: file });
    });
    p.setDefaultTimeout(9000);
    await p.goto("http://localhost/tabletop.html");
    await p.click("#openLibrary");
    await p.click("#assetGrid button:first-child");
    await p.click("#assetAdd");
    await p.waitForSelector("#director");
    const shot = async (name) => {
      await p.waitForTimeout(650);
      if (process.env.SHOT)
        await p.screenshot({
          path: "../outputs/school-" + name + ".jpg",
          quality: 92,
        });
      console.log(name);
    };
    await p.waitForTimeout(1950);
    await shot("atrium");
    async function jump(i) {
      await p.click("#director");
      await p.selectOption("#jump", String(i));
    }
    await jump(7);
    await shot("blue");
    await p.click("#director");
    await p.click('#stages button[value="75"]');
    await shot("panel");
    await p.keyboard.press("Escape");
    await shot("broken");
    await p.click("#director");
    await p.click('#stages button[value="0"]');
    await p.keyboard.press("Escape");
    await jump(14);
    await shot("pink");
    await jump(1);
    await shot("dining");
    await jump(6);
    await shot("lift");
    await p.keyboard.down("w");
    await p.waitForTimeout(2600);
    await p.keyboard.up("w");
    await shot("elevator");
    await p.click("#tilt");
    await shot("angled");
    await p.click("#flat");
    await p.waitForSelector("#board");
    // A late light map has to redraw even without the continuous animation loop.
    await p.emulateMedia({ reducedMotion: "reduce" });
    let releaseLight;
    const pending = new Promise((resolve) => {
      releaseLight = resolve;
    });
    await p.route("**/1F-light.png*", async (r) => {
      await pending;
      await r.fallback();
    });
    const loading = p.waitForRequest("**/1F-light.png*");
    await p.goto("http://localhost/tabletop.html?scene=residencial");
    await loading;
    await p.waitForTimeout(850);
    const before = await p.screenshot();
    const loaded = p.waitForResponse("**/1F-light.png*");
    releaseLight();
    assert.ok((await loaded).ok());
    await p.waitForTimeout(1000);
    assert.ok(
      !before.equals(await p.screenshot()),
      "deferred lighting did not render",
    );
    await p.emulateMedia({ reducedMotion: "no-preference" });
    await p.waitForSelector("#director");
    assert.equal(
      await p.locator("#pieces img.map").evaluate((el) => el.style.left),
      "50%",
    );
    await p.waitForTimeout(2600);
    await p.keyboard.press("h");
    await shot("view");
    await p.keyboard.press("h");
    await jump(7);
    await p.keyboard.press("h");
    await shot("viewBlue");
    await p.keyboard.press("h");
    await p.click("#director");
    await p.click('#stages button[value="100"]');
    await p.keyboard.press("Escape");
    await p.keyboard.press("h");
    await shot("collapse");
    await p.goto("http://localhost/tabletop.html?scene=residencial&quarto=03");
    await p.waitForSelector("#director");
    await p.waitForTimeout(2300);
    await p.keyboard.press("h");
    await shot("room03");
    await p.goto("http://localhost/tabletop.html");
    await p.waitForSelector("#pieces img.map", { state: "attached" });
    assert.equal(await p.locator("#pieces img.map").count(), 1);
    assert.equal(
      await p.locator("#stages [aria-pressed=true]").getAttribute("value"),
      "0",
    );
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
