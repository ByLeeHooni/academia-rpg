// Check navigability of the exported map using the actual obstacle segments.
import * as T from "three";
import { hingedDoors } from "../web/residence-doors.js";
import { readFileSync } from "node:fs";
import { distanceToLine } from "../js/table-world.js";
import assert from "node:assert/strict";
const m = JSON.parse(readFileSync("assets/school/1F.json"));
// Ensure the shipped GLB still carries the school textures and their UVs.
const glb = readFileSync("assets/school/1F.glb");
assert.equal(glb.length, m.bytes);
assert.ok(glb.length <= 25 * 1024 * 1024, "Pages asset size limit");
const scene = JSON.parse(glb.toString("utf8", 20, 20 + glb.readUInt32LE(12)));
for (const name of ["103_19", "blue", "rose", "011_27", "144_6", "136_26"]) {
  assert.ok(
    scene.images.some((i) => i.name === name && i.bufferView != null),
    name,
  );
}
for (const mesh of scene.meshes) {
  for (const p of mesh.primitives) {
    if (scene.materials[p.material]?.pbrMetallicRoughness?.baseColorTexture)
      assert.ok(p.attributes.TEXCOORD_0 != null, mesh.name);
  }
}
// A sprite over a separate box looked fine head-on, but broke when orbiting.
// Require the actual shared mesh to have depth, textured surfaces and no cutout.
for (const [kind, total] of [
  ["monitor", 25],
  ["dorm_bed", 14],
  ["nightstand", 14],
  ["seat", 14],
  ["banquet", 18],
  ["china", 18],
  ["opaline", 8],
  ["washer", 4],
  ["pendant", 14],
]) {
  const objects = scene.nodes.filter(
    (n) => n.extras?.fixture === "Solid_" + kind && n.extras.enamel,
  );
  assert.equal(objects.length, total, kind);
  const shared = objects.filter((n) => !n.extras.readingRoom);
  assert.equal(
    new Set(shared.map((n) => n.mesh)).size,
    shared.length ? 1 : 0,
    kind,
  );
  assert.ok(
    objects
      .filter((n) => n.extras.readingRoom)
      .every((n) => n.mesh !== shared[0]?.mesh && n.extras.surfaceSheet),
    kind,
  );
  const p = scene.meshes[objects[0].mesh].primitives[0];
  const bounds = scene.accessors[p.attributes.POSITION];
  assert.ok(
    bounds.max.every((value, i) => value - bounds.min[i] > 0.1),
    kind,
  );
  assert.ok(
    p.attributes.TEXCOORD_0 != null && p.attributes.COLOR_0 != null,
    kind,
  );
}
for (const image of ["103_25", "103_27", "103_4", "135_1"]) {
  assert.ok(!scene.images.some((i) => i.name === image), image);
}
const clocks = scene.nodes.filter((n) => n.extras?.fixture === "Solid_clock");
assert.ok(!clocks.some((n) => n.name.startsWith("Galeria")));
assert.equal(
  clocks.filter((n) => n.extras.enamel && n.extras.readingRoom).length,
  14,
);
assert.ok(!clocks.some((n) => n.name.startsWith("Refeitorio")));
assert.ok(
  !scene.nodes.some((n) => /Solid_(crest|chime|mural)/.test(n.extras?.fixture)),
);
assert.deepEqual(
  scene.nodes
    .filter((n) => n.extras?.bellRoom)
    .map((n) => n.extras.bellRoom)
    .sort((a, b) => a - b),
  Array.from({ length: 14 }, (_, i) => i + 1),
);
assert.equal(
  scene.nodes.filter((n) => n.extras?.fixture === "Solid_service").length,
  15,
);
// Hallway accents are linked fixtures with their own depth and UVs.
for (const [key, min] of [
  ["slatted_bench", 6],
  ["divan", 2],
  ["arcade", 2],
  ["carom", 1],
  ["low_table", 1],
  ["toilet", 6],
  ["basin", 4],
  ["shower_set", 6],
  ["drain", 8],
  ["lockers_True", 2],
  ["lockers_False", 2],
  ["pier", 40],
  ["lightbox", 30],
  ["casing", 14],
  ["directory", 35],
  ["surround_36_True", 14],
]) {
  const copies = scene.nodes.filter(
    (n) => n.extras?.fixture === "Solid_" + key,
  );
  assert.ok(copies.length >= min, key);
  assert.equal(new Set(copies.map((n) => n.mesh)).size, 1, key);
  assert.ok(
    copies.every((n) => n.extras.surfaceSheet),
    key,
  );
  if (key === "lightbox") assert.ok(copies.every((n) => n.extras.roomCeiling));
  if (key === "pier") assert.ok(copies.every((n) => n.extras.lantern));
}
assert.ok(
  scene.nodes.find((n) => n.name === "GaleriaCobertura")?.extras.roomCeiling,
);
// Check the light field layout consumed by the shader and the door exports.
const light = readFileSync("assets/school/1F-light.png");
assert.deepEqual(
  [light.readUInt32BE(16), light.readUInt32BE(20)],
  [1792, 2048],
);
// The shader addresses 16 altitude slices in a 4 x 4 grid.
const volume = readFileSync("assets/school/1F-volume.png");
assert.deepEqual(
  [volume.readUInt32BE(16), volume.readUInt32BE(20)],
  [448 * 4, 256 * 4],
);
assert.equal(volume[25], 2, "volume must have three independent RGB channels");
const panels = scene.nodes.filter((n) => n.name.startsWith("Door_"));
const openings = new Set(panels.map((n) => n.name.split("_")[1]));
assert.equal(openings.size, 47);
for (const id of openings) {
  const leaves = panels.filter((n) => n.name.split("_")[1] === id);
  const [a, b] = leaves.map((n) => n.extras);
  assert.equal(leaves.length, a.split ? 2 : 1);
  for (const panel of leaves) {
    assert.ok([-1, 1].includes(panel.extras.swing));
    assert.ok(
      Math.hypot(
        panel.translation[0] - a.centerX,
        panel.translation[2] - a.centerZ,
      ) > 0.5,
    );
  }
  if (b) {
    assert.equal(a.swing, -b.swing);
    assert.equal(a.centerX, b.centerX);
    assert.equal(a.centerZ, b.centerZ);
    assert.notDeepEqual(leaves[0].translation, leaves[1].translation);
  }

  if ([14, 32, 33, 34, 17, 18, 19, 21, 22, 23, 24, 29, 30, 31].includes(+id) || +id >= 35) {
    assert.ok(leaves.every(n => n.extras.surfaceSheet), id);
  }
  if (Number(id) < 14) {
    const leaf = leaves[0];
    const fittings = leaf.children.map((i) => scene.nodes[i]);
    assert.deepEqual(
      fittings.map((n) => n.name),
      ["Handle_" + id],
    );
    const primitive = scene.meshes[leaf.mesh].primitives[0];
    // The old silver lever and its shadow are baked into the right half
    // of the wood atlas. The new raised panels must sample clean grain.
    const uv = scene.accessors[primitive.attributes.TEXCOORD_0];
    const buf = scene.bufferViews[uv.bufferView];
    const start =
      28 + glb.readUInt32LE(12) + (buf.byteOffset || 0) + (uv.byteOffset || 0);
    for (let i = 0; i < uv.count; i++) {
      const p = start + i * (buf.byteStride || 8);
      const u = glb.readFloatLE(p),
        v = glb.readFloatLE(p + 4);
      assert.ok(u < 0.46 || v < 0.45 || v > 0.72, leaf.name);
    }
  }

  // Exercise real exported pivots on a translated and rotated table.
  const group = new T.Group();
  group.position.set(7, 0, -4);
  group.rotation.y = 0.7;
  const objects = leaves.map((n) => {
    const o = new T.Mesh();
    o.position.fromArray(n.translation);
    o.userData = n.extras;
    o.name = n.name;
    group.add(o);
    return o;
  });
  group.updateMatrixWorld();
  const pivots = objects.map((o) => o.getWorldPosition(new T.Vector3()));
  const center = new T.Vector3(a.centerX, 0, a.centerZ).applyMatrix4(
    group.matrixWorld,
  );
  const draw = hingedDoors(group);
  draw(null, [], 0, false);
  draw(center, [center], 40, false);
  assert.ok(objects.every((o) => o.rotation.y === 0));
  const open = { ["door" + id]: true };
  draw(center.clone().addScalar(1), [], 70, false, open);
  assert.ok(
    objects.every(
      (o) => Math.abs(o.rotation.y) > 0 && Math.abs(o.rotation.y) < Math.PI / 2,
    ),
  );
  for (let t = 100; t <= 700; t += 50) draw(center, [], t, false, open);
  draw(null, [], 800, false, open);
  for (const [index, leaf] of objects.entries()) {
    assert.equal(leaf.rotation.y, (leaf.userData.swing * Math.PI) / 2);
    assert.ok(
      leaf.getWorldPosition(new T.Vector3()).distanceTo(pivots[index]) < 1e-6,
    );
    assert.deepEqual(leaf.scale.toArray(), [1, 1, 1]);
  }
  for (let t = 900; t <= 1800; t += 50) draw(null, [], t, false);
  assert.ok(objects.every((o) => o.rotation.y === 0));
  draw(null, [center], 1850, true, open);
  assert.ok(objects.every((o) => Math.abs(o.rotation.y) === Math.PI / 2));
}
const levers = scene.nodes.filter((n) =>
  /^Handle_0[0-9]$|^Handle_1[0-3]$/.test(n.name),
);
assert.equal(levers.length, 14);
assert.equal(new Set(levers.map((n) => n.mesh)).size, 1);
// Linked copies must retain a full set of furnishings and room-local lighting.
const dorms = scene.nodes.filter((n) => n.extras?.readingRoom);
const pilot = dorms.filter((n) => n.name.startsWith("Quarto_03"));
assert.ok(pilot.length > 0);
assert.equal(dorms.length, pilot.length * 14);
for (let i = 1; i <= 14; i++) {
  const name = "Quarto_" + String(i).padStart(2, "0");
  const members = dorms.filter((n) => n.name.startsWith(name));
  assert.deepEqual(
    members.map((n) => n.name.slice(name.length)).sort(),
    pilot.map((n) => n.name.slice(name.length)).sort(),
  );
  const wall = members.find((n) => n.name === name + "__blue");
  const material =
    scene.materials[scene.meshes[wall.mesh].primitives[0].material];
  assert.equal(
    scene.images[
      scene.textures[material.pbrMetallicRoughness.baseColorTexture.index]
        .source
    ].name,
    i <= 7 ? "blue" : "rose",
  );
  assert.ok(
    members.every(
      (n) =>
        Math.abs(
          (n.extras.roomAngle || 0) -
            (i <= 4
              ? 0
              : i <= 7
                ? -Math.PI / 2
                : i <= 10
                  ? Math.PI / 2
                  : Math.PI),
        ) < 0.0001,
    ),
  );
}
for (const fixture of [
  "writing_desk",
  "wardrobe",
  "lounge",
  "seat",
  "vessel",
  "tea_table",
  "planter",
  "pendant",
]) {
  const models = scene.nodes.filter(
    (n) => n.extras?.fixture === "Solid_" + fixture && n.extras.enamel &&
      !(fixture === "planter" && n.name.startsWith("Atrio_")),
  );
  assert.equal(models.length, 14, fixture);
  assert.ok(models.every((n) => dorms.includes(n)));
  assert.ok(new Set(models.map((n) => n.mesh)).size <= 2);
}
for (const n of dorms) {
  for (const p of scene.meshes[n.mesh].primitives) {
    assert.ok(
      scene.materials[p.material].pbrMetallicRoughness?.baseColorTexture &&
        p.attributes.TEXCOORD_0 != null,
      "Missing finish on " + n.name,
    );
  }
}
assert.equal(scene.nodes.filter(n=>n.extras?.fixture==="Solid_planter" && n.name.startsWith("Atrio_")).length,2);
assert.equal(scene.nodes.filter(n=>n.extras?.fixture?.startsWith("Solid_billiard_")).length,11);
const cabinet = pilot.find((n) => n.extras.fixture === "Solid_wardrobe");
const ext =
  scene.accessors[scene.meshes[cabinet.mesh].primitives[0].attributes.POSITION];
