const assert = require("node:assert/strict");
const start = require("./edge.cjs");

(async () => {
  const worker = await start(),
    sockets = [];
  const base = "http://127.0.0.1:18787/api/";
  function connect(uid) {
    const socket = new WebSocket(base.replace("http:", "ws:") + "live");
    sockets.push(socket);
    const send = (packet) => socket.send(JSON.stringify(packet));
    socket.onopen = () => socket.send(uid);
    const queue = [],
      wait = [];
    socket.onmessage = (e) => {
      const msg = JSON.parse(e.data);
      if (!msg) return send({ table: "a" });
      if (wait.length) wait.shift()(msg);
      else queue.push(msg);
    };
    function next() {
      if (queue.length) return Promise.resolve(queue.shift());
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(Error("timeout " + uid)), 4000);
        wait.push((msg) => {
          clearTimeout(timer);
          resolve(msg);
        });
      });
    }
    return { send, next };
  }
  try {
    await fetch(base + "seed", {
      method: "POST",
      body: JSON.stringify({
        path: "campaigns/a",
        data: { ownerUid: "master", members: ["player"] },
      }),
    });
    const a = connect("master"),
      b = connect("player");
    assert.equal((await a.next()).role, "master");
    assert.deepEqual((await b.next()).sync.objects, {});
    for (const [use, value] of [
      ["door25", false],
      ["north", true],
      ["west", true],
      ["lamp", true],
      ["bell", true],
    ]) {
      const packet = { use, value };
      b.send(packet);
      assert.deepEqual(await a.next(), packet);
      assert.deepEqual(await b.next(), packet);
    }
    a.send({ use: "door32", value: true });
    assert.ok((await a.next()).error);
    const c = connect("player");
    assert.deepEqual((await c.next()).sync.objects, {
      door25: false,
      north: true,
      west: true,
      lamp: true,
    });
    console.log("Campaign interactions and reconnect OK");
  } finally {
    for (const s of sockets) s.close();
    await worker.dispose();
  }
})();
