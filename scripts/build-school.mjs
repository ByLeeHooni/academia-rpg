// Offline packer for the user's school. Run scan-school first, then this file
// with the source directory and sharp installed as a build-only dependency.
import { deserialize } from "node:v8";
import fs from "node:fs";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
const sharp = createRequire(import.meta.url)("sharp");
const root = process.argv[2],
  work = ".local/school",
  output = "assets/school";
fs.mkdirSync(output, { recursive: true });
const all = JSON.parse(fs.readFileSync(work + "/scan.json"));
function readTGA(b) {
  if (b[1] !== 1 || b[2] !== 1) return null;
  let w = b.readUInt16LE(12),
    h = b.readUInt16LE(14),
    stride = b[7] / 8,
    start = 18 + b[0],
    offset = start + stride * b.readUInt16LE(5);
  let rgba = Buffer.alloc(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    let j = start + b[offset + i] * stride,
      k = (b[17] & 32 ? i : (h - 1 - Math.floor(i / w)) * w + (i % w)) * 4;
    rgba[k] = b[j + 2];
    rgba[k + 1] = b[j + 1];
    rgba[k + 2] = b[j];
    rgba[k + 3] = stride === 4 ? b[j + 3] : 255;
  }
  return sharp(rgba, { raw: { width: w, height: h, channels: 4 } });
}
const labels = {
  "001": "Corredor principal",
  "002": "Entrada",
  "003": "Saguão principal",
  "004": "Sala de troféus",
  "005": "Exposição",
  "006": "Ginásio",
  "007": "Ginásio",
  "009": "Auditório",
  "010": "Depósito",
  "011": "Enfermaria",
  "018": "Corredor principal",
  "021": "Corredor do segundo andar",
  "022": "Biblioteca",
  "025": "Biblioteca",
  "026": "Sala de estudos",
  "027": "Vestiário",
  "028": "Vestiário",
  "029": "Vestiário",
  "030": "Piscina",
  "035": "Depósito de limpeza",
  "036": "Arquivo",
  "037": "Vestiário",
  "041": "Corredor do terceiro andar",
  "042": "Sala de jogos",
  "043": "Sala de jogos",
  "044": "Sala de aula",
  "046": "Ateliê de arte",
  "047": "Sala de física",
  "048": "Depósito",
  "049": "Depósito",
  "050": "Depósito",
  "061": "Corredor do quarto andar",
  "062": "Arquivo",
  "066": "Sala de troféus",
  "068": "Laboratório",
  "069": "Sala de controle",
  "081": "Corredor do quinto andar",
  "083": "Jardim",
  "084": "Jardim",
  "085": "Galpão",
  "086": "Jardim",
  "087": "Sala de artes marciais",
  "088": "Armários",
  "092": "Sala de aula",
  101: "Corredor dos dormitórios",
  135: "Refeitório",
  136: "Despensa",
  137: "Depósito",
  138: "Depósito",
  139: "Lavanderia",
  141: "Vestiário",
  148: "Corredor dos dormitórios",
  156: "Depósito",
  160: "Corredor dos dormitórios",
  201: "Elevador",
  248: "Corredor dos dormitórios",
  902: "Corredor principal",
  PS01: "Corredor",
  LC01: "Tribunal",
};
function label(n, keys) {
  if (labels[n]) return labels[n];
  if (+n >= 203 && +n <= 222) return "Tribunal";
  if (keys.some((k) => k.includes("blackboard"))) return "Sala de aula";
  if (keys.some((k) => /benki|alminium|toilet/.test(k))) return "Banheiro";
  if (keys.some((k) => k.includes("bg_103_bed"))) return "Dormitório";
  return "Ambiente";
}
// Texture names were removed from most TGAs. Match by sorted source names,
// using repeated texture content across rooms as anchors.
const known = new Map(),
  bindings = new Map();
