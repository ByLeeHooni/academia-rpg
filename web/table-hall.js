import * as T from "three";

// Reusable wall and tile finishes. Batch repeated geometry by material.
export function hall(parent) {
  const room = new T.Group();
  parent.add(room);
  const batches = new Map();
  let seed = 31;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function finish(color, amount, scale, tiles = false) {
    const c = document.createElement("canvas");
    c.width = c.height = 512;
    const ctx = c.getContext("2d");
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 80000; i++) {
      ctx.fillStyle = rand() > 0.48 ? "#371f0d" : "#fff4e2";
      ctx.globalAlpha = amount * rand();
      const d = i < 3000 ? rand() * 18 : rand() * 3;
      ctx.fillRect(rand() * 512, rand() * 512, d, d);
    }
    if (tiles) {
      ctx.globalAlpha = 0.55;
      ctx.strokeStyle = "#443934";
      ctx.lineWidth = 3;
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 4; j++) {
          ctx.strokeRect(i * 128, j * 128, 128, 128);
          ctx.fillStyle = rand() > 0.5 ? "#fffdf4" : "#342c3a";
          ctx.globalAlpha = 0.065;
          ctx.fillRect(i * 128, j * 128, 128, 128);
          ctx.globalAlpha = 0.55;
        }
    }
    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.repeat.set(...scale);
    tex.anisotropy = 4;
    return new T.MeshStandardMaterial({
      map: tex,
      roughness: tiles ? 0.58 : 0.92,
    });
  }
  const wall = finish("#af9277", 0.085, [6, 1.4]),
    floor = finish("#787373", 0.065, [7, 2], true);
  function box(mat, x, y, z, a, b, c) {
    if (!batches.has(mat)) batches.set(mat, []);
    batches
      .get(mat)
      .push(new T.Matrix4().makeScale(a, b, c).setPosition(x, y, z));
  }
  const wood = 0x42231b,
    trim = 0x23181a,
    metal = 0x363238,
    oak = 0x72422c;
  box(0x695d57, 0, 3.53, 0, 16.3, 0.08, 4.8);
  box(floor, 0, -0.049, 0, 16, 0.1, 4.6);
  for (const side of [-1, 1]) {
    const z = side * 2.3;
    box(wall, 0, 2.17, z, 16, 4.34, 0.12);
    box(wood, 0, 0.1, z - side * 0.08, 16, 0.2, 0.08);
    box(wood, 0, 1.02, z - side * 0.08, 16, 0.11, 0.08);
    box(oak, 0, 1.08, z - side * 0.08, 16, 0.018, 0.1);
    for (const x of [-6, -3.7, 3.7, 6]) {
      box(trim, x, 1.22, z - side * 0.1, 1.64, 2.44, 0.14);
      box(oak, x, 1.17, z - side * 0.18, 1.44, 2.34, 0.04);
      box(wood, x, 1.62, z - side * 0.21, 0.99, 0.99, 0.03);
      box(0x344454, x, 1.62, z - side * 0.23, 0.9, 0.9, 0.02);
      box(0xae8758, x + 0.52, 1, z - side * 0.23, 0.09, 0.23, 0.04);
      box(0xc2a076, x + 0.48, 1, z - side * 0.28, 0.22, 0.04, 0.05);
    }
  }
  for (const side of [-1, 1]) {
    box(wall, side * 8, 1.8, 0, 0.1, 3.6, 4.6);
    for (let i = -1; i <= 1; i++) {
      box(wood, side * 7.9, 1.75, i * 1.15, 0.1, 2.55, 1.14);
      box(
        new T.MeshBasicMaterial({ color: 0xffedcb }),
        side * 7.83,
        1.75,
        i * 1.15,
        0.04,
        2.37,
        0.99,
      );
      box(wood, side * 7.8, 1.68, i * 1.15, 0.07, 0.06, 1);
    }
    const light = new T.PointLight(side > 0 ? 0x9bcaff : 0xffbf72, 25, 9);
    light.position.set(side * 6.8, 2, 0);
    room.add(light);
  }
  // Wall mail slots, noticeboard, radiator and drinks dispenser.
  for (let i = 0; i < 6; i++) {
    const x = -1.4 + i * 0.51;
    box(wood, x, 2.04, -2.14, 0.51, 0.36, 0.19);
    box(0x120f11, x, 2.05, -2.036, 0.45, 0.29, 0.03);
    box(0xc7b69c, x, 1.99, -2.01, 0.39, 0.13, 0.03);
    box(oak, x, 1.93, -1.99, 0.49, 0.09, 0.025);
  }
  box(wood, 1.98, 1.77, -2.13, 1.41, 1.08, 0.15);
  box(0x64513d, 1.98, 1.77, -2.04, 1.31, 0.98, 0.04);
  for (let i = 0; i < 6; i++) {
    const x = 1.58 + (i % 3) * 0.39,
      y = 1.57 + Math.floor(i / 3) * 0.41 + rand() * 0.08;
    box(i % 3 ? 0xcbbaa4 : 0x99704e, x, y, -2, 0.32, 0.37, 0.012);
    for (let j = 0; j < 5; j++)
      box(
        0x74675a,
        x,
        y + 0.09 - j * 0.04,
        -1.99,
        0.13 + rand() * 0.12,
        0.008,
        0.01,
      );
    box(0x923e24, x, y + 0.15, -1.988, 0.025, 0.025, 0.01);
  }
  for (let i = 0; i < 14; i++)
    box(metal, 1.4 + i * 0.095, 0.49, -2, 0.078, 0.78, 0.29);
  box(wood, 2, 0.92, -1.99, 1.55, 0.08, 0.48);
  box(0x695240, 2, 0.47, -1.76, 1.56, 0.85, 0.06);
  for (let i = 0; i < 3; i++) {
    box(oak, 1.51 + i * 0.49, 0.47, -1.71, 0.46, 0.78, 0.055);
    box(0xc3b099, 1.63 + i * 0.49, 0.76, -1.66, 0.12, 0.025, 0.04);
  }
  box(metal, -1.94, 0.51, -1.84, 0.53, 1.02, 0.55);
  box(trim, -1.94, 0.72, -1.55, 0.42, 0.4, 0.06);
  box(0x8c8981, -1.94, 0.51, -1.51, 0.42, 0.04, 0.19);
  for (const x of [-2.04, -1.84])
    box(x < -1.9 ? 0xb64831 : 0x365477, x, 0.84, -1.48, 0.078, 0.13, 0.1);
  for (const [r, y, h] of [
    [0.18, 1.29, 0.49],
    [0.195, 1.14, 0.04],
    [0.195, 1.43, 0.04],
    [0.14, 1.55, 0.05],
  ]) {
    const obj = new T.Mesh(
      new T.CylinderGeometry(r, r, h, 32),
      new T.MeshStandardMaterial({ color: 0x1b3749, roughness: 0.24 }),
    );
    obj.position.set(-1.94, y, -1.84);
    room.add(obj);
  }
  for (let i = 0; i < 7; i++) {
    const x = -2.6 + i * 0.79;
    box(0x3c4a47, x, 1.15, 2, 0.77, 2.3, 0.44);
    box(0x4b5651, x, 1.15, 1.76, 0.73, 2.22, 0.05);
    for (let j = 0; j < 4; j++)
      box(trim, x, 2 - j * 0.06, 1.72, 0.45, 0.02, 0.02);
    box(metal, x + 0.23, 1.12, 1.71, 0.07, 0.27, 0.04);
  }
  for (const x of [-5, 0, 5]) {
    box(metal, x, 3.33, 0, 1.8, 0.14, 0.4);
    box(
      new T.MeshBasicMaterial({ color: 0xffe5b5 }),
      x,
      3.24,
      0,
      1.69,
      0.055,
      0.34,
    );
  }
  const warm = new T.PointLight(0xffb36b, 8, 5);
  warm.position.set(-1.62, 2.65, -0.85);
  room.add(warm);
  for (const [mat, transforms] of batches) {
    const mesh = new T.InstancedMesh(
      new T.BoxGeometry(),
      mat.isMaterial ? mat : new T.MeshStandardMaterial({ color: mat }),
      transforms.length,
    );
    transforms.forEach((m, i) => mesh.setMatrixAt(i, m));
    room.add(mesh);
  }
  return room;
}