const [cabWidth, cabHeight, cabDepth] = ext.max.map((x, i) => x - ext.min[i]);
assert.ok(
  cabWidth > 1.5 &&
    cabDepth > 0.85 &&
    cabWidth / cabDepth > 1.55 &&
    cabHeight > 2.3,
  "Wardrobe proportions " + [cabWidth, cabHeight, cabDepth],
);
const dormTex = scene.images.find((i) => i.name === "103_8");
const bin = 20 + glb.readUInt32LE(12) + 8;
// Check the actual crown geometry in the GLB. A gold strip drawn over an
// identically placed dark face disappears as the camera moves by millimetres.
const trimNode = scene.nodes.find((n) => n.name === "Quarto_03");
const trimPrimitive = scene.meshes[trimNode.mesh].primitives[0];
function elements(id, type) {
  const acc = scene.accessors[id];
  const view = scene.bufferViews[acc.bufferView];
  const start = bin + (view.byteOffset || 0) + (acc.byteOffset || 0);
  return new type(
    glb.buffer,
    glb.byteOffset + start,
    acc.count * (acc.type === "VEC3" ? 3 : acc.type === "VEC2" ? 2 : 1),
  );
}
const trim = new T.BufferGeometry();
trim.setAttribute(
  "position",
  new T.BufferAttribute(
    elements(trimPrimitive.attributes.POSITION, Float32Array),
    3,
  ),
);
const indexType =
  scene.accessors[trimPrimitive.indices].componentType === 5123
    ? Uint16Array
    : Uint32Array;
