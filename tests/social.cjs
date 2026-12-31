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
const click = (p, name) =>
  p.locator(".social").getByRole("button", { name, exact: true }).click();
async function search(p, name) {
  await p.locator(".social input").fill("@" + name);
  await click(p, "Buscar");
  await p
    .locator(".social-result .social-profile")
    .filter({ hasText: "@" + name })
    .waitFor();
}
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
    const bind = () =>
      fetch(base + "api/seed", {
        method: "POST",
        body: JSON.stringify({ bindOwner: true }),
      });
    await bind();
    assert.equal(
      (await (await read("master", "admins/master")).json())[0].data.owner,
      true,
    );
    await seed("handles/leehoon", { uid: "visitor" });
    await bind();
    assert.deepEqual(
      await (await read("visitor", "admins/visitor")).json(),
      [],
    );
    await seed("handles/leehoon", { uid: "master" });
    await seed("gms/master", {});
    assert.equal(
      (await write("player", "admins/player", { by: "player" })).status,
      403,
    );
    assert.equal(
      (await write("player", "gms/visitor", { by: "player" })).status,
      403,
    );
    assert.equal(
      (
        await write("player", "friendships/player~visitor", {
          from: "player",
          to: "visitor",
          accepted: true,
        })
      ).status,
      403,
    );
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
      await p.locator(".social-launch").click();
      return p;
    }
    const [owner, alice, bruno] = await Promise.all(
      ["master", "player", "visitor"].map(page),
    );
    await search(alice, "bruno");
    await click(alice, "Adicionar");
    await click(bruno, "Pedidos (1)");
    assert.equal((await read("master", "friendships", true)).status, 200);
    assert.deepEqual(
      await (await read("master", "friendships", true)).json(),
      [],
    );
    assert.equal(
      (
        await write("player", "friendships/player~visitor", {
          from: "player",
          to: "visitor",
          accepted: true,
        })
      ).status,
      403,
    );
    await click(bruno, "Aceitar");
    await bruno.getByText("Amizade aceita.").waitFor();
    await click(bruno, "Amigos");
    await alice.locator(".social-result").getByText("Remover").waitFor();
    await click(bruno, "Remover");
    await click(bruno, "Remover");
    await alice.locator(".social-result").getByText("Adicionar").waitFor();
    await click(alice, "Adicionar");
    await click(alice, "Cancelar pedido");
    await alice.locator(".social-result").getByText("Adicionar").waitFor();
    await click(alice, "Adicionar");
    await click(bruno, "Pedidos (1)");
    await click(bruno, "Recusar");
    await alice.locator(".social-result").getByText("Adicionar").waitFor();
    console.log("Friendship lifecycle and privacy OK");
    await click(owner, "Administração");
    await search(owner, "alice");
    await click(owner, "Dar ADM");
    await click(owner, "Dar ADM");
    await click(alice, "Administração");
    await search(alice, "bruno");
    await alice.setViewportSize({ width: 360, height: 700 });
    const dim = await alice.locator(".social").boundingBox();
    assert(dim.x >= 0 && dim.x + dim.width <= 360);
    assert.equal((await write("player", "admins/master")).status, 403);
    assert.equal((await write("player", "gms/master")).status, 403);
    await click(alice, "Dar Mestre");
    await click(alice, "Dar Mestre");
    await alice.getByText("Retirar Mestre", { exact: true }).waitFor();
    assert.equal(
      (await (await read("visitor", "gms/visitor")).json()).length,
      1,
    );
    await click(alice, "Retirar Mestre");
    await click(alice, "Retirar Mestre");
    await alice.getByText("Dar Mestre", { exact: true }).waitFor();
    await click(owner, "Retirar ADM");
    await click(owner, "Retirar ADM");
    await alice
      .locator(".social-tabs")
      .getByText("Administração")
      .waitFor({ state: "detached" });
    assert.equal(
      (await write("player", "gms/visitor", { by: "player" })).status,
      403,
    );
    assert.deepEqual(errors, []);
    console.log(
      "Admin grants, master changes, protected owner and revocation OK",
    );
  } finally {
    await browser?.close();
    await mf.dispose();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
