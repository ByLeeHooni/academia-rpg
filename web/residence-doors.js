import * as T from "three";

// One motion per doorway, including both leaves of a double door. Sensor
// coordinates are fixed to the floor so rotation never moves the trigger.
export function hingedDoors(root) {
  const openings = new Map();
  const here = new T.Vector3();
  let previous;
  root.traverse((leaf) => {
    const tag = /^(Door|Slide)_(\d+)(?:_[LR])?$/.exec(leaf.name);
    if (!tag || !leaf.isMesh) return;
    const { centerX, centerZ, swing, slideX, slideZ, split } = leaf.userData;
    let pivot = leaf;
    let direction = swing;
    let center = new T.Vector3(centerX, 0, centerZ);
    if (tag[1] === "Slide") {
      // Older offline snapshots store a centred mesh and its old travel
      // vector. Derive the hinge without editing the shared GLB geometry.
      center = leaf.position.clone();
      direction = leaf.name.endsWith("_R") ? -1 : 1;
      const axis = new T.Vector3(slideX, 0, slideZ);
      const offset = axis
        .clone()
        .normalize()
        .multiplyScalar((split ? 1 : -1) * (axis.length() / 2 - 0.085));
      pivot = new T.Group();
      pivot.position.copy(center).add(offset);
      leaf.position.copy(offset).negate();
    }
    if (!openings.has(tag[2]))
      openings.set(tag[2], { center, leaves: [], progress: 0, open: false });
    openings.get(tag[2]).leaves.push({ leaf, pivot, direction });
  });
  // Do not reparent objects inside traverse().
  for (const { leaves } of openings.values())
    for (const { leaf, pivot } of leaves)
      if (pivot !== leaf) {
        leaf.parent.add(pivot);
        pivot.add(leaf);
      }

  const animate = (eye, actors, now, reduced, controls = {}) => {
    const elapsed =
      previous === undefined
        ? 0
        : Math.min(0.1, Math.max(0, (now - previous) / 1000));
    previous = now;
    let moving = false;
    for (const [id, door] of openings) {
      here.copy(door.center).applyMatrix4(root.matrixWorld);
      const distance = (p) => Math.hypot(p.x - here.x, p.z - here.z);
      let range = eye ? distance(eye) : Infinity;
      for (const actor of actors) range = Math.min(range, distance(actor));
      // Different approach and release distances prevent oscillation.
      door.open = controls["door" + id] ?? range < (door.open ? 2.55 : 2.07);
      const target = door.open ? 1 : 0;
      if (reduced) door.progress = target;
      else if (door.open) {
        const safety = 1 - T.MathUtils.smoothstep(range, 0.94, 1.95);
        door.progress = Math.min(
          1,
          Math.max(safety, door.progress + elapsed / 0.48),
        );
      } else door.progress = Math.max(0, door.progress - elapsed / 0.62);
      moving ||= door.progress !== target;
      const angle =
        (T.MathUtils.smootherstep(door.progress, 0, 1) * Math.PI) / 2;
      for (const { pivot, direction } of door.leaves)
        pivot.rotation.y = direction * angle;
    }
    return moving;
  };
  animate.openings = openings;
  return animate;
}
