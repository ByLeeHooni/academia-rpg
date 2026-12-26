import * as T from "three";
import { hall } from "./table-hall.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";

const manager = new T.LoadingManager();
manager.setURLModifier((src) => {
  if (!src.startsWith("blob:") && !src.startsWith("data:"))
    throw Error("Arquivo externo");
  return src;
});
const loader = new GLTFLoader(manager);
const cache = new Map();
function model(file) {
  if (!cache.has(file))
    cache.set(
      file,
      file
        .arrayBuffer()
        .then((data) => loader.parseAsync(data, ""))
        .then(({ scene }) => {
          const box = new T.Box3().setFromObject(scene);
          const size = box.getSize(new T.Vector3()),
            center = box.getCenter(new T.Vector3());
          if (!Number.isFinite(size.length()) || !size.length())
            throw Error("Modelo vazio");
          scene.position.sub(new T.Vector3(center.x, box.min.y, center.z));
          const group = new T.Group();
          group.add(scene);
          group.scale.setScalar(1 / Math.max(size.x, size.z, size.y * 0.65));
          return group;
        }),
    );
  return cache.get(file);
}
function lights(scene) {
  scene.add(new T.HemisphereLight(0xf4f6ff, 0xb6a287, 1.7));
  const key = new T.DirectionalLight(0xffedce, 2.3);
  key.position.set(-6, 12, 5);
  scene.add(key);
  const edge = new T.DirectionalLight(0xaccaff, 1.4);
  edge.position.set(8, 4, -7);
  scene.add(edge);
}
export function releaseFiles(files) {
  for (const [file, promise] of cache)
    if (!files.has(file)) {
      cache.delete(file);
      promise
        .then((g) =>
          g.traverse((obj) => {
            obj.geometry?.dispose();
            for (const mat of [obj.material].flat())
              if (mat) {
                for (const tex of Object.values(mat))
                  if (tex?.isTexture) tex.dispose();
                mat.dispose();
              }
          }),
        )
        .catch(() => {});
    }
}

