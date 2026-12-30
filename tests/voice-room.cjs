const start = require("./edge.cjs"),
  { chromium } = require("playwright-core");
const base = "http://127.0.0.1:18787/";
(async () => {
  const worker = await start();
  let browser;
  try {
    const seed = async (path, data) => {
      const res = await fetch(base + "api/seed", {
        method: "POST",
        body: JSON.stringify({ path, data }),
      });
      if (!res.ok) throw Error(await res.text());
    };
    await seed("gms/master", {});
    await seed("campaigns/test", {
      ownerUid: "master",
      members: ["player"],
      tribunalEnabled: true,
    });
    await seed("campaigns/test/tribunals/x", {
      phase: "debate",
      campaignId: "test",
      ownerUid: "master",
    });
    browser = await chromium.launch({
      channel: "msedge",
      headless: true,
      args: ["--autoplay-policy=no-user-gesture-required"],
    });
    const pages = [];
    for (const uid of ["master", "player"]) {
      const p = await browser.newPage();
      pages.push(p);
      p.on("pageerror", console.error);
      await p.route("**/js/firebase/firebase.js*", (route) =>
        route.fulfill({
          contentType: "text/javascript",
          body:
            "export const auth={currentUser:{getIdToken:async()=>'" +
            uid +
            "'}}",
        }),
      );
      await p.goto(base + "api/health");
      await p.evaluate(async () => {
        window.sockets = [];
        window.WebSocket = class extends WebSocket {
          constructor(...args) {
            super(...args);
            sockets.push(this);
          }
        };
        window.RTCPeerConnection = class extends RTCPeerConnection {
          constructor(o) {
            if (window.blocked) throw Error("blocked");
            super({ ...o, iceServers: [] });
          }
        };
        const { joinVoice } = await import("/js/voice-room.js");
        window.room = joinVoice(
          "campaigns/test/tribunals/x",
          (count, failed, relay) => {
            window.stats = { count, failed, relay };
          },
        );
        const c = room.ctx;
        window.meter = c.createAnalyser();
        meter.fftSize = 4096;
        const mute = c.createGain();
        mute.gain.value = 0;
        meter.connect(mute).connect(c.destination);
        const orig = AudioNode.prototype.connect;
        AudioNode.prototype.connect = function (dest, ...args) {
          return orig.call(
            this,
            dest === c.destination ? meter : dest,
            ...args,
          );
        };
        window.input = c.createOscillator();
        input.connect(room.output);
        input.start();
        window.heard = () => {
          const a = new Float32Array(meter.fftSize);
          meter.getFloatTimeDomainData(a);
          return a.some((n) => Math.abs(n) > 0.01);
        };
      });
    }
    const verify = async (relay) =>
      Promise.all(
        pages.map((p) =>
          p.waitForFunction(
            (r) =>
              window.stats?.count === 1 &&
              !stats.failed &&
              stats.relay === r &&
              heard(),
            relay,
            { timeout: 14000 },
          ),
        ),
      );
    await verify(0);
    console.log("Direct bidirectional audio OK");
    await pages[0].evaluate(
      () =>
        new Promise((resolve) => {
          const ws = sockets.at(-1);
          ws.addEventListener("message", (e) => {
            if (JSON.parse(e.data)?.renewed) resolve();
          });
          ws.send("renew master");
        }),
    );
    await verify(0);
    console.log("Live renewal OK");
    await pages[1].evaluate(() => {
      window.blocked = true;
      sockets.at(-1).close();
    });
    await pages[1].waitForFunction(() => sockets.length > 1);
    await verify(1);
    console.log("Reconnect and bidirectional relay OK");
    await pages[1].evaluate(() => input.stop());
    await pages[0].waitForFunction(() => !heard(), null, { timeout: 4000 });
    await pages[1].waitForFunction(() => heard(), null, { timeout: 4000 });
    await pages[0].evaluate(() => room.close());
    await pages[1].waitForFunction(() => stats.count === 0 && !heard(), null, {
      timeout: 4000,
    });
    console.log("Mute and leave OK");
  } finally {
    await browser?.close();
    await worker.dispose();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
