// Convert user-supplied static Noesis background exports. No scene scripts are executed.
import * as T from "three";
import { FBXLoader } from "three/addons/loaders/FBXLoader.js";
import fs from "node:fs";
import { serialize } from "node:v8";
import { createHash } from "node:crypto";
const root = process.argv[2],
  cache = ".local/school";
fs.mkdirSync(cache, { recursive: true });
class LocalTexture extends T.TextureLoader {
  load(file) {
    const tex = new T.Texture();
    tex.userData.name = String(file).split(/[\\/]/).pop().toLowerCase();
    return tex;
  }
}
const manager = new T.LoadingManager();
manager.addHandler(/./, new LocalTexture(manager));
const loader = new FBXLoader(manager);
const xyz = new T.Vector3();
const source = fs.readdirSync(root).filter((d) => /^bg_\w+$/.test(d));
const index = [];
for (const id of source) {
  const dir = root + "/" + id;
  const groups = {},
    files = fs
      .readdirSync(dir, { recursive: true })
      .filter((n) => /\d{4}out\.fbx$/i.test(n))
      .sort();
  const skipped = [],
    materials = new Set(),
    images = [];
  for (const file of files) {
    try {
      const scene = loader.parse(
        new Uint8Array(fs.readFileSync(dir + "/" + file)).buffer,
        "",
      );
      scene.updateMatrixWorld(true);
      scene.traverse((o) => {
        if (!o.isMesh) return;
        const geo = o.geometry,
          uv = geo.getAttribute("uv");
        const count = geo.index?.count || geo.attributes.position.count;
        const ranges = geo.groups.length
          ? geo.groups
          : [{ start: 0, count, materialIndex: 0 }];
        for (const range of ranges) {
          const m = [o.material].flat()[range.materialIndex];
          const name =
            m?.map?.userData.name ||
            m?.name.split(/[\\/]/).pop().toLowerCase() ||
            "solid";
          if (/^stand_\d+_/.test(name)) continue;
          materials.add(name);
          const out = (groups[name] ??= []);
          for (let k = range.start; k < range.start + range.count; k++) {
            const i = geo.index ? geo.index.getX(k) : k;
            o.getVertexPosition(i, xyz).applyMatrix4(o.matrixWorld);
            out.push(
              xyz.x / 100,
              xyz.y / 100,
              xyz.z / 100,
              uv ? uv.getX(i) : 0,
              uv ? 1 - uv.getY(i) : 0,
            );
          }
        }
      });
    } catch (e) {
      skipped.push(file + ": " + e.message);
    }
  }
  for (const file of fs.readdirSync(dir).filter((n) => /\.tga$/i.test(n))) {
    const b = fs.readFileSync(dir + "/" + file);
    if (b[1] !== 1 || b[2] !== 1 || b[16] !== 8) continue;
    const w = b.readUInt16LE(12),
      h = b.readUInt16LE(14);
    if (!w || !h || w * h > b.length || (w <= 8 && h <= 8)) continue;
    images.push({
      file,
      w,
      h,
      hash: createHash("sha256").update(b).digest("hex").slice(0, 20),
    });
  }
  for (const k in groups) groups[k] = Float32Array.from(groups[k]);
  fs.writeFileSync(cache + "/" + id + ".dat", serialize(groups));
  index.push({
    id,
    files: files.length,
    keys: [...materials].sort(),
    images,
    skipped,
  });
  console.log(id, materials.size, images.length, skipped.length);
}
fs.writeFileSync(cache + "/scan.json", JSON.stringify(index));