trim.setIndex(
  new T.BufferAttribute(elements(trimPrimitive.indices, indexType), 1),
);
const wallMesh = new T.Mesh(
  trim,
  new T.MeshBasicMaterial({ side: T.DoubleSide }),
);
const [cx, cz] = trimNode.extras.readingRoom;
for (const [dx, dz] of [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
]) {
  for (const offset of [-45.1, -11.6, 39.8]) {
    if (dz === 1 && Math.abs(offset) < 21) continue; // doorway
    const origin = new T.Vector3(
      cx + dz * offset * 0.04,
      77.31 * 0.04,
      cz + dx * offset * 0.04,
    );
    const ray = new T.Raycaster(origin, new T.Vector3(dx, 0, dz));
    const hits = ray.intersectObject(wallMesh, false);
    assert.ok(hits.length > 0, "Missing crown");
    // The inside surface must be in front of the gallery's shared trim.
    assert.ok(hits[0].distance < (60 - 1.365) * 0.04, "Gallery covers crown");
    assert.ok(
      hits.length < 2 || hits[1].distance - hits[0].distance > 0.0005,
      "Overlapping crown faces at " + [dx, dz, offset],
    );
  }
}
// Aim at the inlay from both sides of the dining room. Sample across
// both window headers and the wall runs, away from joints and doorways.
function exportedMesh(node) {
  const p = scene.meshes[node.mesh].primitives[0];
  const geo = new T.BufferGeometry();
  geo.setAttribute(
    "position",
    new T.BufferAttribute(elements(p.attributes.POSITION, Float32Array), 3),
  );
  geo.setIndex(
    new T.BufferAttribute(
      elements(
        p.indices,
        scene.accessors[p.indices].componentType === 5123
          ? Uint16Array
          : Uint32Array,
      ),
      1,
    ),
  );
  const mesh = new T.Mesh(geo, wallMesh.material);
  if (node.translation) mesh.position.fromArray(node.translation);
  if (node.rotation) mesh.quaternion.fromArray(node.rotation);
  if (node.scale) mesh.scale.fromArray(node.scale);
  mesh.updateMatrixWorld();
  return mesh;
}
// Each side must show its own finish above the door, including adjoining rooms.
const interiors = [
  ...Array.from(
    { length: 14 },
    (_, i) => "Quarto_" + String(i + 1).padStart(2, "0"),
  ),
  "Elevador",
  "Enfermaria",
  "Enfermaria",
  "Deposito",
  "WC0",
  "WC1",
  "Lavanderia",
  "Vest_M",
  "Vest_F",
  "Vest_M",
  "Vest_F",
  "Refeitorio",
  "Cozinha",
  "Cozinha",
  "Despensa",
  "Convivencia",
  "Convivencia",
  "Convivencia",
  "Escada",
  "Limpeza",
  "Saida",
];
const adjoining = { 23: "Banho", 24: "Banho", 26: "Refeitorio", 28: "Cozinha" };
const partitions = scene.nodes
  .filter(
    (n) =>
      n.mesh != null &&
      (/__(blue|001_29|001_31|001_28|135_30|136_26|016_5|011_27|144_6|103_19|139_20|201_4|141_19)$/.test(
        n.name,
      ) ||
        interiors.includes(n.name) ||
        ["Banho", "Portais", "Galeria"].includes(n.name)),
  )
  .map((n) => {
    const obj = exportedMesh(n);
    obj.name = n.name;
    const uv = scene.meshes[n.mesh].primitives[0].attributes.TEXCOORD_0;
    if (uv != null)
      obj.geometry.setAttribute(
        "uv",
        new T.BufferAttribute(elements(uv, Float32Array), 2),
      );
    return obj;
  });
