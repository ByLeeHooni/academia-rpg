import React, { useLayoutEffect, useMemo, useRef } from "react";
import { Canvas, useThree, useFrame } from "@react-three/fiber";
import { Shape, Path } from "three";
const h = React.createElement,
  step = Math.PI / 3;
const seats = Array.from({ length: 6 }, (_, n) => [
  0.66 * Math.cos(n * step),
  0.66 * Math.sin(n * step),
]);
function barrel() {
  const shape = new Shape();
  for (let i = 0; i <= 180; i++) {
    const a = (i * Math.PI) / 90,
      r = 1 - 0.076 * Math.pow((1 - Math.cos(a * 6)) / 2, 3);
    shape[i ? "lineTo" : "moveTo"](r * Math.cos(a), r * Math.sin(a));
  }
  shape.closePath();
  for (const [x, y] of seats) {
    const hole = new Path();
    hole.absarc(x, y, 0.246, 0, 2 * Math.PI, true);
    shape.holes.push(hole);
  }
  return shape;
}
function coin(radius, z, depth, color, metal = 0.35) {
  return h(
    "mesh",
    { position: [0, 0, z], rotation: [Math.PI / 2, 0, 0] },
    h("cylinderGeometry", { args: [radius, radius, depth, 48] }),
    h("meshStandardMaterial", { color, metalness: metal, roughness: 0.34 }),
  );
}
function rim(r, t, z, color) {
  return h(
    "mesh",
    { position: [0, 0, z] },
    h("torusGeometry", { args: [r, t, 8, 48] }),
    h("meshStandardMaterial", { color, metalness: 0.48, roughness: 0.26 }),
  );
}
function Brass() {
  return h(
    "group",
    null,
    coin(0.244, -0.038, 0.126, "#400e17"),
    coin(0.213, 0.007, 0.101, "#c67a24"),
    rim(0.201, 0.016, 0.058, "#ffce66"),
    coin(0.189, 0.059, 0.01, "#ffc354"),
    rim(0.152, 0.006, 0.065, "#ac530e"),
    rim(0.092, 0.012, 0.069, "#8e450b"),
    coin(0.076, 0.074, 0.02, "#ffe88a"),
  );
}
function Cylinder({ index, still }) {
  const spinning = useRef(),
    rig = useRef(),
    state = useRef({ target: -index * step, start: -index * step, t: 1 });
  const invalidate = useThree((s) => s.invalidate);
  const geometry = useMemo(
    () => [
      barrel(),
      {
        depth: 0.66,
        bevelEnabled: true,
        bevelThickness: 0.026,
        bevelSize: 0.02,
        bevelSegments: 3,
        curveSegments: 24,
      },
    ],
    [],
  );
  useLayoutEffect(() => {
    state.current = {
      start: spinning.current.rotation.z,
      target: -index * step,
      t: still ? 1 : 0,
    };
    invalidate();
  }, [index, still, invalidate]);
  useFrame((_, delta) => {
    const s = state.current;
    s.t = Math.min(1, s.t + Math.min(delta, 0.05) / 0.365);
    const v = s.t - 1;
    spinning.current.rotation.z =
      s.target + (s.target - s.start) * (1.96 * v * v * v + 0.96 * v * v);
    rig.current.rotation.y = 0.78 + 0.105 * Math.sin(Math.PI * s.t);
    if (s.t < 1) invalidate();
  });
  return h(
    "group",
    { ref: rig, rotation: [0.22, 0.78, 0.19], position: [0.19, 0, 0] },
    h(
      "group",
      { ref: spinning },
      h(
        "mesh",
        { position: [0, 0, -0.66] },
        h("extrudeGeometry", { args: geometry }),
        h("meshStandardMaterial", {
          attach: "material-0",
          color: "#df2136",
          metalness: 0.16,
          roughness: 0.44,
        }),
        h("meshStandardMaterial", {
          attach: "material-1",
          color: "#851127",
          metalness: 0.28,
          roughness: 0.34,
        }),
      ),
      coin(0.927, -0.7, 0.06, "#2b1021"),
      rim(0.91, 0.023, -0.735, "#f6c581"),
      ...seats.map(([x, y], i) =>
        h("group", { key: i, position: [x, y, 0] }, h(Brass)),
      ),
      coin(0.263, 0.024, 0.027, "#8c1027"),
      rim(0.245, 0.012, 0.046, "#f24840"),
      h(
        "mesh",
        { rotation: [0, 0, Math.PI / 4], position: [0, 0, 0.052] },
        h("boxGeometry", { args: [0.21, 0.21, 0.028] }),
        h("meshStandardMaterial", { color: "#ffca55" }),
      ),
      coin(0.068, 0.07, 0.02, "#400f22"),
    ),
  );
}
const optics = { position: [0, 0, 5.5], fov: 26.6, near: 0.1, far: 12 };
export function Drum({ index, still }) {
  return h(
    "div",
    {
      className: "hud-dial",
      "aria-hidden": true,
      style: { "--turn": index * 60 + "deg" },
    },
    h(
      Canvas,
      {
        frameloop: "demand",
        camera: optics,
        dpr: [1, 2],
        gl: { alpha: true, antialias: true, powerPreference: "low-power" },
      },
      h("ambientLight", { intensity: 1.08 }),
      h("directionalLight", {
        position: [3, 5, 4],
        intensity: 2.35,
        color: "#fff5db",
      }),
      h("directionalLight", {
        position: [-4, 2, -2],
        intensity: 2.2,
        color: "#ffad76",
      }),
      h(Cylinder, { index, still }),
    ),
    h("i", { className: "dial-tracks" }),
    h("i", { className: "dial-firing", key: index }),
  );
}
