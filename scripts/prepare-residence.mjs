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
  "011": [6, 14, 27],
  "014": [0, 2],
  "016": [5, 8],
  101: [3, 6, 7, 9, 11, 12, 15, 20, 43],
  103: [2, 8, 9, 19],
  135: [14, 15, 16, 30],
  136: [3, 4, 6, 7, 8, 15, 19, 26],
  139: [7, 16, 20],
  141: [6, 10, 19],
  144: [3, 6, 7],
  201: [0, 2, 4, 5, 6, 8],
};
// These source images are atlas regions, with black padding or decorative
// edges that must never wrap into the next panel or a lower mip level.
const crops = {
  "103_8": [4, 3, 144, 251],
  "014_0": [12, 17, 114, 237],
  "101_20": [3, 105, 506, 403],
  "101_9": [3, 2, 85, 188],
  "101_7": [5, 2, 181, 188],
  "101_11": [5, 3, 189, 194],
  "101_3": [2, 2, 36, 62],
  "001_31": [3, 3, 250, 250],
  "001_28": [0, 3, 256, 250],
  "001_29": [0, 3, 256, 122],
  "103_19": [10, 10, 236, 236],
  "135_15": [2, 2, 96, 123],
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
    const crop = crops[id + "_" + n];
    if (crop) {
      const [left, top, width, height] = crop;
      tex.extract({ left, top, width, height });
    }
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