for (const id of openings) {
  if (Number(id) >= 35) continue; // freestanding stalls have no header
  const door = panels.find((n) => n.name.split("_")[1] === id).extras;
  const [[x0, z0], [x1, z1]] = door.doorEnds;
  const tangent = new T.Vector3(x1 - x0, 0, z1 - z0).normalize();
  for (const sign of [-1, 1]) {
    const room = sign === -1 ? interiors[+id] : adjoining[+id] || "Galeria";
    const outward = new T.Vector3(-tangent.z * sign, 0, tangent.x * sign);
    // Compare both edges of the wall opening just above the jamb.
    if (room !== "Galeria" && !room.startsWith("Quarto_")) {
      const half = (Math.hypot(x1 - x0, z1 - z0) * 68.32) / 2;
      for (const side of [-1, 1]) {
        const samples = [-0.004, 0.004].map((delta) => {
          const eye = new T.Vector3(door.centerX, 2.76, door.centerZ)
            .addScaledVector(outward, 0.68)
            .addScaledVector(tangent, side * (half + delta));
          const ray = new T.Raycaster(eye, outward.clone().negate(), 0, 0.69);
          return ray.intersectObjects(partitions, false)[0]?.uv;
        });
        assert.ok(
          samples[0] && samples[1] && samples[0].distanceTo(samples[1]) < 0.01,
          "Wallpaper seam at " + room + " " + id + " " + side,
        );
      }
    }
    for (const h of [63, 70])
      for (const offset of [-0.29, 0.04, 0.29]) {
        const eye = new T.Vector3(door.centerX, h * 0.04, door.centerZ)
          .addScaledVector(outward, 0.68)
          .addScaledVector(tangent, offset);
        const ray = new T.Raycaster(eye, outward.clone().negate(), 0, 0.69);
        const [hit] = ray.intersectObjects(partitions, false);
        assert.ok(
          hit?.object.name.startsWith(room + "__"),
          "Door " +
            id +
            " expected " +
            room +
            " saw " +
            hit?.object.name +
            " at " +
            [offset, h],
        );
      }
  }
}
// Do not repeat the dark outer frame of the original dining panel.
const panelNode = scene.nodes.find((n) => n.name === "Refeitorio__135_30");
const uvIndex =
  scene.meshes[panelNode.mesh].primitives[0].attributes.TEXCOORD_0;
const panelUV = elements(uvIndex, Float32Array);
assert.ok(
  panelUV.every((s, i) => i % 2 === 1 || (s > 0.03 && s < 0.97)),
  "Dining plaster includes the vertical frame",
);
// At seated eye height even the end chairs should face the front of the CRT
// with an unobstructed view across the other tables.
assert.ok(glb.length < 25 * 1024 * 1024, "Floor exceeds Pages asset limit");
for (const side of ["L", "R"]) {
  const door = scene.nodes.find((o) => o.name === "Door_20_" + side);
  assert.ok(door.extras.surfaceSheet);
  assert.ok(door.children.some((id) => scene.nodes[id].name === "Handle_20_" + side));
  const mesh = exportedMesh(door);
  const point = new T.Box3().setFromObject(mesh).getCenter(new T.Vector3());
  const normal = new T.Vector3(1, 0, 1).normalize();
  const ray = new T.Raycaster(point.sub(normal), normal);
  ray.ray.origin.y = 40.8 * 0.04;
  assert.equal(ray.intersectObject(mesh).length, 0, door.name);
  ray.ray.origin.y = 29 * 0.04;
  assert.ok(ray.intersectObject(mesh).length, door.name);
}
// Check visible clearances as well as the navigation barriers.
const laundryBounds = (name) => {
  const node = scene.nodes.find((o) => o.name === "Lavanderia_" + name);
  assert.ok(node?.extras?.surfaceSheet, name);
  return new T.Box3().setFromObject(exportedMesh(node));
};
assert.ok(laundryBounds("wash").min.z - laundryBounds("washer").max.z > 0.8);
assert.ok(laundryBounds("drying").min.y - laundryBounds("dresser").max.y > 0.4);
// The navigation ring clears a standing player, and the exit has a real grille.
for (const [part, count] of Object.entries({
  Atrio_marquee:8, Atrio_crown:1, Atrio_camera:4, Atrio_monitor:2,
  Saida_vault:1, Saida_camera:1, Saida_monitor:1, Saida_keypad:2,
})) {
  const pieces=scene.nodes.filter(n=>n.name.split(".")[0]===part);
  assert.equal(pieces.length,count,part);
  if (part==="Atrio_marquee" || part==="Atrio_crown") {
    for(const n of pieces) {
      assert.ok(n.extras.roomCeiling && n.extras.surfaceSheet,part);
      assert.ok(new T.Box3().setFromObject(exportedMesh(n)).min.y>2.36,part);
    }
  }
}
const outerDoor = scene.nodes.find(n=>n.name==="Door_34");
assert.ok(outerDoor.children.some(i=>scene.nodes[i].name==="Handle_34"));
const leaf34=exportedMesh(outerDoor);
const windowRay=new T.Raycaster(new T.Vector3(outerDoor.extras.centerX+.09,
  45.75*.04,outerDoor.extras.centerZ-1),new T.Vector3(0,0,1));