function bind(row, key, img) {
  if (!img || !key) return;
  row.map.set(key, img);
  if (!known.has(key)) known.set(key, img);
  if (!bindings.has(img.hash)) bindings.set(img.hash, key);
}
for (const row of all) {
  row.n = row.id.slice(3);
  row.map = new Map();
  if (row.n === "003") {
    for (const im of row.images)
      if (!/^\d/.test(im.file)) bind(row, im.file.toLowerCase(), im);
    row.images = row.images.filter((im) => !row.map.has(im.file.toLowerCase()));
  }
  for (const im of row.images) im.dir = row.id;
  for (const im of row.map.values()) im.dir = row.id;
  row.names = row.keys.filter((k) => !row.map.has(k));
  if (row.n === "006") row.images.shift();
  if (row.n === "001") {
    const ids = [
      0, 1, 2, 3, 4, 6, 5, 7, 8, 9, 10, 12, 13, 14, 15, 16, 17, 18, 19, 21, 22,
      23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 42, 40,
      41,
    ];
    row.names.forEach((k, i) => bind(row, k, row.images[ids[i]]));
  }
  if (row.n === "103" || row.n === "104") {
    const shared =
      "bathdoor_11 bed_10 bed_11 chair_1 corocoro counter_01 desk_02 desk_set door_11 floor_10 green_01 iron_01 light_01 memo mozou_dai mozou_tou pipe_01 table_01 table_02 wall_10 wall_11".split(
        " ",
      );
    shared.forEach((s, i) =>
      bind(row, "bg_103_" + s + ".tga", row.images[i < 7 ? i + 1 : i]),
    );
    bind(row, "bg_103_desk_set.tga", row.images[6]);
    bind(row, "bg_monotv_01.tga", row.images.at(-3));
    bind(row, "dustbox_a.tga", row.images.at(-2));
    bind(row, "monocam_01.tga", row.images.at(-1));
  }
  if (row.n === "014" || row.n === "901")
    row.names = row.names.filter(
      (x) => x !== "booklet_osirase.tga" && x !== "booklet.tga",
    );
  if (row.n === "014") row.names.splice(15, 0, "booklet.tga");
  if (
    row.n === "015" ||
    row.n === "031" ||
    row.n === "032" ||
    row.n === "051" ||
    row.n === "052" ||
    row.n === "070" ||
    row.n === "071" ||
    row.n === "090" ||
    row.n === "091"
  ) {
    const names = [
      "bg_014_door.tga",
      "bg_014_door_knob.tga",
      "bg_014_floor_01.tga",
      "bg_014_iron_01.tga",
      "bg_014_light_13.tga",
      "bg_014_wall_10.tga",
    ];
    names.forEach((k, i) => bind(row, k, row.images[i]));
    const tail = [
      "bg_114_wall_12.tga",
      "bg_3d_wood_02.tga",
      "bg_monotv_01.tga",
      "bg15_blackboard.tga",
      "cr01_blackboard_60.tga",
      "cr01_chair_70.tga",
      "cr01_clock_60.tga",
      "cr01_desk_60.tga",
      "cr01_desk_61.tga",
      "booklet.tga",
      "cr01_teachertable_60.tga",
      "cr01_teachertable_61.tga",
      "monocam_01.tga",
    ];
    tail.forEach((k, i) => bind(row, k, row.images.at(i - tail.length)));
  }
  if (row.names.length === row.images.length)
    row.names.forEach((k, i) => bind(row, k, row.images[i]));
}
for (const row of all) {
  const left = row.names.filter((k) => !row.map.has(k));
  const images = row.images.filter((im) => ![...row.map.values()].includes(im));
  for (const key of left) {
    const ref = known.get(key);
    const match = images.find((im) => im.hash === ref?.hash);
    if (match) bind(row, key, match);
  }
  const free = images.filter((im) => ![...row.map.values()].includes(im));
  const remain = left.filter((k) => !row.map.has(k));
  for (const k of remain) {
    if (known.has(k) && free.length < remain.length) {
      row.map.set(k, known.get(k));
      continue;
    }
    if (free.length) bind(row, k, free.shift());
  }
}
for (const base of ["001", "014", "103", "006"]) {
  const ref = all.find((r) => r.n === base);
  for (const row of all)
    for (const [key, image] of ref.map) {
      if (row.keys.includes(key)) {
        const img = row.images.find((im) => im.hash === image.hash);
        if (img) row.map.set(key, img);
      }
    }
}
const textures = new Map();
async function encoded(im) {
  if (!textures.has(im.hash)) {
    const tex = readTGA(fs.readFileSync(root + "/" + im.dir + "/" + im.file));
    textures.set(
      im.hash,
      await tex.webp({ quality: 87, alphaQuality: 95, effort: 2 }).toBuffer(),
    );
  }
  return textures.get(im.hash);
}
const result = [];
const bounds = () => [Infinity, Infinity, Infinity],
  update = (min, max, v) => {
    for (let i = 0; i < 3; i++) {
      min[i] = Math.min(min[i], v[i]);
      max[i] = Math.max(max[i], v[i]);
    }
  };
