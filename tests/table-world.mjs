import assert from "node:assert/strict";
import { addWall, walls, travel, upgrade } from "../js/table-world.js";

const state = upgrade({ pieces: [], map: { aspect: 16 / 9 } });
const map = state.pieces[0];
assert.equal(map.kind, "map");
addWall(state, [
  [800, 0],
  [800, 900],
]);
const camera = (a, b) => travel(state, [], null, a, b);
assert.deepEqual(camera([-2000, 400], [4000, 490]), [784, 490]);
assert.deepEqual(camera([8000, 900], [9000, 1200]), [9000, 1200]);
assert.deepEqual(camera([900, 200], [0, 200]), [816, 200]);
assert.deepEqual(camera([784, 200], [784, 650]), [784, 650]);
map.rotation = 90;
map.x = -400;
map.y = 2200;
map.size = 200;
assert.ok(Math.abs(walls(state)[0].points[0][0] - 500) < 0.001);
assert.ok(Math.abs(camera([-300, 800], [-300, 2500])[1] - 2184) < 0.001);
const actor = { kind: "actor", size: 5, x: 0, y: 0 };
const prop = { kind: "model", size: 10, x: 150, y: 0 };
state.pieces.push(actor, prop);
const move = () => travel(state, [], actor, [0, 0], [600, 0]);
assert.deepEqual(move(), [60, 0]);
prop.solid = false;
assert.deepEqual(move(), [600, 0]);
assert.deepEqual(
  travel(
    state,
    [{ kind: "actor", x: 100, y: 0, size: 5 }],
    actor,
    [0, 0],
    [600, 0],
  ),
  [60, 0],
);
console.log("Map transforms, swept collisions, sliding and camera movement OK");

const floor = {
  kind: "model",
  assetId: "school-1F",
  x: 0,
  y: 0,
  size: 100,
  rotation: 0,
  barriers: [],
  solid: false,
};
const doorway = [
  [
    [-0.1, 0],
    [0.1, 0],
  ],
];
const cross = (closed) =>
  travel({ pieces: [floor], walls: [] }, [], null, [0, 70], [0, -70], closed);
assert.deepEqual(cross(doorway), [0, 16]);
assert.deepEqual(cross([]), [0, -70]);