assert.equal(windowRay.intersectObject(leaf34).length,0);
windowRay.ray.origin.x-=.09;
assert.ok(windowRay.intersectObject(leaf34).length);
// Utility and lift: verify the actual GLB placements and handle parents.
for(const [name, count] of Object.entries({
  brush:5, spray:9, bucket:8, soap:6, rack:2, wash:1, drain:1,
  tasklight:4, trolley:1, caution:1, camera:1, monitor:1,
})) {
  const items = scene.nodes.filter(n => n.name.split(".")[0] === "Limpeza_"+name);
  assert.equal(items.length,count,name);
  if (!["monitor","camera"].includes(name)) {
    assert.ok(items.every(n=>n.extras.surfaceSheet),name);
    continue;
  }
  for (const [room,x,y] of [["Elevador",915,239],["Limpeza",1477,772]]) {
    const node=scene.nodes.find(n=>n.name===room+"_"+name);
    const mesh=exportedMesh(node);
    const front=new T.Vector3(0,0,1).applyQuaternion(mesh.quaternion);
    const aim=new T.Vector3((x-909)*.04,0,(y-630.5)*.04).sub(mesh.position).setY(0).normalize();
    assert.ok(front.dot(aim)>.98,node.name);
  }
}
for (const id of ["14_L","14_R","33"]) {
  const node=scene.nodes.find(n=>n.name==="Door_"+id);
  assert.ok(node.children.some(i=>scene.nodes[i].name==="Handle_"+id));
}
// Storage: shared equipment meshes, camera coverage and a real vented door.
const depot = scene.nodes.filter(n => n.name.startsWith("Deposito_"));
for (const [name,count] of Object.entries({
  bay:3, blazer:3, weights:1, basketball:7, mat_roll:6, parcel:11,
  waste:2, tasklight:3, camera:1, monitor:1,
})) {
  const copies = depot.filter(n => n.name.split(".")[0] === "Deposito_"+name);
  assert.equal(copies.length,count,name);
  if (!["camera","monitor"].includes(name)) {
    assert.ok(copies.every(n => n.extras.surfaceSheet),name);
    continue;
  }
  const mesh=exportedMesh(copies[0]);
  const forward=new T.Vector3(0,0,1).applyQuaternion(mesh.quaternion);
  const center=new T.Vector3((642-909)*.04,0,(438-630.5)*.04);
  assert.ok(center.sub(mesh.position).setY(0).normalize().dot(forward)>.98,name);
}
const storageDoor=scene.nodes.find(n => n.name==="Door_17");
assert.ok(storageDoor.children.some(i => scene.nodes[i].name==="Handle_17"));
const storageLeaf=exportedMesh(storageDoor);
for(let i=0;i<5;i++) {
  const vent=new T.Raycaster(new T.Vector3(storageDoor.extras.centerX,
    (39.7+i*2.35)*.04,storageDoor.extras.centerZ-1),new T.Vector3(0,0,1));
  assert.equal(vent.intersectObject(storageLeaf).length,0);
  vent.ray.origin.y-=.04;
  assert.ok(vent.intersectObject(storageLeaf).length);
}
// The old bath window must be a continuous wall, including above eye level.
const bathWall = exportedMesh(scene.nodes.find(n => n.name === "Banho"));
for (const x of [260, 291, 325, 362, 390]) {
  for (const h of [26, 41, 68]) {
    const ray = new T.Raycaster(
      new T.Vector3((x-909)*.04, h*.04, (1094-630.5)*.04),
      new T.Vector3(0,0,1), 0, .34,
    );
    assert.ok(ray.intersectObject(bathWall).length, "Gap in bath wall at " + x);
  }
}
for (const id of ["29", "30", "31"]) {
  const leaf = scene.nodes.find(n => n.name === "Door_" + id);
  assert.ok(leaf.children.some(i => scene.nodes[i].name === "Handle_" + id));
  const mesh = exportedMesh(leaf);
  const normal = id === "31" ? new T.Vector3(1,0,0) : new T.Vector3(0,0,1);
  const center = new T.Vector3(leaf.extras.centerX, 43.5*.04, leaf.extras.centerZ);
  const ray = new T.Raycaster(center.sub(normal), normal);
  assert.equal(ray.intersectObject(mesh).length, 0, leaf.name);
  ray.ray.origin.y -= .4;
  assert.ok(ray.intersectObject(mesh).length, leaf.name);
}
for (const name of ["monitor", "camera"]) {
  const node = scene.nodes.find(n => n.name === "Convivencia_" + name);
  const forward = new T.Vector3(0,0,1).applyQuaternion(exportedMesh(node).quaternion);
  const toward = new T.Vector3((1320-909)*.04,0,(504-630.5)*.04)
    .sub(new T.Vector3(...node.translation)).setY(0).normalize();
  assert.ok(forward.dot(toward) > .98, name);
}
// Both kitchen entrances must have real, unobstructed portholes.
for (const id of ["26", "27"]) {
  for (const side of ["L", "R"]) {
    const leaf = scene.nodes.find((n) => n.name === "Door_" + id + "_" + side);
    assert.ok(leaf.extras.surfaceSheet);
    assert.ok(leaf.children.some((i) => scene.nodes[i].name === "Handle_" + id + "_" + side));
    const mesh = exportedMesh(leaf);
    const center = new T.Box3().setFromObject(mesh).getCenter(new T.Vector3());
    const normal = id === "26" ? new T.Vector3(1,0,0) : new T.Vector3(0,0,1);
    const ray = new T.Raycaster(center.clone().sub(normal), normal);
    ray.ray.origin.y = 41.95 * 0.04;
    assert.equal(ray.intersectObject(mesh).length, 0, leaf.name);
    ray.ray.origin.y += 0.21;
    assert.ok(ray.intersectObject(mesh).length, leaf.name);
  }
}
// Check actual exported envelopes, including handles and the extractor lip.
const kitchenBounds = (fixture) => {
  const node = scene.nodes.find((n) => n.name === "Cozinha_" + fixture);
  assert.ok(node?.extras?.surfaceSheet, fixture);
  return new T.Box3().setFromObject(exportedMesh(node));
};
const island = kitchenBounds("range_island");
const hood = kitchenBounds("hood");
assert.ok(kitchenBounds("dresser").max.x < kitchenBounds("cold_store").min.x);
assert.ok(hood.min.y - island.max.y > 1.2);
assert.ok(hood.min.y > kitchenBounds("stockpot").max.y);
assert.ok(kitchenBounds("wash").max.z + 2 < island.min.z);
const marker = scene.nodes.find((n) => n.extras?.directory === 28);
const plate = new T.Box3().setFromObject(exportedMesh(marker));
assert.ok(plate.min.z > kitchenBounds("cold_store").max.z);
assert.ok(plate.min.z > (272 - 630.5) * 0.04, "Sign must clear the pantry jamb");
assert.equal(scene.nodes.filter((n) => n.name.startsWith("Despensa_rack")).length, 5);
// The security camera and screen should face into the laundry from opposite sides.
const laundryCenter = new T.Vector3((621 - 909) * .04, 0, (620 - 630.5) * .04);
for (const [name, side] of [["camera", -1], ["monitor", 1]]) {
  const fixture = exportedMesh(scene.nodes.find((n) => n.name === "Lavanderia_" + name));
  const forward = new T.Vector3(0, 0, 1).applyQuaternion(fixture.quaternion);
  const target = laundryCenter.clone().sub(fixture.position);
  target.y = 0;
  assert.ok(target.x * side < -2.5, name + " corner");
  assert.ok(forward.dot(target.normalize()) > 0.99, name + " heading");
  assert.ok(new T.Box3().setFromObject(fixture).min.y > 1.76);
}
const clinic = scene.nodes.filter((n) => n.name.startsWith("Enfermaria_"));
for (const [kind, count] of Object.entries({
  cot: 3, quilt: 3, privacy: 3, stand: 3, cabinet: 2, camera: 1, monitor: 1,
})) {
  const items = clinic.filter((n) => n.extras?.fixture === "Solid_" + kind);
  assert.equal(items.length, count, kind);
  assert.equal(new Set(items.map((n) => n.mesh)).size, 1);
}
// Every package must sit on a shelf, between the stiles, with clear headroom.
const supplies = clinic.filter(n => /^Solid_(vial_|dressing_pack_|gauze|supply_bin)/.test(n.extras?.fixture));
assert.equal(supplies.length, 32);
const stocked = [];
for (const item of supplies) {
  const box = new T.Box3().setFromObject(exportedMesh(item));
  const center = box.getCenter(new T.Vector3());
  const x = center.x / .04 + 909 < 444 ? 419 : 469;
  const z = [20.92, 31.5, 41.5].find(level => Math.abs(box.min.y / .04 - level) < .025);
  assert.ok(z && box.max.y / .04 < z + 8.75, item.name);
  assert.ok(box.min.x/.04+909 > x-21 && box.max.x/.04+909 < x+21, item.name);
  assert.ok(box.min.z/.04+630.5 > 550 && box.max.z/.04+630.5 < 567, item.name);
  assert.ok(stocked.every(b => !box.intersectsBox(b)), item.name);
  stocked.push(box);
}
for (const id of ["15", "16"]) {
  const leaf = scene.nodes.find((n) => n.name === "Door_" + id);
  assert.ok(leaf.extras.surfaceSheet);
  assert.ok(leaf.children.some((j) => scene.nodes[j].name === "Handle_" + id));
  const mesh = exportedMesh(leaf);
  const center = new T.Box3().setFromObject(mesh).getCenter(new T.Vector3());
  const normal = id === "15" ? new T.Vector3(0,0,1) : new T.Vector3(1,0,0);
  const ray = new T.Raycaster(center.sub(normal), normal);
  ray.ray.origin.y = 43 * 0.04;
  assert.equal(ray.intersectObject(mesh).length, 0, leaf.name);
  ray.ray.origin.y = 29 * 0.04;
  assert.ok(ray.intersectObject(mesh).length, leaf.name);
}
// A patient looking out from any pillow should see the suspended TV.
const wardTV = exportedMesh(clinic.find((n) => n.name === "Enfermaria_monitor"));
const tvCenter = wardTV.localToWorld(new T.Vector3(0, .4, .2672));
const wardObjects = clinic.filter((n) => n.name !== "Enfermaria_monitor").map(exportedMesh);
for (const x of [295, 355, 415]) {
  const eye = new T.Vector3((x - 909) * .04, .96, (403 - 630.5) * .04);
  const aim = tvCenter.clone().sub(eye);
  const distance = aim.length();
  const ray = new T.Raycaster(eye, aim.normalize(), 0, distance - .02);
  const hit = ray.intersectObjects(wardObjects, false)[0];
  assert.ok(!hit, "TV obstructed from cot " + x);
}
const diningNodes = scene.nodes.filter((n) => n.name.startsWith("Refeitorio"));
const tv = exportedMesh(
  diningNodes.find((n) => n.name === "Refeitorio_monitor"),
);
const screen = tv.localToWorld(new T.Vector3(0, 0.4, 0.2672));
const normal = new T.Vector3(0, 0, 1).applyQuaternion(tv.quaternion);
const obstacles = diningNodes
  .filter((n) => n.name !== "Refeitorio_monitor")
  .map(exportedMesh);
