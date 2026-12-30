// Use a fixed timestep so every client can reconstruct the same break.
export function practiceTable() {
  const balls = [];
  let rolling = false,
    played = false,
    pockets = 0,
    remaining = 0;
  function add(node, index) {
    balls[index] = {
      node,
      home: node.position.clone(),
      x: 0,
      z: 0,
      vx: 0,
      vz: 0,
    };
  }
  function rack() {
    rolling = played = false;
    remaining = pockets = 0;
    for (const b of balls) {
      if (!b) continue;
      b.node.position.copy(b.home);
      b.node.visible = true;
      b.vx = b.vz = 0;
      b.x = (b.home.x - balls[0].home.x) * 25;
      b.z = (b.home.z - balls[0].home.z) * 25 + 22;
    }
  }
  function shoot(side) {
    if (played) return rack();
    rack();
    balls[0].vz = -88;
    balls[0].vx = Math.max(-3, Math.min(3, side * 4));
    rolling = played = true;
  }
  function step(dt) {
    for (const b of balls) {
      if (!b.node.visible) continue;
      b.x += dt * b.vx;
      b.z += dt * b.vz;
      const speed = Math.hypot(b.vx, b.vz);
      const drag = Math.max(0, 1 - dt * (0.49 + 5 / Math.max(0.001, speed)));
      b.vx *= drag;
      b.vz *= drag;
      if (Math.abs(b.x) > 18 && (Math.abs(b.z) > 36 || Math.abs(b.z) < 1.68)) {
        b.node.visible = false;
        if (b !== balls[0]) pockets++;
        continue;
      }
      if (Math.abs(b.x) > 19.19) {
        b.x = Math.sign(b.x) * 19.19;
        b.vx = -Math.sign(b.x) * Math.abs(b.vx) * 0.79;
      }
      if (Math.abs(b.z) > 37.19) {
        b.z = Math.sign(b.z) * 37.19;
        b.vz = -Math.sign(b.z) * Math.abs(b.vz) * 0.79;
      }
    }
    for (let i = 0; i < balls.length; i++) {
      const a = balls[i];
      if (!a.node.visible) continue;
      for (let j = i + 1; j < balls.length; j++) {
        const b = balls[j];
        if (!b.node.visible) continue;
        const dx = b.x - a.x,
          dz = b.z - a.z,
          r = Math.hypot(dx, dz);
        if (r >= 1.62 || !r) continue;
        const nx = dx / r,
          nz = dz / r,
          push = (1.62 - r) * 0.5;
        const v = Math.max(0, (a.vx - b.vx) * nx + (a.vz - b.vz) * nz) * 0.97;
        a.x -= push * nx;
        a.z -= push * nz;
        b.x += push * nx;
        b.z += push * nz;
        a.vx -= v * nx;
        a.vz -= v * nz;
        b.vx += v * nx;
        b.vz += v * nz;
      }
    }
  }
  function update(dt) {
    if (!rolling) return;
    remaining += dt;
    while (remaining >= 1 / 180) {
      step(1 / 180);
      remaining -= 1 / 180;
    }
    rolling = false;
    for (const b of balls) {
      if (!b.node.visible) continue;
      if (b.vx || b.vz) rolling = true;
      b.node.position.x = balls[0].home.x + b.x * 0.04;
      b.node.position.z = balls[0].home.z + (b.z - 22) * 0.04;
    }
  }
  return {
    add,
    shoot,
    rack,
    get played() {
      return played;
    },
    update,
    reset() {
      if (balls.length) rack();
      balls.length = 0;
    },
    get active() {
      return rolling;
    },
    get ready() {
      return balls.length === 11 && Array.from(balls).every(Boolean);
    },
    get label() {
      return played
        ? "Repor bolas · " +
            pockets +
            (pockets === 1 ? " encaçapada" : " encaçapadas")
        : "Dar tacada";
    },
  };
}

// The red line has to meet the gold mark. Freeze the displayed frame on F.
export function timingGame() {
  let score = 0,
    hitUntil = 0,
    phase = 0;
  return {
    update(screen, now, dt, reduced) {
      if (now < hitUntil) return;
      screen.w = 0;
      if (!reduced) phase += dt * (1.86 + 0.26 * score);
      screen.x = Math.sin(phase);
      screen.y = score;
    },
    apply(screen, event, now, age, reduced) {
      score = event.score;
      screen.y = score;
      screen.x = event.value;
      screen.w = score ? 1 : -1;
      hitUntil = reduced ? 0 : now + Math.max(0, 650 - age);
    },
    play(screen, now, reduced) {
      if (now < hitUntil) return;
      if (reduced) {
        score = (score + 1) % 6;
        screen.x = 0;
      } else {
        const hit = Math.abs(screen.x) < 0.18;
        score = hit ? (score % 5) + 1 : 0;
        screen.y = score;
        screen.w = hit ? 1 : -1;
        hitUntil = now + 650;
      }
    },
    get score() {
      return score;
    },
  };
}
