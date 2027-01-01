const assert = require("node:assert/strict"),
  { chromium } = require("playwright-core");
const base = "http://127.0.0.1:18787/";
const rpc = (token, route, payload) =>
  fetch(base + "api/" + route, {
    method: "POST",
    headers: { Authorization: "Bearer " + token },
    body: JSON.stringify(payload),
  });
const write = (uid, path, data) =>
  rpc(uid, "commit", {
    writes: [data ? { path, op: "set", data } : { path, op: "delete" }],
    checks: {},
  });
const read = (uid, path, list = false) =>
  rpc(uid, "read", { path, list, filters: [] });
const seed = async (path, data) =>
  assert(
    (
      await fetch(base + "api/seed", {
        method: "POST",
        body: JSON.stringify({ path, data }),
      })
    ).ok,
  );
(async () => {
  const mf = await require("./edge.cjs")();
  let browser;
  try {
    for (const [uid, handle] of [
      ["master", "leehoon"],
      ["player", "alice"],
      ["visitor", "bruno"],
    ]) {
      await seed("handles/" + handle, { uid });
      await seed("profiles/" + uid, {
        handle,
        name: handle.toUpperCase(),
        bio: "",
      });
    }

    await seed("gms/master", {});
    await seed("campaigns/school", {
      id: "school",
      ownerUid: "master",
      name: "Escola",
      members: ["player"],
    });
    for (const [id, ownerUid] of [
      ["hero", "player"],
      ["target", "master"],
    ]) {
      const info = { name: id, ownerUid, camp: "school", avatar: "" };
      await seed("pub/" + id, info);
      await seed("cards/" + id, {
        ownerUid,
        sharedWith: [],
        inventory: [],
        skills: [],
        character: {
          name: id,
          camp: "school",
          avatar: "",
          intellect: 1,
          ultimate: { name: "Arte" },
        },
        extra: {
          notes: "privado",
          powers: [],
          bonds:
            id === "hero" ? [{ id: "target", hearts: 1, claimed: [] }] : [],
          rewards:
            id === "target"
              ? [
                  {
                    hearts: 2,
                    name: "Foco",
                    id: "focus",
                    desc: "Veja pistas",
                    effs: [],
                  },
                ]
              : [],
        },
      });
    }
    assert.deepEqual(
      await (await read("visitor", "bondRewards", true)).json(),
      [],
    );
    assert.equal((await read("player", "cards/target")).status, 403);
    const items = await (await read("player", "bondRewards", true)).json();
    assert.equal(items.length, 1);
    assert.deepEqual(Object.keys(items[0].data).sort(), ["camp", "rewards"]);
    browser = await chromium.launch({
      channel: process.env.BROWSER_CHANNEL || "msedge",
      headless: true,
    });
    const errors = [];
    async function page(uid) {
      const p = await browser.newPage({
        viewport: { width: 980, height: 720 },
      });
      p.setDefaultTimeout(4500);
      p.on("pageerror", (e) => errors.push(e.message));
      await p.route(base + "js/firebase/firebase.js*", (r) =>
        r.fulfill({
          contentType: "text/javascript",
          body: `
 import {connectIdentity} from "../transport.js";export * from "../transport.js";
 export const auth={currentUser:{uid:"${uid}",getIdToken:async()=>"${uid}"}},provider={},configured=true,app={},
 onAuthStateChanged=(_,fn)=>fn(auth.currentUser),signInWithPopup=()=>{},signInWithRedirect=()=>{},signOut=()=>{};
 connectIdentity(auth);`,
        }),
      );
      await p.route("https://www.gstatic.com/**", (r) =>
        r.fulfill({
          contentType: "text/javascript",
          body: "export const setPersistence=()=>{},browserLocalPersistence={},browserSessionPersistence={},indexedDBLocalPersistence={};",
        }),
      );
      await p.goto(base + "#agentes");
      await p.locator(".social-launch").waitFor();
      return p;
    }

    const [owner, alice] = await Promise.all(["master", "player"].map(page));
    const bonds = async () => {
      await alice.goto(base + "#ficha-hero");
      await alice.locator('[data-a="rt"][data-k="bond"]').click();
    };
    await bonds();
    await alice
      .locator(".rw")
      .getByText(/Aumente a amizade/)
      .waitFor();
    await alice.locator('[data-a="heart"][data-n="2"]').click();
    await alice.locator(".rw").getByText(/Foco/).waitFor();
    assert.equal(await alice.locator('[data-a="claim"]').count(), 0);
    await owner.locator('[data-a="pok"]').click();
    await alice.locator('[data-a="claim"]').click();
    await alice.locator(".rw .ok").waitFor();
    await alice.waitForFunction(() =>
      document.querySelector("#sv")?.textContent.includes("salvo"),
    );
    await alice.reload();
    await bonds();
    await alice.locator(".rw .ok").waitFor();
    await alice.locator('[data-a="heart"][data-n="1"]').click();
    await alice
      .locator(".rw")
      .getByText(/Aumente a amizade/)
      .waitFor();
    assert.equal(
      await alice.evaluate(
        () => window.AC.S.chars.find((c) => c.id === "hero").powers.length,
      ),
      0,
    );
    assert.deepEqual(errors, []);
    console.log("Bonds, approval, reload, revocation and privacy OK");
  } finally {
    await browser?.close();
    await mf.dispose();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
