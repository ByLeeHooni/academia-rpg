import { Object3D, Vector4 } from "three";
import { classrooms } from "../web/academy-rooms.js";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { travel } from "../js/table-world.js";

const asset = (name) =>
  readFileSync(new URL("../assets/school/2F." + name, import.meta.url));
const { doors, walls } = JSON.parse(asset("json"));
const glb = asset("glb");
const scene = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)));
const names = new Set(scene.nodes.map((n) => n.name));
const point = ([x, y]) => [(x + 1900 - 909) * 4, (y - 630.5) * 4];
const local = (p) => point(p).map((n) => n / (427 * 16));
const board = {
  walls: [],
  pieces: [
    {
      assetId: "school-1F",
      x: 0,
      y: 0,
      rotation: 0,
      size: 427,
      solid: false,
      barriers: [],
    },
  ],
};
const fixed = walls.map((line) => line.map(local));
function reaches(from, to, closed = fixed) {
  const result = travel(board, [], null, point(from), point(to), closed);
  return result.every((v, i) => Math.abs(v - point(to)[i]) < 0.01);
}
assert.equal(doors.length, 16);
doors.forEach(([x, y, angle, width, name], i) => {
  for (const side of ["L", "R"])
    assert(names.has("Slide" + String(i).padStart(2, "0") + side));
  const shift = (d, theta) => [
    x + d * Math.cos(theta),
    y + d * Math.sin(theta),
  ];
  const closed = [
    ...fixed,
    [-1, 1].map((s) => local(shift((s * width) / 2, angle))),
  ];
  const [a, b] = [-10, 10].map((d) => shift(d, angle + Math.PI / 2));
  for (const [from, to] of [
    [a, b],
    [b, a],
  ]) {
    assert(reaches(from, to), "Passagem obstruída em " + name);
    assert(!reaches(from, to, closed), "Porta sem colisão em " + name);
  }
});
assert(!reaches([710, 977], [640, 977]), "Acesso ao terceiro andar liberado");
assert(reaches([1290, 793], [1290, 831]), "Sem retorno ao primeiro andar");
console.log("16 portas, retorno e bloqueio do terceiro andar OK");

// Verify every animated classroom mesh exists in the exported scene.
const meshes = new Map([...names].map((n) => [n, new Object3D()]));
const actions = { values: {} };
const rooms = classrooms(
  { getObjectByName: (n) => meshes.get(n) },
  { shadesA: { value: new Vector4() }, shadesB: { value: new Vector4() } },
  actions,
  () => {},
);
function interact(x, y, dx, dz, id) {
  const options = [];
  rooms(x, y, 1, 0, true, options, { x: dx, z: dz });
  assert.equal(options[0]?.id, id);
  actions.values[id] = true;
  rooms(x, y, 1, 10, true, [], { x: dx, z: dz });
}
for (const i of [0, 1]) {
  const side = i ? -1 : 1,
    x = 1227.5 + 345 * i;
  interact(x - side * 126, 231, -0.3 * side, -0.95, "aulaTV" + i);
  assert(meshes.get("Broadcast" + "AB"[i]).visible);
  interact(x + 134, 557, 0, 1, "aulaLuz" + i);
  for (const j of [0, 1, 2]) {
    interact(x - side * 134, 257 + 117 * j, -side, 0, "cortina" + (3 * i + j));
    for (const k of ["L", "R"])
      assert.equal(meshes.get("Drape" + i + j + k).scale.z, 1);
  }
}
console.log("2-A e 2-B: câmeras, TVs, cortinas e interruptores OK");
