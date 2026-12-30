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
    await fetch(base + "seed", {
      method: "POST",
      body: JSON.stringify({
        path: "cards/lia",
        data: {
          ownerUid: "player",
          character: {
            name: "Lia",
            camp: "a",
            avatar: "data:image/jpeg;base64,AAAA",
          },
        },
      }),
    });
    const a = connect("master"),
      b = connect("player");
    assert.equal((await a.next()).role, "master");
    assert.deepEqual((await b.next()).sync.objects, {});
    b.send({ roomNumber: 1, occupant: "lia" });
    assert.equal((await b.next()).error, true);
    for (const roomNumber of [1, 3]) {
      a.send({ roomNumber, occupant: "lia" });
      for (const peer of [a, b])
        assert.deepEqual((await peer.next()).sync.rooms, {
          [roomNumber]: "lia",
        });
    }
    const photo = await fetch(base + "table?campaign=a&card=lia&portrait", {
      method: "POST",
      headers: { Authorization: "Bearer player" },
    });
    assert.equal((await photo.json()).photo, "data:image/jpeg;base64,AAAA");
    for (const [use, value] of [
      ["door25", false],
      ["door35", true],
      ["door46", true],
      ["door47", true],
      ["door62", true],
      ["door50", true],
      ["staffTV", true],
      ["staffLamp", true],
      ["staffShade", true],
      ["aulaTV0", true],
      ["aulaTV1", true],
      ["aulaLuz1", true],
      ["cortina0", true],
      ["cortina5", true],
      ["north", true],
      ["west", true],
      ["kitchen", true],
      ["lamp", true],
      ["lamp14", true],
      ["bell14", true],
      ["wash4", true],
      ["tv25", true],
      ["tap11", true],
      ["shower6", true],
    ]) {
      const packet = { use, value };
      b.send(packet);
      assert.deepEqual(await a.next(), packet);
      assert.deepEqual(await b.next(), packet);
    }
    for (const use of [
      "bell",
      "bell15",
      "staffCamera",
      "staffTV1",
      "cortina6",
      "aulaTV2",
      "aulaLuz2",
      "lamp00",
      "wash0",
      "wash5",
      "tv0",
      "tv26",
      "tap12",
      "tap0",
      "shower7",
    ]) {
      a.send({ use, value: true });
      assert.ok((await a.next()).error);
    }
    a.send({ use: "door63", value: true });
    assert.ok((await a.next()).error);
    for (const value of [true, false, true]) {
      const gate = { use: "door32", value };
      b.send(gate);
      assert.ok((await b.next()).error);
      a.send(gate);
      for (const peer of [a, b]) assert.deepEqual(await peer.next(), gate);
    }
    const events = {};
    for (const [activity, value] of [
      ["arcade2", 0.1],
      ["radio03", 2],
      ["pool", -0.4],
    ]) {
      b.send({ activity, value });
      const msg = await a.next();
      assert.deepEqual(await b.next(), msg);
      assert.equal(msg.event.value, value);
      if (activity === "arcade2") assert.equal(msg.event.score, 1);
      events[activity] = msg.event;
    }
    b.send({ activity: "radio15", value: 2 });
    assert.ok((await b.next()).error);
    const c = connect("player");
    const snap = (await c.next()).sync;
    assert.deepEqual(snap.activities, events);
    assert.deepEqual(snap.objects, {
      door25: false,
      door32: true,
      door35: true,
      door46: true,
      door47: true,
      door62: true,
      door50: true,
      staffTV: true,
      staffLamp: true,
      staffShade: true,
      aulaTV0: true,
      aulaTV1: true,
      aulaLuz1: true,
      cortina0: true,
      cortina5: true,
      lamp14: true,
      wash4: true,
      tv25: true,
      tap11: true,
      shower6: true,
      north: true,
      west: true,
      kitchen: true,
      lamp: true,
    });
    console.log("Campaign interactions and reconnect OK");
  } finally {
    for (const s of sockets) s.close();
    await worker.dispose();
  }
})();