for (const chair of diningNodes.filter(
  (n) => n.extras?.fixture === "Solid_banquet",
)) {
  const eye = new T.Vector3(...chair.translation);
  eye.y = 1.42;
  const line = screen.clone().sub(eye);
  const ray = new T.Raycaster(eye, line.clone().normalize(), 0, line.length());
  assert.ok(
    ray.ray.direction.dot(normal) < -Math.cos(Math.PI / 4),
    chair.name + " sees TV edge",
  );
  for (const x of [-0.36, 0.36])
    for (const y of [0.18, 0.62]) {
      const corner = tv.localToWorld(new T.Vector3(x, y, 0.2672)).sub(eye);
      const sight = new T.Raycaster(
        eye,
        corner.clone().normalize(),
        0,
        corner.length(),
      );
      assert.equal(
        sight.intersectObjects(obstacles, false).length,
        0,
        chair.name + " corner blocked",
      );
    }
  assert.equal(
    ray.intersectObjects(obstacles, false).length,
    0,
    chair.name + " has blocked sightline",
  );
}
const diningWalls = ["Refeitorio", "Portais", "Galeria"].map((name) =>
  exportedMesh(scene.nodes.find((n) => n.name === name)),
);
for (const [x, y, dx, dy] of [
  [1141, 190, 0, -1],
  [1207, 190, 0, -1],
  [1312, 190, 0, -1],
  [1360, 190, 0, -1],
  [1110, 225, -1, 0],
  [1110, 255, -1, 0],
  [1110, 288, -1, 0],
  [1110, 321, -1, 0],
  [1346, 186, 1, 0],
  [1346, 320, 1, 0],
  [1132, 317, 0, 1],
  [1313, 317, 0, 1],
]) {
  for (const slope of [-0.19, 0, 0.17]) {
    const ray = new T.Raycaster(
      new T.Vector3((x - 909) * 0.04, 77.31 * 0.04, (y - 630.5) * 0.04),
      new T.Vector3(dx + slope * dy, 0, dy - slope * dx).normalize(),
    );
    const hits = ray.intersectObjects(diningWalls, false);
    assert.ok(hits.length && hits[0].distance < 1.4, "Missing dining trim");
    assert.ok(
      hits.length < 2 || hits[1].distance - hits[0].distance > 0.0005,
      "Coplanar trim at " + [x, y, slope],
    );
  }
}
// Both kitchen halves must clear the mullions and taps, then overlap at the seam.
const kitchenCurtains = scene.nodes.filter((o) =>
  /^Solid_drape_-?1_120$/.test(o.extras?.fixture),
);
assert.equal(kitchenCurtains.length, 2);
for (const node of kitchenCurtains) {
  const cloth = exportedMesh(node);
  assert.ok(Math.abs(cloth.scale.x - 0.18) < 0.001);
  cloth.scale.x = 1;
  const b = new T.Box3().setFromObject(cloth);
  assert.ok(b.min.z > (161.5 - 630.5) * 0.04);
  assert.ok(b.max.z < (165 - 630.5) * 0.04);
  assert.ok(b.min.y > 21.5 * 0.04 && b.min.y < 22 * 0.04);
  const seam = (1490 - 909) * 0.04;
  assert.ok(b.min.x < seam && b.max.x > seam);
}
// Both moving curtains stay behind the stationary swag at any extension.
const pelmets = scene.nodes.filter((n) =>
  n.extras?.fixture?.startsWith("Solid_valance_"),
);
assert.equal(pelmets.length, 2);
for (const n of pelmets) {
  const w = Number(n.extras.fixture.split("_").pop());
  const headers = exportedMesh(n).geometry.getAttribute("position");
  const halves = scene.nodes.filter(
    (o) =>
      o.extras?.fixture?.startsWith("Solid_drape_") &&
      o.extras.fixture.endsWith("_" + w),
  );
  assert.equal(halves.length, 2);
  for (const half of halves) {
    const cloth = exportedMesh(half).geometry;
    cloth.computeBoundingBox();
    assert.ok(cloth.boundingBox.max.y < 72 * 0.04);
    const front = 5 * 0.04 + cloth.boundingBox.max.z;
    for (let i = 0; i < headers.count; i++) {
      if (headers.getY(i) < 72 * 0.04 && Math.abs(headers.getX(i)) < w * 0.02)
        assert.ok(headers.getZ(i) > front + 0.002, "Valance clips curtain");
    }
  }
}
const png = bin + scene.bufferViews[dormTex.bufferView].byteOffset;
assert.deepEqual(
  [glb.readUInt32BE(png + 16), glb.readUInt32BE(png + 20)],
  [144, 251],
);
const lines = m.barriers.map((l) =>
  l.map(([x, y]) => [x * 1708 + 909, y * 1708 + 630.5]),
);
// The centre of each arch end must sit on an actual gallery wall corner.
// Check transformed GLB coordinates against the independent collision plan.
const arches = scene.nodes.filter((n) =>
  n.extras?.fixture?.startsWith("Solid_arch"),
);
assert.equal(arches.length, 5);
for (const arch of arches) {
  const bounds =
    scene.accessors[scene.meshes[arch.mesh].primitives[0].attributes.POSITION];
  for (const x of [bounds.min[0], bounds.max[0]]) {
    const p = new T.Vector3(x, 0, 0)
      .applyQuaternion(
        new T.Quaternion().fromArray(arch.rotation ?? [0, 0, 0, 1]),
      )
      .add(new T.Vector3().fromArray(arch.translation));
    const distance = Math.min(
      ...lines
        .flat()
        .map(([u, v]) => Math.hypot(p.x * 25 + 909 - u, p.z * 25 + 630.5 - v)),
    );
    assert.ok(
      distance < 1.1,
      "Arch end off corner: " + arch.name + " " + distance,
    );
  }
}
const gap = 3,
  width = 600,
  height = 400;