async function write(row, groups, name, keys, id = row.n) {
  const gltf = {
    asset: { version: "2.0" },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0 }],
    meshes: [{ primitives: [] }],
    materials: [],
    textures: [],
    images: [],
    extensionsUsed: ["KHR_materials_unlit", "EXT_texture_webp"],
    extensionsRequired: ["EXT_texture_webp"],
    accessors: [],
    bufferViews: [],
    buffers: [],
  };
  let len = 0,
    parts = [];
  function view(data) {
    const b = Buffer.isBuffer(data) ? data : Buffer.from(data.buffer);
    const slot =
      gltf.bufferViews.push({
        buffer: 0,
        byteOffset: len,
        byteLength: b.length,
      }) - 1;
    const padding = -b.length & 3;
    parts.push(b, Buffer.alloc(padding));
    len += b.length + padding;
    return slot;
  }
  function accessor(data, type, stride, extra = {}) {
    return (
      gltf.accessors.push({
        bufferView: view(data),
        componentType:
          data instanceof Float32Array
            ? 5126
            : data instanceof Uint16Array
              ? 5123
              : 5125,
        type,
        count: data.length / stride,
        ...extra,
      }) - 1
    );
  }
  const lo = bounds(),
    hi = bounds().map((x) => -x);
  for (const key of keys) {
    const data = groups[key];
    if (!data?.length || !data.every(Number.isFinite) || data.length % 15)
      continue;
    const im = row.map.get(key) || known.get(key);
    const pbr = { metallicFactor: 0, roughnessFactor: 1 };
    if (im) {
      const source =
        gltf.images.push({
          bufferView: view(await encoded(im)),
          mimeType: "image/webp",
        }) - 1;
      pbr.baseColorTexture = {
        index:
          gltf.textures.push({ extensions: { EXT_texture_webp: { source } } }) -
          1,
      };
    } else pbr.baseColorFactor = [0.36, 0.29, 0.24, 1];
    const material =
      gltf.materials.push({
        pbrMetallicRoughness: pbr,
        doubleSided: true,
        alphaMode: "MASK",
        alphaCutoff: 0.32,
        extensions: { KHR_materials_unlit: {} },
      }) - 1;
    const pos = [],
      uv = [],
      index = [],
      min = bounds(),
      max = bounds().map((x) => -x),
      lookup = new Map();
    for (let i = 0; i < data.length; i += 5) {
      const v = data.subarray(i, i + 5),
        token = v.join();
      if (!lookup.has(token)) {
        lookup.set(token, pos.length / 3);
        pos.push(v[0], v[1], v[2]);
        uv.push(v[3], v[4]);
        update(min, max, v);
      }
      index.push(lookup.get(token));
    }
    update(lo, hi, min);
    update(lo, hi, max);
    gltf.meshes[0].primitives.push({
      material,
      indices: accessor(
        lookup.size > 65535 ? new Uint32Array(index) : new Uint16Array(index),
        "SCALAR",
        1,
      ),
      attributes: {
        POSITION: accessor(new Float32Array(pos), "VEC3", 3, { min, max }),
        TEXCOORD_0: accessor(new Float32Array(uv), "VEC2", 2),
      },
    });
  }
  if (!len) return;
  gltf.buffers.push({ byteLength: len });
  const raw = Buffer.from(JSON.stringify(gltf)),
    json = Buffer.concat([raw, Buffer.alloc(-raw.length & 3, 32)]);
  const header = Buffer.from(
    Uint32Array.of(
      0x46546c67,
      2,
      len + 28 + json.length,
      json.length,
      0x4e4f534a,
    ).buffer,
  );
  const body = Buffer.concat([
    header,
    json,
    Buffer.from(Uint32Array.of(len, 0x004e4942).buffer),
    ...parts,
  ]);
  const rev = createHash("sha256").update(body).digest("hex").slice(0, 12);
  const path = output + "/" + id + ".glb";
  fs.writeFileSync(path, body);
  const dimensions = hi.map((x, i) => +(x - lo[i]).toFixed(3));
  result.push({
    id,
    name,
    room: id === row.n,
    rev,
    dimensions,
    bytes: body.length,
  });
}
for (const row of all) {
  if (row.keys.every((k) => k.includes("dummy_"))) continue;
  const groups = deserialize(fs.readFileSync(work + "/" + row.id + ".dat"));
  const keys = Object.keys(groups).filter(
    (k) => !/(?:_dead|stand_\d|hiroin|kizetu|^dummy_)/.test(k),
  );
  await write(row, groups, label(row.n, keys), keys);
  if (row.n === "103") {
    for (const [id, title, re] of [
      ["bed", "Cama", /bed_/],
      ["plant", "Planta em vaso", /green_01/],
      ["bin", "Lixeira", /dustbox_a/],
      ["table", "Mesa redonda", /table_0/],
    ])
      await write(
        row,
        groups,
        title,
        keys.filter((k) => re.test(k)),
        id,
      );
  }
  if (row.n === "014") {
    for (const [id, title, re] of [
      ["tv", "Monitor", /monotv/],
      ["clock", "Relógio", /clock/],
      ["board", "Lousa", /blackboard/],
      ["camera", "Câmera de segurança", /monocam/],
      ["desk", "Púlpito", /teachertable_60/],
    ]) {
      await write(
        row,
        groups,
        title,
        keys.filter((k) => re.test(k)),
        id,
      );
    }
  }
}
fs.writeFileSync(output + "/catalog.json", JSON.stringify(result));
console.log(result.length, result.reduce((n, v) => n + v.bytes, 0) / 1048576);
