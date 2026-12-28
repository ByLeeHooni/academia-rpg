import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as T from "three";
import { practiceTable, timingGame } from "../web/residence-leisure.js";
import { fixtures, controlId } from "../web/residence-actions.js";

const bytes = readFileSync("assets/school/1F.glb");
const { nodes } = JSON.parse(
  bytes.toString("utf8", 20, 20 + bytes.readUInt32LE(12)),
);
const table = practiceTable(),
  balls = [];
const controls = new Set();
for (const node of nodes) {
  const kind = node.extras?.fixture;
  if (!kind) continue;
  const key = controlId(kind, node.name.replaceAll(".", ""));
  if (key !== node.name.replaceAll(".", "")) {
    assert.ok(!controls.has(key), "duplicate " + key);
    controls.add(key);
  }
  if (kind.startsWith("Solid_billiard_")) {
    const ball = new T.Object3D();
    ball.position.fromArray(node.translation);
    const id = Number(kind.split("_")[2]);
    balls[id] = ball;
    table.add(ball, id);
  }
}
for (const [type, count] of [
  ["wash", 4],
  ["tap", 11],
  ["shower", 6],
  ["tv", 25],
]) {
  for (let i = 1; i <= count; i++) assert.ok(controls.has(type + i), type + i);
}
assert.equal(controls.size, 46);
assert.ok(table.ready);
const home = balls.map((b) => b.position.clone());
for (const offset of [-1, 0, 0.8]) {
  table.shoot(offset);
  for (let j = 0; j < 210; j++) table.update(1 / 24);
  assert.ok(!table.active);
  assert.ok(
    balls.slice(1).some((b, i) => b.position.distanceTo(home[i + 1]) > 0.1),
  );
  for (const b of balls.filter((b) => b.visible)) {
    assert.ok(Math.abs(b.position.x - 22.44) < 0.769);
    assert.ok(Math.abs(b.position.z + 5.02) < 1.49);
  }
  table.shoot(0);
  balls.forEach((b, i) => assert.ok(b.visible && b.position.equals(home[i])));
}
const game = timingGame(),
  screen = new T.Vector4();
game.update(screen, 1, 0.01, false);
game.play(screen, 10, false);
assert.equal(game.score, 1);
game.play(screen, 100, false);
assert.equal(game.score, 1, "reject second press during feedback");
game.update(screen, 900, 0.61, false);
game.play(screen, 900, false);
assert.equal(game.score, 0);
let option;
const actions = {
  values: {},
  closed: [],
  show(list) {
    option = list[0];
  },
};
const view = new T.PerspectiveCamera();
const manager = fixtures(actions, new T.Vector4(), () => {}, { value: 0 });
const tap = new T.Mesh();
tap.name = "Cozinha_wash";
tap.userData = { fixture: "Solid_wash" };
tap.position.set((1419 - 909) * 0.04, 0, (181 - 630.5) * 0.04);
manager.register(tap);
view.position.set(tap.position.x, 1.4, tap.position.z + 1.4);
view.lookAt(tap.position.x, 1, tap.position.z);
function render(t) {
  manager.frame(view, new T.Matrix4(), new Map(), t, false);
}
render(0);
assert.equal(
  option.id,
  "tap5",
  "kitchen faucet has priority over the distant curtain",
);
assert.equal(tap.children[0].visible, false);
actions.values.tap5 = true;
render(100);
assert.equal(tap.children[0].visible, true);
manager.reset();
assert.equal(tap.children.length, 0);
console.log("Device controls, game timing and break shots OK");
