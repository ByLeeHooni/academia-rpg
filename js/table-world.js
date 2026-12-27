// Heights in old saved tables were relative to the original background.
export const scaleY = (state) => 16 / (9 * (state.aspect || 16 / 9));
export function upgrade(state) {
  state.walls ??= [];
  if (state.map) {
    state.aspect = state.map.aspect;
    state.pieces.unshift({
      ...state.map,
      kind: "map",
      x: 800,
      y: 450,
      size: 100,
      rotation: 0,
    });
    delete state.map;
  }
  return state;
}

// Store walls on a map in its own coordinate system so they follow edits.
function transform([x, y], map, sy, inverse) {
  const a = (map.rotation * Math.PI) / 180,
    c = Math.cos(a),
    s = Math.sin(a);
  const width = map.size * 16;
  if (inverse) {
    const u = (x - map.x) / width,
      v = ((y - map.y) * sy) / width;
    return [u * c + v * s, v * c - u * s];
  }
  return [
    map.x + width * (x * c - y * s),
    map.y + (width * (y * c + x * s)) / sy,
  ];
}
export function addWall(state, points) {
  for (let i = state.pieces.length - 1; i >= 0; i--) {
    const map = state.pieces[i];
    if (map.kind !== "map") continue;
    const local = points.map((p) => transform(p, map, scaleY(state), true));
    if (
      local.every(
        ([x, y]) => Math.abs(x) <= 0.5 && Math.abs(y) * map.aspect <= 0.5,
      )
    ) {
      map.walls = [...(map.walls || []), local];
      return;
    }
  }
  state.walls = [...state.walls, points];
}
export function walls(state) {
  const result = state.walls.map((points, i) => ({ points, owner: state, i }));
  for (const map of state.pieces)
    if (map.kind === "map" && map.walls)
      map.walls.forEach((line, i) =>
        result.push({
          points: line.map((p) => transform(p, map, scaleY(state), false)),
          owner: map,
          i,
        }),
      );
  return result;
}
export function distanceToLine(x, y, [[ax, ay], [bx, by]]) {
  const dx = bx - ax,
    dy = by - ay;
  const t = Math.max(
    0,
    Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)),
  );
  return Math.hypot(x - ax - t * dx, y - ay - t * dy);
}
export function radius(piece) {
  if (!piece) return 16; // camera
  if (piece.kind === "map" || piece.solid === false) return 0;
  return piece.size * (piece.kind === "actor" ? 4 : 7);
}

// Sweep a circular footprint against segments and circles. Check the full
// path even for a single fast drag, then slide along the first contact.
export function travel(state, players, moving, from, to, closed = []) {
  const r = radius(moving);
  if (!r) return to;
  const sy = scaleY(state);
  let x = from[0],
    y = from[1] * sy,
    dx = to[0] - x,
    dy = to[1] * sy - y;
  const barriers = walls(state);
  for (const p of state.pieces)
    if (p.barriers)
      for (const pair of closed.length && p.assetId === "school-1F" && !p.custom
        ? p.barriers.concat(closed)
        : p.barriers)
        barriers.push({ points: pair.map((a) => transform(a, p, sy, false)) });
  for (let pass = 0; pass < 3; pass++) {
    const length = dx * dx + dy * dy;
    if (length < 1e-10) break;
    let t = 1,
      nx = 0,
      ny = 0;
    function hit(at, u, v) {
      if (at >= 0 && at < t && dx * u + dy * v < -1e-8) {
        t = at;
        nx = u;
        ny = v;
      }
    }
    function circle(cx, cy, size) {
      const a = x - cx,
        b = y - cy,
        dot = a * dx + b * dy;
      if (dot >= 0) return; // allow escaping overlaps after imports
      const disc = dot * dot - length * (a * a + b * b - size * size);
      if (disc <= 0) return;
      const at = Math.max(0, (-dot - Math.sqrt(disc)) / length);
      const u = a + at * dx,
        v = b + at * dy,
        mag = Math.hypot(u, v);
      if (mag) hit(at, u / mag, v / mag);
    }
    for (const list of [state.pieces, players])
      for (const p of list) {
        if (p === moving || !radius(p)) continue;
        circle(p.x, p.y * sy, r + radius(p));
      }
    for (const {
      points: [[ax, ay], [bx, by]],
    } of barriers) {
      const a = bx - ax,
        b = (by - ay) * sy,
        span = Math.hypot(a, b);
      if (!span) continue;
      circle(ax, ay * sy, r);
      circle(bx, by * sy, r);
      const u = -b / span,
        v = a / span;
      const distance = (x - ax) * u + (y - ay * sy) * v,
        speed = dx * u + dy * v;
      if (distance * speed >= 0) continue;
      const side = Math.sign(distance);
      const at = Math.max(0, (side * r - distance) / speed);
      const along =
        ((x + at * dx - ax) * a + (y + at * dy - ay * sy) * b) / span;
      if (along >= 0 && along <= span) hit(at, side * u, side * v);
    }
    x += dx * t;
    y += dy * t;
    if (t === 1) break;
    const dot = dx * nx + dy * ny;
    dx = (dx - dot * nx) * (1 - t);
    dy = (dy - dot * ny) * (1 - t);
  }
  return [x, y / sy];
}