const grid = new Uint8Array(width * height);
for (const line of lines) {
  const [[a, b], [c, d]] = line;
  for (
    let x = Math.floor(Math.min(a, c) / gap) - 3;
    x < Math.max(a, c) / gap + 3;
    x++
  )
    for (
      let y = Math.floor(Math.min(b, d) / gap) - 3;
      y < Math.max(b, d) / gap + 3;
      y++
    )
      if (distanceToLine(x * gap, y * gap, line) < 5) grid[y * width + x] = 1;
}
const index = (x, y) => Math.round(x / gap) + Math.round(y / gap) * width;
const queue = [index(915, 715)];
grid[queue[0]] = 2;
for (let i = 0; i < queue.length; i++)
  for (const j of [1, -1, width, -width]) {
    const n = queue[i] + j;
    if (grid[n] === 0) {
      grid[n] = 2;
      queue.push(n);
    }
  }
// Traversable paths must pass through the former column footprints, not
// simply reach the destination by walking around them.
for (const route of [
  [
    [915, 618],
    [1045, 564],
    [1200, 388],
    [1257, 388],
    [1257, 316],
  ],
  [
    [915, 618],
    [915, 420],
  ],
  [
    [915, 618],
    [1200, 620],
  ],
  [
    [915, 618],
    [915, 865],
  ],
  [
    [915, 618],
    [850, 546],
    [620, 776],
  ],
  [
    [915, 618],
    [850, 429],
    [746, 325],
  ],
  [
    [915, 618],
    [934, 753],
    [1120, 939],
  ],
]) {
  for (let i = 1; i < route.length; i++) {
    const [x, y] = route[i - 1],
      [u, v] = route[i];
    const steps = Math.ceil(Math.hypot(u - x, v - y) / 2);
    for (let j = 0; j <= steps; j++) {
      const a = x + ((u - x) * j) / steps,
        b = y + ((v - y) * j) / steps;
      assert.equal(grid[index(a, b)], 2, "Blocked hall at " + [a, b]);
    }
  }
}
// The 3-unit grid rounds y=568 to 567, just inside the clearance
// radius after JSON quantization. Test the exact approach from the aisle.
for (let y = 568; y <= 573; y++) {
  assert.ok(lines.every((line) => distanceToLine(554, y, line) >= 5));
}
const destinations = [
  [915, 618], [915, 715], [915, 866], [857, 909], [975, 905],
  [1291, 685], [1296, 773], [1296, 842], [1248, 841], [1200, 841], [1200, 754], [1200, 689],
  [915, 243], [915, 197], [915, 278],
  [1485, 801], [1538, 742], [1433, 707], [1509, 707], [1417, 745],
  [1439, 816], [1504, 818], [1471, 844],
  [638, 385], [642, 410], [572, 402], [564, 430], [568, 467], [644, 467], [720, 467], [724, 438],
  [467, 462],
  // Both infirmary thresholds, foot of each bed and approaches to the cabinets.
  [460, 388], [277, 492], [450, 514],
  [295, 455], [355, 455], [415, 455],
  [324, 416], [384, 416], [469, 420], [424, 529], [360, 515],
  ...[285, 323, 361, 417, 455, 493].flatMap(x => [[x, 618], [x, 646]]),
  ...[155, 193, 231, 421, 459, 497].flatMap(x => [[x, 1069], [x, 1031]]),
  [340, 690],
  [465, 690],
  [354, 889],
  [221, 886],
  [315, 1020], [227, 990], [440, 990], [223, 908], [456, 908], [325, 980],
  [630, 557 + 40],
  // Laundry: double doors, all four drums, sink, folding area and linen.
  [625, 635],
  [554, 573],
  [595, 575],
  [636, 574],
  [677, 570],
  [574, 589],
  [576, 642],
  [571, 696],
  [665, 595],
  [628, 429],
  [915, 865],
  [1257, 316],
  // Kitchen spawn, through aisle, stove ends, service side and fridge.
  [1480, 220],
  [1480, 254],
  [1405, 282],
  [1560, 282],
  [1477, 318],
  [1540, 212],
  // Leave the pantry's swing, prep aisle and all rack fronts accessible.
  [1608, 255],
  [1654, 250],
  [1662, 198],
  [1616, 225],
  [1708, 225],
  [1708, 278],
  [1662, 274],
  [1470, 761],
  [1199, 544], [1208, 562], [1442, 448], [1536, 510],
  [1268, 502], [1320, 481], [1320, 528], [1416, 501], [1515, 501], [1166, 554],
  [915, 420],
];
for (let j = 0; j < 4; j++)
  destinations.push([320 + j * 126, 254], [1508 - j * 126, 1010]);
