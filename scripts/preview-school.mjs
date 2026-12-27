import { chromium } from "playwright-core";
import fs from "node:fs";
import path from "node:path";
const dir = "assets/school";
const list = JSON.parse(fs.readFileSync(dir + "/catalog.json"));
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "msedge",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage();
  await page.route("**/*", (r) => {
    const file = path.resolve("." + new URL(r.request().url()).pathname);
    if (!file.startsWith(process.cwd() + path.sep))
      return r.fulfill({
        contentType: "text/html",
        body: '<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js"}}</script>',
      });
    if (!fs.existsSync(file)) return r.abort();
    return r.fulfill({ path: file });
  });
  await page.goto("http://localhost/");
  await page.evaluate(async () => {
    const T = await import("three"),
      { GLTFLoader } =
        await import("/node_modules/three/examples/jsm/loaders/GLTFLoader.js");
    const loader = new GLTFLoader();
    const renderer = new T.WebGLRenderer({
      antialias: true,
      preserveDrawingBuffer: true,
    });
    renderer.setClearColor(0x161928);
    renderer.setSize(320, 192);
    const camera = new T.PerspectiveCamera(78, 320 / 192, 0.04, 600);
    const pixels = new Uint8Array(320 * 192 * 4);
    const gl = renderer.getContext();
    window.shot = async ({ id, room }) => {
      const { scene } = await loader.loadAsync("/assets/school/" + id + ".glb");
      const box = new T.Box3().setFromObject(scene),
        center = box.getCenter(new T.Vector3()),
        s = box.getSize(new T.Vector3());
      let max = -1,
        result,
        entry;
      const ray = new T.Raycaster();
      // Start near the back desks to keep the whole blackboard in view.
      const classroom = [
        "014",
        "015",
        "031",
        "032",
        "051",
        "052",
        "070",
        "071",
        "090",
        "091",
      ].includes(id);
      for (let k = 0; k < (classroom ? 1 : room ? 16 : 2); k++) {
        const angle = Math.PI * 0.25 * k;
        if (room) {
          const r = classroom ? 0.32 : k < 8 ? 0.26 : 0.075;
          camera.position.set(
            center.x + Math.sin(angle) * r * s.x,
            Math.max(box.min.y, Math.min(0, box.max.y - 2)) + 1.68,
            center.z + Math.cos(angle) * r * s.z,
          );
          camera.lookAt(center.x, camera.position.y - 0.14, center.z);
        } else {
          const r = Math.max(s.x * 0.58, s.y * 0.85, s.z * 0.65);
          camera.position
            .copy(center)
            .add(new T.Vector3(0.36, 0.18, k ? -1 : 1).multiplyScalar(r));
          camera.lookAt(center);
        }
        renderer.render(scene, camera);
        gl.readPixels(0, 0, 320, 192, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
        let score = 0;
        for (let i = 0; i < pixels.length - 4 * 320; i += 16) {
          if (pixels[i] === 22 && pixels[i + 1] === 25 && pixels[i + 2] === 40)
            continue;
          score +=
            12 +
            Math.min(
              50,
              Math.abs(pixels[i] - pixels[i + 4]) +
                Math.abs(pixels[i + 1] - pixels[i + 1281]),
            );
        }
        if (room) {
          let quality = 0;
          for (let x of [-0.5, 0, 0.5]) {
            ray.setFromCamera({ x, y: 0 }, camera);
            const distance = ray.intersectObject(scene, true)[0]?.distance || 0;
            quality += Math.min(1, distance / 3);
          }
          score *= 0.25 + 0.25 * quality;
        }
        if (score > max) {
          max = score;
          entry = [
            camera.position.x - center.x,
            camera.position.z - center.z,
            -camera.rotation.clone().reorder("YXZ").y,
          ].map((x) => +x.toFixed(3));
          result = renderer.domElement.toDataURL("image/webp", 0.85);
        }
      }
      scene.traverse((o) => {
        o.geometry?.dispose();
        for (const m of [o.material].flat()) {
          m?.map?.dispose();
          m?.dispose();
        }
      });
      return [result.split(",")[1], entry];
    };
  });
  for (const entry of list) {
    const out = dir + "/" + entry.id + ".webp";
    if (process.argv.length > 2 && !process.argv.slice(2).includes(entry.id))
      continue;
    const [pixels, spawn] = await page.evaluate((e) => window.shot(e), entry);
    if (entry.room) entry.spawn = spawn;
    fs.writeFileSync(out, Buffer.from(pixels, "base64"));
  }
  fs.writeFileSync(dir + "/catalog.json", JSON.stringify(list));
} finally {
  await browser.close();
}