export function createVolume(view, url, notify) {
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  const canvas = renderer.domElement;
  canvas.id = "volume";
  canvas.hidden = true;
  view.prepend(canvas);
  const scene = new T.Scene();
  lights(scene);
  let hallEnabled = false,
    walking = false,
    room = null,
    heading = 0,
    pitch = -0.18;
  const eye = new T.Vector3();
  function resetWalk() {
    heading = room?.visible ? 0.58 : 0;
    pitch = room?.visible ? -0.255 : -0.19;
    eye.set(
      room?.visible ? -1.66 : 0,
      room?.visible ? 1.92 : 1.68,
      room?.visible ? 1.58 : Math.min(3.2, depth * 0.4),
    );
  }
  function updateWalk() {
    camera.position.copy(eye);
    camera.rotation.set(pitch, -heading, 0, "YXZ");
    camera.updateMatrixWorld();
    pieces.forEach(orient);
    invalidate();
  }
  function walk(enabled) {
    walking = enabled;
    if (room) room.visible = enabled && hallEnabled;
    scene.fog = enabled ? new T.FogExp2(0x52434a, 0.047) : null;
    if (enabled) resetWalk();
  }
  const world = new T.Group();
  scene.add(world);
  const ray = new T.Raycaster(),
    floor = new T.Plane(new T.Vector3(0, 1, 0), 0);
  const ink = document.createElement("canvas"),
    ctx = ink.getContext("2d");
  let camera,
    depth = 9,
    flat = false,
    az = 0.48,
    elevation = 0.78,
    pieces = [],
    overlay,
    frame;
  const shade = document.createElement("canvas");
  shade.width = shade.height = 128;
  const brush = shade.getContext("2d"),
    radial = brush.createRadialGradient(64, 64, 0, 64, 64, 64);
  radial.addColorStop(0, "#03030bcc");
  radial.addColorStop(0.55, "#03030b66");
  radial.addColorStop(1, "#03030b00");
  brush.fillStyle = radial;
  brush.fillRect(0, 0, 128, 128);
  const invalidate = () => {
    if (frame || canvas.hidden) return;
    frame = requestAnimationFrame(() => {
      frame = null;
      if (!canvas.hidden) renderer.render(scene, camera);
    });
  };
  function resize(mode, aspect, zoom, dx, dy) {
    flat = mode === "tilt";
    depth = 16 / aspect;
    const width = view.clientWidth,
      height = view.clientHeight,
      r = width / height;
    if (
      canvas.width !== Math.floor(width * renderer.getPixelRatio()) ||
      canvas.height !== Math.floor(height * renderer.getPixelRatio())
    )
      renderer.setSize(width, height, false);
    if (walking) {
      camera = new T.PerspectiveCamera(55, r, 0.025, 120);
      camera.zoom = zoom;
      camera.updateProjectionMatrix();
      updateWalk();
      return;
    }
    const span = Math.max(16 / r, depth);
    camera = flat
      ? new T.OrthographicCamera(
          (-span * r) / 2,
          (span * r) / 2,
          span / 2,
          -span / 2,
          0.01,
          500,
        )
      : new T.PerspectiveCamera(38, r, 0.02, 500);
    const distance = flat
      ? Math.max(40, span * 2)
      : Math.max((Math.hypot(16, depth) / Math.min(1, r)) * 1.55, span * 1.4);
    const a = flat ? 0 : az,
      b = flat ? 0.85 : elevation;
    camera.position.setFromSphericalCoords(distance, Math.PI / 2 - b, a);
    camera.lookAt(0, 0, 0);
    camera.zoom = zoom * (flat ? 0.9 : 1);
    camera.setViewOffset(width, height, -dx, -dy, width, height);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    pieces.forEach(orient);
    invalidate();
  }
  function cast(e) {
    const rect = canvas.getBoundingClientRect();
    ray.setFromCamera(
      {
        x: ((e.clientX - rect.left) / rect.width) * 2 - 1,
        y: 1 - ((e.clientY - rect.top) / rect.height) * 2,
      },
      camera,
    );
  }
  function point(e) {
    cast(e);
    const pos =
      ray.ray.intersectPlane(floor, new T.Vector3()) ||
      ray.ray.at(200, new T.Vector3());
    return [
      Math.round(800 + pos.x * 100),
      Math.round(450 + (pos.z * 900) / depth),
    ];
  }
  function pick(e) {
    cast(e);
    for (const hit of ray.intersectObjects(pieces, true)) {
      let node = hit.object;
      while (node && !node.userData.tablePiece) node = node.parent;
      if (node) return pieces.indexOf(node);
    }
  }
  function mesh(parent, geometry, material, y = 0) {
    const obj = new T.Mesh(geometry, material);
    obj.position.y = y;
    parent.add(obj);
    return obj;
  }
  function texture(file) {
    const tex = new T.TextureLoader().load(
      url(file),
      invalidate,
      undefined,
      () => notify("Não foi possível carregar a imagem."),
    );
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return tex;
  }
  function cleanup() {
    for (const group of pieces)
      if (group.userData.model) group.remove(group.userData.model);
    world.traverse((o) => {
      o.geometry?.dispose();
      o.material?.map?.dispose();
      o.material?.dispose();
    });
    world.clear();
    room = null;
    pieces = [];
    overlay = null;
  }
  function hide() {
    canvas.hidden = true;
    cleanup();
  }
  function draw(state, preview) {
    if (!overlay) return;
    ctx.clearRect(0, 0, ink.width, ink.height);
    if (state.grid) {
      ctx.strokeStyle = "#ffffff55";
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < ink.width; i += 50) {
        ctx.moveTo(i, 0);
        ctx.lineTo(i, ink.height);
      }
      for (let i = 0; i < ink.height; i += 50) {
        ctx.moveTo(0, i);
        ctx.lineTo(ink.width, i);
      }
      ctx.stroke();
    }
    ctx.lineWidth = 5;
    ctx.lineJoin = ctx.lineCap = "round";
    ctx.strokeStyle = "#ffcf75";
    for (const points of preview ? [...state.lines, preview] : state.lines) {
      ctx.beginPath();
      for (const [x, y] of points) ctx.lineTo(x, (y * ink.height) / 900);
      ctx.stroke();
    }
    overlay.needsUpdate = true;
    invalidate();
  }
  // Keep cutouts facing the reader. Anchor the bottom at the base in screen space.
  function orient(g) {
    const face = g.userData.face;
    if (!face) return;
    if (g.userData.actor) {
      face.rotation.set(
        0,
        flat
          ? 0
          : Math.atan2(
              camera.position.x - g.position.x,
              camera.position.z - g.position.z,
            ),
        0,
      );
      face.rotation.y += g.userData.rotation;
      face.position.set(0, g.userData.height * 0.483, 0);
      return;
    }
    face.quaternion.copy(camera.quaternion);
    face.rotateZ(g.userData.rotation);
    const bottom = new T.Vector3(0, 0.08, 0);
    const localCamera = g.worldToLocal(camera.position.clone());
    const offset = g.userData.height / 2;
    if (flat) {
      const up = camera.up.clone().applyQuaternion(camera.quaternion);
      face.position
        .copy(bottom)
        .addScaledVector(up, offset)
        .addScaledVector(
          camera.getWorldDirection(new T.Vector3()),
          (-offset * (1 - up.y)) / 0.75,
        );
    } else {
      const direction = localCamera.sub(bottom);
      const up = new T.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
      face.position.copy(bottom).addScaledVector(up, offset);
      // Push the cutout toward the lens along its sightline so it clears the table.
      if (face.position.y < offset)
        face.position.addScaledVector(
          direction,
          (offset - face.position.y) / Math.max(0.01, direction.y),
        );
    }
  }
  function position(i, p) {
    const g = pieces[i];
    if (!g) return;
    g.position.set((p.x - 800) / 100, 0.012, ((p.y - 450) * depth) / 900);
    g.scale.setScalar(p.size * 0.16);
    if (p.kind === "model") g.rotation.y = -T.MathUtils.degToRad(p.rotation);
    else {
      g.userData.rotation = -T.MathUtils.degToRad(p.rotation);
      orient(g);
    }
    invalidate();
  }
  function highlight(i) {
    pieces.forEach((g, j) => (g.userData.ring.visible = j === i));
    invalidate();
  }
  function build(state) {
    cleanup();
    canvas.hidden = false;
    hallEnabled = !!state.hall;
    if (state.hall) {
      room = hall(world);
      room.visible = walking;
    }
    mesh(
      world,
      new T.BoxGeometry(16.09, 0.32, depth + 0.09),
      new T.MeshStandardMaterial({ color: 0x252d41, roughness: 0.65 }),
      -0.175,
    );
    mesh(
      world,
      new T.BoxGeometry(16.1, 0.025, depth + 0.1),
      new T.MeshStandardMaterial({ color: 0xd3af70, metalness: 0.35 }),
      -0.083,
    );
    const top = state.map
      ? new T.MeshBasicMaterial({ map: texture(state.map.file) })
      : new T.MeshStandardMaterial({ color: 0x374056, roughness: 1 });
    const surface = mesh(world, new T.PlaneGeometry(16, depth), top);
    surface.rotation.x = -Math.PI / 2;
    ink.width = 1600;
    ink.height = Math.max(1, Math.min(4096, Math.round(depth * 100)));
    overlay = new T.CanvasTexture(ink);
    overlay.colorSpace = T.SRGBColorSpace;
    mesh(
      world,
      new T.PlaneGeometry(16, depth),
      new T.MeshBasicMaterial({
        map: overlay,
        transparent: true,
        depthWrite: false,
      }),
      0.006,
    ).rotation.x = -Math.PI / 2;
    draw(state);
    state.pieces.forEach((p, i) => {
      const g = new T.Group();
      world.add(g);
      pieces.push(g);
      g.userData.tablePiece = true;
      const shadow = mesh(
        g,
        new T.PlaneGeometry(1.65, 1.18),
        new T.MeshBasicMaterial({
          map: new T.CanvasTexture(shade),
          transparent: true,
          depthWrite: false,
        }),
        0.002,
      );
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.x = 0.1;
      if (p.kind === "actor") {
        shadow.scale.set(0.96, 1.48, 1);
        shadow.position.z = 0.09;
        shadow.position.x = 0.025;
        shadow.rotation.z = -0.41;
      }
      shadow.raycast = () => {};
      const ring = mesh(
        g,
        new T.RingGeometry(0.54, 0.575, 64),
        new T.MeshBasicMaterial({ color: 0xffcc64 }),
        0.01,
      );
      ring.raycast = () => {};
      ring.rotation.x = -Math.PI / 2;
      g.userData.ring = ring;
      if (p.kind === "actor") {
        const contact = mesh(
          g,
          new T.PlaneGeometry(1.12, 0.48),
          new T.MeshBasicMaterial({
            map: new T.CanvasTexture(shade),
            transparent: true,
            depthWrite: false,
          }),
          0.003,
        );
        contact.rotation.x = -Math.PI / 2;
        contact.raycast = () => {};
      }
      if (p.kind === "model") {
        model(p.file)
          .then((original) => {
            if (!g.parent) return;
            const obj = clone(original);
            g.add(obj);
            g.userData.model = obj;
            invalidate();
          })
          .catch(() => notify("Não foi possível ler o modelo."));
      } else {
        const token = p.kind === "token",
          height = token ? 1 : 1 / p.aspect;
        const face = mesh(
          g,
          token
            ? new T.CircleGeometry(0.5, 64)
            : new T.PlaneGeometry(1, height),
          new T.MeshBasicMaterial({
            map: texture(p.file),
            side: T.DoubleSide,
            transparent: true,
            alphaTest: 0.12,
          }),
          height / 2 + 0.08,
        );
        if (p.kind === "actor") {
          g.userData.actor = true;
          if (p.slot !== undefined) {
            const tex = face.material.map;
            tex.repeat.set(0.25, 1);
            tex.offset.x = p.slot * 0.25;
          }
          face.material.color.set(0xe5d8ce);
        }
        g.userData.face = face;
        g.userData.height = height;
        if (token) {
          const map = face.material.map;
          map.repeat.set(Math.min(1, 1 / p.aspect), Math.min(1, p.aspect));
          map.offset.set((1 - map.repeat.x) / 2, (1 - map.repeat.y) / 2);
          mesh(
            face,
            new T.TorusGeometry(0.51, 0.027, 8, 56),
            new T.MeshStandardMaterial({ color: 0xf7c572, metalness: 0.35 }),
          );
        }
        if (p.kind !== "actor") {
          mesh(
            g,
            new T.CylinderGeometry(0.33, 0.4, 0.08, 40),
            new T.MeshStandardMaterial({ color: 0x202435 }),
            0.04,
          );
          mesh(
            g,
            new T.CylinderGeometry(0.36, 0.36, 0.018, 40),
            new T.MeshStandardMaterial({ color: 0xdabc7b }),
            0.062,
          );
        }
      }
      position(i, p);
    });
    invalidate();
  }
  async function preview(file) {
    const s = new T.Scene();
    lights(s);
    const obj = clone(await model(file));
    s.add(obj);
    const c = new T.OrthographicCamera(-0.87, 0.87, 0.87, -0.87, 0.01, 12);
    c.position.set(2, 2.5, 3);
    c.lookAt(0, 0.52, 0);
    const size = renderer.getSize(new T.Vector2());
    renderer.setSize(384, 384, false);
    renderer.render(s, c);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve));
    renderer.setSize(size.x, size.y, false);
    invalidate();
    if (!blob) throw Error();
    return blob;
  }
  return {
    build,
    resize,
    setHall(enabled) {
      hallEnabled = enabled;
      if (enabled && !room) room = hall(world);
      if (room) room.visible = enabled;
      resetWalk();
      updateWalk();
    },
    point,
    pick,
    draw,
    hide,
    position,
    highlight,
    preview,
    walk,
    move(side, forward, vertical, dt) {
      if (!walking) return;
      const speed = dt * 2.65;
      eye.x = T.MathUtils.clamp(
        eye.x +
          (Math.cos(heading) * side + Math.sin(heading) * forward) * speed,
        -7.65,
        7.65,
      );
      const near = room?.visible ? -1.4 : -depth * 0.48,
        far = room?.visible ? 1.62 : depth * 0.48;
      eye.z = T.MathUtils.clamp(
        eye.z +
          (Math.sin(heading) * side - Math.cos(heading) * forward) * speed,
        near,
        far,
      );
      eye.y = T.MathUtils.clamp(eye.y + vertical * speed * 0.65, 0.42, 3.1);
      updateWalk();
    },
    reset() {
      if (walking) resetWalk();
      az = 0.48;
      elevation = 0.78;
    },
    orbit(x, y) {
      if (walking) {
        heading -= x * 0.005;
        pitch = T.MathUtils.clamp(pitch + y * 0.005, -1.45, 1.35);
        updateWalk();
        return;
      }
      az -= x * 0.008;
      elevation = T.MathUtils.clamp(elevation + y * 0.008, 0.23, 1.53);
    },
  };
}