for (let j = 0; j < 3; j++)
  destinations.push([147, 398 + j * 126], [1671, 520 + j * 126]);
destinations.push([226, 326], [1600, 464], [1447, 938], [220, 665]);
const missed = destinations.filter(([x, y]) => grid[index(x, y)] !== 2);
console.log(
  "Reachable",
  destinations.length - missed.length,
  "of",
  destinations.length,
  "outside",
  grid[1],
  "stair divider",
  grid[index(1248, 780)],
);
assert.deepEqual(missed, []);
// Walk to the bedside, wardrobe and desk, but never through the round table.
for (const node of dorms.filter((n) => /^Quarto_\d\d$/.test(n.name))) {
  const [x, y] = node.extras.readingRoom;
  const a = node.extras.roomAngle || 0;
  function sample(u, v) {
    return grid[
      index(
        909 + x * 25 + u * Math.cos(a) - v * Math.sin(a),
        630.5 + y * 25 + v * Math.cos(a) + u * Math.sin(a),
      )
    ];
  }
  for (const [u, v] of [
    [-19, -10],
    [-20, 39],
    [5, -23],
  ])
    assert.equal(sample(u, v), 2, node.name);
  assert.equal(sample(28, 10), 0, node.name);
}
assert.equal(grid[index(915, 942)], 0, "sealed exterior");
assert.equal(grid[1], 0);
assert.equal(grid[index(1248, 780)], 1);
import { stairRise } from "../web/stair-height.js";
for(const [x,y,z] of [[1296,700,0],[1296,760,20.75],[1248,841,41.5],[1200,760,62.25],[1200,690,83],[1200,600,0]]) assert.equal(stairRise(x,y),z);
