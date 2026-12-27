// Run after scan-school.mjs, passing the same source directory. The original
// exports use indexed TGA names rather than the FBX material names.
import { deserialize } from "node:v8";
import fs from "node:fs";
import path from "node:path";
import { readTGA } from "./school-tga.mjs";
const root = process.argv[2],
  dest = ".local/residential";
fs.mkdirSync(dest, { recursive: true });
const scan = JSON.parse(fs.readFileSync(".local/school/scan.json"));
const entries = {
  "001": [22, 28, 29, 30, 31],
  "003": [6, 8, 9],
  "011": [0, 1, 4, 6, 13, 14, 15, 16, 17, 18, 27],
  "014": [0, 2],
  "016": [5, 8],
  101: [3, 6, 7, 9, 11, 12, 15, 20, 43],
  103: [2, 3, 4, 8, 9, 10, 12, 16, 17, 18, 19, 25, 26, 27],
  135: [1, 14, 15, 16, 19, 30],
  136: [0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13, 15, 19, 20, 23, 24, 25, 26],
  139: [7, 8, 9, 10, 11, 12, 13, 14, 16, 20],
  141: [6, 10, 11, 19, 25, 26],
  144: [0, 3, 6, 7, 19],
  201: [0, 2, 4, 5, 6, 7, 8],
};
for (const [id, indices] of Object.entries(entries)) {
  const dir = "bg_" + id,
    row = scan.find((r) => r.id === dir);
  const data = deserialize(fs.readFileSync(".local/school/" + dir + ".dat"));
  const meshes = {};
  for (const [k, arr] of Object.entries(data)) {
    const name = k.replace(/^bg_?\d+_/, "").replace(/\.tga$/, "");
    if (/stand_|dead|blood/.test(name)) continue;
    meshes[name] = Array.from(arr, (v) => +v.toFixed(6));
  }
  fs.writeFileSync(dest + "/" + id + ".json", JSON.stringify(meshes));
  for (const n of indices) {
    const tex = readTGA(
      fs.readFileSync(path.join(root, dir, row.images[n].file)),
    );
    if (id === "103" && n === 19)
      await tex
        .clone()
        .recomb([
          [0.02, 0.63, 0.35],
          [0.32, 0.65, 0.03],
          [1, 0, 0],
        ])
        .png()
        .toFile(dest + "/blue.png");
    await tex.png().toFile(dest + "/" + id + "_" + n + ".png");
  }
}
